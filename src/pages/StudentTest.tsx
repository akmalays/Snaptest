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
  Layout
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Question {
  id: string;
  text: string;
  options: string[];
  correctAnswerIndex: number;
}

const DUMMY_QUIZ = {
  title: "Machine Learning Fundamentals",
  timeLimit: 20 * 60, // 20 minutes in seconds
  questions: [
    {
      id: '1',
      text: "Which of the following optimization algorithms is best suited for training deep neural networks with sparse gradients, such as those frequently encountered in Natural Language Processing tasks?",
      options: [
        "Stochastic Gradient Descent (SGD) with Momentum",
        "Root Mean Square Propagation (RMSprop)",
        "Adaptive Moment Estimation (Adam) or SparseAdam",
        "Limited-memory BFGS (L-BFGS)"
      ],
      correctAnswerIndex: 2
    },
    {
      id: '2',
      text: "In the context of Overfitting, what does 'Regularization' primarily aim to achieve?",
      options: [
        "Increase the model's complexity to fit more data points",
        "Penalize large weights to prevent the model from becoming too complex",
        "Automatically select the most important features in the dataset",
        "Reduce the training time by simplifying the loss function"
      ],
      correctAnswerIndex: 1
    }
  ]
};

export function StudentTest({ store }: { store: ReturnType<typeof useStore> }) {
  const [testStarted, setTestStarted] = useState(false);
  const [testCompleted, setTestCompleted] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [timeLeft, setTimeLeft] = useState(DUMMY_QUIZ.timeLimit);
  const { toast } = useToast();

  const handleFinishTest = useCallback(() => {
    setTestCompleted(true);
    setTestStarted(false);
    toast({
      type: 'success',
      title: 'Test Submitted',
      description: 'Your responses have been recorded successfully.'
    });
  }, [toast]);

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

  const currentQuestion = DUMMY_QUIZ.questions[currentQuestionIndex];
  const progress = ((currentQuestionIndex + 1) / DUMMY_QUIZ.questions.length) * 100;

  if (testCompleted) {
    const correctCount = DUMMY_QUIZ.questions.filter(q => answers[q.id] === q.correctAnswerIndex).length;
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-8 animate-in fade-in zoom-in duration-500">
        <div className="w-24 h-24 bg-emerald-500/10 rounded-full flex items-center justify-center border border-emerald-500/20 shadow-[0_0_50px_rgba(16,185,129,0.2)]">
          <Award className="w-12 h-12 text-emerald-500" />
        </div>
        <div>
          <h2 className="text-3xl font-bold text-white mb-2">Test Completed!</h2>
          <p className="text-[var(--color-text-secondary)]">You've finished the "{DUMMY_QUIZ.title}" assessment.</p>
        </div>
        <div className="grid grid-cols-2 gap-4 w-full max-w-md">
          <Card className="p-6 border-white/5 bg-white/[0.02]">
            <p className="text-[10px] uppercase tracking-widest text-[var(--color-text-dim)] mb-1">Score</p>
            <p className="text-2xl font-bold text-white">{Math.round((correctCount / DUMMY_QUIZ.questions.length) * 100)}%</p>
          </Card>
          <Card className="p-6 border-white/5 bg-white/[0.02]">
            <p className="text-[10px] uppercase tracking-widest text-[var(--color-text-dim)] mb-1">Correct</p>
            <p className="text-2xl font-bold text-emerald-400">{correctCount} / {DUMMY_QUIZ.questions.length}</p>
          </Card>
        </div>
        <Button onClick={() => window.location.reload()} variant="secondary">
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
          <h1 className="text-3xl font-bold text-white">{DUMMY_QUIZ.title}</h1>
          <p className="text-[var(--color-text-secondary)]">This assessment covers basic to intermediate machine learning concepts.</p>
        </div>

        <Card className="p-8 border-white/5 bg-white/[0.02] space-y-6">
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-1">
              <p className="text-[10px] uppercase tracking-widest text-[var(--color-text-dim)] font-bold">Total Questions</p>
              <div className="flex items-center gap-2 text-white font-semibold">
                <Layout className="w-4 h-4 text-[var(--color-accent-blue)]" />
                {DUMMY_QUIZ.questions.length} Items
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] uppercase tracking-widest text-[var(--color-text-dim)] font-bold">Time Limit</p>
              <div className="flex items-center gap-2 text-white font-semibold">
                <Clock className="w-4 h-4 text-amber-400" />
                {DUMMY_QUIZ.timeLimit / 60} Minutes
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/10 text-xs text-amber-200/80 leading-relaxed">
            <strong>Note:</strong> The test will automatically submit when the timer expires. Ensure you have a stable internet connection before starting.
          </div>

          <Button className="w-full py-6 text-lg" onClick={() => setTestStarted(true)}>
            Start Assessment
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-[#0f172a] z-[100] flex flex-col font-sans overflow-hidden">
      {/* Header */}
      <header className="h-20 border-b border-white/5 flex items-center justify-between px-10 bg-[#0f172a]">
        <button className="flex items-center gap-2 text-[var(--color-text-dim)] hover:text-white transition-colors" onClick={() => setTestStarted(false)}>
          <X className="w-5 h-5" />
          <span className="text-sm font-medium">Exit Quiz</span>
        </button>
        
        <h2 className="text-lg font-bold text-white tracking-tight">{DUMMY_QUIZ.title}</h2>

        <div className="flex items-center gap-3 bg-white/5 px-4 py-2 rounded-xl border border-white/10 shadow-lg">
          <Timer className={`w-5 h-5 ${timeLeft < 60 ? 'text-red-500 animate-pulse' : 'text-amber-400'}`} />
          <span className={`font-mono font-bold text-lg ${timeLeft < 60 ? 'text-red-400' : 'text-white'}`}>
            {formatTime(timeLeft)}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center p-8 overflow-y-auto">
        <div className="w-full max-w-4xl space-y-12">
          {/* Progress */}
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs font-mono tracking-widest text-[var(--color-text-dim)]">
              <span>Question {currentQuestionIndex + 1} of {DUMMY_QUIZ.questions.length}</span>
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
            <h1 className="text-3xl font-bold text-white leading-tight">
              {currentQuestion.text}
            </h1>

            {/* Options */}
            <div className="grid grid-cols-1 gap-4">
              {currentQuestion.options.map((option, idx) => {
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
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold border transition-colors ${
                      isSelected 
                        ? 'bg-[var(--color-accent-blue)] text-white border-transparent' 
                        : 'bg-white/5 text-[var(--color-text-dim)] border-white/5 group-hover:border-white/20'
                    }`}>
                      {letter}
                    </div>
                    <span className={`flex-1 text-lg font-medium transition-colors ${isSelected ? 'text-white' : 'text-[var(--color-text-secondary)] group-hover:text-white'}`}>
                      {option}
                    </span>
                    {isSelected && <CheckCircle2 className="w-6 h-6 text-[var(--color-accent-blue)]" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </main>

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

          {currentQuestionIndex === DUMMY_QUIZ.questions.length - 1 ? (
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
