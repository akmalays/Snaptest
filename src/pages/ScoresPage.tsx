import React, { useState, useEffect } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { Button, Badge, Input, Label } from '../components/ui';
import { Modal } from '../components/modal/Modal';
import { supabase } from '../lib/supabase';
import { mergeQuizQuestionsRaw } from '../lib/quizQuestions';
import {
  Search,
  FolderPlus,
  Folder,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  ClipboardList,
  Trophy,
  Edit2,
  Trash2,
  FolderInput,
  MoreHorizontal,
  Inbox,
  ShieldAlert,
} from 'lucide-react';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';
import { motion, AnimatePresence } from 'motion/react';

interface AttemptType {
  id: string;
  student_id?: string;
  student: {
    full_name: string;
    email?: string;
  };
  quiz: {
    title: string;
    folder_id?: string | null;
    questions: any[];
  };
  quiz_id: string;
  score: number;
  status: 'pending' | 'graded';
  completed_at: string;
  answers: any[];
  essay_feedback?: any[];
  correct_answers?: number;
  total_questions?: number;
  proctor_log?: { type: string; at: string; severity?: string; meta?: any }[];
  proctor_violations?: number;
  proctor_terminated?: boolean;
}

interface FolderType {
  id: string;
  name: string;
  parent_id?: string | null;
}

