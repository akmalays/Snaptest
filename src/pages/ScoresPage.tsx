import React, { useState, useEffect } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { Button, Card, Badge, Input, Label } from '../components/ui';
import { Modal } from '../components/modal/Modal';
import { supabase } from '../lib/supabase';
import { 
  BarChart3, 
  Search, 
  FolderPlus, 
  Folder, 
  ChevronRight, 
  User, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  ClipboardList,
  MessageSquare,
  Trophy,
  Filter,
  ArrowRight
} from 'lucide-react';

interface AttemptType {
  id: string;
  student: {
    full_name: string;
    email?: string;
  };
  quiz: {
    title: string;
    questions: any[];
  };
  score: number;
  status: 'pending' | 'graded';
  completed_at: string;
  answers: any[];
  essay_feedback?: any[];
  folder_id?: string;
}

export function ScoresPage({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser } = store;
  const { toast } = useToast();
  
  const [attempts, setAttempts] = useState<AttemptType[]>([]);
  const [folders, setFolders] = useState<any[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Selection & Grading State
  const [selectedAttempt, setSelectedAttempt] = useState<AttemptType | null>(null);
  const [isGradingModalOpen, setIsGradingModalOpen] = useState(false);
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [gradingScores, setGradingScores] = useState<Record<string, { score: number, note: string }>>({});

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;

    try {
      const { data, error } = await supabase
        .from('result_folders')
        .insert({ name: newFolderName, created_by: currentUser?.id })
        .select()
        .single();

      if (error) throw error;
      setFolders([...folders, data]);
      setIsFolderModalOpen(false);
      setNewFolderName('');
      toast({ type: 'success', title: 'Folder Created', description: `Results folder "${newFolderName}" is ready.` });
    } catch (err: any) {
      toast({ type: 'error', title: 'Error', description: err.message });
    }
  };

  const fetchData = async () => {
    try {
      const { data: folderData } = await supabase.from('result_folders').select('*').order('name');
      setFolders(folderData || []);

      const { data: attemptData, error } = await supabase
        .from('attempts')
        .select(`
          *,
          student:profiles(full_name),
          quiz:quizzes(title, questions(*))
        `)
        .order('completed_at', { ascending: false });

      if (error) throw error;
      setAttempts(attemptData || []);
    } catch (err: any) {
      console.error('Fetch error:', err.message);
    }
  };

  const handleStartGrading = (attempt: AttemptType) => {
    setSelectedAttempt(attempt);
    const initialGrading: Record<string, { score: number, note: string }> = {};
    
    const questions = attempt.quiz?.questions || [];
    questions.forEach(q => {
      const existing = attempt.essay_feedback?.find((f: any) => f.question_id === q.id);
      initialGrading[q.id] = {
        score: existing?.score || 0,
        note: existing?.note || ''
      };
    });
    
    setGradingScores(initialGrading);
    setIsGradingModalOpen(true);
  };

  const submitGrading = async () => {
    if (!selectedAttempt) return;

    try {
      const feedbackArray = Object.entries(gradingScores).map(([qId, data]) => ({
        question_id: qId,
        score: (data as { score: number, note: string }).score,
        note: (data as { score: number, note: string }).note
      }));

      // Total potential score (assuming each question is worth 100 points or normalized to %)
      // For now, let's just keep the MCQ percentage and add essay points? 
      // Better: Calculate final % based on all questions
      const mcqs = selectedAttempt.quiz.questions.filter(q => q.type === 'multiple-choice');
      const essays = selectedAttempt.quiz.questions.filter(q => q.type === 'essay');
      
      const mcqCorrectCount = selectedAttempt.correct_answers || 0;
      const essayScoreTotal = feedbackArray.reduce((acc, curr) => acc + curr.score, 0);
      
      // Normalized score: (correct_mcqs + essay_scores/100) / total_questions * 100
      const finalScore = Math.round(((mcqCorrectCount + (essayScoreTotal / 100)) / selectedAttempt.total_questions) * 100);

      const { error } = await supabase
        .from('attempts')
        .update({
          essay_feedback: feedbackArray,
          status: 'graded',
          score: finalScore
        })
        .eq('id', selectedAttempt.id);

      if (error) throw error;

      toast({ type: 'success', title: 'Grading Complete', description: `Final score for ${selectedAttempt.student.full_name} has been updated to ${finalScore}%.` });
      setIsGradingModalOpen(false);
      fetchData();
    } catch (err: any) {
      toast({ type: 'error', title: 'Error', description: err.message });
    }
  };

  const filteredAttempts = attempts
    .filter(a => currentFolderId ? a.folder_id === currentFolderId : true)
    .filter(a => a.student.full_name.toLowerCase().includes(searchTerm.toLowerCase()) || a.quiz.title.toLowerCase().includes(searchTerm.toLowerCase()));

  const leaderboard = [...filteredAttempts].sort((a, b) => b.score - a.score);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Assessment Scores</h1>
          <p className="text-[var(--color-text-secondary)] text-sm">Review student submissions and manage final evaluations.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
            <Input 
              placeholder="Search students or tests..." 
              className="pl-10 w-64 bg-white/5 border-white/10"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Button variant="secondary" onClick={() => setIsFolderModalOpen(true)}>
            <FolderPlus className="w-4 h-4 mr-2" />
            New Folder
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar Folders */}
        <div className="lg:col-span-3 space-y-6">
          <div className="space-y-2">
            <h3 className="text-base font-bold text-white/40 px-2">Folders</h3>
            <button 
              onClick={() => setCurrentFolderId(null)}
              className={`w-full flex items-center justify-between p-3 rounded-xl transition-all ${currentFolderId === null ? 'bg-white/10 text-white border border-white/10' : 'text-white/50 hover:bg-white/5'}`}
            >
              <div className="flex items-center gap-3">
                <BarChart3 className="w-4 h-4" />
                <span className="text-sm font-bold">All Results</span>
              </div>
              <Badge variant="outline" className="text-[10px] opacity-50">{attempts.length}</Badge>
            </button>
            {folders.map(f => (
              <button 
                key={f.id}
                onClick={() => setCurrentFolderId(f.id)}
                className={`w-full flex items-center justify-between p-3 rounded-xl transition-all ${currentFolderId === f.id ? 'bg-[var(--color-accent-blue)]/10 text-[var(--color-accent-blue)] border border-[var(--color-accent-blue)]/20' : 'text-white/50 hover:bg-white/5'}`}
              >
                <div className="flex items-center gap-3">
                  <Folder className="w-4 h-4 opacity-70" />
                  <span className="text-sm font-bold">{f.name}</span>
                </div>
              </button>
            ))}
          </div>

          {/* Ranking Summary */}
          <Card className="p-6 border-white/5 bg-white/[0.02]">
            <div className="flex items-center gap-2 mb-4">
              <Trophy className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-bold text-white/70">Top Performers</h3>
            </div>
            <div className="space-y-4">
              {leaderboard.slice(0, 3).map((a, i) => (
                <div key={a.id} className="flex items-center justify-between group">
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-mono ${i === 0 ? 'text-amber-500' : 'text-white/20'}`}>0{i + 1}</span>
                    <p className="text-sm font-bold text-white/90 truncate max-w-[100px]">{a.student.full_name}</p>
                  </div>
                  <span className="text-xs font-mono font-bold text-[var(--color-accent-blue)]">{a.score}%</span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Results Table */}
        <div className="lg:col-span-9">
          <Card className="overflow-hidden border-white/5 bg-white/[0.01]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/5 bg-white/[0.02]">
                  <th className="p-4 text-xs font-bold text-white/40">Student</th>
                  <th className="p-4 text-xs font-bold text-white/40">Assessment</th>
                  <th className="p-4 text-xs font-bold text-white/40">Score</th>
                  <th className="p-4 text-xs font-bold text-white/40">Status</th>
                  <th className="p-4 text-xs font-bold text-white/40 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredAttempts.map(attempt => (
                  <tr key={attempt.id} className="hover:bg-white/[0.02] transition-colors group">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center border border-white/10 group-hover:border-[var(--color-accent-blue)]/30 transition-colors text-white/40 font-bold text-xs">
                          {attempt.student.full_name.charAt(0)}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-white leading-tight">{attempt.student.full_name}</p>
                          <p className="text-[10px] text-[var(--color-text-dim)] mt-0.5">{new Date(attempt.completed_at).toLocaleDateString()}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-sm text-[var(--color-text-secondary)] font-medium">
                      {attempt.quiz.title}
                    </td>
                    <td className="p-4">
                      <span className={`font-mono font-bold ${attempt.score >= 80 ? 'text-emerald-400' : 'text-white'}`}>
                        {attempt.score}%
                      </span>
                    </td>
                    <td className="p-4">
                      {attempt.status === 'graded' ? (
                        <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 gap-1.5 py-1 px-3">
                          <CheckCircle2 className="w-3 h-3" />
                          Graded
                        </Badge>
                      ) : (
                        <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/20 gap-1.5 py-1 px-3">
                          <Clock className="w-3 h-3" />
                          Pending Review
                        </Badge>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      <Button 
                        variant={attempt.status === 'graded' ? 'secondary' : 'primary'} 
                        size="sm"
                        onClick={() => handleStartGrading(attempt)}
                      >
                        {attempt.status === 'graded' ? 'View Review' : 'Grade Now'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredAttempts.length === 0 && (
              <div className="p-20 text-center">
                <ClipboardList className="w-12 h-12 text-white/5 mx-auto mb-4" />
                <p className="text-sm text-[var(--color-text-dim)]">No assessment results found in this folder.</p>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Grading Modal */}
      <Modal 
        isOpen={isGradingModalOpen} 
        onClose={() => setIsGradingModalOpen(false)}
        title={`Review: ${selectedAttempt?.student.full_name}`}
        maxWidth="2xl"
      >
        <div className="space-y-6">
          <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/10">
            <div className="flex gap-8">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-[var(--color-text-dim)] font-bold mb-1">Assessment</p>
                <p className="text-sm font-bold text-white">{selectedAttempt?.quiz.title}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest text-[var(--color-text-dim)] font-bold mb-1">MCQ Score</p>
                <p className="text-sm font-mono font-bold text-white">{selectedAttempt?.score}%</p>
              </div>
            </div>
            <Badge variant={selectedAttempt?.status === 'graded' ? 'emerald' : 'outline'}>
              {selectedAttempt?.status === 'graded' ? 'Finalized' : 'Draft Assessment'}
            </Badge>
          </div>

          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
            {selectedAttempt?.quiz?.questions?.map((q, idx) => {
              const studentAnswer = (selectedAttempt.answers as any)?.[q.id];
              const isEssay = q.type === 'essay';
              const isMCQ = q.type === 'multiple-choice';
              
              let displayAnswer = studentAnswer;
              if (isMCQ && typeof studentAnswer === 'number') {
                displayAnswer = q.options?.[studentAnswer] || `Option ${String.fromCharCode(65 + studentAnswer)}`;
              }

              return (
                <Card key={q.id} className="p-6 border-white/5 bg-white/[0.02]">
                  <div className="flex gap-4">
                    <span className="text-xs font-mono text-white/20 mt-1">{String(idx+1).padStart(2, '0')}</span>
                    <div className="flex-1 space-y-4">
                      <div>
                        <p className="text-sm font-bold text-white mb-2">{q.text}</p>
                        <div className="p-4 rounded-xl bg-black/20 border border-white/5">
                          <p className="text-[10px] text-white/30 font-bold mb-2">Student Answer</p>
                          <p className="text-sm text-[var(--color-text-secondary)] italic">
                            {displayAnswer || 'No answer provided.'}
                          </p>
                        </div>
                      </div>

                      {isEssay && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-white/5">
                          <div className="space-y-2">
                            <Label className="text-[10px] opacity-50">Points (0-100)</Label>
                            <Input 
                              type="number" 
                              min="0"
                              max="100"
                              value={gradingScores[q.id]?.score}
                              onChange={(e) => setGradingScores({...gradingScores, [q.id]: {...gradingScores[q.id], score: parseInt(e.target.value) || 0}})}
                              className="bg-white/5 border-white/10"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label className="text-[10px] opacity-50">Feedback Note</Label>
                            <div className="relative">
                              <MessageSquare className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                              <Input 
                                value={gradingScores[q.id]?.note}
                                onChange={(e) => setGradingScores({...gradingScores, [q.id]: {...gradingScores[q.id], note: e.target.value}})}
                                className="pl-10 bg-white/5 border-white/10"
                                placeholder="Add correction notes..."
                              />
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

          <div className="flex justify-end gap-3 pt-6 border-t border-white/5">
            <Button variant="secondary" onClick={() => setIsGradingModalOpen(false)}>Discard</Button>
            <Button onClick={submitGrading}>
              <CheckCircle2 className="w-4 h-4 mr-2" />
              Finalize Assessment
            </Button>
          </div>
        </div>
      </Modal>

      {/* Create Folder Modal */}
      <Modal
        isOpen={isFolderModalOpen}
        onClose={() => setIsFolderModalOpen(false)}
        title="Create Results Folder"
      >
        <form onSubmit={handleCreateFolder} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="folderName">Folder Name</Label>
            <div className="relative">
              <Folder className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
              <Input 
                id="folderName"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                className="pl-10"
                placeholder="e.g. Midterm 2024"
                autoFocus
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsFolderModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={!newFolderName.trim()}>Create Folder</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
