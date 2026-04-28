import React, { useState, useEffect } from 'react';
import { Card, Button } from '../components/ui';
import { useStore } from '../hooks/useStore';
import { FileText, Clock, PlayCircle, Award, CheckCircle2 } from 'lucide-react';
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
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-slate-800">Quiz Results</h2>
          <Button onClick={() => setViewingResult(null)} variant="outline">Back to Dashboard</Button>
        </div>
        
        <Card className="p-8 bg-white text-center space-y-4 shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] border-slate-200">
          <Award className="w-16 h-16 text-blue-500 mx-auto" />
          <h3 className="text-2xl font-bold text-slate-800">{viewingResult.quizTitle}</h3>
          <p className="text-slate-500">Completed on {new Date(viewingResult.completedAt).toLocaleString()}</p>
          <div className="py-6">
            <span className="text-6xl font-black text-blue-600">{Math.round((viewingResult.score / viewingResult.totalQuestions) * 100)}%</span>
            <p className="text-lg font-medium text-slate-700 mt-2">
              You scored {viewingResult.score} out of {viewingResult.totalQuestions}
            </p>
          </div>
        </Card>
      </div>
    );
  }

  const userAttempts = store.attempts.filter(a => a.userId === store.currentUser?.id);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        
        {/* Available Quizzes */}
        <div className="space-y-4">
          <h2 className="text-[16px] font-bold text-slate-800 flex items-center gap-2">
            <PlayCircle className="w-5 h-5 text-blue-600" />
            Available Quizzes
          </h2>
          <div className="space-y-4">
            {store.quizzes.length === 0 ? (
              <Card className="p-6 text-center text-[13px] text-slate-500 shadow-[0_1px_2px_0_rgba(0,0,0,0.05)]">No quizzes available.</Card>
            ) : (
              store.quizzes.map(quiz => {
                const hasTaken = userAttempts.some(a => a.quizId === quiz.id);
                return (
                  <Card key={quiz.id} className="p-5 bg-white shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] border-slate-200">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-semibold text-[15px] text-slate-800">{quiz.title}</h3>
                        <div className="flex items-center gap-4 text-[13px] text-slate-500 mt-2">
                          <span className="flex items-center gap-1"><FileText className="w-4 h-4" /> {quiz.questions.length} questions</span>
                          <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> {quiz.durationSeconds / 60} mins</span>
                        </div>
                      </div>
                      {!hasTaken ? (
                        <Button onClick={() => setTakingQuiz(quiz)} size="sm">Start Quiz</Button>
                      ) : (
                        <span className="flex items-center gap-1 text-[12px] font-medium text-green-700 bg-green-50 px-2.5 py-1 rounded">
                          <CheckCircle2 className="w-4 h-4" /> Completed
                        </span>
                      )}
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        </div>

        {/* Previous Results */}
        <div className="space-y-4">
          <h2 className="text-[16px] font-bold text-slate-800 flex items-center gap-2">
            <Award className="w-5 h-5 text-blue-600" />
            My Results
          </h2>
          <div className="space-y-4">
            {userAttempts.length === 0 ? (
              <Card className="p-6 text-center text-[13px] text-slate-500 shadow-[0_1px_2px_0_rgba(0,0,0,0.05)]">You haven't taken any quizzes yet.</Card>
            ) : (
              userAttempts.sort((a,b) => b.completedAt - a.completedAt).map(attempt => (
                <Card key={attempt.id} className="p-5 bg-white border-slate-200 shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] cursor-pointer hover:border-blue-300 transition-colors" onClick={() => setViewingResult(attempt)}>
                  <div className="flex justify-between items-center">
                    <div>
                      <h3 className="font-semibold text-[15px] text-slate-800">{attempt.quizTitle}</h3>
                      <p className="text-[12px] text-slate-500 mt-1">{new Date(attempt.completedAt).toLocaleDateString()}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-bold text-blue-600">{attempt.score} <span className="text-[13px] font-normal text-slate-500">/ {attempt.totalQuestions}</span></p>
                    </div>
                  </div>
                </Card>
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
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="sticky top-0 z-20 bg-white/80 backdrop-blur-md p-4 rounded-lg border border-slate-200 shadow-sm flex items-center justify-between">
        <h2 className="text-[18px] font-bold text-slate-800 leading-tight">{quiz.title}</h2>
        <div className={`flex items-center gap-2 px-4 py-2 rounded-md font-mono text-[18px] font-bold ${timeLeft < 60 ? 'bg-red-100 text-red-600 animate-pulse' : 'bg-red-100 text-red-600'}`}>
          <Clock className="w-5 h-5 flex-shrink-0" />
          {formatTime(timeLeft)}
        </div>
      </div>

      <div className="space-y-6">
        {quiz.questions.map((q, idx) => (
          <Card key={q.id} className="p-6 bg-white space-y-4 shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] border-slate-200 rounded-lg">
            <h3 className="text-[15px] font-medium text-slate-800"><span className="text-slate-400 font-bold mr-2">{idx + 1}.</span> {q.text}</h3>
            <div className="space-y-2">
              {q.options.map((opt, oIdx) => (
                <button
                  key={oIdx}
                  disabled={isTimeUp}
                  onClick={() => handleSelect(q.id, oIdx)}
                  className={`w-full text-left px-4 py-3 rounded-md border transition-all text-[13px] ${
                    answers[q.id] === oIdx 
                      ? 'border-blue-500 bg-blue-50 text-blue-900 ring-1 ring-blue-500'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700'
                  } ${isTimeUp ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-4 h-4 rounded-full border flex flex-shrink-0 items-center justify-center ${answers[q.id] === oIdx ? 'border-blue-600' : 'border-slate-300'}`}>
                      {answers[q.id] === oIdx && <div className="w-2 h-2 bg-blue-600 rounded-full" />}
                    </div>
                    <span>{opt}</span>
                  </div>
                </button>
              ))}
            </div>
          </Card>
        ))}
      </div>

      <div className="flex justify-between items-center pt-8 pb-12">
        <Button variant="outline" onClick={onCancel} disabled={isTimeUp}>Cancel</Button>
        <Button onClick={handleSubmit} size="lg" disabled={isTimeUp}>Submit Answers</Button>
      </div>
    </div>
  );
}
