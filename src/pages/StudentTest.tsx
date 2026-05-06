import React, { useState, useEffect, useCallback } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { Button, Card, Badge } from '../components/ui';
import { 
  Timer, 
  ChevronLeft, 
  ChevronRight, 
  CheckCircle2, 
  X,
  Play,
  Award,
  Clock,
  Layout,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../lib/supabase';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';

export function StudentTest({ store }: { store: ReturnType<typeof useStore> }) {
  const { activeTest } = store;
  const [testStarted, setTestStarted] = useState(false);
  const [testCompleted, setTestCompleted] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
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
    // If user is Admin, they don't need to check attempt status
    if (store.currentUser?.role === 'admin') {
      setCheckingStatus(false);
      return;
    }

    if (!activeTest || !store.currentUser) {
      if (activeTest && !store.currentUser) {
        // Wait for user to be available
        return;
      }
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
      console.error("Status check failed:", err);
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleFinishTest = useCallback(async () => {
    if (!activeTest || !store.currentUser) return;

    // Calculate MCQ Score
    const mcqs = activeTest.questions.filter(q => q.type === 'multiple-choice');
    const correctMcqs = mcqs.reduce((acc, q) => {
      return acc + (answers[q.id] === q.correctAnswerIndex ? 1 : 0);
    }, 0);

    const hasEssay = activeTest.questions.some(q => q.type === 'essay');
    const initialScore = mcqs.length > 0 ? Math.round((correctMcqs / mcqs.length) * 100) : 0;

    try {
      const { error } = await supabase
        .from('attempts')
        .insert({
          student_id: store.currentUser.id,
          quiz_id: activeTest.id,
          score: initialScore,
          total_questions: activeTest.questions.length,
          correct_answers: correctMcqs,
          answers: answers,
          status: hasEssay ? 'pending' : 'graded',
          completed_at: new Date().toISOString()
        });

      if (error) throw error;

      setTestCompleted(true);
      setTestStarted(false);
      toast({
        type: 'success',
        title: 'Test Submitted',
        description: 'Your responses have been recorded successfully.'
      });
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Submission Failed',
        description: err.message
      });
    }
  }, [activeTest, store.currentUser, answers, toast]);

  // Timer Logic
  useEffect(() => {
    let interval: any;
    if (testStarted && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft(prev => prev - 1);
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

  if (checkingStatus) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4 animate-pulse">
        <div className="w-12 h-12 border-4 border-[var(--color-accent-blue)]/20 border-t-[var(--color-accent-blue)] rounded-full animate-spin" />
        <p className="text-[var(--color-text-secondary)]">Verifying Status...</p>
      </div>
    );
  }

  if (!activeTest) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4 animate-in fade-in zoom-in duration-500">
        <div className="relative mb-8">
          <div className="absolute inset-0 bg-[var(--color-accent-blue)]/20 blur-3xl rounded-full" />
          <div className="relative w-24 h-24 bg-white/5 rounded-full flex items-center justify-center border border-white/10 shadow-2xl">
            <Clock className="w-10 h-10 text-[var(--color-text-dim)]" />
          </div>
        </div>
        <h2 className="text-3xl font-black text-white mb-4 tracking-tight">No Active Assessment</h2>
        <p className="text-[var(--color-text-secondary)] max-w-sm mx-auto leading-relaxed">
          Please contact your administrator to deploy a test. No evaluations are currently active for your school.
        </p>
      </div>
    );
  }

  const currentQuestion = activeTest.questions[currentQuestionIndex];
  const progress = ((currentQuestionIndex + 1) / activeTest.questions.length) * 100;

  if (hasTaken && !testCompleted) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-8 animate-in fade-in zoom-in duration-500">
        <div className="w-24 h-24 bg-amber-500/10 rounded-full flex items-center justify-center border border-amber-500/20 shadow-[0_0_50px_rgba(245,158,11,0.2)]">
          <AlertCircle className="w-12 h-12 text-amber-500" />
        </div>
        <div className="max-w-md">
          <h2 className="text-3xl font-bold text-white mb-4">Assessment Finalized</h2>
          <p className="text-[var(--color-text-secondary)] leading-relaxed">
            You have already submitted your responses for "{activeTest.title}". 
            Multiple attempts are not permitted for this evaluation.
          </p>
          <p className="text-xs text-white/20 mt-6 italic">
            Contact your administrator if you believe this is an error or if you need to retake the test.
          </p>
        </div>
      </div>
    );
  }

  if (testCompleted) {
    const mcqQuestions = activeTest.questions.filter(q => q.type === 'multiple-choice');
    const essayQuestions = activeTest.questions.filter(q => q.type === 'essay');
    const correctCount = mcqQuestions.filter(q => answers[q.id] === q.correctAnswerIndex).length;
    const essaysSubmitted = essayQuestions.filter(q => !!answers[q.id]).length;

    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-8 animate-in fade-in zoom-in duration-500">
        <div className="w-24 h-24 bg-emerald-500/10 rounded-full flex items-center justify-center border border-emerald-500/20 shadow-[0_0_50px_rgba(16,185,129,0.2)]">
          <Award className="w-12 h-12 text-emerald-500" />
        </div>
        <div>
          <h2 className="text-3xl font-bold text-white mb-2">Test Completed!</h2>
          <p className="text-[var(--color-text-secondary)]">You've finished the "{activeTest.title}" assessment.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full max-w-2xl">
          <Card className="p-6 border-white/5 bg-white/[0.02]">
            <p className="text-[10px] uppercase tracking-widest text-[var(--color-text-dim)] mb-1">MCQ Score</p>
            <p className="text-2xl font-bold text-white">
              {mcqQuestions.length > 0 ? Math.round((correctCount / mcqQuestions.length) * 100) : 100}%
            </p>
          </Card>
          <Card className="p-6 border-white/5 bg-white/[0.02]">
            <p className="text-xs font-semibold text-[var(--color-text-dim)] mb-1">Correct MCQs</p>
            <p className="text-2xl font-bold text-emerald-400">{correctCount} / {mcqQuestions.length}</p>
          </Card>
          <Card className="p-6 border-white/5 bg-white/[0.02]">
            <p className="text-xs font-semibold text-[var(--color-text-dim)] mb-1">Essays Sent</p>
            <p className="text-2xl font-bold text-blue-400">{essaysSubmitted} / {essayQuestions.length}</p>
          </Card>
        </div>
        {essayQuestions.length > 0 && (
          <p className="text-xs text-amber-400/80 italic">Note: Essay responses have been saved and are pending manual review.</p>
        )}
        <Button onClick={() => store.setActiveTest(null)} variant="secondary">
          Back to Dashboard
        </Button>
      </div>
    );
  }

  if (!testStarted) {
    return (
      <div className="max-w-2xl mx-auto space-y-8 py-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 bg-[var(--color-accent-blue)]/10 rounded-2xl flex items-center justify-center mx-auto border border-[var(--color-accent-blue)]/20">
            <Layout className="w-8 h-8 text-[var(--color-accent-blue)]" />
          </div>
          <h1 className="text-3xl font-bold text-white">{activeTest.title}</h1>
          <p className="text-[var(--color-text-secondary)]">Ready to begin your evaluation?</p>
        </div>

        <Card className="p-8 border-white/5 bg-white/[0.02] space-y-6">
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[var(--color-text-dim)]">Total Questions</p>
              <div className="flex items-center gap-2 text-white font-semibold">
                <Layout className="w-4 h-4 text-[var(--color-accent-blue)]" />
                {activeTest.questions.length} Items
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[var(--color-text-dim)]">Time Limit</p>
              <div className="flex items-center gap-2 text-white font-semibold">
                <Clock className="w-4 h-4 text-amber-400" />
                {activeTest.durationSeconds / 60} Minutes
              </div>
            </div>
          </div>

          <div className="p-6 rounded-xl bg-amber-500/5 border border-amber-500/10 space-y-3">
            <p className="text-xs font-semibold text-amber-500">Instructions & Rules</p>
            <p className="text-xs text-amber-200/80 leading-relaxed whitespace-pre-line">
              {activeTest.rules || "No specific rules provided. Good luck!"}
            </p>
          </div>

          {checkingStatus ? (
            <Button className="w-full py-6 text-lg bg-white/5 text-white/20 border-white/10" disabled>
              Verifying Status...
            </Button>
          ) : hasTaken ? (
            <Button className="w-full py-6 text-lg bg-white/5 text-white/20 border-white/10 cursor-not-allowed" disabled>
              Assessment Submitted
            </Button>
          ) : (
            <Button className="w-full py-6 text-lg shadow-[0_0_30px_rgba(59,130,246,0.2)]" onClick={() => setTestStarted(true)}>
              Start Assessment
            </Button>
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-[#0f172a] z-[100] flex flex-col font-sans overflow-hidden">
      {/* Header */}
      <header className="h-20 border-b border-white/5 flex items-center justify-between px-10 bg-[#0f172a] flex-shrink-0">
        <button 
          className="flex items-center gap-2 text-[var(--color-text-dim)] hover:text-white transition-colors" 
          onClick={() => setIsExitModalOpen(true)}
        >
          <X className="w-5 h-5" />
          <span className="text-sm font-medium">Exit Quiz</span>
        </button>
        
        <h2 className="text-lg font-bold text-white tracking-tight truncate max-w-[40%]">{activeTest.title}</h2>

        <div className="flex items-center gap-3 bg-white/5 px-4 py-2 rounded-xl border border-white/10 shadow-lg">
          <Timer className={`w-5 h-5 ${timeLeft < 60 ? 'text-red-500 animate-pulse' : 'text-amber-400'}`} />
          <span className={`font-mono font-bold text-lg ${timeLeft < 60 ? 'text-red-400' : 'text-white'}`}>
            {formatTime(timeLeft)}
          </span>
        </div>
      </header>

      {/* Rules Marquee */}
      {activeTest.rules && (
        <div className="h-8 bg-amber-500/5 border-b border-amber-500/10 flex items-center overflow-hidden whitespace-nowrap">
          <motion.div 
            initial={{ x: "100%" }}
            animate={{ x: "-100%" }}
            transition={{ 
              repeat: Infinity, 
              duration: 30, 
              ease: "linear" 
            }}
            className="flex items-center gap-8 text-[10px] font-bold uppercase tracking-widest text-amber-400/80"
          >
            <span>Important Rules: {activeTest.rules.replace(/\n/g, ' • ')}</span>
            <span>Important Rules: {activeTest.rules.replace(/\n/g, ' • ')}</span>
            <span>Important Rules: {activeTest.rules.replace(/\n/g, ' • ')}</span>
          </motion.div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center p-8 overflow-y-auto">
        <div className="w-full max-w-4xl space-y-12">
          {/* Progress */}
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs font-mono tracking-widest text-[var(--color-text-dim)]">
              <span>Question {currentQuestionIndex + 1} of {activeTest.questions.length}</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
              <motion.div 
                className="h-full bg-[var(--color-accent-blue)] shadow-[0_0_15px_rgba(59,130,246,0.5)]"
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* Question Text */}
          <div className="space-y-10">
            <div className="space-y-6">
              <h1 className="text-3xl font-bold text-white leading-tight">
                {currentQuestion.text}
              </h1>
              {currentQuestion.imageUrl && (
                <div className="w-full max-h-[400px] rounded-3xl overflow-hidden border border-white/10 bg-white/5 animate-in fade-in zoom-in duration-700">
                  <img 
                    src={currentQuestion.imageUrl} 
                    alt="Question visual aid" 
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
            </div>

            {/* Options or Essay Input */}
            {currentQuestion.type === 'multiple-choice' ? (
              <div className="grid grid-cols-1 gap-4">
                {currentQuestion.options?.map((option, idx) => {
                  const isSelected = answers[currentQuestion.id] === idx;
                  const letter = String.fromCharCode(65 + idx);
                  return (
                    <button
                      key={idx}
                      onClick={() => setAnswers({ ...answers, [currentQuestion.id]: idx })}
                      className={`group flex items-center gap-5 p-6 rounded-2xl border transition-all text-left ${
                        isSelected 
                          ? 'border-[var(--color-accent-blue)] bg-[var(--color-accent-blue)]/10 shadow-[0_0_20px_rgba(59,130,246,0.15)]' 
                          : 'border-white/5 bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/10'
                      }`}
                    >
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold border flex-shrink-0 transition-colors ${
                        isSelected 
                          ? 'bg-[var(--color-accent-blue)] text-white border-transparent' 
                          : 'bg-white/5 text-[var(--color-text-dim)] border-white/5 group-hover:border-white/20'
                      }`}>
                        {letter}
                      </div>
                      <div className="flex-1 space-y-2">
                        <span className={`block text-lg font-medium transition-colors ${isSelected ? 'text-white' : 'text-[var(--color-text-secondary)] group-hover:text-white'}`}>
                          {option}
                        </span>
                        {currentQuestion.optionImages?.[idx] && (
                          <div className="w-full h-32 rounded-xl overflow-hidden border border-white/10">
                            <img src={currentQuestion.optionImages[idx]} alt={`Option ${letter}`} className="w-full h-full object-cover" />
                          </div>
                        )}
                      </div>
                      {isSelected && <CheckCircle2 className="w-6 h-6 text-[var(--color-accent-blue)] flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-[var(--color-text-dim)] uppercase tracking-widest font-bold">Your Response</p>
                <textarea 
                  className="w-full h-48 p-6 rounded-2xl border border-white/5 bg-white/[0.02] text-xl text-white placeholder:text-[var(--color-text-dim)] focus:outline-none focus:ring-1 focus:ring-[var(--color-accent-blue)]/30 transition-all"
                  placeholder="Type your essay answer here..."
                  value={answers[currentQuestion.id] || ''}
                  onChange={(e) => setAnswers({ ...answers, [currentQuestion.id]: e.target.value as any })}
                />
              </div>
            )}
          </div>
        </div>
      </main>

      <ConfirmationModal
        isOpen={isExitModalOpen}
        onClose={() => setIsExitModalOpen(false)}
        onConfirm={async () => {
          setIsExitModalOpen(false);
          
          const isAdmin = store.currentUser?.role === 'admin';
          
          if (!isAdmin && activeTest && store.currentUser) {
            // STUDENT EXIT: Save a failed/abandoned attempt so they can't retake
            try {
              await supabase.from('attempts').insert({
                student_id: store.currentUser.id,
                quiz_id: activeTest.id,
                score: 0,
                total_questions: activeTest.questions.length,
                correct_answers: 0,
                answers: {},
                status: 'abandoned',
                completed_at: new Date().toISOString()
              });
              
              toast({
                type: 'warning',
                title: 'Test Abandoned',
                description: 'You have exited the test. This attempt has been recorded and you cannot retake it.'
              });
            } catch (err: any) {
              console.error("Failed to record abandoned attempt:", err);
            }
            
            // Clear active test for student
            store.setActiveTest(null);
          } else {
            // ADMIN EXIT: Just deactivate the test
            store.setActiveTest(null);
          }
        }}
        title={store.currentUser?.role === 'admin' ? "Deactivate Test?" : "Abandon Test?"}
        description={store.currentUser?.role === 'admin' 
          ? "Are you sure you want to stop this test session for everyone?" 
          : "Are you sure you want to exit? Your progress will NOT be saved, and you will NOT be able to retake this test."}
        confirmText={store.currentUser?.role === 'admin' ? "Yes, Deactivate" : "Yes, Abandon Test"}
        cancelText="No, Stay"
      />

      {/* Footer Navigation */}
      <footer className="h-24 border-t border-white/5 px-10 flex items-center justify-center bg-[#0f172a]">
        <div className="w-full max-w-4xl flex items-center justify-between">
          <Button 
            variant="secondary" 
            onClick={() => setCurrentQuestionIndex(prev => prev - 1)}
            disabled={currentQuestionIndex === 0}
            className="px-8"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </Button>

          {currentQuestionIndex === activeTest.questions.length - 1 ? (
            <Button className="px-10 bg-emerald-600 hover:bg-emerald-500 shadow-[0_0_20px_rgba(16,185,129,0.3)]" onClick={handleFinishTest}>
              Submit Assessment
            </Button>
          ) : (
            <Button 
              onClick={() => setCurrentQuestionIndex(prev => prev + 1)}
              className="px-8"
            >
              Next Question
              <ChevronRight className="w-4 h-4" />
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}
