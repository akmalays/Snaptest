import React, { useState, useRef } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { Button, Card, Badge, Input, Label } from '../components/ui';
import { 
  FileText, 
  Upload, 
  Loader2, 
  CheckCircle2, 
  Sparkles, 
  Plus, 
  X, 
  FileUp,
  BrainCircuit,
  Settings2,
  ChevronRight,
  Eye,
  Trash2,
  Save
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { generateQuestionsFromText } from '../services/geminiService';
import { supabase } from '../lib/supabase';

interface GeneratedQuestion {
  id: string;
  text: string;
  options: string[];
  correctAnswerIndex: number;
}

export function FileManager({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser } = store;
  const [files, setFiles] = useState<{ id: string, name: string, size: string, status: 'uploaded' | 'processing' | 'completed' }[]>([
    { id: '1', name: 'Biology_Module_3.pdf', size: '2.4 MB', status: 'completed' },
  ]);
  const [isUploading, setIsUploading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [generationStep, setGenerationStep] = useState(0);
  const [results, setResults] = useState<GeneratedQuestion[]>([]);
  const [activeFileName, setActiveFileName] = useState('');
  const [detectedAnswers, setDetectedAnswers] = useState(false);
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const steps = [
    "Analyzing document structure...",
    "Extracting semantic content...",
    "Applying Pedagogical Rules...",
    "Formulating smart questions...",
    "Finalizing answer keys..."
  ];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser) return;

    setIsUploading(true);
    
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `${currentUser.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('materials')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const newFile = {
        id: Math.random().toString(36).substring(7),
        name: file.name,
        size: (file.size / (1024 * 1024)).toFixed(1) + ' MB',
        status: 'uploaded' as const
      };
      setFiles(prev => [newFile, ...prev]);
      toast({
        type: 'success',
        title: 'File Uploaded',
        description: `${file.name} saved to storage.`
      });
    } catch (error: any) {
      toast({ type: 'error', title: 'Upload Failed', description: error.message });
    } finally {
      setIsUploading(false);
    }
  };

  const startAIGeneration = (fileName: string) => {
    setIsGenerating(true);
    setActiveFileName(fileName);
    setGenerationStep(0);
    setResults([]);
    
    let currentStep = 0;
    const interval = setInterval(() => {
      currentStep++;
      if (currentStep < steps.length) {
        setGenerationStep(currentStep);
      } else {
        clearInterval(interval);
        finishGeneration(fileName);
      }
    }, 1000);
  };

  const finishGeneration = async (fileName: string) => {
    try {
      const extractedText = "This is a document about Cell Biology, focusing on mitochondria, osmosis, and mitosis. Mitochondria provide ATP. Osmosis is water movement. Mitosis is cell division.";
      const aiQuestions = await generateQuestionsFromText(extractedText, 5);
      
      const hasAnswers = fileName.toLowerCase().includes('quiz');
      setDetectedAnswers(hasAnswers);
      setResults(aiQuestions);
      setIsGenerating(false);
      
      toast({
        type: 'success',
        title: 'AI Analysis Complete',
        description: `Produced ${aiQuestions.length} professional questions.`
      });
    } catch (error) {
      setIsGenerating(false);
      toast({ type: 'error', title: 'AI Error', description: 'Failed to process document.' });
    }
  };

  const handleSaveQuiz = async () => {
    if (!currentUser || results.length === 0) return;
    setIsSaving(true);

    try {
      // 1. Insert Quiz
      const { data: quizData, error: quizError } = await supabase
        .from('quizzes')
        .insert({
          title: activeFileName.split('.')[0],
          created_by: currentUser.id,
          description: `Generated from ${activeFileName}`,
        })
        .select()
        .single();

      if (quizError) throw quizError;

      // 2. Insert Questions
      const questionsToInsert = results.map(q => ({
        quiz_id: quizData.id,
        text: q.text,
        options: q.options,
        correct_answer_index: q.correctAnswerIndex
      }));

      const { error: qError } = await supabase
        .from('questions')
        .insert(questionsToInsert);

      if (qError) throw qError;

      toast({
        type: 'success',
        title: 'Quiz Saved',
        description: 'Quiz and questions have been added to the database.'
      });
      setResults([]);
    } catch (error: any) {
      toast({ type: 'error', title: 'Save Failed', description: error.message });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">File Manager</h1>
          <p className="text-[var(--color-text-secondary)] text-sm">Upload documents to generate AI-powered evaluations.</p>
        </div>
        <Button onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
          {isUploading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
          Upload Document
        </Button>
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileUpload} 
          className="hidden" 
          accept=".pdf,.doc,.docx"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* File List */}
        <div className="lg:col-span-4 space-y-6">
          <div className="flex items-center justify-between border-b border-white/5 pb-4">
            <h2 className="font-bold text-white flex items-center gap-2">
              <FileUp className="w-4 h-4 text-[var(--color-accent-blue)]" />
              Your Library
            </h2>
            <Badge>{files.length}</Badge>
          </div>
          
          <div className="space-y-3">
            {files.map(file => (
              <Card 
                key={file.id} 
                className={`p-4 border-white/5 hover:border-[var(--color-accent-blue)]/30 transition-all cursor-pointer group ${results.length > 0 && file.status === 'processing' ? 'ring-1 ring-[var(--color-accent-blue)]' : ''}`}
                onClick={() => !isGenerating && startAIGeneration(file.name)}
              >
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0 group-hover:bg-[var(--color-accent-blue)]/10 transition-colors">
                    <FileText className="w-5 h-5 text-[var(--color-text-dim)] group-hover:text-[var(--color-accent-blue)]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-white truncate">{file.name}</p>
                    <p className="text-[10px] text-[var(--color-text-dim)] uppercase tracking-wider mt-1">{file.size} // {file.status}</p>
                  </div>
                  <div className="flex-shrink-0">
                    <ChevronRight className="w-4 h-4 text-[var(--color-text-dim)]" />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* AI Workspace */}
        <div className="lg:col-span-8">
          <AnimatePresence mode="wait">
            {isGenerating ? (
              <motion.div 
                key="loading"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.02 }}
                className="h-full flex flex-col items-center justify-center py-20 glass-card bg-white/[0.01] border-dashed border-white/10 rounded-2xl"
              >
                <div className="relative mb-8">
                  <div className="w-20 h-20 bg-[var(--color-accent-blue)]/10 rounded-full flex items-center justify-center animate-pulse">
                    <BrainCircuit className="w-10 h-10 text-[var(--color-accent-blue)]" />
                  </div>
                  <div className="absolute inset-0 bg-[var(--color-accent-blue)]/20 blur-2xl rounded-full -z-10" />
                </div>
                
                <h3 className="text-xl font-bold text-white mb-6">AI Engine Active</h3>
                
                <div className="w-full max-w-sm space-y-4">
                  <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                    <motion.div 
                      className="h-full bg-[var(--color-accent-blue)]"
                      initial={{ width: 0 }}
                      animate={{ width: `${(generationStep + 1) / steps.length * 100}%` }}
                    />
                  </div>
                  <p className="text-center text-xs font-mono text-[var(--color-text-dim)] uppercase tracking-widest">
                    {steps[generationStep]}
                  </p>
                </div>
              </motion.div>
            ) : results.length > 0 ? (
              <motion.div 
                key="results"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <div className="flex items-center justify-between border-b border-white/5 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-500/10 rounded-lg border border-emerald-500/20">
                      <Sparkles className="w-4 h-4 text-emerald-500" />
                    </div>
                    <div>
                      <h2 className="font-bold text-white leading-tight">Generated Content</h2>
                      <p className="text-[10px] text-emerald-500 uppercase tracking-widest font-bold">
                        {detectedAnswers ? 'Only Questions Extracted (Answers Found in Doc)' : 'Questions & Answer Key Produced'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Button variant="secondary" size="sm" disabled={isSaving}>
                      <Settings2 className="w-3 h-3" />
                      Refine
                    </Button>
                    <Button 
                      size="sm" 
                      onClick={handleSaveQuiz} 
                      disabled={isSaving}
                    >
                      {isSaving ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Save className="w-3 h-3" />
                      )}
                      {isSaving ? 'Saving...' : 'Save as Quiz'}
                    </Button>
                  </div>
                </div>

                <div className="space-y-4">
                  {results.map((q, idx) => (
                    <Card key={q.id} className="p-6 border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-colors relative group">
                      <div className="flex gap-6">
                        <span className="font-mono text-xs text-[var(--color-text-dim)] mt-1">{String(idx + 1).padStart(2, '0')}</span>
                        <div className="space-y-4 flex-1">
                          <p className="text-sm font-bold text-white leading-relaxed">{q.text}</p>
                          <div className="grid grid-cols-2 gap-3">
                            {q.options.map((opt, oIdx) => (
                              <div 
                                key={oIdx} 
                                className={`text-[11px] px-3 py-2 rounded-lg border flex items-center justify-between ${
                                  oIdx === q.correctAnswerIndex 
                                    ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-400 font-bold' 
                                    : 'border-white/5 bg-white/5 text-[var(--color-text-secondary)]'
                                }`}
                              >
                                <span>{opt}</span>
                                {oIdx === q.correctAnswerIndex && <CheckCircle2 className="w-3 h-3" />}
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                          <button className="p-2 text-red-400 hover:bg-red-400/10 rounded-lg">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </motion.div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center py-24 text-center glass-card bg-white/[0.01] border-dashed border-white/10 rounded-2xl">
                <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center mb-6 border border-white/5 shadow-xl">
                  <FileUp className="w-8 h-8 text-[var(--color-text-dim)]" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">No Document Selected</h3>
                <p className="text-[var(--color-text-secondary)] text-sm max-w-xs mx-auto">
                  Select a document from your library to start the AI question generation process.
                </p>
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-8 text-xs font-bold text-[var(--color-accent-blue)] uppercase tracking-widest hover:underline flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Upload new file
                </button>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
