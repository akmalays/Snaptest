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
  ChevronLeft,
  User, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  ClipboardList,
  MessageSquare,
  Trophy,
  Filter,
  ArrowRight,
  Edit2,
  Trash2,
  FolderInput,
  Check
} from 'lucide-react';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';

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
  correct_answers?: number;
  total_questions?: number;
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
  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [quizToMove, setQuizToMove] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [gradingScores, setGradingScores] = useState<Record<string, { score: number, note: string }>>({});
  const [manualScore, setManualScore] = useState<number | null>(null);
  const [attemptToDelete, setAttemptToDelete] = useState<string | null>(null);

  // Folder Management State
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [folderToEdit, setFolderToEdit] = useState<any>(null);
  const [folderToDelete, setFolderToDelete] = useState<any>(null);
  const [renameValue, setRenameValue] = useState('');

  useEffect(() => {
    fetchData();
  }, []);


  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;

    try {
      const { data, error } = await supabase
        .from('quiz_folders')
        .insert({ 
          name: newFolderName, 
          created_by: currentUser?.id,
          parent_id: currentFolderId 
        })
        .select()
        .single();

      if (error) throw error;
      
      setFolders(prev => [...prev, data]);
      setIsFolderModalOpen(false);
      setNewFolderName('');
      toast({ type: 'success', title: 'Folder Created', description: `Sub-folder "${newFolderName}" created.` });
    } catch (err: any) {
      toast({ type: 'error', title: 'Error', description: err.message });
    }
  };

  const handleRenameFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderToEdit || !renameValue.trim()) return;

    try {
      const { error } = await supabase
        .from('quiz_folders')
        .update({ name: renameValue.trim() })
        .eq('id', folderToEdit.id);

      if (error) throw error;

      setFolders(folders.map(f => f.id === folderToEdit.id ? { ...f, name: renameValue.trim() } : f));
      setIsRenameModalOpen(false);
      setFolderToEdit(null);
      setRenameValue('');
      toast({ type: 'success', title: 'Folder Renamed', description: 'Organization updated.' });
    } catch (err: any) {
      toast({ type: 'error', title: 'Rename Failed', description: err.message });
    }
  };

  const handleDeleteFolder = async () => {
    if (!folderToDelete) return;

    try {
      // 1. Move all quizzes in this folder to Root (null)
      const { error: moveError } = await supabase
        .from('quizzes')
        .update({ folder_id: null })
        .eq('folder_id', folderToDelete.id);

      if (moveError) throw moveError;

      // 2. Delete the folder
      const { error: deleteError } = await supabase
        .from('quiz_folders')
        .delete()
        .eq('id', folderToDelete.id);

      if (deleteError) throw deleteError;

      const remainingFolders = folders.filter(f => f.id !== folderToDelete.id);
      setFolders(remainingFolders);
      
      // 3. Update current selection if we deleted the active folder
      if (currentFolderId === folderToDelete.id) {
        setCurrentFolderId(remainingFolders.length > 0 ? remainingFolders[0].id : null);
      }

      setIsDeleteModalOpen(false);
      setFolderToDelete(null);
      toast({ type: 'info', title: 'Folder Deleted', description: 'Folder removed. All tests moved to Root.' });
      fetchData(); // Refresh to show items in their new location
    } catch (err: any) {
      toast({ type: 'error', title: 'Delete Failed', description: err.message });
    }
  };

  const fetchData = async () => {
    try {
      const { data: folderData } = await supabase.from('quiz_folders').select('*').order('name');
      setFolders(folderData || []);

      const { data: attemptData, error } = await supabase
        .from('attempts')
        .select(`
          *,
          student:profiles(full_name),
          quiz:quizzes(title, folder_id, questions(*))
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
    setManualScore(attempt.score);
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
      const calculatedScore = Math.round(((mcqCorrectCount + (essayScoreTotal / 100)) / (selectedAttempt.total_questions || 1)) * 100);
      const finalScore = manualScore !== null ? manualScore : calculatedScore;

      const { data, error, count } = await supabase
        .from('attempts')
        .update({
          essay_feedback: feedbackArray,
          status: 'graded',
          score: finalScore
        })
        .eq('id', selectedAttempt.id)
        .select();

      if (error) throw error;
      
      if (!data || data.length === 0) {
        throw new Error('Update failed: Permission denied or record not found. Please check your Supabase RLS policies.');
      }

      // ── Notify student their grade is ready ──
      await supabase.from('notifications').insert({
        user_id: selectedAttempt.student_id ?? data[0]?.student_id,
        school_id: currentUser?.schoolId,
        type: 'graded',
        title: 'Your Results Are Ready',
        message: `Your submission for "${selectedAttempt.quiz.title}" has been graded. Final score: ${finalScore}%.`,
      });

      toast({ type: 'success', title: 'Grading Complete', description: `Final score for ${selectedAttempt.student.full_name} has been updated to ${finalScore}%.` });
      setIsGradingModalOpen(false);
      fetchData();
    } catch (err: any) {
      toast({ type: 'error', title: 'Error', description: err.message });
    }
  };

  const handleDeleteAttempt = async (attemptId: string) => {
    try {
      const { error, data } = await supabase
        .from('attempts')
        .delete()
        .eq('id', attemptId)
        .select();

      if (error) throw error;
      
      if (!data || data.length === 0) {
        throw new Error('Delete failed: Permission denied or record already removed. Please check your Supabase RLS policies.');
      }
      
      toast({ type: 'success', title: 'Deleted', description: 'Student attempt has been removed.' });
      fetchData();
    } catch (err: any) {
      toast({ type: 'error', title: 'Error', description: err.message });
    }
  };

  const handleMoveQuizToFolder = async (quizId: string, folderId: string | null) => {
    try {
      // Update the quiz itself so all current and future results are in this folder
      const { error } = await supabase
        .from('quizzes')
        .update({ folder_id: folderId })
        .eq('id', quizId);

      if (error) throw error;
      
      toast({ type: 'success', title: 'Test Moved', description: 'Test and its results have been organized.' });
      fetchData();
    } catch (err: any) {
      toast({ type: 'error', title: 'Update Failed', description: err.message });
    }
  };

  // Helper to get folder path for breadcrumbs
  const getFolderPath = (folderId: string | null): any[] => {
    const path = [];
    let current = folders.find(f => f.id === folderId);
    while (current) {
      path.unshift(current);
      current = folders.find(f => f.id === current.parent_id);
    }
    return path;
  };

  // Filter folders: only show top-level or children of current folder
  const currentFolders = folders.filter(f => f.parent_id === currentFolderId);

  // Filter attempts by folder first
  const folderAttempts = attempts.filter(a => 
    currentFolderId ? a.quiz?.folder_id === currentFolderId : !a.quiz?.folder_id
  );

  // 2. Group these filtered attempts by Quiz
  const groupedByQuiz = folderAttempts.reduce((acc, attempt) => {
    const quizId = attempt.quiz_id;
    if (!acc[quizId]) {
      acc[quizId] = {
        quizId,
        title: attempt.quiz.title,
        attempts: []
      };
    }
    acc[quizId].attempts.push(attempt);
    return acc;
  }, {} as Record<string, { quizId: string, title: string, attempts: AttemptType[] }>);

  const [expandedQuizId, setExpandedQuizId] = useState<string | null>(null);

  const getCalculatedScore = () => {
    if (!selectedAttempt) return 0;
    const mcqCorrect = (selectedAttempt.correct_answers || 0) as number;
    const essayTotal = Object.values(gradingScores).reduce((acc: number, curr: any) => acc + (Number(curr.score) || 0), 0) as number;
    const totalQ = (selectedAttempt.total_questions || 1) as number;
    const baseScore = (mcqCorrect + (essayTotal / 100)) as number;
    return Math.round((baseScore / totalQ) * 100) as number;
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold text-white mb-2">Assessment Scores</h1>
          <p className="text-[var(--color-text-secondary)] text-sm">Review student submissions and manage final evaluations.</p>
          
          {/* Breadcrumbs as Folder Indicator - Moved below description */}
          <div className="flex items-center gap-2 text-[10px] font-bold text-white/40 uppercase tracking-widest bg-white/5 w-fit px-3 py-1.5 rounded-lg border border-white/5 mt-4">
            <span 
              className="cursor-pointer hover:text-white transition-colors"
              onClick={() => setCurrentFolderId(null)}
            >
              Root
            </span>
            {getFolderPath(currentFolderId).map(f => (
              <React.Fragment key={f.id}>
                <ChevronRight className="w-3 h-3 text-white/20" />
                <span 
                  className="cursor-pointer hover:text-white transition-colors last:text-[var(--color-accent-blue)]"
                  onClick={() => setCurrentFolderId(f.id)}
                >
                  {f.name}
                </span>
              </React.Fragment>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:flex-none">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
            <Input 
              placeholder="Search students or tests..." 
              className="pl-10 w-full sm:w-64 bg-white/5 border-white/10"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <button
            onClick={() => setIsFolderModalOpen(true)}
            className="h-10 flex items-center gap-2 px-4 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-sm font-semibold text-white transition-all shrink-0"
          >
            <FolderPlus className="w-4 h-4" />
            New Folder
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar Folders */}
        <div className="lg:col-span-3 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between px-2 mb-2">
              <h3 className="text-base font-bold text-white/40">Folders</h3>
              {currentFolderId && (
                <button 
                  onClick={() => {
                    const parent = folders.find(f => f.id === currentFolderId)?.parent_id;
                    setCurrentFolderId(parent || null);
                  }}
                  className="p-1 hover:bg-white/5 rounded-lg text-white/40 hover:text-white transition-all"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              )}
            </div>

            {currentFolderId === null && (
              <button 
                onClick={() => setCurrentFolderId(null)}
                className={`w-full flex items-center justify-between p-3.5 rounded-2xl transition-all duration-300 bg-white/10 text-white shadow-lg shadow-black/20`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--color-accent-blue)] text-white`}>
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-bold tracking-tight">Library Root</span>
                </div>
                <Badge variant="outline" className="text-[10px] opacity-40 font-mono">{attempts.filter(a => !a.quiz?.folder_id).length}</Badge>
              </button>
            )}

            <div className="pt-2 space-y-1">
              {currentFolders.map(f => (
                <div key={f.id} className="group/folder relative">
                  <button 
                    onClick={() => setCurrentFolderId(f.id)}
                    className={`w-full flex items-center justify-between p-3.5 rounded-2xl transition-all duration-300 ${currentFolderId === f.id ? 'bg-[var(--color-accent-blue)]/10 text-[var(--color-accent-blue)] ring-1 ring-[var(--color-accent-blue)]/30' : 'text-white/40 hover:text-white hover:bg-white/5'}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 pr-12">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${currentFolderId === f.id ? 'bg-[var(--color-accent-blue)] text-white' : 'bg-white/5 text-white/20'}`}>
                        <Folder className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-bold tracking-tight truncate">{f.name}</span>
                    </div>
                  </button>
                  
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 opacity-0 group-hover/folder:opacity-100 transition-all duration-300 transform translate-x-2 group-hover/folder:translate-x-0">
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setFolderToEdit(f);
                        setRenameValue(f.name);
                        setIsRenameModalOpen(true);
                      }}
                      className="p-2 text-white/20 hover:text-white hover:bg-white/10 rounded-xl transition-all"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setFolderToDelete(f);
                        setIsDeleteModalOpen(true);
                      }}
                      className="p-2 text-white/20 hover:text-red-400 hover:bg-red-400/10 rounded-xl transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {currentFolders.length === 0 && currentFolderId !== null && (
                <p className="text-[10px] text-white/20 italic px-4 py-2">This folder is empty</p>
              )}
            </div>
          </div>
        </div>

        {/* Main Content: Grouped by Assessment */}
        <div className="lg:col-span-9 space-y-6">
          {Object.keys(groupedByQuiz).length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 bg-white/[0.02] border border-dashed border-white/5 rounded-3xl text-center">
              <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center mb-4">
                <ClipboardList className="w-8 h-8 text-white/20" />
              </div>
              <p className="text-white font-bold">No assessments found</p>
              <p className="text-[var(--color-text-dim)] text-sm">Select a folder or wait for new submissions.</p>
            </div>
          ) : (
            Object.values(groupedByQuiz).map((group: { quizId: string, title: string, attempts: AttemptType[] }) => {
              const isExpanded = expandedQuizId === group.quizId;
              const avgScore = group.attempts.length > 0 
                ? Math.round(group.attempts.reduce((acc, curr) => acc + curr.score, 0) / group.attempts.length)
                : 0;
              
              return (
                <Card key={group.quizId} className="border-white/5 bg-white/[0.02] transition-all">
                  {/* Assessment Summary Bar */}
                  <div 
                    className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 cursor-pointer hover:bg-white/[0.02]"
                    onClick={() => setExpandedQuizId(isExpanded ? null : group.quizId)}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-[var(--color-accent-blue)]/10 rounded-xl flex items-center justify-center border border-[var(--color-accent-blue)]/20 shadow-lg">
                        <ClipboardList className="w-6 h-6 text-[var(--color-accent-blue)]" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-white">{group.title}</h3>
                        <div className="flex items-center gap-4 mt-1">
                          <span className="text-[12px] font-bold text-[var(--color-text-dim)] flex items-center gap-1.5">
                            <User className="w-3 h-3" /> {group.attempts.length} Submissions
                          </span>
                          <span className="text-[12px] font-bold text-emerald-500 flex items-center gap-1.5">
                            <BarChart3 className="w-3 h-3" /> {Math.round(avgScore)}% Average
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-4" onClick={e => e.stopPropagation()}>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="rounded-xl border-white/10 hover:bg-white/5"
                        onClick={() => {
                          setQuizToMove(group.quizId);
                          setIsMoveModalOpen(true);
                        }}
                      >
                        <FolderInput className="w-4 h-4 mr-2 text-white/40" />
                        Move
                      </Button>
                      
                      <Button variant="outline" size="sm" className="rounded-xl border-white/10 hover:bg-white/5 px-4" onClick={() => setExpandedQuizId(isExpanded ? null : group.quizId)}>
                        {isExpanded ? 'Hide Details' : 'View Results'}
                        <ChevronRight className={`w-4 h-4 ml-2 transition-transform duration-300 ${isExpanded ? 'rotate-90' : ''}`} />
                      </Button>
                    </div>
                  </div>

                  {/* Expanded Content */}
                  {isExpanded && (
                    <div className="border-t border-white/5 bg-black/20 animate-in slide-in-from-top-2 duration-300 rounded-b-2xl overflow-hidden">
                      {/* Top 10 Performers Section */}
                      <div className="p-8 bg-gradient-to-br from-[var(--color-accent-blue)]/[0.03] to-transparent border-b border-white/5">
                        <div className="flex items-center gap-3 mb-8">
                          <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center border border-amber-500/20 shadow-[0_0_20px_rgba(245,158,11,0.1)]">
                            <Trophy className="w-4 h-4 text-amber-500" />
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-white tracking-tight">Top 10 Performers</h4>
                            <p className="text-[10px] text-[var(--color-text-dim)] font-medium mt-0.5">Global assessment ranking for this module.</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                          {[...group.attempts]
                            .sort((a, b) => b.score - a.score)
                            .slice(0, 10)
                            .map((a, idx) => (
                              <div key={a.id} className="group/rank p-4 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center gap-4 transition-all hover:bg-white/[0.05] hover:border-white/10 hover:shadow-xl hover:shadow-black/20">
                                <div className="relative">
                                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-black border-2 transition-all ${idx === 0 ? 'bg-amber-500/10 border-amber-500/30 text-amber-500' : idx === 1 ? 'bg-slate-400/10 border-slate-400/30 text-slate-400' : idx === 2 ? 'bg-orange-700/10 border-orange-700/30 text-orange-700' : 'bg-white/5 border-white/10 text-white/30'}`}>
                                    {idx + 1}
                                  </div>
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-white truncate group-hover/rank:text-[var(--color-accent-blue)] transition-colors">{a.student.full_name}</p>
                                  <p className="text-lg font-black text-white/90 tracking-tighter mt-0.5">
                                    {Math.round(a.score)}<span className="text-[10px] text-[var(--color-accent-blue)] ml-0.5">%</span>
                                  </p>
                                </div>
                              </div>
                            ))}
                          {group.attempts.length === 0 && (
                            <div className="col-span-full py-8 text-center bg-white/[0.01] rounded-2xl border border-dashed border-white/5">
                              <p className="text-xs text-white/20 italic font-medium">No submission rankings available yet.</p>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left">
                          <thead>
                            <tr className="border-b border-white/5">
                              <th className="px-6 py-4 text-[10px] font-bold text-white/40 uppercase tracking-widest">Student</th>
                              <th className="px-6 py-4 text-[10px] font-bold text-white/40 uppercase tracking-widest text-center">Score</th>
                              <th className="px-6 py-4 text-[10px] font-bold text-white/40 uppercase tracking-widest text-center">Status</th>
                              <th className="px-6 py-4 text-[10px] font-bold text-white/40 uppercase tracking-widest text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {group.attempts.map((attempt) => (
                              <tr key={attempt.id} className="hover:bg-white/[0.02] transition-colors group">
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center border border-white/10 text-[10px] font-bold text-white/40">
                                      {attempt.student.full_name.charAt(0)}
                                    </div>
                                    <div>
                                      <p className="text-sm font-bold text-white">{attempt.student.full_name}</p>
                                      <p className="text-[10px] text-[var(--color-text-dim)]">{new Date(attempt.completed_at).toLocaleDateString()}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-6 py-4 text-center">
                                  <span className={`text-sm font-bold ${attempt.score >= 70 ? 'text-emerald-400' : 'text-white'}`}>
                                    {Math.round(attempt.score)}%
                                  </span>
                                </td>
                                <td className="px-6 py-4">
                                  <div className="flex justify-center">
                                    <Badge variant={attempt.status === 'graded' ? 'emerald' : 'secondary'}>
                                      {attempt.status === 'graded' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                                      {attempt.status === 'graded' ? 'graded' : 'pending'}
                                    </Badge>
                                  </div>
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <div className="flex justify-end gap-2">
                                    <Button 
                                      variant="outline" 
                                      size="sm"
                                      onClick={() => handleStartGrading(attempt)}
                                    >
                                      {attempt.status === 'graded' ? 'Edit Grade' : 'Review'}
                                    </Button>
                                    <Button 
                                      variant="outline" 
                                      size="sm"
                                      className="text-red-400 hover:text-red-300 hover:bg-red-500/10 border-white/5"
                                      onClick={() => setAttemptToDelete(attempt.id)}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </Card>
              );
            })
          )}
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
                <p className="text-[14px] text-[var(--color-text-dim)] font-bold mb-1">Assessment</p>
                <p className="text-sm font-bold text-white">{selectedAttempt?.quiz.title}</p>
              </div>
              <div>
                <p className="text-[14px] text-[var(--color-text-dim)] font-bold mb-1">MCQ Score</p>
                <p className="text-sm font-mono font-bold text-white">{selectedAttempt?.score}%</p>
              </div>
            </div>
            <Badge variant={selectedAttempt?.status === 'graded' ? 'emerald' : 'outline'}>
              {selectedAttempt?.status === 'graded' ? 'Finalized' : 'Draft Assessment'}
            </Badge>
          </div>

          <div className="space-y-4">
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

          {/* Final Score Override Section */}
          <div className="mt-8 p-6 rounded-2xl bg-[var(--color-accent-blue)]/5 border border-[var(--color-accent-blue)]/20">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-white">Manual Score Adjustment</h4>
                <p className="text-xs text-[var(--color-text-dim)]">Override the automatically calculated score if needed.</p>
              </div>
              <div className="flex items-center gap-4">
                <div className="relative w-32">
                  <Input 
                    type="number"
                    min="0"
                    max="100"
                    value={manualScore ?? ''}
                    onChange={(e) => setManualScore(parseInt(e.target.value) || 0)}
                    className="pr-8 font-black text-lg text-center"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-white/20 font-bold">%</span>
                </div>
                <div className="h-10 w-[1px] bg-white/10 hidden md:block" />
                <div className="text-right">
                  <p className="text-[14px] font-bold text-white/40 mb-1">Calculated Score</p>
                  <p className="text-lg font-black text-[var(--color-accent-blue)]">
                    {getCalculatedScore()}%
                  </p>
                </div>
              </div>
            </div>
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

      {/* Rename Folder Modal */}
      <Modal
        isOpen={isRenameModalOpen}
        onClose={() => setIsRenameModalOpen(false)}
        title="Rename Folder"
      >
        <form onSubmit={handleRenameFolder} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="renameFolder">New Name</Label>
            <div className="relative">
              <Edit2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
              <Input 
                id="renameFolder"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                className="pl-10"
                placeholder="Enter new name..."
                autoFocus
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsRenameModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={!renameValue.trim()}>Save Changes</Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteFolder}
        title="Delete Folder?"
        description={`Are you sure you want to delete "${folderToDelete?.name}"? All assessments in this folder will be moved back to Root/Unsorted.`}
        confirmText="Delete Folder"
        cancelText="Cancel"
        type="danger"
      />

      {/* Move Quiz Modal */}
      <Modal
        isOpen={isMoveModalOpen}
        onClose={() => setIsMoveModalOpen(false)}
        title="Move Assessment Results"
        maxWidth="md"
      >
        <div className="space-y-6">
          <p className="text-sm text-white/60 px-1">Choose destination folder for this assessment and all its results:</p>
          
          <div className="max-h-[350px] overflow-y-auto custom-scrollbar pr-2 space-y-1">
            <button
              onClick={() => {
                if (quizToMove) handleMoveQuizToFolder(quizToMove, null);
                setIsMoveModalOpen(false);
              }}
              className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-white/5 transition-all text-left group"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center">
                  <BarChart3 className="w-4 h-4 text-white/20" />
                </div>
                <span className="text-sm font-bold text-white/80 group-hover:text-white">Library Root</span>
              </div>
            </button>

            <div className="my-2 border-t border-white/5" />

            {folders.filter(f => !f.parent_id).map(folder => (
              <FolderTreeNode 
                key={folder.id} 
                folder={folder} 
                allFolders={folders} 
                onSelect={(id) => {
                  if (quizToMove) handleMoveQuizToFolder(quizToMove, id);
                  setIsMoveModalOpen(false);
                }}
              />
            ))}
          </div>

          <div className="flex justify-end pt-4 border-t border-white/5">
            <Button variant="secondary" onClick={() => setIsMoveModalOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      <ConfirmationModal 
        isOpen={!!attemptToDelete}
        onClose={() => setAttemptToDelete(null)}
        onConfirm={() => {
          if (attemptToDelete) {
            handleDeleteAttempt(attemptToDelete);
            setAttemptToDelete(null);
          }
        }}
        title="Delete Assessment Record?"
        description="This action cannot be undone. The student will be able to retake this evaluation after their current record is deleted."
        confirmText="Yes, Delete Record"
        type="danger"
      />
    </div>
  );
}

// ─── Helper Components ──────────────────────────────────────

function FolderTreeNode({ folder, allFolders, onSelect }: { folder: any, allFolders: any[], onSelect: (id: string) => void, key?: any }) {
  const [isOpen, setIsOpen] = useState(false);
  const children = allFolders.filter(f => f.parent_id === folder.id);
  const hasChildren = children.length > 0;

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1 group">
        <button 
          onClick={() => setIsOpen(!isOpen)}
          className={`p-1.5 rounded-lg hover:bg-white/10 transition-colors ${!hasChildren ? 'opacity-0 cursor-default' : 'text-white/20'}`}
        >
          <ChevronRight className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
        </button>
        <button
          onClick={() => onSelect(folder.id)}
          className="flex-1 flex items-center gap-3 p-2 rounded-xl hover:bg-white/5 transition-all text-left"
        >
          <Folder className="w-4 h-4 text-[var(--color-accent-blue)] opacity-60" />
          <span className="text-sm font-bold text-white/80 group-hover:text-white">{folder.name}</span>
        </button>
      </div>
      
      {isOpen && hasChildren && (
        <div className="ml-6 pl-2 border-l border-white/5 space-y-1">
          {children.map(child => (
            <FolderTreeNode 
              key={child.id} 
              folder={child} 
              allFolders={allFolders} 
              onSelect={onSelect} 
            />
          ))}
        </div>
      )}
    </div>
  );
}

function MoveToFolderDropdown({ currentFolderId, folders, onMove }: { 
  currentFolderId: string | undefined | null, 
  folders: any[], 
  onMove: (id: string | null) => void 
}) {
  const [isOpen, setIsOpen] = useState(false);
  const currentFolder = folders.find(f => f.id === currentFolderId);

  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-3 px-4 py-2 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 hover:border-white/20 transition-all group"
      >
        <FolderInput className="w-3.5 h-3.5 text-white/40 group-hover:text-[var(--color-accent-blue)] transition-colors" />
        <span className="text-xs font-bold text-white/80 group-hover:text-white transition-colors">
          {currentFolder ? currentFolder.name : 'Unsorted'}
        </span>
        <ChevronRight className={`w-3.5 h-3.5 text-white/20 transition-transform duration-300 ${isOpen ? 'rotate-90' : ''}`} />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-[60]" onClick={() => setIsOpen(false)} />
          <div className="absolute top-full left-0 mt-2 w-56 bg-slate-900/90 backdrop-blur-xl border border-white/10 rounded-2xl p-2 shadow-2xl z-[70] animate-in fade-in zoom-in-95 duration-200">
            <div className="text-[12px] font-black text-white/20 px-3 py-2 ">Organize To</div>
            
            <button
              onClick={() => { onMove(null); setIsOpen(false); }}
              className={`w-full flex items-center justify-between p-2.5 rounded-xl transition-all ${!currentFolderId ? 'bg-[var(--color-accent-blue)] text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'}`}
            >
              <div className="flex items-center gap-3">
                <BarChart3 className="w-4 h-4 opacity-70" />
                <span className="text-sm font-bold">Unsorted</span>
              </div>
              {!currentFolderId && <Check className="w-3.5 h-3.5" />}
            </button>

            <div className="my-1 h-[1px] bg-white/5" />

            <div className="max-h-48 overflow-y-auto custom-scrollbar">
              {folders.map(f => (
                <button
                  key={f.id}
                  onClick={() => { onMove(f.id); setIsOpen(false); }}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl transition-all ${currentFolderId === f.id ? 'bg-[var(--color-accent-blue)] text-white shadow-lg shadow-[var(--color-accent-blue)]/20' : 'text-white/60 hover:bg-white/5 hover:text-white'}`}
                >
                  <div className="flex items-center gap-3">
                    <Folder className="w-4 h-4 opacity-70" />
                    <span className="text-sm font-bold">{f.name}</span>
                  </div>
                  {currentFolderId === f.id && <Check className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
