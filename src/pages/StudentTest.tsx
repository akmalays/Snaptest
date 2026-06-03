import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { Button, Badge } from '../components/ui';
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  X,
  Clock,
  AlertCircle,
  Loader2,
  Check,
  BookOpen,
  ShieldAlert,
  LayoutGrid,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../lib/supabase';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';
import { useProctor, ProctorEvent } from '../hooks/useProctor';
import { ProctorBanner } from '../components/proctor/ProctorBanner';
import { ProctorGate } from '../components/proctor/ProctorGate';
import { LogoMark } from '../components/Logo';
import { applyRandomization } from '../lib/quizQuestions';

const PROCTOR_THRESHOLD = 3;

// Friendly label for each event type used in toasts and review screens.
const EVENT_LABELS: Record<ProctorEvent['type'], string> = {
  'visibility-hidden': 'Left this window',
  'window-blur': 'Lost focus',
  'fullscreen-exit': 'Exited fullscreen',
  'page-hide': 'Page was hidden',
  copy: 'Copied content',
  paste: 'Pasted content',
  'context-menu': 'Right-click blocked',
  'devtools-shortcut': 'Devtools shortcut blocked',
  'orientation-change': 'Rotated device',
  'network-offline': 'Lost network',
};

export function StudentTest({
  store,
  onBackToCatalog,
}: {
  store: ReturnType<typeof useStore>;
  /** When provided, the post-submit screen offers a "back to catalog" CTA.
   *  Used by public-org/catalog mode where users pick the test themselves. */
  onBackToCatalog?: () => void;
}) {
  const { activeTest } = store;
  const [testStarted, setTestStarted] = useState(false);
  const [testCompleted, setTestCompleted] = useState(false);
  const [showProctorGate, setShowProctorGate] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number | string>>({});
  const [timeLeft, setTimeLeft] = useState(activeTest?.durationSeconds || 0);
  const [isExitModalOpen, setIsExitModalOpen] = useState(false);
  const [hasTaken, setHasTaken] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [isRulesOpen, setIsRulesOpen] = useState(false);
  const [showMobileNav, setShowMobileNav] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const rulesRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const isAdmin = store.currentUser?.role === 'admin';
  const isCatalogMode = !!onBackToCatalog;
  // Admins previewing the test should never trigger the proctor.
  const proctorEnabled = !!activeTest?.proctorMode && testStarted && !isAdmin;

  // Per-attempt randomization. Seed is stable per (user, quiz) so a refresh
  // mid-attempt shows the same order. Admins previewing skip randomization
  // to keep the canonical order visible while authoring.
  const displayedQuestions = useMemo(() => {
    if (!activeTest) return [];
    if (isAdmin) return activeTest.questions;
    return applyRandomization(activeTest.questions, {
      randomize: !!activeTest.randomizeQuestions,
      poolSize: activeTest.randomPoolSize ?? null,
      seed: `${store.currentUser?.id ?? 'anon'}-${activeTest.id}`,
    });
  }, [
    activeTest,
    activeTest?.id,
    activeTest?.questions,
    activeTest?.randomizeQuestions,
    activeTest?.randomPoolSize,
    store.currentUser?.id,
    isAdmin,
  ]);

  useEffect(() => {
    checkAttemptStatus();
    if (activeTest) {
      setTimeLeft(activeTest.durationSeconds);
    }
  }, [activeTest, store.currentUser]);

  const checkAttemptStatus = async () => {
    if (store.currentUser?.role === 'admin') {
      setCheckingStatus(false);
      return;
    }

    if (!activeTest || !store.currentUser) {
      if (activeTest && !store.currentUser) return;
      setCheckingStatus(false);
      return;
    }

    setCheckingStatus(true);
    try {
      const { data, error } = await supabase
        .from('attempts')
        .select('id')
        .eq('quiz_id', activeTest.id)
        .eq('student_id', store.currentUser.id)
        .maybeSingle();

      if (error) throw error;
      setHasTaken(!!data);
    } catch (err) {
      console.error('Status check failed:', err);
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleFinishTest = useCallback(
    async (terminatedByProctor = false) => {
      if (!activeTest || !store.currentUser) return;
      if (submittingRef.current) return;
      submittingRef.current = true;
      setIsSubmitting(true);

      const mcqs = displayedQuestions.filter((q) => q.type === 'multiple-choice');
      const correctMcqs = mcqs.reduce(
        (acc, q) => acc + (answers[q.id] === q.correctAnswerIndex ? 1 : 0),
        0,
      );

      const hasEssay = displayedQuestions.some((q) => q.type === 'essay');
      const initialScore = mcqs.length > 0 ? Math.round((correctMcqs / mcqs.length) * 100) : 0;

      try {
        const { error } = await supabase.from('attempts').insert({
          student_id: store.currentUser.id,
          quiz_id: activeTest.id,
          // Required by RLS: attempts must carry the same org as the quiz.
          // Without this, the WITH CHECK fails and the row never lands in DB,
          // so admins won't see the submission.
          organization_id: store.currentUser.organizationId,
          score: initialScore,
          total_questions: displayedQuestions.length,
          correct_answers: correctMcqs,
          answers: answers,
          status: hasEssay ? 'pending' : 'graded',
          completed_at: new Date().toISOString(),
          // Proctor data — only meaningful if proctor mode was enabled.
          proctor_log: activeTest.proctorMode ? proctorEvents : [],
          proctor_violations: activeTest.proctorMode ? proctorScore : 0,
          proctor_terminated: terminatedByProctor,
        });

        if (error) throw error;

        setTestCompleted(true);
        setTestStarted(false);
        toast({
          type: terminatedByProctor ? 'error' : 'success',
          title: terminatedByProctor ? 'Test ended early' : 'Submitted',
          description: terminatedByProctor
            ? 'Too many violations. Your answers have been recorded.'
            : 'Your answers have been recorded.',
        });
      } catch (err: any) {
        submittingRef.current = false;
        setIsSubmitting(false);
        toast({
          type: 'error',
          title: 'Submission failed',
          description: err.message,
        });
      }
    },
    // proctorEvents and proctorScore are handled via refs inside the hook,
    // but we still need to read them at call time. They're declared below;
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTest, store.currentUser, answers, toast],
  );

  // Proctor — must be after handleFinishTest so we can pass it as onTerminate
  const {
    events: proctorEvents,
    score: proctorScore,
    isFullscreen,
    platform: proctorPlatform,
    requestFullscreen,
    reset: resetProctor,
  } = useProctor({
    enabled: proctorEnabled,
    threshold: PROCTOR_THRESHOLD,
    onViolation: (event, total) => {
      const remaining = Math.max(0, PROCTOR_THRESHOLD - total);
      toast({
        type: remaining <= 1 ? 'error' : 'warning',
        title: remaining === 0 ? 'Final warning' : `${EVENT_LABELS[event.type]}`,
        description:
          remaining === 0
            ? 'Submitting your test now…'
            : `${remaining} ${remaining === 1 ? 'chance' : 'chances'} left before auto-submit.`,
      });
    },
    onTerminate: () => {
      // fire the submit asynchronously; this fn is called from inside the hook
      handleFinishTest(true);
    },
  });

  // Timer
  useEffect(() => {
    let interval: any;
    if (testStarted && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && testStarted) {
      handleFinishTest(false);
    }
    return () => clearInterval(interval);
  }, [testStarted, timeLeft, handleFinishTest]);

  // Rules popover: close on Escape & click outside
  useEffect(() => {
    if (!isRulesOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsRulesOpen(false);
    };
    const onClick = (e: MouseEvent) => {
      if (rulesRef.current && !rulesRef.current.contains(e.target as Node)) {
        setIsRulesOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [isRulesOpen]);

  // Begins the actual test session. Wrapped so we can chain fullscreen
  // request before flipping to in-progress state.
  const beginTest = useCallback(async () => {
    if (activeTest?.proctorMode && !proctorPlatform.isMobile && proctorPlatform.supportsFullscreen) {
      await requestFullscreen();
    }
    resetProctor();
    setShowProctorGate(false);
    setTestStarted(true);
  }, [
    activeTest?.proctorMode,
    proctorPlatform.isMobile,
    proctorPlatform.supportsFullscreen,
    requestFullscreen,
    resetProctor,
  ]);

  const handleStartClick = () => {
    if (activeTest?.proctorMode && !isAdmin) {
      setShowProctorGate(true);
    } else {
      beginTest();
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // ─── State 1: verifying ─────────────────────────────────────
  if (checkingStatus) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <Loader2 className="w-4 h-4 text-[var(--color-text-muted)] animate-spin" />
        <p className="text-sm text-[var(--color-text-muted)]">Checking status…</p>
      </div>
    );
  }

  // ─── State 2: no active test ────────────────────────────────
  if (!activeTest) {
    if (isCatalogMode) {
      return (
        <div className="max-w-md mx-auto py-16 text-center fade-in">
          <Clock className="w-5 h-5 text-[var(--color-text-subtle)] mx-auto mb-4" />
          <h2 className="text-base font-semibold text-[var(--color-text)] mb-2">
            Pick a test from the catalog
          </h2>
          <p className="text-sm text-[var(--color-text-muted)] leading-relaxed mb-6">
            You haven&apos;t picked a test yet. Open the catalog to begin.
          </p>
          <Button onClick={onBackToCatalog} variant="secondary">
            Buka catalog
          </Button>
        </div>
      );
    }

    return (
      <div className="max-w-md mx-auto py-16 text-center fade-in">
        <Clock className="w-5 h-5 text-[var(--color-text-subtle)] mx-auto mb-4" />
        <h2 className="text-base font-semibold text-[var(--color-text)] mb-2">
          No active test
        </h2>
        <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
          Your teacher hasn&apos;t started a test yet. Check back later or contact them
          directly.
        </p>
      </div>
    );
  }

  const currentQuestion = displayedQuestions[currentQuestionIndex];

  // ─── State 3: already submitted ─────────────────────────────
  // School mode: hard block (one shot only).
  // Catalog mode: soft notice + offer retake (consumers can retake try outs).
  if (hasTaken && !testCompleted) {
    if (isCatalogMode) {
      return (
        <div className="max-w-md mx-auto py-16 fade-in space-y-4">
          <div className="surface p-6 space-y-3">
            <div className="flex items-start gap-3">
              <Check className="w-4 h-4 text-[var(--color-success)] mt-0.5 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-[var(--color-text)]">
                  Already attempted
                </h2>
                <p className="text-sm text-[var(--color-text-muted)] mt-1 leading-relaxed break-words">
                  Kamu pernah menyelesaikan &ldquo;{activeTest.title}&rdquo;. Boleh
                  mencoba lagi untuk memperbaiki skor.
                </p>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              onClick={onBackToCatalog}
              className="flex-1"
            >
              Catalog
            </Button>
            <Button
              onClick={() => {
                // Allow retake — reset local block flag and let pre-test screen render.
                setHasTaken(false);
              }}
              className="flex-1"
            >
              Coba lagi
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className="max-w-md mx-auto py-16 fade-in">
        <div className="surface p-6 space-y-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-[var(--color-warning)] mt-0.5 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                Already submitted
              </h2>
              <p className="text-sm text-[var(--color-text-muted)] mt-1 leading-relaxed break-words">
                You&apos;ve completed &ldquo;{activeTest.title}&rdquo;. Multiple attempts
                aren&apos;t allowed.
              </p>
            </div>
          </div>
          <p className="text-xs text-[var(--color-text-dim)] pl-7">
            Contact your teacher if you need to retake.
          </p>
        </div>
      </div>
    );
  }

  // ─── State 4: completed ─────────────────────────────────────
  if (testCompleted) {
    const mcqQuestions = displayedQuestions.filter((q) => q.type === 'multiple-choice');
    const essayQuestions = displayedQuestions.filter((q) => q.type === 'essay');
    const correctCount = mcqQuestions.filter(
      (q) => answers[q.id] === q.correctAnswerIndex,
    ).length;
    const essaysSubmitted = essayQuestions.filter((q) => !!answers[q.id]).length;

    return (
      <div className="max-w-md mx-auto py-16 fade-in space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[var(--color-success)]/10 border border-[var(--color-success)]/30 mb-2">
            <Check className="w-4 h-4 text-[var(--color-success)]" />
          </div>
          <h2 className="text-lg font-semibold text-[var(--color-text)]">Submitted</h2>
          <p className="text-sm text-[var(--color-text-muted)] break-words">
            &ldquo;{activeTest.title}&rdquo;
          </p>
        </div>

        <div className="surface flat overflow-hidden divide-y divide-[var(--color-border)]">
          {mcqQuestions.length > 0 && (
            <div className="row">
              <span className="flex-1 text-sm text-[var(--color-text-muted)]">
                MCQ score
              </span>
              <span className="text-sm font-medium text-[var(--color-text)] tabular-nums">
                {Math.round((correctCount / mcqQuestions.length) * 100)}%
              </span>
            </div>
          )}
          {mcqQuestions.length > 0 && (
            <div className="row">
              <span className="flex-1 text-sm text-[var(--color-text-muted)]">
                Correct MCQs
              </span>
              <span className="text-sm font-medium text-[var(--color-text)] tabular-nums">
                {correctCount} / {mcqQuestions.length}
              </span>
            </div>
          )}
          {essayQuestions.length > 0 && (
            <div className="row">
              <span className="flex-1 text-sm text-[var(--color-text-muted)]">
                Essays sent
              </span>
              <span className="text-sm font-medium text-[var(--color-text)] tabular-nums">
                {essaysSubmitted} / {essayQuestions.length}
              </span>
            </div>
          )}
        </div>

        {essayQuestions.length > 0 && (
          <p className="text-xs text-[var(--color-text-dim)] text-center">
            Essay answers are pending teacher review.
          </p>
        )}

        <Button
          onClick={() => {
            if (isCatalogMode && onBackToCatalog) {
              onBackToCatalog();
            } else {
              store.setActiveTest(null);
            }
          }}
          variant="secondary"
          className="w-full"
        >
          {isCatalogMode ? 'Try another test' : 'Back to dashboard'}
        </Button>
      </div>
    );
  }

  // ─── State 5: pre-test (start screen) ───────────────────────
  if (!testStarted) {
    // Proctor consent gate (intercepts Start)
    if (showProctorGate && activeTest.proctorMode) {
      return (
        <ProctorGate
          platform={proctorPlatform}
          threshold={PROCTOR_THRESHOLD}
          onAccept={beginTest}
          onCancel={() => setShowProctorGate(false)}
        />
      );
    }

    const minutes = Math.round(activeTest.durationSeconds / 60);

    return (
      <div className="max-w-xl mx-auto py-8 fade-in space-y-6">
        <div>
          <p className="text-xs text-[var(--color-text-dim)] mb-1.5">Active test</p>
          <h1 className="text-xl font-semibold text-[var(--color-text)] tracking-tight break-words">
            {activeTest.title}
          </h1>
        </div>

        <div className="surface flat overflow-hidden divide-y divide-[var(--color-border)]">
          <div className="row">
            <span className="flex-1 text-sm text-[var(--color-text-muted)]">Questions</span>
            <span className="text-sm text-[var(--color-text)] tabular-nums">
              {displayedQuestions.length}
            </span>
          </div>
          <div className="row">
            <span className="flex-1 text-sm text-[var(--color-text-muted)]">Time limit</span>
            <span className="text-sm text-[var(--color-text)] tabular-nums">
              {minutes} {minutes === 1 ? 'minute' : 'minutes'}
            </span>
          </div>
          {activeTest.proctorMode && (
            <div className="row">
              <span className="flex-1 text-sm text-[var(--color-text-muted)] flex items-center gap-2">
                <ShieldAlert className="w-3.5 h-3.5 text-[var(--color-warning)]" />
                Proctor mode
              </span>
              <Badge variant="warning">On</Badge>
            </div>
          )}
        </div>

        {activeTest.rules && (
          <div>
            <p className="text-xs text-[var(--color-text-dim)] mb-2">Rules</p>
            <div className="surface p-4">
              <p className="text-sm text-[var(--color-text-muted)] leading-relaxed whitespace-pre-line">
                {activeTest.rules}
              </p>
            </div>
          </div>
        )}

        <div className="pt-2 space-y-2">
          {hasTaken ? (
            <Button className="w-full" disabled size="lg">
              Already submitted
            </Button>
          ) : (
            <Button
              className="w-full"
              size="lg"
              onClick={handleStartClick}
            >
              Start test
            </Button>
          )}
          <p className="text-xs text-[var(--color-text-dim)] text-center">
            {activeTest.proctorMode
              ? "You'll review proctor rules before the timer starts."
              : 'The timer starts immediately when you begin.'}
          </p>
        </div>
      </div>
    );
  }

  // ─── State 6: in progress ───────────────────────────────────
  const totalQuestions = displayedQuestions.length;
  const answeredCount = Object.keys(answers).filter((k) => {
    const v = answers[k];
    return v !== undefined && v !== null && v !== '';
  }).length;
  const isLast = currentQuestionIndex === totalQuestions - 1;
  const isLowTime = timeLeft < 60;

  return (
    <div className="fixed inset-0 bg-[var(--color-bg)] z-[100] flex flex-col">
      {/* Header */}
      <header className="h-14 border-b border-[var(--color-border)] flex items-center justify-between px-4 md:px-6 shrink-0">
        <button
          className="inline-flex items-center gap-1.5 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
          onClick={() => setIsExitModalOpen(true)}
        >
          <X className="w-4 h-4" />
          Exit
        </button>

        <div className="hidden md:flex items-center gap-2 min-w-0 max-w-md">
          <LogoMark className="w-3.5 h-3.5 text-[var(--color-text)] shrink-0" />
          <p className="text-sm font-medium text-[var(--color-text)] truncate">
            {activeTest.title}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTest.proctorMode && !isAdmin && (
            <ProctorBanner
              score={proctorScore}
              threshold={PROCTOR_THRESHOLD}
              remainingChances={Math.max(0, PROCTOR_THRESHOLD - proctorScore)}
            />
          )}

          {activeTest.rules && (
            <div className="relative" ref={rulesRef}>
              <button
                onClick={() => setIsRulesOpen((v) => !v)}
                aria-label="View rules"
                title="Rules"
                className={`h-9 w-9 inline-flex items-center justify-center rounded-md border transition-colors ${
                  isRulesOpen
                    ? 'border-[var(--color-border-strong)] bg-[var(--color-surface-2)] text-[var(--color-text)]'
                    : 'border-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-1)]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
              </button>

              <AnimatePresence>
                {isRulesOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -4, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: 0.15, ease: [0.32, 0.72, 0, 1] }}
                    className="fixed md:absolute left-4 right-4 md:left-auto md:right-0 top-14 md:top-full mt-1.5 z-50 w-auto md:w-[320px] bg-[var(--color-surface-1)] border border-[var(--color-border)] rounded-md shadow-2xl overflow-hidden"
                    role="dialog"
                    aria-label="Test rules"
                  >
                    <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[var(--color-border)]">
                      <div className="flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
                        <p className="text-xs font-semibold text-[var(--color-text)]">
                          Rules
                        </p>
                      </div>
                      <button
                        onClick={() => setIsRulesOpen(false)}
                        className="p-1 rounded text-[var(--color-text-dim)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors"
                        aria-label="Close rules"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="px-4 py-3 max-h-[60vh] overflow-y-auto">
                      <p className="text-sm text-[var(--color-text-muted)] leading-relaxed whitespace-pre-line">
                        {activeTest.rules}
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          <div
            className={`flex items-center gap-2 px-3 h-9 rounded-md border tabular-nums ${
              isLowTime
                ? 'border-[var(--color-danger)]/40 text-[var(--color-danger)]'
                : 'border-[var(--color-border)] text-[var(--color-text)]'
            }`}
          >
            <Clock className={`w-3.5 h-3.5 ${isLowTime ? 'animate-pulse' : ''}`} />
            <span className="font-mono text-sm font-semibold">{formatTime(timeLeft)}</span>
          </div>
        </div>
      </header>

      {/* Re-enter fullscreen banner (desktop only, when proctor mode is on) */}
      {activeTest.proctorMode &&
        !isAdmin &&
        proctorPlatform.supportsFullscreen &&
        !isFullscreen && (
          <div className="bg-[var(--color-warning)]/10 border-b border-[var(--color-warning)]/30 px-4 py-2 flex items-center gap-2.5 shrink-0">
            <ShieldAlert className="w-3.5 h-3.5 text-[var(--color-warning)] shrink-0" />
            <p className="text-xs text-[var(--color-warning)] flex-1 min-w-0">
              You&apos;re no longer in fullscreen. Re-enter to avoid more violations.
            </p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => requestFullscreen()}
            >
              Re-enter
            </Button>
          </div>
        )}

      {/* Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Question palette (desktop) */}
        <aside className="hidden lg:flex w-56 border-r border-[var(--color-border)] flex-col">
          <div className="px-4 py-3 border-b border-[var(--color-border)]">
            <p className="text-xs text-[var(--color-text-dim)]">Progress</p>
            <p className="text-sm font-medium text-[var(--color-text)] tabular-nums mt-0.5">
              {answeredCount}/{totalQuestions} answered
            </p>
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            <div className="grid grid-cols-5 gap-1.5">
              {displayedQuestions.map((q, idx) => {
                const isCurrent = idx === currentQuestionIndex;
                const isAnswered =
                  answers[q.id] !== undefined &&
                  answers[q.id] !== null &&
                  answers[q.id] !== '';
                return (
                  <button
                    key={q.id}
                    onClick={() => setCurrentQuestionIndex(idx)}
                    className={`h-8 rounded-md text-xs font-medium tabular-nums transition-colors border ${
                      isCurrent
                        ? 'bg-[var(--color-text)] text-[var(--color-bg)] border-[var(--color-text)]'
                        : isAnswered
                        ? 'bg-[var(--color-surface-2)] text-[var(--color-text)] border-[var(--color-border-strong)]'
                        : 'bg-transparent text-[var(--color-text-muted)] border-[var(--color-border)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Question area */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-2xl mx-auto px-4 md:px-8 py-8 md:py-12 space-y-8">
            {/* Mobile progress + question grid toggle */}
            <div className="lg:hidden space-y-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowMobileNav((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs tabular-nums text-[var(--color-text-dim)] hover:text-[var(--color-text)] transition-colors"
                >
                  <LayoutGrid className="w-3 h-3" />
                  Question {currentQuestionIndex + 1} of {totalQuestions}
                  <ChevronUp
                    className={`w-3 h-3 transition-transform ${showMobileNav ? '' : 'rotate-180'}`}
                  />
                </button>
                <span className="text-xs text-[var(--color-text-dim)] tabular-nums">
                  {answeredCount} answered
                </span>
              </div>

              {/* Collapsible question number grid */}
              <AnimatePresence>
                {showMobileNav && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: 'easeInOut' }}
                    className="overflow-hidden"
                  >
                    <div className="grid grid-cols-8 gap-1.5 pb-1">
                      {displayedQuestions.map((q, idx) => {
                        const isCurrent = idx === currentQuestionIndex;
                        const isAnswered =
                          answers[q.id] !== undefined &&
                          answers[q.id] !== null &&
                          answers[q.id] !== '';
                        return (
                          <button
                            key={q.id}
                            onClick={() => {
                              setCurrentQuestionIndex(idx);
                              setShowMobileNav(false);
                            }}
                            className={`h-9 rounded-lg text-xs font-medium tabular-nums transition-all border ${
                              isCurrent
                                ? 'bg-[var(--color-text)] text-[var(--color-bg)] border-[var(--color-text)] shadow-sm'
                                : isAnswered
                                ? 'bg-[var(--color-surface-2)] text-[var(--color-text)] border-[var(--color-border-strong)]'
                                : 'bg-transparent text-[var(--color-text-muted)] border-[var(--color-border)] active:bg-[var(--color-surface-1)]'
                            }`}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="hidden lg:flex items-center gap-2 text-xs text-[var(--color-text-dim)] tabular-nums">
              <span className="font-mono">
                {String(currentQuestionIndex + 1).padStart(2, '0')}
              </span>
              <span>/</span>
              <span className="font-mono">
                {String(totalQuestions).padStart(2, '0')}
              </span>
            </div>

            {/* Question */}
            <div className="space-y-5">
              <h1 className="text-xl md:text-2xl font-semibold text-[var(--color-text)] tracking-tight leading-snug break-words">
                {currentQuestion.text}
              </h1>

              {currentQuestion.imageUrl && (
                <div className="rounded-md overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface-1)] max-h-96">
                  <img
                    src={currentQuestion.imageUrl}
                    alt="Question"
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
            </div>

            {/* Answer area */}
            {currentQuestion.type === 'multiple-choice' ? (
              <div className="space-y-2">
                {currentQuestion.options?.map((option, idx) => {
                  const isSelected = answers[currentQuestion.id] === idx;
                  const letter = String.fromCharCode(65 + idx);
                  return (
                    <button
                      key={idx}
                      onClick={() =>
                        setAnswers({ ...answers, [currentQuestion.id]: idx })
                      }
                      className={`w-full text-left px-4 py-3 rounded-md border transition-colors flex items-start gap-3 ${
                        isSelected
                          ? 'border-[var(--color-text)] bg-[var(--color-surface-2)]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface-1)] hover:border-[var(--color-border-strong)]'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full border flex items-center justify-center text-[11px] font-medium shrink-0 mt-0.5 transition-colors ${
                          isSelected
                            ? 'border-[var(--color-text)] bg-[var(--color-text)] text-[var(--color-bg)]'
                            : 'border-[var(--color-border-strong)] text-[var(--color-text-dim)]'
                        }`}
                      >
                        {letter}
                      </span>
                      <div className="flex-1 space-y-2 min-w-0">
                        <span
                          className={`block text-sm leading-relaxed break-words ${
                            isSelected
                              ? 'text-[var(--color-text)]'
                              : 'text-[var(--color-text-muted)]'
                          }`}
                        >
                          {option}
                        </span>
                        {currentQuestion.optionImages?.[idx] && (
                          <div className="rounded overflow-hidden border border-[var(--color-border)] max-h-32">
                            <img
                              src={currentQuestion.optionImages[idx]}
                              alt={`Option ${letter}`}
                              className="w-full h-full object-contain"
                            />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-[var(--color-text-muted)]">Your answer</p>
                <textarea
                  className="w-full min-h-[200px] p-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)] text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-subtle)] focus:outline-none focus:border-[var(--color-text-muted)] focus:bg-[var(--color-surface-2)] transition-colors resize-y leading-relaxed"
                  placeholder="Type your answer…"
                  value={(answers[currentQuestion.id] as string) || ''}
                  onChange={(e) =>
                    setAnswers({
                      ...answers,
                      [currentQuestion.id]: e.target.value,
                    })
                  }
                />
              </div>
            )}
          </div>
        </main>
      </div>

      <ConfirmationModal
        isOpen={isExitModalOpen}
        onClose={() => setIsExitModalOpen(false)}
        onConfirm={async () => {
          setIsExitModalOpen(false);
          if (isAdmin) {
            // Live mode admin → ends the activated test for everyone
            store.setActiveTest(null);
            return;
          }
          // Reset local progress
          setTestStarted(false);
          setCurrentQuestionIndex(0);
          if (isCatalogMode && onBackToCatalog) {
            // Catalog: clear the picked quiz and bounce back to catalog
            store.setActiveTest(null);
            onBackToCatalog();
          }
        }}
        title={
          isAdmin
            ? 'End test for everyone?'
            : isCatalogMode
            ? 'Exit and discard progress?'
            : 'Exit test?'
        }
        description={
          isAdmin
            ? 'This will deactivate the test for all students in your school.'
            : isCatalogMode
            ? 'Your progress will be lost. You can start again from the catalog.'
            : 'Your answers won\u2019t be submitted. You can resume from the start screen.'
        }
        confirmText={isAdmin ? 'End test' : 'Exit'}
        cancelText="Stay"
        type="danger"
      />

      {/* Footer */}
      <footer className="border-t border-[var(--color-border)] px-4 md:px-6 py-3 shrink-0">
        <div className="flex items-center justify-between gap-3 max-w-2xl mx-auto">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setCurrentQuestionIndex((p) => p - 1)}
            disabled={currentQuestionIndex === 0}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Previous
          </Button>

          <button
            type="button"
            onClick={() => setShowMobileNav((v) => !v)}
            className="lg:hidden inline-flex items-center gap-1.5 text-xs text-[var(--color-text-dim)] tabular-nums hover:text-[var(--color-text)] transition-colors"
          >
            <LayoutGrid className="w-3 h-3" />
            {currentQuestionIndex + 1} / {totalQuestions}
          </button>

          {isLast ? (
            <Button onClick={() => handleFinishTest(false)} disabled={isSubmitting}>
              {isSubmitting ? 'Submitting...' : 'Submit'}
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCurrentQuestionIndex((p) => p + 1)}
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}