export function ScoresPage({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser } = store;
  const { toast } = useToast();

  const [attempts, setAttempts] = useState<AttemptType[]>([]);
  const [folders, setFolders] = useState<FolderType[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const [selectedAttempt, setSelectedAttempt] = useState<AttemptType | null>(null);
  const [isGradingModalOpen, setIsGradingModalOpen] = useState(false);
  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [quizToMove, setQuizToMove] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [gradingScores, setGradingScores] = useState<
    Record<string, { score: number; note: string }>
  >({});
  const [manualScore, setManualScore] = useState<number | null>(null);
  const [attemptToDelete, setAttemptToDelete] = useState<string | null>(null);

  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [folderToEdit, setFolderToEdit] = useState<FolderType | null>(null);
  const [folderToDelete, setFolderToDelete] = useState<FolderType | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const [expandedQuizId, setExpandedQuizId] = useState<string | null>(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
    // refetch when active workspace changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.organizationId]);

  const fetchData = async () => {
    setPageLoading(true);
    setPageError(null);

    // Reset state immediately so old workspace's data doesn't flash through.
    setAttempts([]);
    setFolders([]);

    if (!currentUser?.organizationId) {
      setPageLoading(false);
      return;
    }
    const orgId = currentUser.organizationId;

    try {
      const { data: folderData } = await supabase
        .from('quiz_folders')
        .select('*')
        .eq('organization_id', orgId)
        .order('name');
      setFolders(folderData || []);

      const { data: attemptData, error } = await supabase
        .from('attempts')
        .select(
          `*,
          student:profiles(full_name),
          quiz:quizzes(
            title, folder_id,
            questions(id, text, type, options, correct_answer_index, correct_answer_text, image_url, option_images),
            bank_links:quiz_bank_questions(
              position,
              bank_question_id,
              bank_question:question_bank(
                id, type, text, options,
                correct_answer_index, correct_answer_text,
                image_url, option_images
              )
            )
          )`,
        )
        .eq('organization_id', orgId)
        .order('completed_at', { ascending: false });
      if (error) throw error;

      // Defensive: skip rows whose joined records didn't load (e.g. orphaned
      // attempts whose quiz or student is no longer accessible under RLS).
      // This prevents the page from crashing when rendering stale data.
      const safe = (attemptData || [])
        .filter((a: any) => a.quiz && a.student)
        .map((a: any) => ({
          ...a,
          quiz: {
            ...a.quiz,
            // Collapse inline + bank-sourced questions into a single ordered
            // list so the rest of this page can render attempts without
            // caring about the source.
            questions: mergeQuizQuestionsRaw(a.quiz),
          },
        }));
      setAttempts(safe);
    } catch (err: any) {
      console.error('Fetch error:', err);
      setPageError(err.message || 'Failed to load submissions.');
    } finally {
      setPageLoading(false);
    }
  };

  // ── Folder handlers ────────────────────────────────────────
  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    try {
      const { data, error } = await supabase
        .from('quiz_folders')
        .insert({
          name: newFolderName,
          created_by: currentUser?.id,
          parent_id: currentFolderId,
        })
        .select()
        .single();
      if (error) throw error;
      setFolders((prev) => [...prev, data]);
      setIsFolderModalOpen(false);
      setNewFolderName('');
      toast({ type: 'success', title: 'Folder created', description: data.name });
    } catch (err: any) {
      toast({ type: 'error', title: 'Failed', description: err.message });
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
      setFolders(
        folders.map((f) => (f.id === folderToEdit.id ? { ...f, name: renameValue.trim() } : f)),
      );
      setIsRenameModalOpen(false);
      setFolderToEdit(null);
      setRenameValue('');
      toast({ type: 'success', title: 'Folder renamed' });
    } catch (err: any) {
      toast({ type: 'error', title: 'Rename failed', description: err.message });
    }
  };

  const handleDeleteFolder = async () => {
    if (!folderToDelete) return;
    try {
      const { error: moveError } = await supabase
        .from('quizzes')
        .update({ folder_id: null })
        .eq('folder_id', folderToDelete.id);
      if (moveError) throw moveError;

      const { error: deleteError } = await supabase
        .from('quiz_folders')
        .delete()
        .eq('id', folderToDelete.id);
      if (deleteError) throw deleteError;

      const remaining = folders.filter((f) => f.id !== folderToDelete.id);
      setFolders(remaining);
      if (currentFolderId === folderToDelete.id) setCurrentFolderId(null);

      setIsDeleteModalOpen(false);
      setFolderToDelete(null);
      toast({
        type: 'info',
        title: 'Folder deleted',
        description: 'Quizzes moved to root.',
      });
      fetchData();
    } catch (err: any) {
      toast({ type: 'error', title: 'Delete failed', description: err.message });
    }
  };

  // ── Grading handlers ───────────────────────────────────────
  const handleStartGrading = (attempt: AttemptType) => {
    setSelectedAttempt(attempt);
    const initialGrading: Record<string, { score: number; note: string }> = {};
    const questions = attempt.quiz?.questions || [];
    questions.forEach((q) => {
      const existing = attempt.essay_feedback?.find((f: any) => f.question_id === q.id);
      initialGrading[q.id] = {
        score: existing?.score || 0,
        note: existing?.note || '',
      };
    });
    setGradingScores(initialGrading);
    setManualScore(attempt.score);
    setIsGradingModalOpen(true);
  };

  const submitGrading = async () => {
    if (!selectedAttempt) return;
    try {
      const feedbackArray = (Object.entries(gradingScores) as [
        string,
        { score: number; note: string },
      ][]).map(([qId, data]) => ({
        question_id: qId,
        score: data.score,
        note: data.note,
      }));

      const mcqCorrectCount = selectedAttempt.correct_answers || 0;
      const essayScoreTotal = feedbackArray.reduce((acc, curr) => acc + curr.score, 0);
      const calculatedScore = Math.round(
        ((mcqCorrectCount + essayScoreTotal / 100) /
          (selectedAttempt.total_questions || 1)) *
          100,
      );
      const finalScore = manualScore !== null ? manualScore : calculatedScore;

      const { data, error } = await supabase
        .from('attempts')
        .update({
          essay_feedback: feedbackArray,
          status: 'graded',
          score: finalScore,
        })
        .eq('id', selectedAttempt.id)
        .select();
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error('Update failed: check your RLS policies.');
      }

      await supabase.from('notifications').insert({
        user_id: selectedAttempt.student_id ?? data[0]?.student_id,
        organization_id: currentUser?.organizationId,
        type: 'graded',
        title: 'Your results are ready',
        message: `Your submission for "${selectedAttempt.quiz?.title || 'a quiz'}" has been graded. Final score: ${finalScore}%.`,
      });

      toast({
        type: 'success',
        title: 'Graded',
        description: `Final score: ${finalScore}%`,
      });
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
        throw new Error('Delete failed: check your RLS policies.');
      }
      toast({ type: 'success', title: 'Attempt deleted' });
      fetchData();
    } catch (err: any) {
      toast({ type: 'error', title: 'Error', description: err.message });
    }
  };

  const handleMoveQuizToFolder = async (quizId: string, folderId: string | null) => {
    try {
      const { error } = await supabase
        .from('quizzes')
        .update({ folder_id: folderId })
        .eq('id', quizId);
      if (error) throw error;
      toast({ type: 'success', title: 'Moved' });
      fetchData();
    } catch (err: any) {
      toast({ type: 'error', title: 'Move failed', description: err.message });
    }
  };

  // ── Helpers ───────────────────────────────────────────────
  const getFolderPath = (folderId: string | null): FolderType[] => {
    const path: FolderType[] = [];
    let current = folders.find((f) => f.id === folderId);
    while (current) {
      path.unshift(current);
      current = folders.find((f) => f.id === current!.parent_id);
    }
    return path;
  };

  const currentFolders = folders.filter((f) => f.parent_id === currentFolderId);
  const folderAttempts = attempts.filter((a) =>
    currentFolderId ? a.quiz?.folder_id === currentFolderId : !a.quiz?.folder_id,
  );

  const filteredByQuery = searchTerm.trim()
    ? folderAttempts.filter((a) => {
        const q = searchTerm.toLowerCase();
        return (
          a.student?.full_name?.toLowerCase().includes(q) ||
          a.quiz?.title?.toLowerCase().includes(q)
        );
      })
    : folderAttempts;

  const groupedByQuiz: Record<
    string,
    { quizId: string; title: string; attempts: AttemptType[] }
  > = filteredByQuery.reduce(
    (acc, attempt) => {
      const quizId = attempt.quiz_id;
      // Skip orphaned attempts whose quiz disappeared (different org, deleted, etc.)
      if (!quizId || !attempt.quiz) return acc;
      if (!acc[quizId]) {
        acc[quizId] = {
          quizId,
          title: attempt.quiz.title || 'Untitled',
          attempts: [],
        };
      }
      acc[quizId].attempts.push(attempt);
      return acc;
    },
    {} as Record<string, { quizId: string; title: string; attempts: AttemptType[] }>,
  );

  const getCalculatedScore = () => {
    if (!selectedAttempt) return 0;
    const mcqCorrect = selectedAttempt.correct_answers || 0;
    const essayTotal = (Object.values(gradingScores) as { score: number; note: string }[]).reduce(
      (acc, curr) => acc + (Number(curr.score) || 0),
      0,
    );
    const totalQ = selectedAttempt.total_questions || 1;
    return Math.round(((mcqCorrect + essayTotal / 100) / totalQ) * 100);
  };

  if (pageError) {
    return (
      <div className="max-w-md mx-auto py-16 fade-in">
        <div className="surface p-6 space-y-3">
          <p className="text-sm font-semibold text-[var(--color-danger)]">
            Couldn&apos;t load submissions
          </p>
          <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
            {pageError}
          </p>
          <Button variant="secondary" size="sm" onClick={fetchData}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--color-border)] pb-5">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text)] tracking-tight">
            Scores
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            Review submissions and grade essay responses.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:flex-none">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--color-text-dim)]" />
            <Input
              placeholder="Search…"
              className="pl-8 w-full sm:w-64"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Button variant="secondary" onClick={() => setIsFolderModalOpen(true)}>
            <FolderPlus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New folder</span>
          </Button>
        </div>
      </div>

      {/* Breadcrumb */}
      <div className="flex items-center flex-wrap gap-1 text-xs text-[var(--color-text-muted)]">
        <button
          onClick={() => setCurrentFolderId(null)}
          className={`hover:text-[var(--color-text)] transition-colors ${
            currentFolderId === null ? 'text-[var(--color-text)]' : ''
          }`}
        >
          All scores
        </button>
        {getFolderPath(currentFolderId).map((f, idx, arr) => (
          <React.Fragment key={f.id}>
            <ChevronRight className="w-3 h-3 text-[var(--color-text-subtle)]" />
            <button
              onClick={() => setCurrentFolderId(f.id)}
              className={`hover:text-[var(--color-text)] transition-colors ${
                idx === arr.length - 1 ? 'text-[var(--color-text)]' : ''
              }`}
            >
              {f.name}
            </button>
          </React.Fragment>
        ))}
      </div>

      {/* Folder grid */}
      {currentFolders.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--color-text-muted)] px-0.5">Folders</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {currentFolders.map((folder) => (
              <FolderTile
                key={folder.id}
                name={folder.name}
                meta={(() => {
                  const count = attempts.filter((a) => a.quiz?.folder_id === folder.id)
                    .length;
                  return `${count} ${count === 1 ? 'submission' : 'submissions'}`;
                })()}
                onOpen={() => setCurrentFolderId(folder.id)}
                actions={[
                  {
                    label: 'Rename',
                    icon: <Edit2 className="w-3.5 h-3.5" />,
                    onClick: () => {
                      setFolderToEdit(folder);
                      setRenameValue(folder.name);
                      setIsRenameModalOpen(true);
                    },
                  },
                  {
                    label: 'Delete folder',
                    icon: <Trash2 className="w-3.5 h-3.5" />,
                    onClick: () => {
                      setFolderToDelete(folder);
                      setIsDeleteModalOpen(true);
                    },
                    danger: true,
                  },
                ]}
              />
            ))}
          </div>
        </div>
      )}

      {/* Quiz groups */}
      <div className="space-y-2">
        {Object.values(groupedByQuiz).length > 0 && (
          <p className="text-xs font-medium text-[var(--color-text-muted)] px-0.5">
            Submissions
          </p>
        )}

        {Object.values(groupedByQuiz).length === 0 ? (
          <div className="surface p-10 text-center">
            <Inbox className="w-5 h-5 text-[var(--color-text-subtle)] mx-auto mb-3" />
            <p className="text-sm text-[var(--color-text-muted)] mb-1">No submissions</p>
            <p className="text-xs text-[var(--color-text-dim)]">
              {searchTerm ? 'Try a different search.' : 'Wait for students to submit.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {Object.values(groupedByQuiz).map((group) => {
              const isExpanded = expandedQuizId === group.quizId;
              const avgScore =
                group.attempts.length > 0
                  ? Math.round(
                      group.attempts.reduce((acc, curr) => acc + curr.score, 0) /
                        group.attempts.length,
                    )
                  : 0;
              const pendingCount = group.attempts.filter(
                (a) => a.status === 'pending',
              ).length;

              return (
                <div
                  key={group.quizId}
                  className="surface overflow-hidden"
                >
                  {/* Quiz header (clickable to expand) */}
                  <button
                    onClick={() =>
                      setExpandedQuizId(isExpanded ? null : group.quizId)
                    }
                    className="w-full flex items-center gap-3 p-4 text-left hover:bg-[var(--color-surface-2)] transition-colors"
                  >
                    <ClipboardList className="w-4 h-4 text-[var(--color-text-muted)] shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[var(--color-text)] truncate">
                        {group.title}
                      </p>
                      <div className="flex items-center gap-3 mt-0.5 text-xs text-[var(--color-text-dim)] tabular-nums">
                        <span>
                          {group.attempts.length}{' '}
                          {group.attempts.length === 1 ? 'submission' : 'submissions'}
                        </span>
                        <span>·</span>
                        <span>{avgScore}% avg</span>
                        {pendingCount > 0 && (
                          <>
                            <span>·</span>
                            <span className="text-[var(--color-warning)]">
                              {pendingCount} pending
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setQuizToMove(group.quizId);
                        setIsMoveModalOpen(true);
                      }}
                      className="hidden sm:inline-flex btn-ghost h-8 px-2 text-xs"
                      title="Move to folder"
                    >
                      <FolderInput className="w-3.5 h-3.5" />
                      Move
                    </button>
                    <ChevronDown
                      className={`w-4 h-4 text-[var(--color-text-dim)] shrink-0 transition-transform ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {/* Expanded details */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.18 }}
                        className="overflow-hidden border-t border-[var(--color-border)]"
                      >
                        {/* Top performers */}
                        <div className="px-4 py-4 border-b border-[var(--color-border)]">
                          <div className="flex items-center gap-1.5 mb-3">
                            <Trophy className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
                            <p className="text-xs font-medium text-[var(--color-text-muted)]">
                              Top performers
                            </p>
                          </div>
                          {group.attempts.length === 0 ? (
                            <p className="text-xs text-[var(--color-text-dim)]">
                              No data yet.
                            </p>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5">
                              {[...group.attempts]
                                .sort((a, b) => b.score - a.score)
                                .slice(0, 6)
                                .map((a, idx) => (
                                  <div
                                    key={a.id}
                                    className="flex items-center gap-2.5 px-3 py-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]/50"
                                  >
                                    <span className="text-xs text-[var(--color-text-dim)] tabular-nums w-4">
                                      {idx + 1}
                                    </span>
                                    <span className="flex-1 text-sm text-[var(--color-text)] truncate">
                                      {a.student?.full_name || 'Unknown'}
                                    </span>
                                    <span
                                      className={`text-sm font-semibold tabular-nums ${
                                        idx === 0
                                          ? 'text-[var(--color-success)]'
                                          : 'text-[var(--color-text)]'
                                      }`}
                                    >
                                      {Math.round(a.score)}%
                                    </span>
                                  </div>
                                ))}
                            </div>
                          )}
                        </div>

                        {/* Submissions list */}
                        <div className="divide-y divide-[var(--color-border)]">
                          {group.attempts.map((attempt) => (
                            <div
                              key={attempt.id}
                              className="flex items-center gap-3 px-4 py-3 hover:bg-[var(--color-surface-2)]/50 transition-colors"
                            >
                              <div className="w-7 h-7 rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border)] flex items-center justify-center text-[11px] font-medium text-[var(--color-text-muted)] shrink-0">
                                {(attempt.student?.full_name || '?').charAt(0).toUpperCase()}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-[var(--color-text)] truncate">
                                  {attempt.student?.full_name || 'Unknown'}
                                </p>
                                <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
                                  {new Date(attempt.completed_at).toLocaleDateString(
                                    'en-US',
                                    { month: 'short', day: 'numeric' },
                                  )}
                                </p>
                              </div>
                              <span
                                className={`text-sm font-semibold tabular-nums shrink-0 ${
                                  attempt.score >= 70
                                    ? 'text-[var(--color-success)]'
                                    : 'text-[var(--color-text)]'
                                }`}
                              >
                                {Math.round(attempt.score)}%
                              </span>
                              {(attempt.proctor_violations ?? 0) > 0 && (
                                <span
                                  className="shrink-0 inline-flex items-center gap-1 px-1.5 h-5 rounded text-[10px] font-medium border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 text-[var(--color-danger)] tabular-nums"
                                  title={
                                    attempt.proctor_terminated
                                      ? 'Auto-submitted by proctor'
                                      : `${attempt.proctor_violations} violation(s) detected`
                                  }
                                >
                                  <ShieldAlert className="w-2.5 h-2.5" />
                                  {attempt.proctor_violations}
                                </span>
                              )}
                              <Badge
                                variant={
                                  attempt.status === 'graded' ? 'success' : 'warning'
                                }
                                className="shrink-0"
                              >
                                {attempt.status === 'graded' ? 'Graded' : 'Pending'}
                              </Badge>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => handleStartGrading(attempt)}
                                className="shrink-0"
                              >
                                {attempt.status === 'graded' ? 'Edit' : 'Review'}
                              </Button>
                              <button
                                onClick={() => setAttemptToDelete(attempt.id)}
                                className="shrink-0 p-1.5 rounded text-[var(--color-text-dim)] hover:text-[var(--color-danger)] hover:bg-[var(--color-surface-1)] transition-colors"
                                aria-label="Delete attempt"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>

                        {/* Move action (mobile) */}
                        <div className="sm:hidden border-t border-[var(--color-border)] p-3">
                          <Button
                            variant="secondary"
                            size="sm"
                            className="w-full justify-center"
                            onClick={() => {
                              setQuizToMove(group.quizId);
                              setIsMoveModalOpen(true);
                            }}
                          >
                            <FolderInput className="w-3.5 h-3.5" />
                            Move to folder
                          </Button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ─── Modals ──────────────────────────────────────────── */}
      <Modal
        isOpen={isGradingModalOpen}
        onClose={() => setIsGradingModalOpen(false)}
        title={selectedAttempt ? `Review · ${selectedAttempt.student?.full_name || 'Unknown'}` : 'Review'}
        description={selectedAttempt?.quiz?.title}
        maxWidth="2xl"
      >
        <div className="space-y-5">
          {/* Quick stats */}
          <div className="flex items-center gap-4 text-xs">
            <div>
              <p className="text-[var(--color-text-dim)]">MCQ score</p>
              <p className="font-mono font-medium text-[var(--color-text)] tabular-nums mt-0.5">
                {selectedAttempt?.score}%
              </p>
            </div>
            <div className="w-px h-8 bg-[var(--color-border)]" />
            <div>
              <p className="text-[var(--color-text-dim)]">Status</p>
              <Badge
                variant={selectedAttempt?.status === 'graded' ? 'success' : 'warning'}
                className="mt-0.5"
              >
                {selectedAttempt?.status === 'graded' ? 'Graded' : 'Pending'}
              </Badge>
            </div>
            {(selectedAttempt?.proctor_violations ?? 0) > 0 && (
              <>
                <div className="w-px h-8 bg-[var(--color-border)]" />
                <div>
                  <p className="text-[var(--color-text-dim)]">Proctor</p>
                  <p className="font-mono font-medium text-[var(--color-danger)] tabular-nums mt-0.5">
                    {selectedAttempt?.proctor_violations} violation
                    {selectedAttempt?.proctor_violations === 1 ? '' : 's'}
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Proctor log (only when violations exist) */}
          {(selectedAttempt?.proctor_log?.length ?? 0) > 0 && (
            <ProctorLogPanel
              events={selectedAttempt?.proctor_log ?? []}
              terminated={!!selectedAttempt?.proctor_terminated}
            />
          )}

          {/* Questions */}
          <div className="space-y-3">
            {selectedAttempt?.quiz?.questions?.map((q, idx) => {
              const studentAnswer = (selectedAttempt.answers as any)?.[q.id];
              const isEssay = q.type === 'essay';
              const isMCQ = q.type === 'multiple-choice';
              let displayAnswer = studentAnswer;
              if (isMCQ && typeof studentAnswer === 'number') {
                displayAnswer =
                  q.options?.[studentAnswer] ||
                  `Option ${String.fromCharCode(65 + studentAnswer)}`;
              }

              return (
                <div key={q.id} className="surface p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="font-mono text-xs text-[var(--color-text-dim)] tabular-nums mt-0.5">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="flex-1 min-w-0 space-y-2">
                      <p className="text-sm text-[var(--color-text)] leading-relaxed">
                        {q.text}
                      </p>
                      <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]/50 p-3">
                        <p className="text-xs text-[var(--color-text-dim)] mb-1">
                          Student answer
                        </p>
                        <p
                          className={`text-sm leading-relaxed ${
                            displayAnswer
                              ? 'text-[var(--color-text-muted)]'
                              : 'text-[var(--color-text-dim)] italic'
                          }`}
                        >
                          {displayAnswer || 'No answer provided.'}
                        </p>
                      </div>

                      {isEssay && (
                        <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-3 pt-2 border-t border-[var(--color-border)]">
                          <div>
                            <Label htmlFor={`pts-${q.id}`}>Points (0-100)</Label>
                            <Input
                              id={`pts-${q.id}`}
                              type="number"
                              min={0}
                              max={100}
                              className="font-mono"
                              value={gradingScores[q.id]?.score ?? 0}
                              onChange={(e) =>
                                setGradingScores({
                                  ...gradingScores,
                                  [q.id]: {
                                    ...gradingScores[q.id],
                                    score: parseInt(e.target.value) || 0,
                                  },
                                })
                              }
                            />
                          </div>
                          <div>
                            <Label htmlFor={`note-${q.id}`}>Feedback</Label>
                            <Input
                              id={`note-${q.id}`}
                              value={gradingScores[q.id]?.note ?? ''}
                              onChange={(e) =>
                                setGradingScores({
                                  ...gradingScores,
                                  [q.id]: {
                                    ...gradingScores[q.id],
                                    note: e.target.value,
                                  },
                                })
                              }
                              placeholder="Note for the student"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Final score */}
          <div className="surface p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[var(--color-text)]">
                  Final score
                </p>
                <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
                  Override the calculated score if needed.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-xs text-[var(--color-text-dim)]">Calculated</p>
                  <p className="text-base font-medium tabular-nums text-[var(--color-text-muted)]">
                    {getCalculatedScore()}%
                  </p>
                </div>
                <div className="w-px h-10 bg-[var(--color-border)]" />
                <div className="relative w-24">
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={manualScore ?? ''}
                    onChange={(e) =>
                      setManualScore(parseInt(e.target.value) || 0)
                    }
                    className="pr-7 text-center font-mono font-semibold"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[var(--color-text-dim)]">
                    %
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
            <Button variant="secondary" onClick={() => setIsGradingModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitGrading}>
              <CheckCircle2 className="w-3.5 h-3.5" />
              Finalize
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={isFolderModalOpen}
        onClose={() => setIsFolderModalOpen(false)}
        title="New folder"
      >
        <form onSubmit={handleCreateFolder} className="space-y-4">
          <div>
            <Label htmlFor="folder-name">Name</Label>
            <Input
              id="folder-name"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="e.g. Midterm 2026"
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsFolderModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!newFolderName.trim()}>
              Create
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isRenameModalOpen}
        onClose={() => setIsRenameModalOpen(false)}
        title="Rename folder"
      >
        <form onSubmit={handleRenameFolder} className="space-y-4">
          <div>
            <Label htmlFor="rename-folder">New name</Label>
            <Input
              id="rename-folder"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsRenameModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!renameValue.trim()}>
              Save
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteFolder}
        title="Delete folder?"
        description={`"${folderToDelete?.name}" will be deleted. Quizzes inside will move to root.`}
        confirmText="Delete"
        type="danger"
      />

      <Modal
        isOpen={isMoveModalOpen}
        onClose={() => setIsMoveModalOpen(false)}
        title="Move quiz"
        description="Choose a folder to organize this quiz and its results."
      >
        <div className="space-y-1.5 max-h-[60vh] overflow-y-auto -mx-1 px-1">
          <button
            onClick={() => {
              if (quizToMove) handleMoveQuizToFolder(quizToMove, null);
              setIsMoveModalOpen(false);
            }}
            className="w-full flex items-center gap-3 p-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-2)] transition-colors text-left"
          >
            <Folder className="w-4 h-4 text-[var(--color-text-muted)]" />
            <span className="text-sm font-medium text-[var(--color-text)]">Root</span>
          </button>
          {folders
            .filter((f) => !f.parent_id)
            .map((folder) => (
              <FolderTreeRow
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
        title="Delete submission?"
        description="The student will be able to retake the test once their record is deleted."
        confirmText="Delete"
        type="danger"
      />
    </div>
  );
}

// ─── Folder tile (grid) ─────────────────────────────────────
interface FolderTileProps {
  key?: string;
  name: string;
  meta?: string;
  onOpen: () => void;
  actions: { label: string; icon: React.ReactNode; onClick: () => void; danger?: boolean }[];
}

function FolderTile({ name, meta, onOpen, actions }: FolderTileProps) {
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    };
    if (showMenu) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showMenu]);

  return (
    <div className="group relative">
      <button
        onClick={onOpen}
        className="w-full text-left p-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-2)] hover:border-[var(--color-border-strong)] transition-colors flex flex-col gap-2.5 min-h-[88px]"
      >
        <Folder className="w-4 h-4 text-[var(--color-text-muted)]" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-[var(--color-text)] truncate">{name}</p>
          {meta && (
            <p className="text-xs text-[var(--color-text-dim)] mt-0.5 truncate">{meta}</p>
          )}
        </div>
      </button>

      <div className="absolute top-1.5 right-1.5" ref={menuRef}>
        <button
          onClick={(e) => {
            e.stopPropagation();
            setShowMenu((s) => !s);
          }}
          className="p-1.5 rounded text-[var(--color-text-dim)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-1)] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
          aria-label="More actions"
        >
          <MoreHorizontal className="w-3.5 h-3.5" />
        </button>
        <AnimatePresence>
          {showMenu && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.12 }}
              className="absolute right-0 top-full mt-1 z-50 min-w-[160px] bg-[var(--color-surface-1)] border border-[var(--color-border)] rounded-md shadow-lg overflow-hidden"
            >
              {actions.map((action, i) => (
                <button
                  key={i}
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowMenu(false);
                    action.onClick();
                  }}
                  className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2.5 transition-colors ${
                    action.danger
                      ? 'text-[var(--color-text-muted)] hover:text-[var(--color-danger)] hover:bg-[var(--color-surface-2)]'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)]'
                  }`}
                >
                  <span className="shrink-0">{action.icon}</span>
                  {action.label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ─── Folder tree row (move modal) ───────────────────────────
function FolderTreeRow({
  folder,
  allFolders,
  onSelect,
}: {
  key?: string;
  folder: FolderType;
  allFolders: FolderType[];
  onSelect: (id: string) => void;
}) {
  const children = allFolders.filter((f) => f.parent_id === folder.id);
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div>
      <div className="flex items-center gap-1">
        <button
          onClick={() => children.length > 0 && setIsOpen(!isOpen)}
          disabled={children.length === 0}
          className={`w-6 h-9 flex items-center justify-center rounded transition-colors ${
            children.length > 0
              ? 'text-[var(--color-text-dim)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)]'
              : 'opacity-0 cursor-default'
          }`}
        >
          <ChevronRight
            className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-90' : ''}`}
          />
        </button>
        <button
          onClick={() => onSelect(folder.id)}
          className="flex-1 flex items-center gap-3 p-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-2)] transition-colors text-left"
        >
          <Folder className="w-4 h-4 text-[var(--color-text-muted)]" />
          <span className="text-sm font-medium text-[var(--color-text)] truncate">
            {folder.name}
          </span>
        </button>
      </div>
      {isOpen && children.length > 0 && (
        <div className="pl-6 mt-1.5 space-y-1.5 border-l border-[var(--color-border)] ml-3">
          {children.map((child) => (
            <FolderTreeRow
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

// ─── Proctor log (review modal) ─────────────────────────────
const PROCTOR_EVENT_LABELS: Record<string, string> = {
  'visibility-hidden': 'Left this window',
  'window-blur': 'Lost focus',
  'fullscreen-exit': 'Exited fullscreen',
  'page-hide': 'Page was hidden',
  copy: 'Copied content',
  paste: 'Pasted content',
  'context-menu': 'Right-click attempt',
  'devtools-shortcut': 'Devtools shortcut',
  'orientation-change': 'Rotated device',
  'network-offline': 'Lost network',
};

function ProctorLogPanel({
  events,
  terminated,
}: {
  events: { type: string; at: string; severity?: string; meta?: any }[];
  terminated: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="rounded-md border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/5 overflow-hidden">
      <button
        onClick={() => setIsOpen((v) => !v)}
        className="w-full px-4 py-3 flex items-center gap-2.5 text-left hover:bg-[var(--color-danger)]/10 transition-colors"
      >
        <ShieldAlert className="w-4 h-4 text-[var(--color-danger)] shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-[var(--color-text)]">
            {terminated ? 'Auto-submitted by proctor' : 'Proctor activity detected'}
          </p>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
            {events.length} event{events.length === 1 ? '' : 's'} during the test
          </p>
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--color-text-dim)] shrink-0 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden border-t border-[var(--color-danger)]/30"
          >
            <div className="divide-y divide-[var(--color-border)]/40">
              {events.map((e, i) => (
                <div
                  key={i}
                  className="px-4 py-2 flex items-center gap-3 text-xs"
                >
                  <span className="font-mono text-[var(--color-text-dim)] tabular-nums w-5">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="flex-1 text-[var(--color-text-muted)]">
                    {PROCTOR_EVENT_LABELS[e.type] ?? e.type}
                  </span>
                  <span className="text-[var(--color-text-dim)] tabular-nums">
                    {new Date(e.at).toLocaleTimeString('en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
