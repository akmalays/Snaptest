import React, { useState, useEffect, useRef } from 'react';
import { Button, Badge } from '../components/ui';
import { useStore } from '../hooks/useStore';
import {
  FileText,
  Trophy,
  CheckCircle2,
  ArrowRight,
  ChevronLeft,
  MessageSquare,
  Hourglass,
} from 'lucide-react';
import { Quiz, QuizAttempt } from '../types';
import { supabase } from '../lib/supabase';

interface DetailedAttempt extends QuizAttempt {
  status: 'pending' | 'graded';
  essay_feedback?: { question_id: string; score: number; note: string }[];
  quiz?: {
    questions: any[];
  };
}

export function UserDashboard({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser } = store;
  const [takingQuiz, setTakingQuiz] = useState<Quiz | null>(null);
  const [viewingResult, setViewingResult] = useState<DetailedAttempt | null>(null);
  const [realAttempts, setRealAttempts] = useState<DetailedAttempt[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser?.id) return;

    const channel = supabase
      .channel(`student-attempts-${currentUser.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'attempts',
          filter: `student_id=eq.${currentUser.id}`,
        },
        () => {
          fetchData();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUser?.id]);

  const fetchData = async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const { data: attemptsData } = await supabase
        .from('attempts')
        .select(
          `*,
          quiz:quizzes(title, questions(*))`,
        )
        .eq('student_id', currentUser.id)
        .order('completed_at', { ascending: false });

      setRealAttempts(
        (attemptsData || []).map((a) => ({
          ...a,
          quizTitle: a.quiz?.title,
          completedAt: new Date(a.completed_at).getTime(),
          totalQuestions: a.total_questions,
          userId: a.student_id,
        })),
      );
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (takingQuiz) {
    return (
      <TakeQuiz
        quiz={takingQuiz}
        store={store}
        onComplete={() => {
          setTakingQuiz(null);
          fetchData();
        }}
        onCancel={() => setTakingQuiz(null)}
      />
    );
  }

  if (viewingResult) {
    return <AttemptReview attempt={viewingResult} onBack={() => setViewingResult(null)} />;
  }

  const userAttempts = realAttempts;
  const avgScore =
    userAttempts.length > 0
      ? Math.round(userAttempts.reduce((acc, a) => acc + a.score, 0) / userAttempts.length)
      : 0;
  const bestScore = userAttempts.length > 0 ? Math.max(...userAttempts.map((a) => a.score)) : 0;
  const lastScore = userAttempts.length > 0 ? userAttempts[0].score : null;

  return (
    <div className="space-y-10 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text)] tracking-tight">
            Hi, {currentUser?.name?.split(' ')[0]}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            Track your tests and review results.
          </p>
        </div>
        <p className="text-xs text-[var(--color-text-dim)]">
          {currentUser?.organizationName}
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[var(--color-border)] border border-[var(--color-border)] rounded-lg overflow-hidden">
        <Stat
          label="Average"
          value={userAttempts.length > 0 ? `${Math.round(avgScore)}%` : '—'}
          sub="all tests"
          loading={loading}
        />
        <Stat
          label="Best"
          value={userAttempts.length > 0 ? `${Math.round(bestScore)}%` : '—'}
          sub="highest"
          loading={loading}
        />
        <Stat label="Completed" value={userAttempts.length} sub="tests" loading={loading} />
        <Stat
          label="Last"
          value={lastScore !== null ? `${Math.round(lastScore)}%` : '—'}
          sub={
            userAttempts.length > 0
              ? new Date(userAttempts[0].completedAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                })
              : 'none'
          }
          loading={loading}
        />
      </div>

      {/* History */}
      <section>
        <div className="section-heading">
          <h2>Test history</h2>
          <span className="text-xs text-[var(--color-text-dim)]">{userAttempts.length}</span>
        </div>

        {loading ? (
          <div className="space-y-px">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 bg-[var(--color-surface-1)] animate-pulse rounded-md mb-px"
              />
            ))}
          </div>
        ) : userAttempts.length === 0 ? (
          <div className="surface p-12 text-center">
            <FileText className="w-5 h-5 text-[var(--color-text-subtle)] mx-auto mb-3" />
            <p className="text-sm text-[var(--color-text-muted)] mb-1">No tests yet</p>
            <p className="text-xs text-[var(--color-text-dim)]">
              Take tests from the Active test menu when your teacher activates one.
            </p>
          </div>
        ) : (
          <div className="surface flat overflow-hidden">
            {userAttempts.map((attempt) => (
              <button
                key={attempt.id}
                onClick={() => setViewingResult(attempt)}
                className="w-full row text-left hover:bg-[var(--color-surface-2)] transition-colors"
              >
                <div className="w-7 h-7 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] flex items-center justify-center shrink-0">
                  {attempt.status === 'graded' ? (
                    <Trophy className="w-3.5 h-3.5 text-[var(--color-success)]" />
                  ) : (
                    <Hourglass className="w-3.5 h-3.5 text-[var(--color-text-dim)]" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[var(--color-text)] truncate">
                    {attempt.quizTitle}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <p className="text-xs text-[var(--color-text-dim)]">
                      {new Date(attempt.completedAt).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </p>
                    <Badge
                      variant={attempt.status === 'graded' ? 'success' : 'muted'}
                      className="h-5"
                    >
                      {attempt.status === 'graded' ? 'Graded' : 'Pending'}
                    </Badge>
                  </div>
                </div>
                <span className="text-base font-semibold tabular-nums text-[var(--color-text)]">
                  {Math.round(attempt.score)}
                  <span className="text-xs text-[var(--color-text-dim)]">%</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--color-text-dim)]" />
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  sub,
  loading,
}: {
  label: string;
  value: string | number;
  sub: string;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <div className="bg-[var(--color-bg)] p-5 space-y-2">
        <div className="h-3 w-16 bg-[var(--color-surface-2)] rounded animate-pulse" />
        <div className="h-7 w-14 bg-[var(--color-surface-2)] rounded animate-pulse" />
        <div className="h-3 w-20 bg-[var(--color-surface-2)] rounded animate-pulse" />
      </div>
    );
  }
  return (
    <div className="bg-[var(--color-bg)] p-5">
      <p className="text-xs text-[var(--color-text-muted)] mb-1.5">{label}</p>
      <p className="text-2xl font-semibold text-[var(--color-text)] tracking-tight tabular-nums leading-none">
        {value}
      </p>
      <p className="text-xs text-[var(--color-text-dim)] mt-1.5">{sub}</p>
    </div>
  );
}

function AttemptReview({
  attempt,
  onBack,
}: {
  attempt: DetailedAttempt;
  onBack: () => void;
}) {
  return (
    <div className="max-w-3xl space-y-8 fade-in">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
        Back to history
      </button>

      <div className="flex items-end justify-between border-b border-[var(--color-border)] pb-6">
        <div>
          <h2 className="text-lg font-semibold text-[var(--color-text)] tracking-tight">
            {attempt.quizTitle}
          </h2>
          <div className="flex items-center gap-2 mt-1.5">
            <Badge variant={attempt.status === 'graded' ? 'success' : 'muted'}>
              {attempt.status === 'graded' ? 'Graded' : 'Pending review'}
            </Badge>
            <span className="text-xs text-[var(--color-text-dim)]">
              {new Date(attempt.completedAt).toLocaleDateString()}
            </span>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-[var(--color-text-dim)] mb-0.5">Final score</p>
          <p className="text-3xl font-semibold tabular-nums text-[var(--color-text)] tracking-tight">
            {Math.round(attempt.score)}
            <span className="text-base text-[var(--color-text-dim)]">%</span>
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {attempt.quiz?.questions.map((q, idx) => {
          const studentAnswer = (attempt.answers as any)?.[q.id];
          const hasResponse =
            studentAnswer !== undefined && studentAnswer !== null && studentAnswer !== '';
          const feedback = attempt.essay_feedback?.find((f) => f.question_id === q.id);
          const isEssay = q.type === 'essay';
          const isMCQ = q.type === 'multiple-choice';

          let displayAnswer = studentAnswer;
          if (isMCQ && typeof studentAnswer === 'number') {
            displayAnswer =
              q.options?.[studentAnswer] || `Option ${String.fromCharCode(65 + studentAnswer)}`;
          }

          const isCorrect = isMCQ && hasResponse && studentAnswer === q.correct_answer_index;

          return (
            <div key={q.id} className="surface p-6 space-y-4">
              <div className="flex items-start gap-3">
                <span className="text-xs font-mono text-[var(--color-text-dim)] mt-0.5">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="flex-1 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-[var(--color-text)] leading-relaxed">
                      {q.text}
                    </p>
                    {isMCQ && attempt.status === 'graded' && (
                      <Badge variant={isCorrect ? 'success' : 'danger'}>
                        {isCorrect ? 'Correct' : 'Wrong'}
                      </Badge>
                    )}
                  </div>

                  {q.imageUrl && (
                    <div className="rounded-md overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface-2)] max-h-64">
                      <img
                        src={q.imageUrl}
                        alt="Question"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}

                  <div>
                    <p className="text-xs text-[var(--color-text-dim)] mb-1.5">Your answer</p>
                    <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]/50 p-3">
                      <p
                        className={`text-sm ${
                          hasResponse ? 'text-[var(--color-text)]' : 'text-[var(--color-text-dim)] italic'
                        } ${isEssay ? 'leading-relaxed' : ''}`}
                      >
                        {hasResponse ? displayAnswer : 'No response'}
                      </p>
                    </div>
                  </div>

                  {isMCQ && !isCorrect && attempt.status === 'graded' && (
                    <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]/50 p-3">
                      <p className="text-xs text-[var(--color-success)] mb-1.5 inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-3 h-3" />
                        Correct answer
                      </p>
                      <p className="text-sm text-[var(--color-text)]">
                        {q.options?.[q.correct_answer_index] || '—'}
                      </p>
                    </div>
                  )}

                  {isEssay && feedback && (
                    <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]/50 p-3">
                      <div className="flex items-center justify-between mb-1.5">
                        <p className="text-xs text-[var(--color-text-muted)] inline-flex items-center gap-1.5">
                          <MessageSquare className="w-3 h-3" />
                          Teacher feedback
                        </p>
                        <p className="text-xs font-medium text-[var(--color-text)]">
                          {feedback.score} pts
                        </p>
                      </div>
                      <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
                        {feedback.note || 'No notes provided.'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TakeQuiz({
  quiz,
  store,
  onComplete,
  onCancel,
}: {
  quiz: Quiz;
  store: ReturnType<typeof useStore>;
  onComplete: (attempt: QuizAttempt) => void;
  onCancel: () => void;
}) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [timeLeft, setTimeLeft] = useState(quiz.durationSeconds);
  const [isTimeUp, setIsTimeUp] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (timeLeft <= 0) {
      setIsTimeUp(true);
      return;
    }
    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  useEffect(() => {
    if (isTimeUp) {
      handleSubmit();
    }
  }, [isTimeUp]);

  const handleSelect = (questionId: string, optionIndex: number) => {
    if (isTimeUp) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  const handleSubmit = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    let score = 0;
    quiz.questions.forEach((q) => {
      if (answers[q.id] === q.correctAnswerIndex) {
        score += 1;
      }
    });

    const attempt: QuizAttempt = {
      id: `attempt_${Date.now()}`,
      quizId: quiz.id,
      quizTitle: quiz.title,
      userId: store.currentUser!.id,
      userName: store.currentUser!.name,
      answers,
      score,
      totalQuestions: quiz.questions.length,
      completedAt: Date.now(),
    };

    try {
      await store.saveAttempt(attempt);
      onComplete(attempt);
    } catch (err) {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="max-w-3xl space-y-8 py-6 fade-in">
      <div className="sticky top-[60px] z-20 bg-[var(--color-bg)] border border-[var(--color-border)] rounded-md px-5 py-3 flex items-center justify-between">
        <div className="min-w-0">
          <p className="text-xs text-[var(--color-text-dim)]">In progress</p>
          <h2 className="text-sm font-medium text-[var(--color-text)] truncate">
            {quiz.title}
          </h2>
        </div>
        <div
          className={`font-mono text-xl font-semibold tabular-nums ${
            timeLeft < 60 ? 'text-[var(--color-danger)]' : 'text-[var(--color-text)]'
          }`}
        >
          {formatTime(timeLeft)}
        </div>
      </div>

      <div className="space-y-4">
        {quiz.questions.map((q, idx) => (
          <div key={q.id} className="surface p-6 space-y-4">
            <h3 className="text-sm font-medium text-[var(--color-text)] leading-relaxed">
              <span className="font-mono text-[var(--color-text-dim)] mr-3">
                {String(idx + 1).padStart(2, '0')}
              </span>
              {q.text}
            </h3>
            <div className="space-y-2">
              {q.options.map((opt, oIdx) => {
                const selected = answers[q.id] === oIdx;
                return (
                  <button
                    key={oIdx}
                    disabled={isTimeUp}
                    onClick={() => handleSelect(q.id, oIdx)}
                    className={`w-full text-left px-4 py-3 rounded-md border transition-colors text-sm flex items-center gap-3 ${
                      selected
                        ? 'border-[var(--color-text-muted)] bg-[var(--color-surface-2)] text-[var(--color-text)]'
                        : 'border-[var(--color-border)] bg-[var(--color-surface-1)] text-[var(--color-text-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text)]'
                    } ${isTimeUp ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full border flex items-center justify-center text-[10px] font-medium shrink-0 ${
                        selected
                          ? 'border-[var(--color-text)] bg-[var(--color-text)] text-[var(--color-bg)]'
                          : 'border-[var(--color-border-strong)] text-[var(--color-text-dim)]'
                      }`}
                    >
                      {String.fromCharCode(65 + oIdx)}
                    </span>
                    <span className="flex-1">{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-between items-center pt-6 border-t border-[var(--color-border)]">
        <Button variant="secondary" onClick={onCancel} disabled={isTimeUp || isSubmitting}>
          Cancel
        </Button>
        <Button onClick={handleSubmit} disabled={isTimeUp || isSubmitting}>
          {isSubmitting ? 'Submitting...' : 'Submit'}
        </Button>
      </div>
    </div>
  );
}
