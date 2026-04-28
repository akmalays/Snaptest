import React, { useState, useEffect } from 'react';
import { Card, Button, Badge } from '../components/ui';
import { useStore } from '../hooks/useStore';
import { FileText, Clock, PlayCircle, Award, CheckCircle2, ArrowRight } from 'lucide-react';
import { Quiz, QuizAttempt } from '../types';

export function UserDashboard({ store }: { store: ReturnType<typeof useStore> }) {
  const [takingQuiz, setTakingQuiz] = useState<Quiz | null>(null);
  const [viewingResult, setViewingResult] = useState<QuizAttempt | null>(null);

  if (takingQuiz) {
    return <TakeQuiz quiz={takingQuiz} store={store} onComplete={(attempt) => {
      setTakingQuiz(null);
      setViewingResult(attempt);
    }} onCancel={() => setTakingQuiz(null)} />;
  }

  if (viewingResult) {
    return (
      <div className="max-w-3xl mx-auto space-y-10 py-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-6">
          <div>
            <h2 className="text-2xl font-bold text-white">Assessment Summary</h2>
            <p className="text-[var(--color-text-secondary)] text-sm">Detailed performance breakdown.</p>
          </div>
          <Button onClick={() => setViewingResult(null)} variant="secondary" size="sm">Back to Archive</Button>
        </div>
        
        <Card variant="feature" className="text-center space-y-8 py-16 border-white/5 bg-white/[0.02]">
          <div className="flex justify-center">
            <div className="w-20 h-20 bg-[var(--color-accent-blue)]/10 rounded-2xl flex items-center justify-center border border-[var(--color-accent-blue)]/20 shadow-[0_0_30px_rgba(59,130,246,0.1)]">
              <Award className="w-10 h-10 text-[var(--color-accent-blue)]" />
            </div>
          </div>
          <div>
            <h3 className="text-3xl font-bold text-white mb-2">{viewingResult.quizTitle}</h3>
            <p className="text-xs font-bold text-[var(--color-text-dim)] uppercase tracking-[0.2em]">Final Certification // {new Date(viewingResult.completedAt).toLocaleDateString()}</p>
          </div>
          <div className="py-8 relative">
            <div className="absolute inset-0 bg-[var(--color-accent-blue)]/5 blur-3xl -z-10 rounded-full" />
            <span className="text-8xl font-black text-white tracking-tighter">
              {Math.round((viewingResult.score / viewingResult.totalQuestions) * 100)}<span className="text-4xl text-[var(--color-accent-blue)]">%</span>
            </span>
            <p className="text-lg font-medium text-[var(--color-text-secondary)] mt-4">
              {viewingResult.score} of {viewingResult.totalQuestions} precisely verified.
            </p>
          </div>
          <div className="pt-8 border-t border-white/5 max-w-sm mx-auto">
            <p className="text-sm text-[var(--color-text-dim)] italic leading-relaxed">
              "Your commitment to accuracy reflects the standards of this system."
            </p>
          </div>
        </Card>
      </div>
    );
  }

  const userAttempts = store.attempts.filter(a => a.userId === store.currentUser?.id);

  return (
    <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        
        {/* Available Quizzes */}
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-3">
              Pending Evaluations
            </h2>
            <Badge>{store.quizzes.length}</Badge>
          </div>
          <div className="space-y-4">
            {store.quizzes.length === 0 ? (
              <div className="py-20 text-center border border-dashed border-[var(--color-border)] rounded-xl">
                <p className="text-xs text-[var(--color-text-dim)] uppercase tracking-widest font-bold">Archive Empty</p>
              </div>
            ) : (
              store.quizzes.map(quiz => {
                const hasTaken = userAttempts.some(a => a.quizId === quiz.id);
                return (
                  <div key={quiz.id} className="group p-6 glass-card glass-card-hover border-white/5">
                    <div className="flex justify-between items-start">
                      <div className="space-y-4">
                        <h3 className="font-bold text-white group-hover:text-[var(--color-accent-blue)] transition-colors">{quiz.title}</h3>
                        <div className="flex items-center gap-6 text-[10px] font-mono text-[var(--color-text-dim)] uppercase tracking-wider">
                          <span className="flex items-center gap-1.5"><FileText className="w-3 h-3" /> {quiz.questions.length} QS</span>
                          <span className="flex items-center gap-1.5"><Clock className="w-3 h-3" /> {quiz.durationSeconds / 60} MIN</span>
                        </div>
                      </div>
                      {!hasTaken ? (
                        <Button onClick={() => setTakingQuiz(quiz)} size="sm">Engage</Button>
                      ) : (
                        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-emerald-500 bg-emerald-500/10 px-3 py-1.5 rounded-full border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3" /> Finalized
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Previous Results */}
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-4">
            <h2 className="text-lg font-bold text-white">Certification History</h2>
            <Badge>{userAttempts.length}</Badge>
          </div>
          <div className="space-y-4">
            {userAttempts.length === 0 ? (
              <div className="py-20 text-center border border-dashed border-[var(--color-border)] rounded-xl">
                <p className="text-xs text-[var(--color-text-dim)] uppercase tracking-widest font-bold">No Records</p>
              </div>
            ) : (
              userAttempts.sort((a,b) => b.completedAt - a.completedAt).map(attempt => (
                <div 
                  key={attempt.id} 
                  className="p-6 glass-card glass-card-hover border-white/5 cursor-pointer group" 
                  onClick={() => setViewingResult(attempt)}
                >
                  <div className="flex justify-between items-center">
                    <div>
                      <h3 className="font-bold text-white group-hover:text-[var(--color-accent-blue)] transition-colors">{attempt.quizTitle}</h3>
                      <p className="text-[10px] font-mono text-[var(--color-text-dim)] mt-2 uppercase tracking-widest">{new Date(attempt.completedAt).toLocaleDateString()}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-black text-[var(--color-accent-blue)]">
                        {attempt.score} <span className="text-xs font-mono text-[var(--color-text-dim)]">/ {attempt.totalQuestions}</span>
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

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

  const handleSubmit = () => {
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

    store.saveAttempt(attempt);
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
