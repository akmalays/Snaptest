import React, { useState, useEffect } from 'react';
import { Card, Button, Badge } from '../components/ui';
import { useStore } from '../hooks/useStore';
import { 
  FileText, 
  Clock, 
  PlayCircle, 
  Trophy, 
  CheckCircle2, 
  ArrowRight,
  Search,
  ChevronLeft,
  MessageSquare,
  AlertCircle,
  Hourglass,
  X,
  Building2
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
  const [availableQuizzes, setAvailableQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [currentUser]);

  // Auto-refresh when admin updates or deletes an attempt
  useEffect(() => {
    if (!currentUser?.id) return;

    const channel = supabase
      .channel(`student-attempts-${currentUser.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'attempts', filter: `student_id=eq.${currentUser.id}` },
        () => { fetchData(); }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [currentUser?.id]);

  const fetchData = async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      // Fetch user's attempts
      const { data: attemptsData } = await supabase
        .from('attempts')
        .select(`
          *,
          quiz:quizzes(title, questions(*))
        `)
        .eq('student_id', currentUser.id)
        .order('completed_at', { ascending: false });

      // Fetch active quizzes for the student's school
      const { data: quizzesData } = await supabase
        .from('quizzes')
        .select('*, questions(*)')
        .eq('is_active', true)
        .eq('school_id', currentUser.schoolId)
        .order('created_at', { ascending: false });

      setRealAttempts((attemptsData || []).map(a => ({
        ...a,
        quizTitle: a.quiz?.title,
        completedAt: new Date(a.completed_at).getTime(),
        totalQuestions: a.total_questions,
        userId: a.student_id
      })));
      setAvailableQuizzes(quizzesData || []);
    } catch (err) {
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (takingQuiz) {
    return <TakeQuiz quiz={takingQuiz} store={store} onComplete={() => {
      setTakingQuiz(null);
      fetchData();
    }} onCancel={() => setTakingQuiz(null)} />;
  }

  if (viewingResult) {
    return (
      <div className="max-w-4xl mx-auto space-y-10 py-6 md:py-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/10 pb-6">
          <div className="flex items-center gap-4 min-w-0">
            <button 
              onClick={() => setViewingResult(null)}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/40 hover:text-white transition-all shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-lg md:text-2xl font-bold text-white tracking-tight truncate">{viewingResult.quizTitle}</h2>
              <div className="flex items-center gap-3 mt-1">
                <Badge variant={viewingResult.status === 'graded' ? 'emerald' : 'secondary'}>
                  {viewingResult.status === 'graded' ? 'Verification Complete' : 'Evaluation Pending'}
                </Badge>
                <span className="text-[10px] text-white/20 font-bold uppercase tracking-widest">
                  {new Date(viewingResult.completedAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 sm:flex-col sm:items-end pl-14 sm:pl-0">
            <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest">Final Score</p>
            <p className="text-3xl md:text-4xl font-black text-[var(--color-accent-blue)]">{Math.round(viewingResult.score)}%</p>
          </div>
        </div>
        
        <div className="grid grid-cols-1 gap-6">
          {viewingResult.quiz?.questions.map((q, idx) => {
            const studentAnswer = (viewingResult.answers as any)?.[q.id];
            const hasResponse = studentAnswer !== undefined && studentAnswer !== null && studentAnswer !== '';
            const feedback = viewingResult.essay_feedback?.find(f => f.question_id === q.id);
            const isEssay = q.type === 'essay';
            const isMCQ = q.type === 'multiple-choice';
            
            let displayAnswer = studentAnswer;
            if (isMCQ && typeof studentAnswer === 'number') {
              displayAnswer = q.options?.[studentAnswer] || `Option ${String.fromCharCode(65 + studentAnswer)}`;
            }

            const isCorrect = isMCQ && hasResponse && studentAnswer === q.correct_answer_index;

            return (
              <Card key={q.id} className="p-8 border-white/5 bg-white/[0.01] relative overflow-hidden group">
                <div className={`absolute top-0 left-0 w-1 h-full transition-colors ${
                  isMCQ && viewingResult.status === 'graded' 
                    ? (isCorrect ? 'bg-emerald-500/40' : 'bg-red-500/40') 
                    : 'bg-[var(--color-accent-blue)]/20'
                }`} />
                <div className="flex gap-6">
                  <span className="text-sm font-mono text-white/10 mt-1">{String(idx + 1).padStart(2, '0')}</span>
                  <div className="flex-1 space-y-6">
                    <div className="flex flex-col gap-4">
                      <div className="flex justify-between items-start gap-4">
                        <p className="text-lg font-bold text-white leading-relaxed">{q.text}</p>
                        {isMCQ && viewingResult.status === 'graded' && (
                          <div className={`flex-shrink-0 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border ${
                            isCorrect ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-400'
                          }`}>
                            {isCorrect ? 'Correct' : 'Wrong'}
                          </div>
                        )}
                      </div>
                      {q.imageUrl && (
                        <div className="w-full max-h-64 rounded-2xl overflow-hidden border border-white/10 bg-white/5">
                          <img src={q.imageUrl} alt="Question" className="w-full h-full object-contain" />
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <p className="text-[14px] font-bold text-white/20 ">Your Response</p>
                      <div className={`p-5 rounded-2xl border ${
                        isMCQ && viewingResult.status === 'graded' 
                          ? (isCorrect ? 'bg-emerald-500/5 border-emerald-500/10' : 'bg-red-500/5 border-red-500/10')
                          : 'bg-white/[0.02] border-white/5'
                      } ${isEssay ? 'italic' : ''}`}>
                        <p className={`${hasResponse ? 'text-white' : 'text-white/20 italic'}`}>
                          {hasResponse ? displayAnswer : 'No response provided.'}
                        </p>
                        {isMCQ && hasResponse && q.optionImages?.[studentAnswer] && (
                          <div className="mt-3 w-48 h-32 rounded-lg overflow-hidden border border-white/5">
                            <img src={q.optionImages[studentAnswer]} alt="Your selected option" className="w-full h-full object-cover" />
                          </div>
                        )}
                      </div>
                    </div>

                    {isMCQ && !isCorrect && viewingResult.status === 'graded' && (
                      <div className="pt-6 border-t border-white/5 animate-in slide-in-from-top-2 duration-500">
                        <div className="flex items-start gap-4 p-5 rounded-2xl bg-emerald-500/5 border border-emerald-500/20">
                          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                          </div>
                          <div className="flex-1">
                            <p className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest mb-1">Correct Solution</p>
                            <p className="text-sm text-white/80 font-medium leading-relaxed">
                              {q.options?.[q.correct_answer_index] || 'N/A'}
                            </p>
                            {q.optionImages?.[q.correct_answer_index] && (
                              <div className="mt-3 w-48 h-32 rounded-lg overflow-hidden border border-emerald-500/20">
                                <img src={q.optionImages[q.correct_answer_index]} alt="Correct option" className="w-full h-full object-cover" />
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {isEssay && feedback && (
                      <div className="pt-6 border-t border-white/5 animate-in slide-in-from-top-2 duration-500">
                        <div className="flex items-start gap-4 p-5 rounded-2xl bg-[var(--color-accent-blue)]/5 border border-[var(--color-accent-blue)]/20">
                          <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-blue)]/10 flex items-center justify-center border border-[var(--color-accent-blue)]/20">
                            <MessageSquare className="w-5 h-5 text-[var(--color-accent-blue)]" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center justify-between mb-1">
                              <p className="text-[10px] font-bold text-[var(--color-accent-blue)] uppercase tracking-widest">Admin Feedback</p>
                              <p className="text-xs font-bold text-white">{feedback.score} pts</p>
                            </div>
                            <p className="text-sm text-white/80 leading-relaxed">
                              {feedback.note || "Great effort! No specific notes provided."}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  const userAttempts = realAttempts;

  // Compute personal stats from attempts
  const avgScore = userAttempts.length > 0
    ? Math.round(userAttempts.reduce((acc, a) => acc + a.score, 0) / userAttempts.length)
    : 0;
  const bestScore = userAttempts.length > 0
    ? Math.max(...userAttempts.map(a => a.score))
    : 0;
  const lastScore = userAttempts.length > 0 ? userAttempts[0].score : null;
  const gradedCount = userAttempts.filter(a => a.status === 'graded').length;

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-8 border-b border-white/5 pb-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold text-white tracking-tight leading-none">My Dashboard</h1>
          <p className="text-sm text-[var(--color-text-secondary)] font-medium">Track your tests and review your learning progress.</p>
        </div>
        <div className="flex items-center gap-4 bg-white/[0.02] border border-white/5 p-4 rounded-2xl">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
            <Building2 className="w-5 h-5 text-emerald-500" />
          </div>
          <div className="text-right">
            <p className="text-sm font-bold text-white leading-tight">{currentUser?.schoolName || 'Default School'}</p>
            <p className="text-[10px] font-bold text-[var(--color-text-dim)] uppercase tracking-widest">{currentUser?.role || 'Student'}</p>
          </div>
        </div>
      </div>

      {/* Personal Learning Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Average Score', value: userAttempts.length > 0 ? `${Math.round(avgScore)}%` : '—', icon: Trophy, color: 'emerald', sub: 'all tests' },
          { label: 'Best Score', value: userAttempts.length > 0 ? `${Math.round(bestScore)}%` : '—', icon: PlayCircle, color: 'blue', sub: 'highest achievement' },
          { label: 'Completed Tests', value: userAttempts.length, icon: FileText, color: 'indigo', sub: 'tests finished' },
          { label: 'Last Score', value: lastScore !== null ? `${Math.round(lastScore)}%` : '—', icon: Clock, color: 'amber', sub: userAttempts.length > 0 ? new Date(userAttempts[0].completedAt).toLocaleDateString('en-US') : 'none yet' },
        ].map(({ label, value, icon: Icon, color, sub }) => (
          <div key={label} className={`p-5 rounded-2xl border bg-white/[0.02] hover:bg-white/[0.04] transition-all
            ${color === 'blue' ? 'border-[var(--color-accent-blue)]/20' : ''}
            ${color === 'emerald' ? 'border-emerald-500/20' : ''}
            ${color === 'indigo' ? 'border-indigo-500/20' : ''}
            ${color === 'amber' ? 'border-amber-500/20' : ''}
          `}>
            {loading ? (
              <div className="space-y-3 animate-pulse">
                <div className="w-8 h-8 rounded-lg bg-white/5" />
                <div className="h-7 w-12 bg-white/5 rounded" />
                <div className="h-3 w-20 bg-white/5 rounded" />
              </div>
            ) : (
              <>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-4 border
                  ${color === 'blue' ? 'bg-[var(--color-accent-blue)]/10 text-[var(--color-accent-blue)] border-[var(--color-accent-blue)]/20' : ''}
                  ${color === 'emerald' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : ''}
                  ${color === 'indigo' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' : ''}
                  ${color === 'amber' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' : ''}
                `}>
                  <Icon className="w-4 h-4" />
                </div>
                <p className="text-2xl font-extrabold text-white tracking-tight leading-none mb-1">{value}</p>
                <p className="text-xs font-semibold text-white/70">{label}</p>
                <p className="text-[10px] text-[var(--color-text-dim)] mt-0.5">{sub}</p>
              </>
            )}
          </div>
        ))}
      </div>

      {/* Riwayat Ujian — full width */}
      <div className="space-y-5">
        <div className="flex items-center justify-between border-b border-white/5 pb-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-3">
            <div className="w-1.5 h-6 bg-[var(--color-accent-blue)] rounded-full" />
            Test History
          </h2>
          <Badge>{userAttempts.length}</Badge>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => <div key={i} className="h-24 rounded-2xl bg-white/[0.02] border border-white/5 animate-pulse" />)}
          </div>
        ) : userAttempts.length === 0 ? (
          <div className="py-24 text-center border border-dashed border-white/5 rounded-2xl space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mx-auto">
              <FileText className="w-8 h-8 text-white/10" />
            </div>
            <p className="text-sm font-bold text-white/30">No test history yet</p>
            <p className="text-xs text-white/20">Take tests activated by your teacher from the <strong className="text-white/30">Start Test</strong> menu</p>
          </div>
        ) : (
          <div className="space-y-3">
            {userAttempts.map(attempt => (
              <div
                key={attempt.id}
                className="p-4 md:p-5 glass-card glass-card-hover border-white/5 cursor-pointer group flex items-center gap-3"
                onClick={() => setViewingResult(attempt)}
              >
                {/* Icon */}
                <div className={`w-10 h-10 md:w-11 md:h-11 rounded-xl flex items-center justify-center border shrink-0 transition-colors ${
                  attempt.status === 'graded'
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                    : 'bg-white/5 border-white/10 text-white/20'
                }`}>
                  {attempt.status === 'graded' ? <Trophy className="w-5 h-5" /> : <Hourglass className="w-5 h-5" />}
                </div>

                {/* Title + Meta */}
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-white text-sm md:text-base group-hover:text-[var(--color-accent-blue)] transition-colors truncate">{attempt.quizTitle}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <p className="text-[10px] font-mono text-white/30 uppercase tracking-widest shrink-0">
                      {new Date(attempt.completedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                    <Badge variant={attempt.status === 'graded' ? 'emerald' : 'secondary'} className="h-5 text-[9px] shrink-0">
                      {attempt.status === 'graded' ? 'Graded' : 'Pending Review'}
                    </Badge>
                  </div>
                </div>

                {/* Score + Arrow */}
                <div className="flex items-center gap-2 shrink-0">
                  <p className="text-2xl md:text-3xl font-black text-white">
                    {Math.round(attempt.score)}<span className="text-xs text-white/20">%</span>
                  </p>
                  <ArrowRight className="w-3.5 h-3.5 text-white/20 group-hover:text-white/50 transition-colors" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function TakeQuiz({ quiz, store, onComplete, onCancel }: { quiz: Quiz, store: ReturnType<typeof useStore>, onComplete: (attempt: QuizAttempt) => void, onCancel: () => void }) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [timeLeft, setTimeLeft] = useState(quiz.durationSeconds);
  const [isTimeUp, setIsTimeUp] = useState(false);

  useEffect(() => {
    if (timeLeft <= 0) {
      setIsTimeUp(true);
      return;
    }
    const timer = setInterval(() => {
      setTimeLeft(prev => prev - 1);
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
    setAnswers(prev => ({ ...prev, [questionId]: optionIndex }));
  };

  const handleSubmit = async () => {
    let score = 0;
    quiz.questions.forEach(q => {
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
      completedAt: Date.now()
    };

    await store.saveAttempt(attempt);
    onComplete(attempt);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="max-w-3xl mx-auto space-y-10 py-10 animate-in fade-in duration-500">
      <div className="sticky top-[80px] z-20 glass-card bg-[var(--color-bg-deep)]/90 backdrop-blur-xl px-8 py-5 border-[var(--color-border)] flex items-center justify-between shadow-2xl">
        <div>
          <h2 className="text-xl font-bold text-white">{quiz.title}</h2>
          <p className="text-[10px] font-bold text-[var(--color-text-dim)] uppercase tracking-widest mt-0.5">Active Session</p>
        </div>
        <div className={`font-mono text-3xl font-black ${timeLeft < 60 ? 'text-red-500 animate-pulse' : 'text-[var(--color-accent-blue)]'}`}>
          {formatTime(timeLeft)}
        </div>
      </div>

      <div className="space-y-6">
        {quiz.questions.map((q, idx) => (
          <div key={q.id} className="p-8 glass-card border-white/5 space-y-8">
            <h3 className="text-lg font-bold text-white leading-relaxed">
              <span className="font-mono text-[var(--color-accent-blue)]/50 mr-4 text-sm">{String(idx + 1).padStart(2, '0')}</span> 
              {q.text}
            </h3>
            <div className="space-y-3">
              {q.options.map((opt, oIdx) => (
                <button
                  key={oIdx}
                  disabled={isTimeUp}
                  onClick={() => handleSelect(q.id, oIdx)}
                  className={`group w-full text-left px-6 py-4 rounded-xl transition-all text-sm flex items-center justify-between border ${
                    answers[q.id] === oIdx 
                      ? 'border-[var(--color-accent-blue)] bg-[var(--color-accent-blue)]/10 text-white shadow-[0_0_20px_rgba(59,130,246,0.1)]'
                      : 'border-white/5 bg-white/[0.02] hover:border-white/10 text-[var(--color-text-secondary)]'
                  } ${isTimeUp ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <span className="font-medium">{opt}</span>
                  <div className={`w-2.5 h-2.5 rounded-full transition-all ${answers[q.id] === oIdx ? 'bg-[var(--color-accent-blue)] scale-125 shadow-[0_0_10px_rgba(59,130,246,0.5)]' : 'bg-white/10'}`} />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-between items-center pt-10 border-t border-white/5">
        <Button variant="secondary" onClick={onCancel} disabled={isTimeUp}>Abandon Session</Button>
        <Button onClick={handleSubmit} size="lg" disabled={isTimeUp}>Submit for Verification</Button>
      </div>
    </div>
  );
}
