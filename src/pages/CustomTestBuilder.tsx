import React, { useState } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { Card, Button, Input, Label, Badge } from '../components/ui';
import { 
  Plus, 
  Trash2, 
  Save, 
  ChevronDown, 
  ChevronUp, 
  Type, 
  ListOrdered,
  Settings2,
  CheckCircle2,
  Loader2,
  Rocket
} from 'lucide-react';
import { Question, Quiz } from '../types';
import { supabase } from '../lib/supabase';

export function CustomTestBuilder({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser, saveQuiz } = store;
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState('20');
  const [rules, setRules] = useState('1. No cheating.\n2. System auto-submits.');
  const [questions, setQuestions] = useState<Partial<Question>[]>([
    { id: '1', type: 'multiple-choice', text: '', options: ['', '', '', ''], correctAnswerIndex: 0 }
  ]);

  const addQuestion = (type: 'multiple-choice' | 'essay') => {
    const newQ: Partial<Question> = {
      id: Math.random().toString(36).substring(7),
      type,
      text: '',
      ...(type === 'multiple-choice' ? { options: ['', '', '', ''], correctAnswerIndex: 0 } : { correctAnswerText: '' })
    };
    setQuestions([...questions, newQ]);
  };

  const removeQuestion = (id: string) => {
    setQuestions(questions.filter(q => q.id !== id));
  };

  const updateQuestion = (id: string, updates: Partial<Question>) => {
    setQuestions(questions.map(q => q.id === id ? { ...q, ...updates } : q));
  };

  const handleSave = async () => {
    if (!title.trim()) {
      toast({ type: 'error', title: 'Missing Title', description: 'Please provide a title for the quiz.' });
      return;
    }
    if (questions.length === 0) {
      toast({ type: 'error', title: 'No Questions', description: 'Add at least one question.' });
      return;
    }

    setIsSaving(true);
    try {
      // 1. Insert Quiz to Supabase
      // Use a valid UUID or null if mock ID
      const userId = currentUser?.id && currentUser.id.includes('-') ? currentUser.id : null;

      const { data: quizData, error: quizError } = await supabase
        .from('quizzes')
        .insert({
          title,
          created_by: userId,
          description: 'Custom Created Quiz'
        })
        .select()
        .single();

      if (quizError) throw quizError;

      // 2. Insert Questions
      const questionsToInsert = questions.map(q => ({
        quiz_id: quizData.id,
        type: q.type,
        text: q.text,
        options: q.options,
        correct_answer_index: q.correctAnswerIndex,
        correct_answer_text: q.correctAnswerText
      }));

      const { error: qError } = await supabase
        .from('questions')
        .insert(questionsToInsert);

      if (qError) throw qError;

      // 3. Update Global Store
      const fullQuiz: Quiz = {
        id: quizData.id,
        title,
        questions: questions as Question[],
        durationSeconds: parseInt(duration) * 60,
        rules,
        createdAt: Date.now()
      };
      saveQuiz(fullQuiz);

      toast({
        type: 'success',
        title: 'Quiz Created',
        description: `"${title}" has been saved and is ready for deployment.`
      });

      // Reset
      setTitle('');
      setQuestions([{ id: '1', type: 'multiple-choice', text: '', options: ['', '', '', ''], correctAnswerIndex: 0 }]);
    } catch (error: any) {
      toast({ type: 'error', title: 'Save Failed', description: error.message });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Custom Test Builder</h1>
          <p className="text-[var(--color-text-secondary)] text-sm">Design your assessment from scratch with custom questions.</p>
        </div>
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Rocket className="w-4 h-4 mr-2" />}
          Save & Publish Quiz
        </Button>
      </div>

      <Card className="p-6 border-white/5 bg-white/[0.01] space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label>Quiz Title</Label>
            <Input 
              placeholder="e.g., Mathematics Mastery" 
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Duration (Minutes)</Label>
            <Input 
              type="number" 
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label>Rules & Instructions</Label>
          <textarea 
            className="w-full h-24 p-3 rounded-xl border border-white/5 bg-white/[0.02] text-sm text-white placeholder:text-[var(--color-text-dim)] focus:outline-none focus:ring-1 focus:ring-[var(--color-accent-blue)]/30"
            value={rules}
            onChange={(e) => setRules(e.target.value)}
          />
        </div>
      </Card>

      <div className="space-y-6">
        {questions.map((q, idx) => (
          <Card key={q.id} className="p-6 border-white/5 bg-white/[0.02] hover:bg-white/[0.03] transition-colors relative group">
            <div className="flex items-start gap-6">
              <div className="flex flex-col items-center gap-2">
                <span className="font-mono text-xs text-[var(--color-text-dim)]">{String(idx + 1).padStart(2, '0')}</span>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${q.type === 'multiple-choice' ? 'bg-blue-500/10 text-blue-400' : 'bg-purple-500/10 text-purple-400'}`}>
                  {q.type === 'multiple-choice' ? <ListOrdered className="w-4 h-4" /> : <Type className="w-4 h-4" />}
                </div>
              </div>
              
              <div className="flex-1 space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="capitalize">{q.type?.replace('-', ' ')}</Badge>
                  </div>
                  <button 
                    onClick={() => removeQuestion(q.id!)}
                    className="p-1.5 text-[var(--color-text-dim)] hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  <Label>Question Text</Label>
                  <textarea 
                    className="w-full p-3 rounded-xl border border-white/5 bg-white/[0.02] text-sm text-white focus:outline-none focus:ring-1 focus:ring-[var(--color-accent-blue)]/30"
                    placeholder="Enter your question here..."
                    value={q.text}
                    onChange={(e) => updateQuestion(q.id!, { text: e.target.value })}
                  />
                </div>

                {q.type === 'multiple-choice' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {q.options?.map((opt, oIdx) => (
                      <div key={oIdx} className="flex items-center gap-3">
                        <button 
                          onClick={() => updateQuestion(q.id!, { correctAnswerIndex: oIdx })}
                          className={`w-6 h-6 rounded-full border flex items-center justify-center flex-shrink-0 transition-colors ${q.correctAnswerIndex === oIdx ? 'bg-emerald-500 border-transparent text-white' : 'border-white/10 text-transparent hover:border-emerald-500/50'}`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                        </button>
                        <Input 
                          placeholder={`Option ${String.fromCharCode(65 + oIdx)}`}
                          value={opt}
                          onChange={(e) => {
                            const newOpts = [...q.options!];
                            newOpts[oIdx] = e.target.value;
                            updateQuestion(q.id!, { options: newOpts });
                          }}
                        />
                      </div>
                    ))}
                  </div>
                )}

                {q.type === 'essay' && (
                  <div className="space-y-2">
                    <Label>Correct Answer Keywords / Reference</Label>
                    <textarea 
                      className="w-full h-20 p-3 rounded-xl border border-white/5 bg-white/[0.02] text-sm text-emerald-400 placeholder:text-[var(--color-text-dim)] focus:outline-none focus:ring-1 focus:ring-emerald-500/30"
                      placeholder="Enter the keywords or full answer for reference..."
                      value={q.correctAnswerText}
                      onChange={(e) => updateQuestion(q.id!, { correctAnswerText: e.target.value })}
                    />
                  </div>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="flex items-center gap-4 justify-center py-6 border-2 border-dashed border-white/5 rounded-2xl bg-white/[0.01]">
        <Button variant="secondary" onClick={() => addQuestion('multiple-choice')}>
          <ListOrdered className="w-4 h-4 mr-2" />
           Add Multiple Choice
        </Button>
        <Button variant="secondary" onClick={() => addQuestion('essay')}>
          <Type className="w-4 h-4 mr-2" />
          Add Essay Question
        </Button>
      </div>
    </div>
  );
}
