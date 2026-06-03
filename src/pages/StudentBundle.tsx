import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { supabase } from '../lib/supabase';
import { Button, Badge } from '../components/ui';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  X,
  ShieldAlert,
  CheckCircle2,
  Lock,
  Loader2,
  Trophy,
  LayoutGrid,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useProctor, ProctorEvent } from '../hooks/useProctor';
import { ProctorBanner } from '../components/proctor/ProctorBanner';
import { ProctorGate } from '../components/proctor/ProctorGate';
import { LogoMark } from '../components/Logo';
import type { TestBundle, BundleSection } from '../types';

const PROCTOR_THRESHOLD = 3;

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

interface FullSection extends BundleSection {
  // Loaded once when bundle starts
  questions: {
    id: string;
    type: 'multiple-choice' | 'essay';
    text: string;
    options?: string[];
    correctAnswerIndex?: number;
    correctAnswerText?: string;
    imageUrl?: string;
    optionImages?: string[];
  }[];
}

interface CompletedSection {
  sectionId: string;
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  timeSpentSeconds: number;
}

interface Props {
  bundle: TestBundle;
  store: ReturnType<typeof useStore>;
  onExit: () => void;
}

/**
 * Student-facing flow for taking a multi-section test bundle.
 *
 * State machine:
 *   intro → consent gate (if proctor) → section 1 → section 2 → … → result
 *
 * Once a section is submitted (or its timer expires), it's locked — user
 * cannot return to it. We track everything in local state and persist to
 * `bundle_attempts` + `bundle_section_attempts` tables only when each section
 * finishes (so a refresh mid-attempt loses local progress but already-
 * submitted sections are safe).
 */
