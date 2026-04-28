import React, { useState } from 'react';
import { Card, Button, Input, Textarea, Label } from '../components/ui';
import { useStore } from '../hooks/useStore';
import { generateQuestionsFromText } from '../services/geminiService';
import { FileText, Plus, Users, Clock, Loader2, CheckCircle2 } from 'lucide-react';
import { Quiz } from '../types';

export function AdminDashboard({ store }: { store: ReturnType<typeof useStore> }) {
  const [sourceText, setSourceText] = useState('');
  const [quizTitle, setQuizTitle] = useState('');
  const [duration, setDuration] = useState('10');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [viewingQuiz, setViewingQuiz] = useState<Quiz | null>(null);

  const handleGenerate = async () => {
    if (!sourceText.trim() || !quizTitle.trim() || !duration) {
      setError('Please fill in all fields (Title, Duration, Source Text).');
      return;
    }
    setError('');
    setLoading(true);

    try {
      const questions = await generateQuestionsFromText(sourceText, 5);
      const newQuiz: Quiz = {
        id: `quiz_${Date.now()}`,
        title: quizTitle,
        questions,
        durationSeconds: parseInt(duration, 10) * 60,
        createdAt: Date.now()
      };
      store.saveQuiz(newQuiz);
      setSourceText('');
      setQuizTitle('');
      setDuration('10');
      alert('Quiz created successfully!');
    } catch (err: any) {
      setError(err.message || 'Error creating quiz');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setSourceText(event.target?.result as string);
      };
      reader.readAsText(file);
    }
  };

  if (viewingQuiz) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-800">{viewingQuiz.title}</h2>
            <p className="text-slate-500">Answer Key & Results</p>
          </div>
          <Button onClick={() => setViewingQuiz(null)} variant="outline">Back to Dashboard</Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card className="p-6 space-y-6 bg-white overflow-y-auto max-h-[70vh] shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] border-slate-200">
            <h3 className="text-[16px] font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-green-500" /> Answer Key
            </h3>
            <div className="space-y-6">
              {viewingQuiz.questions.map((q, idx) => (
                <div key={q.id} className="p-4 bg-slate-50 border border-slate-100 rounded-lg">
                  <p className="font-medium text-[14px] text-slate-800 mb-3">{idx + 1}. {q.text}</p>
                  <ul className="space-y-2">
                    {q.options.map((opt, oIdx) => (
                      <li key={oIdx} className={`p-2 rounded text-[13px] ${q.correctAnswerIndex === oIdx ? 'bg-green-100 border border-green-200 text-green-800 font-medium' : 'bg-white border border-slate-200 text-slate-600'}`}>
                        {opt}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6 space-y-6 bg-white shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] border-slate-200">
            <h3 className="text-[16px] font-semibold flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-500" /> Participant Results
            </h3>
            <div className="space-y-4">
              {store.attempts.filter(a => a.quizId === viewingQuiz.id).length === 0 && (
                <p className="text-slate-500 text-[13px] italic">No participants have taken this quiz yet.</p>
              )}
              {store.attempts.filter(a => a.quizId === viewingQuiz.id).map(attempt => (
                <div key={attempt.id} className="flex items-center justify-between p-4 border border-slate-200 rounded-lg">
                  <div>
                    <p className="font-medium text-slate-800 text-[14px]">{attempt.userName}</p>
                    <p className="text-[12px] text-slate-500">{new Date(attempt.completedAt).toLocaleString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-bold text-blue-600">{attempt.score} <span className="text-[13px] font-normal text-slate-500">/ {attempt.totalQuestions}</span></p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Create Quiz Card */}
        <Card className="p-6 space-y-6 bg-white shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] border-slate-200 lg:col-span-2">
          <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
            <Plus className="w-5 h-5 text-blue-600" />
            <span className="font-semibold text-[16px] text-slate-800">Automatic Quiz Generation</span>
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="title">Quiz Title</Label>
              <Input 
                id="title" 
                placeholder="e.g., Biology Chapter 1" 
                value={quizTitle} 
                onChange={(e) => setQuizTitle(e.target.value)} 
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="duration">Time Limit (Minutes)</Label>
              <Input 
                id="duration" 
                type="number"
                min="1"
                placeholder="10" 
                value={duration} 
                onChange={(e) => setDuration(e.target.value)} 
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="source">Source Material (Text / Document Content)</Label>
              <div className="flex items-center gap-2 mt-1 mb-2">
                <input 
                  type="file" 
                  accept=".txt" 
                  onChange={handleFileUpload} 
                  className="block w-full text-[13px] text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-[13px] file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer border border-slate-200 rounded p-1"
                />
              </div>
              <Textarea 
                id="source" 
                placeholder="Or paste your text here to generate AI questions..." 
                value={sourceText} 
                onChange={(e) => setSourceText(e.target.value)} 
                className="min-h-[200px]"
              />
            </div>

            {error && <p className="text-red-500 text-[13px] font-medium">{error}</p>}

            <Button onClick={handleGenerate} disabled={loading} className="w-auto">
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating via AI...
                </>
              ) : (
                'Generate Questions'
              )}
            </Button>
          </div>
        </Card>

        {/* Existing Quizzes Table */}
        <div className="flex flex-col gap-6 lg:col-span-1">
          <Card className="p-6 bg-white shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] border-slate-200 flex flex-col h-full">
            <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
              <FileText className="w-5 h-5 text-blue-600" />
              <span className="font-semibold text-[16px] text-slate-800">Your Quizzes</span>
            </div>

            <div className="mt-4 flex-1 overflow-y-auto">
              {store.quizzes.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full space-y-4 text-center py-12">
                  <FileText className="w-10 h-10 text-slate-300" />
                  <div>
                    <p className="text-slate-500 font-medium text-[13px]">No quizzes created yet.</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {store.quizzes.map(quiz => (
                    <div key={quiz.id} className="flex flex-col p-3 border border-slate-200 rounded-[6px] gap-2">
                      <div>
                        <strong className="font-semibold text-slate-800 text-[13px]">{quiz.title}</strong>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-1">
                          <span className="flex items-center gap-1"><FileText className="w-3 h-3" /> {quiz.questions.length} qs</span>
                          <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {quiz.durationSeconds / 60} mins</span>
                          <span className="flex items-center gap-1"><Users className="w-3 h-3" /> {store.attempts.filter(a => a.quizId === quiz.id).length} taken</span>
                        </div>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => setViewingQuiz(quiz)} className="w-full mt-1">View Details</Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>

          {/* System Health Card (Mock styling snippet) */}
          <Card className="p-6 bg-slate-800 text-white border-none rounded-lg shadow-sm">
            <div className="font-semibold text-[16px] mb-4">System Health</div>
            <div className="flex flex-col gap-2 text-[13px]">
              <div className="flex justify-between"><span className="opacity-70">AI Engine</span><span>Active</span></div>
              <div className="flex justify-between"><span className="opacity-70">Storage</span><span>82%</span></div>
              <div className="flex justify-between"><span className="opacity-70">RBAC Nodes</span><span>3 Secure</span></div>
            </div>
          </Card>
        </div>

      </div>
    </div>
  );
}
