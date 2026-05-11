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
  Rocket,
  Image as ImageIcon,
  X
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
    { id: '1', type: 'multiple-choice', text: '', options: ['', '', '', ''], correctAnswerIndex: 0, imageUrl: '', optionImages: ['', '', '', ''] }
  ]);

  const addQuestion = (type: 'multiple-choice' | 'essay') => {
    const newQ: Partial<Question> = {
      id: Math.random().toString(36).substring(7),
      type,
      text: '',
      imageUrl: '',
      ...(type === 'multiple-choice' ? { options: ['', '', '', ''], correctAnswerIndex: 0, optionImages: ['', '', '', ''] } : { correctAnswerText: '' })
    };
    setQuestions([...questions, newQ]);
  };

  const handleImageUpload = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      // Limit to 500KB for DB efficiency
      if (file.size > 500 * 1024) {
        toast({ type: 'error', title: 'File Too Large', description: 'Maximum image size is 500KB. Please compress your image.' });
        reject(new Error('File too large'));
        return;
      }
      
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
      if (!allowedTypes.includes(file.type)) {
        toast({ type: 'error', title: 'Invalid Type', description: 'Please use JPG, JPEG or PNG.' });
        reject(new Error('Invalid file type'));
        return;
      }

      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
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
          description: 'Custom Created Quiz',
          school_id: currentUser?.schoolId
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
        correct_answer_text: q.correctAnswerText,
        image_url: q.imageUrl,
        option_images: q.optionImages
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
      setQuestions([{ id: '1', type: 'multiple-choice', text: '', options: ['', '', '', ''], correctAnswerIndex: 0, imageUrl: '', optionImages: ['', '', '', ''] }]);
    } catch (error: any) {
      toast({ type: 'error', title: 'Save Failed', description: error.message });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Custom Test Builder</h1>
          <p className="text-[var(--color-text-secondary)] text-sm">Design your assessment from scratch with custom questions.</p>
        </div>
        <Button onClick={handleSave} disabled={isSaving} className="sm:shrink-0 w-full sm:w-auto">
          {isSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Rocket className="w-4 h-4 mr-2" />}
          Save &amp; Publish Quiz
        </Button>
      </div>

      <div className="bg-amber-500/10 border border-amber-500/20 p-4 rounded-2xl flex items-start gap-4">
        <div className="p-2 bg-amber-500/20 rounded-lg">
          <Settings2 className="w-4 h-4 text-amber-500" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-bold text-white">Efficiency Tip</p>
          <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
            To ensure fast loading for students, please use compressed images (max 500KB per image). 
            You can use tools like <span className="text-amber-400 font-bold">TinyJPG</span> or <span className="text-amber-400 font-bold">Squoosh.app</span> before uploading.
          </p>
        </div>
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
          <Card key={q.id} className="p-4 md:p-6 border-white/5 bg-white/[0.02] hover:bg-white/[0.03] transition-colors relative group">
            <div className="flex items-start gap-3 md:gap-6">
              {/* Side: number + icon */}
              <div className="flex flex-col items-center gap-1.5 shrink-0">
                <span className="font-mono text-xs text-[var(--color-text-dim)]">{String(idx + 1).padStart(2, '0')}</span>
                <div className={`w-7 h-7 md:w-8 md:h-8 rounded-lg flex items-center justify-center ${q.type === 'multiple-choice' ? 'bg-blue-500/10 text-blue-400' : 'bg-purple-500/10 text-purple-400'}`}>
                  {q.type === 'multiple-choice' ? <ListOrdered className="w-3.5 h-3.5 md:w-4 md:h-4" /> : <Type className="w-3.5 h-3.5 md:w-4 md:h-4" />}
                </div>
              </div>
              
              {/* Main content */}
              <div className="flex-1 min-w-0 space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="capitalize">{q.type?.replace('-', ' ')}</Badge>
                  </div>
                  <button 
                    onClick={() => removeQuestion(q.id!)}
                    className="p-1.5 text-[var(--color-text-dim)] hover:text-red-400 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity"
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

                <div className="space-y-3">
                  <Label className="flex items-center gap-2">
                    <ImageIcon className="w-3.5 h-3.5" />
                    Question Image
                    <span className="text-[10px] text-white/30 font-normal">(Max 500KB)</span>
                  </Label>
                  <div className="flex items-center gap-4">
                    <div className="flex-1">
                      <Input 
                        placeholder="Paste Image URL or Upload..."
                        value={q.imageUrl || ''}
                        onChange={(e) => updateQuestion(q.id!, { imageUrl: e.target.value })}
                        className="bg-white/[0.01]"
                      />
                    </div>
                    <label className="flex-shrink-0 cursor-pointer px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 text-xs font-bold text-white transition-all">
                      Upload
                      <input 
                        type="file" 
                        className="hidden" 
                        accept="image/png, image/jpeg, image/jpg"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            try {
                              const base64 = await handleImageUpload(file);
                              updateQuestion(q.id!, { imageUrl: base64 });
                            } catch (err) {}
                          }
                        }}
                      />
                    </label>
                  </div>
                  {q.imageUrl && (
                    <div className="mt-2 relative w-48 aspect-video rounded-xl overflow-hidden border border-white/10 bg-black/20">
                      <img src={q.imageUrl} alt="Preview" className="w-full h-full object-contain" />
                      <button 
                        onClick={() => updateQuestion(q.id!, { imageUrl: '' })}
                        className="absolute top-2 right-2 p-1.5 bg-black/60 rounded-lg hover:bg-red-500 transition-colors backdrop-blur-sm"
                      >
                        <X className="w-3 h-3 text-white" />
                      </button>
                    </div>
                  )}
                </div>

                {q.type === 'multiple-choice' && (
                  <div className="grid grid-cols-1 gap-4">
                    {q.options?.map((opt, oIdx) => (
                      <div key={oIdx} className="flex items-center gap-3">
                        <button 
                          onClick={() => updateQuestion(q.id!, { correctAnswerIndex: oIdx })}
                          className={`w-6 h-6 rounded-full border flex items-center justify-center flex-shrink-0 transition-colors ${q.correctAnswerIndex === oIdx ? 'bg-emerald-500 border-transparent text-white' : 'border-white/10 text-transparent hover:border-emerald-500/50'}`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                        </button>
                        <div className="flex-1 space-y-2">
                          <Input 
                            placeholder={`Option ${String.fromCharCode(65 + oIdx)}`}
                            value={opt}
                            onChange={(e) => {
                              const newOpts = [...q.options!];
                              newOpts[oIdx] = e.target.value;
                              updateQuestion(q.id!, { options: newOpts });
                            }}
                          />
                          <div className="relative group/optimg flex gap-2">
                            <div className="flex-1 relative">
                              <Input 
                                placeholder="Option Image URL or Upload"
                                value={q.optionImages?.[oIdx] || ''}
                                onChange={(e) => {
                                  const newImg = [...(q.optionImages || ['', '', '', ''])];
                                  newImg[oIdx] = e.target.value;
                                  updateQuestion(q.id!, { optionImages: newImg });
                                }}
                                className="text-[10px] h-8 pl-8 bg-white/[0.01]"
                              />
                              <ImageIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/20" />
                            </div>
                            <label className="flex-shrink-0 cursor-pointer h-8 px-3 bg-white/5 hover:bg-white/10 rounded-lg border border-white/5 text-[9px] font-bold text-white flex items-center transition-all">
                              Upload
                              <input 
                                type="file" 
                                className="hidden" 
                                accept="image/png, image/jpeg, image/jpg"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    try {
                                      const base64 = await handleImageUpload(file);
                                      const newImg = [...(q.optionImages || ['', '', '', ''])];
                                      newImg[oIdx] = base64;
                                      updateQuestion(q.id!, { optionImages: newImg });
                                    } catch (err) {}
                                  }
                                }}
                              />
                            </label>
                          </div>
                        </div>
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

      <div className="flex flex-col sm:flex-row items-center gap-3 justify-center py-6 px-4 sm:px-6 border-2 border-dashed border-white/5 rounded-2xl bg-white/[0.01]">
        <Button variant="secondary" onClick={() => addQuestion('multiple-choice')} className="w-full sm:w-auto">
          <ListOrdered className="w-4 h-4 mr-2" />
          Add Multiple Choice
        </Button>
        <Button variant="secondary" onClick={() => addQuestion('essay')} className="w-full sm:w-auto">
          <Type className="w-4 h-4 mr-2" />
          Add Essay Question
        </Button>
      </div>
    </div>
  );
}
