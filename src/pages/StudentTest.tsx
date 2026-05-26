import React, { useState, useEffect, useCallback } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { Button, Badge } from '../components/ui';
import {
  ChevronLeft,
  ChevronRight,
  X,
  Clock,
  AlertCircle,
  Loader2,
  Check,
} from 'lucide-react';
import { motion } from 'motion/react';
import { supabase } from '../lib/supabase';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';

export function StudentTest({ store }: { store: ReturnType<typeof useStore> }) {
  const { activeTest } = store;
  const [testStarted, setTestStarted] = useState(false);
  const [testCompleted, setTestCompleted] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number | string>>({});
  const [timeLeft, setTimeLeft] = useState(activeTest?.durationSeconds || 0);
  const [isExitModalOpen, setIsExitModalOpen] = useState(false);
  const [hasTaken, setHasTaken] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const { toast } = useToast();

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

  const handleFinishTest = useCallback(async () => {
    if (!activeTest || !store.currentUser) return;

    const mcqs = activeTest.questions.filter((q) => q.type === 'multiple-choice');
    const correctMcqs = mcqs.reduce(
      (acc, q) => acc + (answers[q.id] === q.correctAnswerIndex ? 1 : 0),
      0,
    );

    const hasEssay = activeTest.questions.some((q) => q.type === 'essay');
    const initialScore = mcqs.length > 0 ? Math.round((correctMcqs / mcqs.length) * 100) : 0;

    try {
      const { error } = await supabase.from('attempts').insert({
        student_id: store.currentUser.id,
        quiz_id: activeTest.id,
        score: initialScore,
        total_questions: activeTest.questions.length,
        correct_answers: correctMcqs,
        answers: answers,
        status: hasEssay ? 'pending' : 'graded',
        completed_at: new Date().toISOString(),
      });

      if (error) throw error;

      setTestCompleted(true);
      setTestStarted(false);
      toast({
        type: 'success',
        title: 'Submitted',
        description: 'Your answers have been recorded.',
      });
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Submission failed',
        description: err.message,
      });
    }
  }, [activeTest, store.currentUser, answers, toast]);

  // Timer
  useEffect(() => {
    let interval: any;
    if (testStarted && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && testStarted) {
      handleFinishTest();
    }
    return () => clearInterval(interval);
  }, [testStarted, timeLeft, handleFinishTest]);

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

  const currentQuestion = activeTest.questions[currentQuestionIndex];

  // ─── State 3: already submitted ─────────────────────────────
  if (hasTaken && !testCompleted) {
    return (
      <div className="max-w-md mx-auto py-16 fade-in">
        <div className="surface p-6 space-y-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-[var(--color-warning)] mt-0.5 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                Already submitted
              </h2>
              <p className="text-sm text-[var(--color-text-muted)] mt-1 leading-relaxed">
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
    const mcqQuestions = activeTest.questions.filter((q) => q.type === 'multiple-choice');
    const essayQuestions = activeTest.questions.filter((q) => q.type === 'essay');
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
          <p className="text-sm text-[var(--color-text-muted)]">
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
          onClick={() => store.setActiveTest(null)}
          variant="secondary"
          className="w-full"
        >
          Back to dashboard
        </Button>
      </div>
    );
  }

  // ─── State 5: pre-test (start screen) ───────────────────────
  if (!testStarted) {
    const minutes = Math.round(activeTest.durationSeconds / 60);

    return (
      <div className="max-w-xl mx-auto py-8 fade-in space-y-6">
        <div>
          <p className="text-xs text-[var(--color-text-dim)] mb-1.5">Active test</p>
          <h1 className="text-xl font-semibold text-[var(--color-text)] tracking-tight">
            {activeTest.title}
          </h1>
        </div>

        <div className="surface flat overflow-hidden divide-y divide-[var(--color-border)]">
          <div className="row">
            <span className="flex-1 text-sm text-[var(--color-text-muted)]">Questions</span>
            <span className="text-sm text-[var(--color-text)] tabular-nums">
              {activeTest.questions.length}
            </span>
          </div>
          <div className="row">
            <span className="flex-1 text-sm text-[var(--color-text-muted)]">Time limit</span>
            <span className="text-sm text-[var(--color-text)] tabular-nums">
              {minutes} {minutes === 1 ? 'minute' : 'minutes'}
            </span>
          </div>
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
              onClick={() => setTestStarted(true)}
            >
              Start test
            </Button>
          )}
          <p className="text-xs text-[var(--color-text-dim)] text-center">
            The timer starts immediately when you begin.
          </p>
        </div>
      </div>
    );
  }

  // ─── State 6: in progress ───────────────────────────────────
  const totalQuestions = activeTest.questions.length;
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
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--color-text)] shrink-0" />
          <p className="text-sm font-medium text-[var(--color-text)] truncate">
            {activeTest.title}
          </p>
        </div>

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
      </header>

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
              {activeTest.questions.map((q, idx) => {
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
            {/* Mobile progress */}
            <div className="lg:hidden flex items-center justify-between text-xs text-[var(--color-text-dim)] tabular-nums">
              <span>
                Question {currentQuestionIndex + 1} of {totalQuestions}
              </span>
              <span>{answeredCount} answered</span>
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
              <h1 className="text-xl md:text-2xl font-semibold text-[var(--color-text)] tracking-tight leading-snug">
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
                          className={`block text-sm leading-relaxed ${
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
          const isAdmin = store.currentUser?.role === 'admin';
          if (!isAdmin) {
            setTestStarted(false);
            setCurrentQuestionIndex(0);
          } else {
            store.setActiveTest(null);
          }
        }}
        title={
          store.currentUser?.role === 'admin' ? 'End test for everyone?' : 'Exit test?'
        }
        description={
          store.currentUser?.role === 'admin'
            ? 'This will deactivate the test for all students in your school.'
            : 'Your answers won\u2019t be submitted. You can resume from the start screen.'
        }
        confirmText={store.currentUser?.role === 'admin' ? 'End test' : 'Exit'}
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

          <span className="lg:hidden text-xs text-[var(--color-text-dim)] tabular-nums">
            {currentQuestionIndex + 1} / {totalQuestions}
          </span>

          {isLast ? (
            <Button onClick={handleFinishTest}>Submit</Button>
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