export function StudentBundle({ bundle, store, onExit }: Props) {
  const { toast } = useToast();
  const isAdmin = store.currentUser?.role === 'admin';

  // ─── Phase ────────────────────────────────────────────────────────────────
  type Phase = 'intro' | 'consent' | 'in_section' | 'between_sections' | 'finished';
  const [phase, setPhase] = useState<Phase>('intro');

  // ─── Section data (loaded on start) ───────────────────────────────────────
  const [fullSections, setFullSections] = useState<FullSection[] | null>(null);
  const [loadingSections, setLoadingSections] = useState(false);

  // ─── Active section progress ──────────────────────────────────────────────
  const [currentSectionIdx, setCurrentSectionIdx] = useState(0);
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number | string>>({});
  const [timeLeft, setTimeLeft] = useState(0);
  const sectionStartedAt = useRef<number>(0);

  // ─── Persistence ──────────────────────────────────────────────────────────
  const [bundleAttemptId, setBundleAttemptId] = useState<string | null>(null);
  const [completed, setCompleted] = useState<CompletedSection[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  // ─── Exit confirmation ────────────────────────────────────────────────────
  const [exitOpen, setExitOpen] = useState(false);
  const [showMobileNav, setShowMobileNav] = useState(false);

  const proctorEnabled =
    bundle.proctorMode && phase === 'in_section' && !isAdmin;

  // ─── Section advance / submit ─────────────────────────────────────────────
  // Wrap submitAndAdvance in a ref so the proctor onTerminate callback always
  // points at the latest version (closures + react-hook style).
  const submitRef = useRef<(terminated?: boolean) => Promise<void>>(async () => {});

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
        title: remaining === 0 ? 'Final warning' : EVENT_LABELS[event.type],
        description:
          remaining === 0
            ? 'Submitting this section now…'
            : `${remaining} ${remaining === 1 ? 'chance' : 'chances'} left.`,
      });
    },
    onTerminate: () => {
      submitRef.current(true);
    },
  });

  // ─── Load all section quizzes (questions + options) up front ─────────────
  const loadFullSections = useCallback(async () => {
    setLoadingSections(true);
    try {
      const quizIds = bundle.sections.map((s) => s.quizId);
      const { data, error } = await supabase
        .from('quizzes')
        .select('id, questions(*)')
        .in('id', quizIds);
      if (error) throw error;

      const byQuiz = new Map<string, any>(
        (data || []).map((q: any) => [q.id, q]),
      );

      const enriched: FullSection[] = bundle.sections
        .map((s) => {
          const quiz = byQuiz.get(s.quizId);
          const questions = (quiz?.questions || []).map((q: any) => ({
            id: q.id,
            type: (q.type || 'multiple-choice') as 'multiple-choice' | 'essay',
            text: q.text,
            options: q.options,
            correctAnswerIndex: q.correct_answer_index,
            correctAnswerText: q.correct_answer_text,
            imageUrl: q.image_url,
            optionImages: q.option_images,
          }));
          return { ...s, questions };
        })
        // Sections without questions can't be taken — drop them defensively
        .filter((s) => s.questions.length > 0);

      setFullSections(enriched);
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Failed to load bundle',
        description: err.message,
      });
    } finally {
      setLoadingSections(false);
    }
  }, [bundle.sections, toast]);

  // ─── Begin: persist bundle_attempt row, kick off first section ───────────
  const begin = useCallback(async () => {
    if (!fullSections || fullSections.length === 0 || !store.currentUser) return;

    if (
      bundle.proctorMode &&
      !proctorPlatform.isMobile &&
      proctorPlatform.supportsFullscreen
    ) {
      await requestFullscreen();
    }
    resetProctor();

    try {
      const { data, error } = await supabase
        .from('bundle_attempts')
        .insert({
          bundle_id: bundle.id,
          student_id: store.currentUser.id,
          organization_id: bundle.organizationId,
          status: 'in_progress',
        })
        .select('id')
        .single();
      if (error) throw error;
      setBundleAttemptId(data.id);
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Could not start bundle',
        description: err.message,
      });
      return;
    }

    // Initialize timer + section pointer
    setCurrentSectionIdx(0);
    setCurrentQIdx(0);
    setAnswers({});
    sectionStartedAt.current = Date.now();
    setTimeLeft(fullSections[0].durationSeconds ?? 1200);
    setPhase('in_section');
  }, [
    fullSections,
    bundle.id,
    bundle.organizationId,
    bundle.proctorMode,
    proctorPlatform.isMobile,
    proctorPlatform.supportsFullscreen,
    requestFullscreen,
    resetProctor,
    store.currentUser,
    toast,
  ]);

  const handleStartClick = async () => {
    if (!fullSections) {
      await loadFullSections();
    }
    if (bundle.proctorMode && !isAdmin) {
      setPhase('consent');
    } else {
      // begin() needs fullSections set; if just loaded it, the state isn't
      // populated yet on this tick — defer one tick
      setTimeout(() => begin(), 0);
    }
  };

  // After fullSections becomes available + we're in consent phase, accepting
  // begin() actually starts the test.
  const handleAcceptConsent = () => {
    setPhase('intro'); // collapse the gate, then begin
    setTimeout(() => begin(), 0);
  };

  // ─── Submit current section + advance / finish ────────────────────────────
  const submitAndAdvance = useCallback(
    async (terminated = false) => {
      if (!fullSections || !bundleAttemptId || !store.currentUser) return;
      if (submittingRef.current) return;
      submittingRef.current = true;
      setIsSubmitting(true);

      const section = fullSections[currentSectionIdx];
      const mcqs = section.questions.filter((q) => q.type === 'multiple-choice');
      const correct = mcqs.reduce(
        (acc, q) => acc + (answers[q.id] === q.correctAnswerIndex ? 1 : 0),
        0,
      );
      const score = mcqs.length > 0 ? Math.round((correct / mcqs.length) * 100) : 0;
      const timeSpent = Math.max(
        0,
        Math.round((Date.now() - sectionStartedAt.current) / 1000),
      );

      // Persist section attempt. We do NOT block UI on this — if the network
      // fails we still record the result locally so the user sees progress.
      try {
        await supabase.from('bundle_section_attempts').insert({
          bundle_attempt_id: bundleAttemptId,
          section_id: section.id,
          answers,
          section_score: score,
          correct_answers: correct,
          total_questions: section.questions.length,
          completed_at: new Date().toISOString(),
          time_spent_seconds: timeSpent,
        });
      } catch (err) {
        console.error('Section persist failed (non-blocking):', err);
      }

      const completedRow: CompletedSection = {
        sectionId: section.id,
        score,
        totalQuestions: section.questions.length,
        correctAnswers: correct,
        timeSpentSeconds: timeSpent,
      };
      const nextCompleted = [...completed, completedRow];
      setCompleted(nextCompleted);

      const nextIdx = currentSectionIdx + 1;
      const isLast = nextIdx >= fullSections.length;

      if (isLast || terminated) {
        // Finalize the bundle attempt
        const totalScore = computeWeightedScore(
          fullSections.slice(0, nextCompleted.length),
          nextCompleted,
        );
        try {
          await supabase
            .from('bundle_attempts')
            .update({
              total_score: totalScore,
              status: terminated ? 'abandoned' : 'completed',
              completed_at: new Date().toISOString(),
              proctor_log: bundle.proctorMode ? proctorEvents : [],
              proctor_violations: bundle.proctorMode ? proctorScore : 0,
              proctor_terminated: terminated,
            })
            .eq('id', bundleAttemptId);
        } catch (err) {
          console.error('Bundle finalize failed (non-blocking):', err);
        }

        setPhase('finished');
        toast({
          type: terminated ? 'error' : 'success',
          title: terminated ? 'Bundle ended early' : 'Bundle complete',
          description: terminated
            ? 'Too many violations. Your progress has been saved.'
            : 'Your final score is being calculated.',
        });
        return;
      }

      // Advance to the next section: clear per-section state, move pointer
      setCurrentSectionIdx(nextIdx);
      setCurrentQIdx(0);
      setAnswers({});
      sectionStartedAt.current = Date.now();
      setTimeLeft(fullSections[nextIdx].durationSeconds ?? 1200);
      setPhase('between_sections');
      submittingRef.current = false;
      setIsSubmitting(false);
    },
    [
      fullSections,
      bundleAttemptId,
      currentSectionIdx,
      answers,
      completed,
      bundle.proctorMode,
      proctorEvents,
      proctorScore,
      store.currentUser,
      toast,
    ],
  );

  // Keep ref pointed at the latest function so proctor's onTerminate works.
  useEffect(() => {
    submitRef.current = submitAndAdvance;
  }, [submitAndAdvance]);

  // ─── Timer ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== 'in_section') return;
    if (timeLeft <= 0) {
      submitRef.current(false);
      return;
    }
    const t = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(t);
  }, [phase, timeLeft]);

  // ─── Render ───────────────────────────────────────────────────────────────
  // Total weighted score across all sections (for finished phase)
  const finalScore = useMemo(() => {
    if (!fullSections) return 0;
    return computeWeightedScore(fullSections, completed);
  }, [fullSections, completed]);

  // Intro screen — bundle preview + Start button
  if (phase === 'intro' || phase === 'consent') {
    if (phase === 'consent') {
      return (
        <ProctorGate
          platform={proctorPlatform}
          threshold={PROCTOR_THRESHOLD}
          onAccept={handleAcceptConsent}
          onCancel={() => setPhase('intro')}
        />
      );
    }

    const totalDuration = bundle.sections.reduce(
      (acc, s) => acc + (s.durationSeconds ?? 1200),
      0,
    );
    const totalQuestions = bundle.sections.reduce(
      (acc, s) => acc + (s.quizQuestionCount ?? 0),
      0,
    );

    return (
      <div className="max-w-xl mx-auto py-8 fade-in space-y-6">
        <button
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Back to catalog
        </button>

        <div>
          <p className="text-xs text-[var(--color-text-dim)] mb-1.5">Test bundle</p>
          <h1 className="text-xl font-semibold text-[var(--color-text)] tracking-tight break-words">
            {bundle.title}
          </h1>
          {bundle.description && (
            <p className="text-sm text-[var(--color-text-muted)] mt-2 leading-relaxed">
              {bundle.description}
            </p>
          )}
        </div>

        <div className="surface flat overflow-hidden divide-y divide-[var(--color-border)]">
          <div className="row">
            <span className="flex-1 text-sm text-[var(--color-text-muted)]">
              Sections
            </span>
            <span className="text-sm text-[var(--color-text)] tabular-nums">
              {bundle.sections.length}
            </span>
          </div>
          <div className="row">
            <span className="flex-1 text-sm text-[var(--color-text-muted)]">
              Total questions
            </span>
            <span className="text-sm text-[var(--color-text)] tabular-nums">
              {totalQuestions}
            </span>
          </div>
          <div className="row">
            <span className="flex-1 text-sm text-[var(--color-text-muted)]">
              Total duration
            </span>
            <span className="text-sm text-[var(--color-text)] tabular-nums">
              {Math.round(totalDuration / 60)} min
            </span>
          </div>
          {bundle.proctorMode && (
            <div className="row">
              <span className="flex-1 text-sm text-[var(--color-text-muted)] flex items-center gap-2">
                <ShieldAlert className="w-3.5 h-3.5 text-[var(--color-warning)]" />
                Proctor mode
              </span>
              <Badge variant="warning">On</Badge>
            </div>
          )}
        </div>

        {/* Section preview */}
        <div>
          <p className="text-xs text-[var(--color-text-dim)] mb-2">
            Sections (in order)
          </p>
          <div className="surface flat overflow-hidden">
            {bundle.sections.map((s, i) => (
              <div key={s.id} className="row">
                <span className="font-mono text-xs text-[var(--color-text-dim)] tabular-nums w-5">
                  {i + 1}
                </span>
                <p className="flex-1 text-sm text-[var(--color-text)] truncate">
                  {s.label || s.quizTitle || 'Untitled'}
                </p>
                <span className="text-xs text-[var(--color-text-dim)] tabular-nums">
                  {Math.round((s.durationSeconds ?? 1200) / 60)} min
                </span>
                <span className="text-xs text-[var(--color-text-dim)] tabular-nums">
                  {s.quizQuestionCount ?? 0} q
                </span>
              </div>
            ))}
          </div>
        </div>

        {bundle.rules && (
          <div>
            <p className="text-xs text-[var(--color-text-dim)] mb-2">Rules</p>
            <div className="surface p-4">
              <p className="text-sm text-[var(--color-text-muted)] leading-relaxed whitespace-pre-line">
                {bundle.rules}
              </p>
            </div>
          </div>
        )}

        <div className="surface p-3 flex items-start gap-2.5 border-[var(--color-warning)]/30">
          <Lock className="w-3.5 h-3.5 text-[var(--color-warning)] mt-0.5 shrink-0" />
          <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
            Each section locks once you submit it or its timer runs out. You
            can&apos;t go back to a previous section.
          </p>
        </div>

        <div className="pt-2 space-y-2">
          <Button
            className="w-full"
            size="lg"
            onClick={handleStartClick}
            disabled={loadingSections}
          >
            {loadingSections ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : null}
            Start bundle
          </Button>
        </div>
      </div>
    );
  }

  // Between sections: brief recap + countdown to next section
  if (phase === 'between_sections') {
    const justFinishedIdx = currentSectionIdx - 1; // we already advanced
    const justFinished = completed[completed.length - 1];
    const nextSection = fullSections?.[currentSectionIdx];
    return (
      <SectionTransition
        bundleTitle={bundle.title}
        finishedIndex={justFinishedIdx}
        finishedSection={fullSections?.[justFinishedIdx]}
        finishedScore={justFinished?.score ?? 0}
        nextSection={nextSection}
        nextIndex={currentSectionIdx}
        totalSections={fullSections?.length ?? 0}
        onContinue={() => {
          sectionStartedAt.current = Date.now();
          setTimeLeft(nextSection?.durationSeconds ?? 1200);
          setPhase('in_section');
        }}
      />
    );
  }

  // Finished: final result
  if (phase === 'finished') {
    return (
      <BundleResult
        bundle={bundle}
        sections={fullSections ?? []}
        completed={completed}
        finalScore={finalScore}
        onExit={onExit}
      />
    );
  }

  // ─── In section: actual quiz UI ──────────────────────────────────────────
  const section = fullSections?.[currentSectionIdx];
  if (!section) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <Loader2 className="w-4 h-4 text-[var(--color-text-muted)] animate-spin" />
        <p className="text-sm text-[var(--color-text-muted)]">Loading section…</p>
      </div>
    );
  }

  const currentQuestion = section.questions[currentQIdx];
  const totalQuestions = section.questions.length;
  const answeredCount = Object.keys(answers).filter((k) => {
    const v = answers[k];
    return v !== undefined && v !== null && v !== '';
  }).length;
  const isLastQuestion = currentQIdx === totalQuestions - 1;
  const isLowTime = timeLeft < 60;

  return (
    <div className="fixed inset-0 bg-[var(--color-bg)] z-[100] flex flex-col">
      {/* Header */}
      <header className="h-14 border-b border-[var(--color-border)] flex items-center justify-between px-4 md:px-6 shrink-0">
        <button
          onClick={() => setExitOpen(true)}
          className="inline-flex items-center gap-1.5 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
        >
          <X className="w-4 h-4" />
          Exit
        </button>

        <div className="hidden md:flex items-center gap-2 min-w-0 max-w-md">
          <LogoMark className="w-3.5 h-3.5 text-[var(--color-text)] shrink-0" />
          <p className="text-sm font-medium text-[var(--color-text)] truncate">
            {bundle.title}
          </p>
          <span className="text-xs text-[var(--color-text-dim)]">·</span>
          <p className="text-sm text-[var(--color-text-muted)] truncate">
            {section.label || section.quizTitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {bundle.proctorMode && !isAdmin && (
            <ProctorBanner
              score={proctorScore}
              threshold={PROCTOR_THRESHOLD}
              remainingChances={Math.max(0, PROCTOR_THRESHOLD - proctorScore)}
            />
          )}
          <div
            className={`flex items-center gap-2 px-3 h-9 rounded-md border tabular-nums ${
              isLowTime
                ? 'border-[var(--color-danger)]/40 text-[var(--color-danger)]'
                : 'border-[var(--color-border)] text-[var(--color-text)]'
            }`}
          >
            <Clock className={`w-3.5 h-3.5 ${isLowTime ? 'animate-pulse' : ''}`} />
            <span className="font-mono text-sm font-semibold">
              {formatTime(timeLeft)}
            </span>
          </div>
        </div>
      </header>

      {/* Section progress strip */}
      <div className="border-b border-[var(--color-border)] px-4 md:px-6 py-2 flex items-center gap-3 shrink-0 text-xs text-[var(--color-text-muted)]">
        <span className="tabular-nums">
          Section {currentSectionIdx + 1}/{fullSections?.length}
        </span>
        <div className="flex-1 flex items-center gap-1">
          {fullSections?.map((s, idx) => {
            const done = idx < currentSectionIdx;
            const active = idx === currentSectionIdx;
            return (
              <span
                key={s.id}
                className={`flex-1 h-1 rounded-full transition-colors ${
                  done
                    ? 'bg-[var(--color-success)]/60'
                    : active
                    ? 'bg-[var(--color-text)]'
                    : 'bg-[var(--color-surface-2)]'
                }`}
              />
            );
          })}
        </div>
        <span className="tabular-nums">
          {answeredCount}/{totalQuestions} answered
        </span>
      </div>

      {/* Re-enter fullscreen banner */}
      {bundle.proctorMode &&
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
            <p className="text-xs text-[var(--color-text-dim)]">
              {section.label || section.quizTitle}
            </p>
            <p className="text-sm font-medium text-[var(--color-text)] tabular-nums mt-0.5">
              {answeredCount}/{totalQuestions} answered
            </p>
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            <div className="grid grid-cols-5 gap-1.5">
              {section.questions.map((q, idx) => {
                const isCurrent = idx === currentQIdx;
                const isAnswered =
                  answers[q.id] !== undefined &&
                  answers[q.id] !== null &&
                  answers[q.id] !== '';
                return (
                  <button
                    key={q.id}
                    onClick={() => setCurrentQIdx(idx)}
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
                  Question {currentQIdx + 1} of {totalQuestions}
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
                      {section.questions.map((q, idx) => {
                        const isCurrent = idx === currentQIdx;
                        const isAnswered =
                          answers[q.id] !== undefined &&
                          answers[q.id] !== null &&
                          answers[q.id] !== '';
                        return (
                          <button
                            key={q.id}
                            onClick={() => {
                              setCurrentQIdx(idx);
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
                {String(currentQIdx + 1).padStart(2, '0')}
              </span>
              <span>/</span>
              <span className="font-mono">
                {String(totalQuestions).padStart(2, '0')}
              </span>
            </div>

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
                      <span
                        className={`flex-1 text-sm leading-relaxed break-words ${
                          isSelected
                            ? 'text-[var(--color-text)]'
                            : 'text-[var(--color-text-muted)]'
                        }`}
                      >
                        {option}
                      </span>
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

      {/* Footer nav */}
      <footer className="border-t border-[var(--color-border)] px-4 md:px-6 py-3 shrink-0">
        <div className="flex items-center justify-between gap-3 max-w-2xl mx-auto">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setCurrentQIdx((p) => p - 1)}
            disabled={currentQIdx === 0}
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
            {currentQIdx + 1} / {totalQuestions}
          </button>

          {isLastQuestion ? (
            <Button onClick={() => submitAndAdvance(false)} disabled={isSubmitting}>
              {isSubmitting
                ? 'Submitting...'
                : currentSectionIdx === (fullSections?.length ?? 1) - 1
                ? 'Finish bundle'
                : 'Submit & continue'}
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCurrentQIdx((p) => p + 1)}
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </footer>

      <ConfirmationModal
        isOpen={exitOpen}
        onClose={() => setExitOpen(false)}
        onConfirm={() => {
          setExitOpen(false);
          // Submit current section without advancing? Simpler: count as
          // abandoned and go back to catalog. Section partial answers are
          // lost, prior submitted sections remain.
          submitAndAdvance(true);
          onExit();
        }}
        title="Exit bundle?"
        description="You'll lose answers for the current section. Already-submitted sections stay saved."
        confirmText="Exit"
        cancelText="Stay"
        type="danger"
      />
    </div>
  );
}

// ─── Section transition screen ──────────────────────────────────
function SectionTransition({
  bundleTitle,
  finishedIndex,
  finishedSection,
  finishedScore,
  nextSection,
  nextIndex,
  totalSections,
  onContinue,
}: {
  bundleTitle: string;
  finishedIndex: number;
  finishedSection?: FullSection;
  finishedScore: number;
  nextSection?: FullSection;
  nextIndex: number;
  totalSections: number;
  onContinue: () => void;
}) {
  return (
    <div className="max-w-md mx-auto py-12 fade-in space-y-6">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[var(--color-success)]/10 border border-[var(--color-success)]/30 mb-2">
          <CheckCircle2 className="w-4 h-4 text-[var(--color-success)]" />
        </div>
        <p className="text-xs text-[var(--color-text-dim)]">{bundleTitle}</p>
        <h2 className="text-lg font-semibold text-[var(--color-text)]">
          Section {finishedIndex + 1} submitted
        </h2>
        <p className="text-sm text-[var(--color-text-muted)] break-words">
          {finishedSection?.label || finishedSection?.quizTitle}
        </p>
      </div>

      <div className="surface p-5 text-center">
        <p className="text-xs text-[var(--color-text-dim)] mb-1">Section score</p>
        <p className="text-3xl font-semibold tabular-nums text-[var(--color-text)]">
          {Math.round(finishedScore)}
          <span className="text-base text-[var(--color-text-dim)]">%</span>
        </p>
        <p className="text-xs text-[var(--color-text-dim)] mt-2 inline-flex items-center gap-1">
          <Lock className="w-3 h-3" />
          Locked. You can&apos;t return to this section.
        </p>
      </div>

      {nextSection && (
        <div className="surface flat overflow-hidden divide-y divide-[var(--color-border)]">
          <div className="px-4 py-2 bg-[var(--color-surface-2)]/40">
            <p className="text-xs text-[var(--color-text-muted)]">
              Next: section {nextIndex + 1} of {totalSections}
            </p>
          </div>
          <div className="row">
            <span className="flex-1 text-sm font-medium text-[var(--color-text)]">
              {nextSection.label || nextSection.quizTitle}
            </span>
          </div>
          <div className="row">
            <span className="flex-1 text-sm text-[var(--color-text-muted)]">
              Questions
            </span>
            <span className="text-sm text-[var(--color-text)] tabular-nums">
              {nextSection.questions.length}
            </span>
          </div>
          <div className="row">
            <span className="flex-1 text-sm text-[var(--color-text-muted)]">
              Time limit
            </span>
            <span className="text-sm text-[var(--color-text)] tabular-nums">
              {Math.round((nextSection.durationSeconds ?? 1200) / 60)} min
            </span>
          </div>
        </div>
      )}

      <Button onClick={onContinue} className="w-full" size="lg">
        Continue to next section
        <ChevronRight className="w-4 h-4" />
      </Button>
    </div>
  );
}

// ─── Final result screen ────────────────────────────────────────
function BundleResult({
  bundle,
  sections,
  completed,
  finalScore,
  onExit,
}: {
  bundle: TestBundle;
  sections: FullSection[];
  completed: CompletedSection[];
  finalScore: number;
  onExit: () => void;
}) {
  return (
    <div className="max-w-xl mx-auto py-8 fade-in space-y-6">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[var(--color-success)]/10 border border-[var(--color-success)]/30 mb-2">
          <Trophy className="w-5 h-5 text-[var(--color-success)]" />
        </div>
        <p className="text-xs text-[var(--color-text-dim)]">Bundle complete</p>
        <h2 className="text-lg font-semibold text-[var(--color-text)] break-words">
          {bundle.title}
        </h2>
      </div>

      <div className="surface p-6 text-center">
        <p className="text-xs text-[var(--color-text-dim)] mb-1">Final score</p>
        <p className="text-4xl font-semibold tabular-nums text-[var(--color-text)] tracking-tight">
          {Math.round(finalScore)}
          <span className="text-lg text-[var(--color-text-dim)]">%</span>
        </p>
        <p className="text-xs text-[var(--color-text-dim)] mt-2">
          Weighted average across {sections.length} section
          {sections.length === 1 ? '' : 's'}
        </p>
      </div>

      <div>
        <p className="text-xs text-[var(--color-text-dim)] mb-2">By section</p>
        <div className="surface flat overflow-hidden">
          {sections.map((s, i) => {
            const result = completed.find((c) => c.sectionId === s.id);
            const tone =
              !result || result.score < 50
                ? 'text-[var(--color-danger)]'
                : result.score < 70
                ? 'text-[var(--color-warning)]'
                : 'text-[var(--color-success)]';
            return (
              <div key={s.id} className="row">
                <span className="font-mono text-xs text-[var(--color-text-dim)] tabular-nums w-5">
                  {i + 1}
                </span>
                <p className="flex-1 text-sm text-[var(--color-text)] truncate">
                  {s.label || s.quizTitle}
                </p>
                {result ? (
                  <>
                    <span className="text-xs text-[var(--color-text-dim)] tabular-nums">
                      {result.correctAnswers}/{result.totalQuestions}
                    </span>
                    <span className={`text-sm font-semibold tabular-nums ${tone}`}>
                      {Math.round(result.score)}%
                    </span>
                  </>
                ) : (
                  <Badge variant="muted" className="text-[10px]">
                    Not attempted
                  </Badge>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <Button onClick={onExit} variant="secondary" className="w-full">
        Back to catalog
      </Button>
    </div>
  );
}

// ─── Helpers ────────────────────────────────────────────────────
function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.max(0, seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * Final score = weighted average of completed section scores.
 * If any section has an explicit weight, weights are honored. Otherwise the
 * score is a simple average.
 */
function computeWeightedScore(
  sections: FullSection[],
  completed: CompletedSection[],
): number {
  if (completed.length === 0) return 0;

  const weightedSections = sections
    .map((s) => {
      const result = completed.find((c) => c.sectionId === s.id);
      if (!result) return null;
      return { weight: s.weight ?? null, score: result.score };
    })
    .filter((x): x is { weight: number | null; score: number } => x !== null);

  if (weightedSections.length === 0) return 0;

  const explicitWeights = weightedSections.filter((w) => w.weight !== null);
  if (explicitWeights.length > 0) {
    // Honor weights as proportions; if some sections lack a weight, treat
    // them as 0 (they don't affect the total). Edge case: total weight 0 →
    // fall back to simple average.
    const totalWeight = weightedSections.reduce(
      (acc, x) => acc + (x.weight ?? 0),
      0,
    );
    if (totalWeight > 0) {
      const num = weightedSections.reduce(
        (acc, x) => acc + x.score * (x.weight ?? 0),
        0,
      );
      return num / totalWeight;
    }
  }

  // Equal weight
  return (
    weightedSections.reduce((acc, x) => acc + x.score, 0) /
    weightedSections.length
  );
}
