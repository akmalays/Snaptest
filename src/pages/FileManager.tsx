import React, { useState, useRef, useEffect } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { Button, Input, Label, Badge, Select } from '../components/ui';
import {
  FileText,
  Upload,
  Loader2,
  Sparkles,
  Plus,
  X,
  Eye,
  Trash2,
  Folder,
  FolderPlus,
  Share2,
  Save,
  ChevronRight,
  Edit2,
  ListTodo,
  Play,
  FolderInput,
  Image as ImageIcon,
  MoreHorizontal,
  ArrowLeft,
  Settings2,
  Check,
  ShieldAlert,
  Download,
} from 'lucide-react';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';
import { motion, AnimatePresence } from 'motion/react';
import { generateQuestionsFromText, generateModuleContent } from '../services/geminiService';
import { supabase } from '../lib/supabase';
import { Modal } from '../components/modal/Modal';
import { useTracks } from '../hooks/useTracks';

// ─── Types ──────────────────────────────────────────────────
interface GeneratedQuestion {
  id: string;
  text: string;
  type?: 'multiple-choice' | 'essay';
  options: string[];
  correctAnswerIndex: number;
  correctAnswerText?: string;
  imageUrl?: string;
  optionImages?: string[];
}

interface QuizType {
  id: string;
  title: string;
  questions: GeneratedQuestion[];
  folderId: string | null;
  createdAt: string;
  rules?: string;
  durationSeconds?: number;
  proctorMode?: boolean;
}

interface FolderType {
  id: string;
  name: string;
  parent_id?: string | null;
}

interface FileType {
  id: string;
  name: string;
  size: string;
  status: 'uploaded' | 'processing' | 'completed';
  folderId: string | null;
  storagePath: string;
}

type Tab = 'docs' | 'quizzes';

const DEFAULT_TEST_RULES = '1. No cheating.\n2. Stay focused.\n3. System will auto-submit when time runs out.';

// ─── Component ──────────────────────────────────────────────
export function FileManager({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser, setActiveTest, activeTest } = store;
  const activeTestId = activeTest?.id;
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Library state
  const [folders, setFolders] = useState<FolderType[]>([]);
  const [files, setFiles] = useState<FileType[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [quizFolders, setQuizFolders] = useState<FolderType[]>([]);
  const [currentQuizFolderId, setCurrentQuizFolderId] = useState<string | null>(null);
  const [quizzes, setQuizzes] = useState<QuizType[]>([]);

  const [tab, setTab] = useState<Tab>('docs');

  // Selection / workspace
  const [selectedFile, setSelectedFile] = useState<FileType | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [isFilePreviewLoading, setIsFilePreviewLoading] = useState(false);
  const [selectedQuiz, setSelectedQuiz] = useState<QuizType | null>(null);

  // Modals state (folders, files, quizzes)
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [isQuizFolderModalOpen, setIsQuizFolderModalOpen] = useState(false);
  const [isGenConfirmOpen, setIsGenConfirmOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isFolderDeleteModalOpen, setIsFolderDeleteModalOpen] = useState(false);
  const [isFileDeleteModalOpen, setIsFileDeleteModalOpen] = useState(false);
  const [isFolderEditModalOpen, setIsFolderEditModalOpen] = useState(false);
  const [isQuizFolderEditModalOpen, setIsQuizFolderEditModalOpen] = useState(false);
  const [isQuizFolderDeleteModalOpen, setIsQuizFolderDeleteModalOpen] = useState(false);
  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [isQuizMoveModalOpen, setIsQuizMoveModalOpen] = useState(false);
  const [isActivateModalOpen, setIsActivateModalOpen] = useState(false);

  const [quizToDelete, setQuizToDelete] = useState<QuizType | null>(null);
  const [fileToShare, setFileToShare] = useState<FileType | null>(null);
  const [fileToDelete, setFileToDelete] = useState<FileType | null>(null);
  const [folderToDelete, setFolderToDelete] = useState<FolderType | null>(null);
  const [folderToEdit, setFolderToEdit] = useState<FolderType | null>(null);
  const [pendingFileToGen, setPendingFileToGen] = useState<string | null>(null);
  const [movingFile, setMovingFile] = useState<FileType | null>(null);
  const [targetQuiz, setTargetQuiz] = useState<QuizType | null>(null);
  const [quizFolderToEdit, setQuizFolderToEdit] = useState<FolderType | null>(null);
  const [quizFolderToDelete, setQuizFolderToDelete] = useState<FolderType | null>(null);
  const [movingQuiz, setMovingQuiz] = useState<QuizType | null>(null);

  const [newFolderName, setNewFolderName] = useState('');
  const [newQuizFolderName, setNewQuizFolderName] = useState('');
  const [activateConfig, setActivateConfig] = useState({
    title: '',
    rules: '',
    time: '20',
    proctorMode: false,
  });

  const [isUploading, setIsUploading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [generationStep, setGenerationStep] = useState(0);
  const [results, setResults] = useState<GeneratedQuestion[]>([]);
  const [activeFileName, setActiveFileName] = useState('');
  const [questionCount, setQuestionCount] = useState(5);
  const [isRefining, setIsRefining] = useState(false);

  const [isGenerateModuleModalOpen, setIsGenerateModuleModalOpen] = useState(false);
  const [genModuleTitle, setGenModuleTitle] = useState('');
  const [genModulePrompt, setGenModulePrompt] = useState('');
  const [genModuleTrackId, setGenModuleTrackId] = useState('');
  const [isGeneratingModule, setIsGeneratingModule] = useState(false);
  const [genModuleStep, setGenModuleStep] = useState<'input' | 'preview'>('input');
  const [generatedContent, setGeneratedContent] = useState('');

  const { tracks } = useTracks(currentUser?.organizationId);
  const visibleTracks = (tracks || []).filter((t) => t.isEnabled);
  const isPublicOrg = currentUser?.organizationType === 'public';

  const steps = [
    'Analyzing document structure',
    'Extracting content',
    'Building question candidates',
    'Drafting answer keys',
    'Finalizing',
  ];

  // ─── Initial fetch ─────────────────────────────────────────
  // Refetch every time the active workspace changes so files/quizzes/folders
  // never leak across workspaces. We also explicitly filter by
  // organization_id (defense-in-depth on top of RLS).
  useEffect(() => {
    const orgId = currentUser?.organizationId;

    // Reset state immediately so old workspace's data doesn't flash.
    setQuizzes([]);
    setQuizFolders([]);
    setFolders([]);
    setFiles([]);

    if (!orgId) return;

    const fetchData = async () => {
      try {
        const { data: qFolders } = await supabase
          .from('quiz_folders')
          .select('*')
          .eq('organization_id', orgId)
          .order('name');
        if (qFolders) setQuizFolders(qFolders);

        const { data: quizData } = await supabase
          .from('quizzes')
          .select('*, questions (*)')
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false });

        if (quizData) {
          const formattedQuizzes: QuizType[] = quizData.map((q: any) => ({
            id: q.id,
            title: q.title,
            folderId: q.folder_id,
            questions: (q.questions || []).map((quest: any) => ({
              id: quest.id,
              type: quest.type || 'multiple-choice',
              text: quest.text,
              options: quest.options,
              correctAnswerIndex: quest.correct_answer_index,
              correctAnswerText: quest.correct_answer_text,
              imageUrl: quest.image_url,
              optionImages: quest.option_images,
            })),
            createdAt: new Date(q.created_at).toLocaleDateString(),
            rules: q.rules || '',
            durationSeconds: q.duration_seconds || 1200,
            proctorMode: !!q.proctor_mode,
          }));
          setQuizzes(formattedQuizzes);
        }

        const { data: fFolders } = await supabase
          .from('file_folders')
          .select('*')
          .eq('organization_id', orgId)
          .order('name');
        if (fFolders) setFolders(fFolders);

        const { data: fileData } = await supabase
          .from('files')
          .select('*')
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false });
        if (fileData) {
          setFiles(
            fileData.map((f: any) => ({
              id: f.id,
              name: f.name,
              size: f.size,
              status: 'uploaded',
              folderId: f.folder_id,
              storagePath: f.storage_path,
            })),
          );
        }
      } catch (err: any) {
        console.error('Error fetching data:', err.message);
      }
    };
    fetchData();
  }, [currentUser?.organizationId]);

  // ─── Handlers (preserved logic) ────────────────────────────
  const handleFileSelect = async (file: FileType) => {
    if (selectedFile?.id === file.id) {
      setSelectedFile(null);
      setFilePreviewUrl(null);
      setSelectedQuiz(null);
      return;
    }
    setSelectedFile(file);
    setSelectedQuiz(null);
    setResults([]);
    setFilePreviewUrl(null);
    setIsFilePreviewLoading(true);
    try {
      const { data, error } = await supabase.storage
        .from('materials')
        .createSignedUrl(file.storagePath, 3600);
      if (error) throw error;
      setFilePreviewUrl(data.signedUrl);
    } catch (err: any) {
      toast({ type: 'error', title: 'Preview failed', description: err.message });
    } finally {
      setIsFilePreviewLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser) return;

    setIsUploading(true);
    try {
      const isDuplicate = files.some(
        (f) => f.name === file.name && f.folderId === currentFolderId,
      );
      if (isDuplicate) {
        toast({
          type: 'error',
          title: 'Duplicate file',
          description: `"${file.name}" already exists in this folder.`,
        });
        setIsUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }

      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `${currentUser.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('materials')
        .upload(filePath, file);
      if (uploadError) throw uploadError;

      const fileSizeStr = (file.size / (1024 * 1024)).toFixed(1) + ' MB';

      const { data: dbFile, error: dbError } = await supabase
        .from('files')
        .insert({
          name: file.name,
          size: fileSizeStr,
          folder_id: currentFolderId,
          created_by: currentUser.id,
          storage_path: filePath,
        })
        .select()
        .single();

      if (dbError) throw dbError;

      setFiles((prev) => [
        {
          id: dbFile.id,
          name: dbFile.name,
          size: dbFile.size,
          status: 'uploaded',
          folderId: dbFile.folder_id,
          storagePath: dbFile.storage_path,
        },
        ...prev,
      ]);

      toast({ type: 'success', title: 'Uploaded', description: file.name });
    } catch (error: any) {
      toast({ type: 'error', title: 'Upload failed', description: error.message });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const startAIGeneration = (fileName: string) => {
    setPendingFileToGen(fileName);
    setIsGenConfirmOpen(true);
  };

  const confirmGeneration = () => {
    if (!pendingFileToGen) return;
    setIsGenConfirmOpen(false);
    setIsGenerating(true);
    setActiveFileName(pendingFileToGen);
    setGenerationStep(0);
    setResults([]);

    let currentStep = 0;
    const interval = setInterval(() => {
      currentStep++;
      if (currentStep < steps.length) {
        setGenerationStep(currentStep);
      } else {
        clearInterval(interval);
        finishGeneration(pendingFileToGen);
        setPendingFileToGen(null);
      }
    }, 1000);
  };

  const finishGeneration = async (fileName: string) => {
    try {
      const targetFile = files.find((f) => f.name === fileName);
      if (!targetFile) throw new Error(`File "${fileName}" not found in your library.`);

      const path = targetFile.storagePath;
      if (!path) throw new Error(`File "${fileName}" has no valid storage path.`);

      const folderPath = path.includes('/') ? path.split('/')[0] : currentUser?.id || '';
      const { data: folderFiles } = await supabase.storage
        .from('materials')
        .list(folderPath, { limit: 100, offset: 0, sortBy: { column: 'name', order: 'desc' } });

      let actualPath = path;
      if (folderFiles && folderFiles.length > 0) {
        const matchingFile =
          folderFiles.find(
            (f) =>
              f.name === path.split('/').pop() ||
              fileName.includes(f.name) ||
              f.name.includes(fileName.split('.')[0]),
          ) || folderFiles[0];
        if (matchingFile) actualPath = `${folderPath}/${matchingFile.name}`;
      }

      const { data: publicUrlData } = supabase.storage
        .from('materials')
        .getPublicUrl(actualPath);

      try {
        const response = await fetch(publicUrlData.publicUrl);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const blob = await response.blob();
        await processFileData(blob, fileName);
      } catch {
        const { data, error } = await supabase.storage.from('materials').download(actualPath);
        if (error) throw error;
        if (!data) throw new Error('Could not retrieve file data');
        await processFileData(data, fileName);
      }
    } catch (error: any) {
      console.error('AI Generation Error:', error);
      setIsGenerating(false);
      toast({ type: 'error', title: 'AI error', description: error.message });
    }
  };

  const processFileData = async (data: Blob, fileName: string) => {
    try {
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve) => {
        reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
      });
      reader.readAsDataURL(data);
      const fileBase64 = await base64Promise;

      const orgType = currentUser?.organizationType ?? 'school';
      const audience: 'school' | 'umum' =
        orgType === 'public' ? 'umum' : 'school';

      const aiQuestions = await generateQuestionsFromText(
        `File name: ${fileName}`,
        questionCount,
        fileBase64,
        data.type,
        {
          audience,
          difficulty: 'mixed',
          language: 'auto',
        },
      );

      setResults(aiQuestions);
      setIsGenerating(false);

      toast({
        type: 'success',
        title: 'Generated',
        description: `${aiQuestions.length} questions created from ${fileName}.`,
      });
    } catch (error: any) {
      setIsGenerating(false);
      toast({ type: 'error', title: 'AI error', description: error.message });
    }
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim() || !currentUser) return;
    try {
      const { data, error } = await supabase
        .from('file_folders')
        .insert({
          name: newFolderName.trim(),
          created_by: currentUser.id,
          parent_id: currentFolderId || null,
        })
        .select()
        .single();
      if (error) throw error;
      setFolders([...folders, data]);
      setNewFolderName('');
      setIsFolderModalOpen(false);
      toast({ type: 'success', title: 'Folder created', description: data.name });
    } catch (err: any) {
      toast({ type: 'error', title: 'Failed', description: err.message });
    }
  };

  const handleCreateQuizFolder = async () => {
    if (!newQuizFolderName.trim() || !currentUser) return;
    try {
      const { data, error } = await supabase
        .from('quiz_folders')
        .insert({
          name: newQuizFolderName.trim(),
          created_by: currentUser.id,
          parent_id: currentQuizFolderId || null,
        })
        .select()
        .single();
      if (error) throw error;
      setQuizFolders([...quizFolders, data]);
      setNewQuizFolderName('');
      setIsQuizFolderModalOpen(false);
      toast({ type: 'success', title: 'Folder created', description: data.name });
    } catch (err: any) {
      toast({ type: 'error', title: 'Failed', description: err.message });
    }
  };

  const handleUpdateFolder = async () => {
    if (!folderToEdit || !newFolderName.trim()) return;
    try {
      const { error } = await supabase
        .from('file_folders')
        .update({ name: newFolderName.trim() })
        .eq('id', folderToEdit.id);
      if (error) throw error;
      setFolders(
        folders.map((f) =>
          f.id === folderToEdit.id ? { ...f, name: newFolderName.trim() } : f,
        ),
      );
      setIsFolderEditModalOpen(false);
      setFolderToEdit(null);
      setNewFolderName('');
      toast({ type: 'success', title: 'Folder renamed' });
    } catch (err: any) {
      toast({ type: 'error', title: 'Update failed', description: err.message });
    }
  };

  const handleDeleteFolder = async () => {
    if (!folderToDelete) return;
    try {
      const { error: moveError } = await supabase
        .from('files')
        .update({ folder_id: null })
        .eq('folder_id', folderToDelete.id);
      if (moveError) throw moveError;

      const { error: deleteError } = await supabase
        .from('file_folders')
        .delete()
        .eq('id', folderToDelete.id);
      if (deleteError) throw deleteError;

      setFolders(folders.filter((f) => f.id !== folderToDelete.id));
      setFiles(
        files.map((f) =>
          f.folderId === folderToDelete.id ? { ...f, folderId: null } : f,
        ),
      );
      if (currentFolderId === folderToDelete.id) setCurrentFolderId(null);

      setIsFolderDeleteModalOpen(false);
      setFolderToDelete(null);
      toast({
        type: 'success',
        title: 'Folder deleted',
        description: 'Files moved to root.',
      });
    } catch (err: any) {
      toast({ type: 'error', title: 'Delete failed', description: err.message });
    }
  };

  const handleMoveFile = async (folderId: string | null) => {
    if (!movingFile) return;
    try {
      const { error } = await supabase
        .from('files')
        .update({ folder_id: folderId })
        .eq('id', movingFile.id);
      if (error) throw error;

      setFiles(files.map((f) => (f.id === movingFile.id ? { ...f, folderId } : f)));
      setIsMoveModalOpen(false);
      setMovingFile(null);
      toast({
        type: 'success',
        title: 'Moved',
        description: folderId ? folders.find((f) => f.id === folderId)?.name : 'Root',
      });
    } catch (err: any) {
      toast({ type: 'error', title: 'Move failed', description: err.message });
    }
  };

  const handleRenameQuizFolder = async () => {
    if (!quizFolderToEdit || !newQuizFolderName.trim()) return;
    try {
      const { error } = await supabase
        .from('quiz_folders')
        .update({ name: newQuizFolderName.trim() })
        .eq('id', quizFolderToEdit.id);
      if (error) throw error;
      setQuizFolders(
        quizFolders.map((f) =>
          f.id === quizFolderToEdit.id ? { ...f, name: newQuizFolderName.trim() } : f,
        ),
      );
      setIsQuizFolderEditModalOpen(false);
      setQuizFolderToEdit(null);
      setNewQuizFolderName('');
      toast({ type: 'success', title: 'Folder renamed' });
    } catch (err: any) {
      toast({ type: 'error', title: 'Rename failed', description: err.message });
    }
  };

  const handleDeleteQuizFolder = async () => {
    if (!quizFolderToDelete) return;
    try {
      const { error: moveError } = await supabase
        .from('quizzes')
        .update({ folder_id: null })
        .eq('folder_id', quizFolderToDelete.id);
      if (moveError) throw moveError;

      const { error: deleteError } = await supabase
        .from('quiz_folders')
        .delete()
        .eq('id', quizFolderToDelete.id);
      if (deleteError) throw deleteError;

      setQuizFolders(quizFolders.filter((f) => f.id !== quizFolderToDelete.id));
      setQuizzes(
        quizzes.map((q) =>
          q.folderId === quizFolderToDelete.id ? { ...q, folderId: null } : q,
        ),
      );
      if (currentQuizFolderId === quizFolderToDelete.id) setCurrentQuizFolderId(null);

      setIsQuizFolderDeleteModalOpen(false);
      setQuizFolderToDelete(null);
      toast({
        type: 'info',
        title: 'Folder deleted',
        description: 'Quizzes moved to root.',
      });
    } catch (err: any) {
      toast({ type: 'error', title: 'Delete failed', description: err.message });
    }
  };

  const handleDeleteFile = async () => {
    if (!fileToDelete) return;
    try {
      if (fileToDelete.storagePath) {
        await supabase.storage.from('materials').remove([fileToDelete.storagePath]);
      }
      const { error } = await supabase.from('files').delete().eq('id', fileToDelete.id);
      if (error) throw error;

      setFiles(files.filter((f) => f.id !== fileToDelete.id));
      if (selectedFile?.id === fileToDelete.id) {
        setSelectedFile(null);
        setFilePreviewUrl(null);
      }
      toast({ type: 'success', title: 'File deleted', description: fileToDelete.name });
      setIsFileDeleteModalOpen(false);
      setFileToDelete(null);
    } catch (err: any) {
      toast({ type: 'error', title: 'Delete failed', description: err.message });
    }
  };

  const handleMoveQuiz = async (folderId: string | null) => {
    if (!movingQuiz) return;
    try {
      const { error } = await supabase
        .from('quizzes')
        .update({ folder_id: folderId })
        .eq('id', movingQuiz.id);
      if (error) throw error;
      setQuizzes(quizzes.map((q) => (q.id === movingQuiz.id ? { ...q, folderId } : q)));
      setIsQuizMoveModalOpen(false);
      setMovingQuiz(null);
      toast({ type: 'success', title: 'Quiz moved' });
    } catch (err: any) {
      toast({ type: 'error', title: 'Move failed', description: err.message });
    }
  };

  const handleDeleteQuiz = async (quiz: QuizType) => {
    try {
      const { error } = await supabase.from('quizzes').delete().eq('id', quiz.id);
      if (error) throw error;
      setQuizzes(quizzes.filter((q) => q.id !== quiz.id));
      if (selectedQuiz?.id === quiz.id) setSelectedQuiz(null);
      toast({ type: 'info', title: 'Quiz deleted', description: quiz.title });
    } catch (err: any) {
      toast({ type: 'error', title: 'Delete failed', description: err.message });
    }
  };

  const handleShareModule = async (file: FileType) => {
    try {
      const fullPath = file.storagePath.includes('/')
        ? file.storagePath
        : `${currentUser?.id}/${file.storagePath}`;
      const { error } = await supabase.from('learning_modules').insert({
        title: file.name.replace(/\.[^/.]+$/, ''),
        description: `Material from ${file.name}.`,
        file_url: fullPath,
        file_type: file.name.toLowerCase().endsWith('.pdf') ? 'pdf' : 'doc',
        file_size: file.size,
        author_id: currentUser?.id,
        organization_id: currentUser?.organizationId,
      });
      if (error) throw error;
      toast({
        type: 'success',
        title: 'Shared as module',
        description: file.name,
      });
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Share failed',
        description: 'Make sure the learning_modules table exists.',
      });
    }
  };

  const downloadModuleAsPDF = async (title: string, htmlContent: string) => {
    setIsSaving(true);
    try {
      const { jsPDF } = await import('jspdf');
      const html2canvas = (await import('html2canvas')).default;

      const container = document.createElement('div');
      container.style.position = 'absolute';
      container.style.left = '-9999px';
      container.style.top = '0';
      container.style.width = '700px';
      container.style.minWidth = '700px';
      container.style.boxSizing = 'border-box';
      container.style.color = '#1f2937';
      container.style.backgroundColor = '#ffffff';
      container.style.fontFamily = 'Arial, Helvetica, sans-serif';
      container.style.lineHeight = '1.6';
      
      container.innerHTML = `
        <style>
          h1 { font-size: 22pt; font-weight: bold; margin-top: 0; margin-bottom: 14pt; border-bottom: 2px solid #e5e7eb; padding-bottom: 6pt; color: #111827; }
          h2 { font-size: 15pt; font-weight: bold; margin-top: 22pt; margin-bottom: 10pt; border-bottom: 1px solid #e5e7eb; padding-bottom: 4pt; color: #1f2937; page-break-after: avoid; }
          h3 { font-size: 12pt; font-weight: bold; margin-top: 16pt; margin-bottom: 6pt; color: #374151; page-break-after: avoid; }
          p { font-size: 10.5pt; margin-bottom: 10pt; color: #374151; }
          ul { list-style: none; padding-left: 15pt; margin-bottom: 10pt; }
          ul li { font-size: 10.5pt; margin-bottom: 4pt; color: #374151; position: relative; }
          ul li::before { content: "-"; color: #9ca3af; display: inline-block; width: 10pt; margin-left: -10pt; }
          ol { padding-left: 15pt; margin-bottom: 10pt; }
          ol li { font-size: 10.5pt; margin-bottom: 4pt; color: #374151; }
          blockquote { border-left: 3pt solid #e5e7eb; padding-left: 10pt; color: #4b5563; font-style: italic; margin: 12pt 0; }
          pre { background: #f3f4f6; padding: 10pt; border-radius: 6px; overflow-x: auto; margin-bottom: 10pt; }
          code { font-family: Courier, monospace; background: #f3f4f6; padding: 2pt 4pt; border-radius: 4px; font-size: 9.5pt; }
          table { width: 100%; border-collapse: collapse; margin: 14pt 0; }
          th, td { border: 1px solid #e5e7eb; padding: 8pt; text-align: left; font-size: 9.5pt; vertical-align: top; }
          th { background-color: #f9fafb; font-weight: bold; }
        </style>
        ${htmlContent}
      `;

      document.body.appendChild(container);

      const doc = new jsPDF({
        orientation: 'p',
        unit: 'pt',
        format: 'a4',
      });

      try {
        await doc.html(container, {
          html2canvas: {
            scale: 2,
            useCORS: true,
            logging: false,
          },
          margin: [40, 40, 40, 40],
          autoPaging: 'text',
          width: 515,
          windowWidth: 700,
          x: 40,
          y: 40,
        });
        doc.save(`${title.replace(/\s+/g, '_')}.pdf`);
      } finally {
        document.body.removeChild(container);
      }
    } catch (err: any) {
      toast({ type: 'error', title: 'Export failed', description: err.message });
    } finally {
      setIsSaving(false);
    }
  };

  const downloadModuleAsDOC = (title: string, htmlContent: string) => {
    const docHtml = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' 
            xmlns:w='urn:schemas-microsoft-com:office:word' 
            xmlns='http://www.w3.org/TR/REC-html40'>
      <head>
        <title>${title}</title>
        <!--[if gte mso 9]>
        <xml>
          <w:WordDocument>
            <w:View>Print</w:View>
            <w:Zoom>100</w:Zoom>
          </w:WordDocument>
        </xml>
        <![endif]-->
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #111111; }
          h1 { font-size: 24pt; font-weight: bold; margin-bottom: 12pt; border-bottom: 1px solid #ddd; padding-bottom: 6pt; }
          h2 { font-size: 16pt; font-weight: bold; margin-top: 18pt; margin-bottom: 8pt; border-bottom: 1px solid #eee; padding-bottom: 4pt; }
          h3 { font-size: 13pt; font-weight: bold; margin-top: 14pt; margin-bottom: 6pt; }
          p { font-size: 11pt; margin-bottom: 8pt; }
          ul, ol { margin-bottom: 8pt; }
          li { font-size: 11pt; }
          blockquote { border-left: 3pt solid #ccc; padding-left: 10pt; color: #555555; font-style: italic; margin: 10pt 0; }
          table { width: 100%; border-collapse: collapse; margin: 12pt 0; }
          th, td { border: 1px solid #cccccc; padding: 6pt; text-align: left; font-size: 10.5pt; }
          th { background-color: #f2f2f2; font-weight: bold; }
        </style>
      </head>
      <body>
        ${htmlContent}
      </body>
      </html>
    `;
    const blob = new Blob(['\ufeff' + docHtml], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/\s+/g, '_')}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleGenerateModule = async () => {
    if (!genModuleTitle.trim()) {
      toast({ type: 'error', title: 'Input required', description: 'Please enter a module title.' });
      return;
    }
    setIsGeneratingModule(true);
    try {
      const htmlContent = await generateModuleContent(
        genModuleTitle,
        genModulePrompt
      );
      setGeneratedContent(htmlContent);
      setGenModuleStep('preview');
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Generation failed',
        description: err.message || 'An error occurred during generation.',
      });
    } finally {
      setIsGeneratingModule(false);
    }
  };

  const handleSaveGeneratedModule = async () => {
    if (!generatedContent) return;
    setIsSaving(true);
    try {
      const { jsPDF } = await import('jspdf');
      const html2canvas = (await import('html2canvas')).default;

      // Render & generate PDF Blob client-side
      const doc = new jsPDF({
        orientation: 'p',
        unit: 'pt',
        format: 'a4',
      });

      const container = document.createElement('div');
      container.className = 'pdf-render-container';
      container.style.position = 'absolute';
      container.style.left = '-9999px';
      container.style.top = '0';
      container.style.width = '700px';
      container.style.minWidth = '700px';
      container.style.boxSizing = 'border-box';
      container.style.color = '#1f2937';
      container.style.backgroundColor = '#ffffff';
      container.style.fontFamily = 'Arial, Helvetica, sans-serif';
      container.style.lineHeight = '1.6';
      
      container.innerHTML = `
        <style>
          h1 { font-size: 22pt; font-weight: bold; margin-top: 0; margin-bottom: 14pt; border-bottom: 2px solid #e5e7eb; padding-bottom: 6pt; color: #111827; }
          h2 { font-size: 15pt; font-weight: bold; margin-top: 22pt; margin-bottom: 10pt; border-bottom: 1px solid #e5e7eb; padding-bottom: 4pt; color: #1f2937; page-break-after: avoid; }
          h3 { font-size: 12pt; font-weight: bold; margin-top: 16pt; margin-bottom: 6pt; color: #374151; page-break-after: avoid; }
          p { font-size: 10.5pt; margin-bottom: 10pt; color: #374151; }
          ul { list-style: none; padding-left: 15pt; margin-bottom: 10pt; }
          ul li { font-size: 10.5pt; margin-bottom: 4pt; color: #374151; position: relative; }
          ul li::before { content: "-"; color: #9ca3af; display: inline-block; width: 10pt; margin-left: -10pt; }
          ol { padding-left: 15pt; margin-bottom: 10pt; }
          ol li { font-size: 10.5pt; margin-bottom: 4pt; color: #374151; }
          blockquote { border-left: 3pt solid #e5e7eb; padding-left: 10pt; color: #4b5563; font-style: italic; margin: 12pt 0; }
          pre { background: #f3f4f6; padding: 10pt; border-radius: 6px; overflow-x: auto; margin-bottom: 10pt; }
          code { font-family: Courier, monospace; background: #f3f4f6; padding: 2pt 4pt; border-radius: 4px; font-size: 9.5pt; }
          table { width: 100%; border-collapse: collapse; margin: 14pt 0; }
          th, td { border: 1px solid #e5e7eb; padding: 8pt; text-align: left; font-size: 9.5pt; vertical-align: top; }
          th { background-color: #f9fafb; font-weight: bold; }
        </style>
        ${generatedContent}
      `;

      document.body.appendChild(container);

      let pdfBlob: Blob;
      try {
        await doc.html(container, {
          html2canvas: {
            scale: 2,
            useCORS: true,
            logging: false,
          },
          margin: [40, 40, 40, 40],
          autoPaging: 'text',
          width: 515,
          windowWidth: 700,
          x: 40,
          y: 40,
        });
        pdfBlob = doc.output('blob');
      } finally {
        document.body.removeChild(container);
      }

      const sanitizedTitle = genModuleTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
      const fileName = `${sanitizedTitle}_${Date.now()}.pdf`;
      const filePath = `${currentUser.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('materials')
        .upload(filePath, pdfBlob, {
          contentType: 'application/pdf',
        });
      if (uploadError) throw uploadError;

      const sizeInKb = pdfBlob.size / 1024;
      const fileSizeStr = sizeInKb > 1024 
        ? `${(sizeInKb / 1024).toFixed(1)} MB` 
        : `${sizeInKb.toFixed(0)} KB`;

      const { data: dbFile, error: dbError } = await supabase
        .from('files')
        .insert({
          name: `${genModuleTitle.trim()}.pdf`,
          size: fileSizeStr,
          folder_id: currentFolderId,
          created_by: currentUser.id,
          storage_path: filePath,
        })
        .select()
        .single();
      if (dbError) throw dbError;

      setFiles((prev) => [
        {
          id: dbFile.id,
          name: dbFile.name,
          size: dbFile.size,
          folderId: dbFile.folder_id,
          createdAt: new Date(dbFile.created_at).toLocaleDateString(),
          storagePath: dbFile.storage_path,
        },
        ...prev,
      ]);

      toast({
        type: 'success',
        title: 'Module saved',
        description: `"${genModuleTitle}" has been saved as a PDF to your documents.`,
      });

      setGenModuleTitle('');
      setGenModulePrompt('');
      setGenModuleTrackId('');
      setGeneratedContent('');
      setGenModuleStep('input');
      setIsGenerateModuleModalOpen(false);
    } catch (error: any) {
      toast({ type: 'error', title: 'Save failed', description: error.message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSetAsTest = (quiz: QuizType) => {
    setTargetQuiz(quiz);
    setActivateConfig({
      title: quiz.title,
      rules: quiz.rules || DEFAULT_TEST_RULES,
      time: String(Math.round((quiz.durationSeconds || 1200) / 60)),
      proctorMode: !!quiz.proctorMode,
    });
    setIsActivateModalOpen(true);
  };

  const confirmActivation = async () => {
    if (!targetQuiz) return;
    const quizData = {
      ...targetQuiz,
      title: activateConfig.title,
      durationSeconds: parseInt(activateConfig.time) * 60,
      rules: activateConfig.rules,
      proctorMode: activateConfig.proctorMode,
    };
    try {
      await supabase
        .from('quizzes')
        .update({
          title: activateConfig.title,
          duration_seconds: parseInt(activateConfig.time) * 60,
          rules: activateConfig.rules,
          proctor_mode: activateConfig.proctorMode,
        })
        .eq('id', targetQuiz.id);
      // Reflect the new proctor flag locally so the badge in the list updates
      // without waiting for a refetch.
      setQuizzes((prev) =>
        prev.map((q) =>
          q.id === targetQuiz.id
            ? {
                ...q,
                title: activateConfig.title,
                rules: activateConfig.rules,
                durationSeconds: parseInt(activateConfig.time) * 60,
                proctorMode: activateConfig.proctorMode,
              }
            : q
        )
      );
      await setActiveTest(quizData);
      setIsActivateModalOpen(false);
    } catch (err: any) {
      toast({ type: 'error', title: 'Activation failed', description: err.message });
    }
  };

  const handleRefineSavedQuiz = () => {
    if (!selectedQuiz) return;
    setResults([...selectedQuiz.questions]);
    setActiveFileName(selectedQuiz.title);
    setIsRefining(true);
  };

  const handleImageUpload = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      if (file.size > 500 * 1024) {
        toast({
          type: 'error',
          title: 'Image too large',
          description: 'Maximum 500KB.',
        });
        reject(new Error('File too large'));
        return;
      }
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
      if (!allowedTypes.includes(file.type)) {
        toast({
          type: 'error',
          title: 'Unsupported format',
          description: 'JPG or PNG only.',
        });
        reject(new Error('Invalid file type'));
        return;
      }
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (error) => reject(error);
    });
  };

  const handleSaveQuiz = async () => {
    if (!currentUser || results.length === 0) return;
    setIsSaving(true);
    try {
      const userId = currentUser?.id && currentUser.id.includes('-') ? currentUser.id : null;
      let targetQuizId = selectedQuiz?.id;

      if (!targetQuizId) {
        const { data: quizData, error: quizError } = await supabase
          .from('quizzes')
          .insert({
            title: activeFileName.split('.')[0] || 'New Quiz',
            created_by: userId,
            description: `Generated from ${activeFileName || 'manual edit'}`,
            folder_id: currentQuizFolderId,
            organization_id: currentUser?.organizationId,
          })
          .select()
          .single();
        if (quizError) throw quizError;
        targetQuizId = quizData.id;
      } else {
        const { error: deleteError } = await supabase
          .from('questions')
          .delete()
          .eq('quiz_id', targetQuizId);
        if (deleteError) throw deleteError;
      }

      const questionsToInsert = results.map((q) => ({
        quiz_id: targetQuizId,
        text: q.text,
        options: q.options,
        correct_answer_index: q.correctAnswerIndex,
        correct_answer_text: q.correctAnswerText,
        image_url: q.imageUrl,
        option_images: q.optionImages,
      }));

      const { error: qError } = await supabase.from('questions').insert(questionsToInsert);
      if (qError) throw qError;

      if (!selectedQuiz) {
        const newQuiz: QuizType = {
          id: targetQuizId!,
          title: activeFileName.split('.')[0] || 'New Quiz',
          questions: results,
          folderId: currentQuizFolderId,
          createdAt: new Date().toISOString().split('T')[0],
        };
        setQuizzes([newQuiz, ...quizzes]);
      } else {
        setQuizzes(
          quizzes.map((q) => (q.id === targetQuizId ? { ...q, questions: results } : q)),
        );
      }

      toast({
        type: 'success',
        title: selectedQuiz ? 'Quiz updated' : 'Quiz saved',
      });

      setIsRefining(false);
      setResults([]);
      if (selectedQuiz) setSelectedQuiz({ ...selectedQuiz, questions: [...results] });
    } catch (error: any) {
      toast({ type: 'error', title: 'Save failed', description: error.message });
    } finally {
      setIsSaving(false);
    }
  };

  // ─── Helpers ───────────────────────────────────────────────
  const getFolderPath = (folderId: string | null, type: 'file' | 'quiz'): FolderType[] => {
    const path: FolderType[] = [];
    let currentId = folderId;
    const allFolders = type === 'file' ? folders : quizFolders;
    while (currentId) {
      const folder = allFolders.find((f) => f.id === currentId);
      if (!folder) break;
      path.unshift(folder);
      currentId = folder.parent_id || null;
    }
    return path;
  };

  const docPath = getFolderPath(currentFolderId, 'file');
  const quizPath = getFolderPath(currentQuizFolderId, 'quiz');
  const filteredFolders = folders.filter((f) => (f.parent_id || null) === currentFolderId);
  const filteredFiles = files.filter((f) => f.folderId === currentFolderId);
  const filteredQuizFolders = quizFolders.filter(
    (f) => (f.parent_id || null) === currentQuizFolderId,
  );
  const filteredQuizzes = quizzes.filter((q) => q.folderId === currentQuizFolderId);

  // Workspace state
  const hasWorkspace =
    isGenerating ||
    results.length > 0 ||
    selectedQuiz ||
    (selectedFile && (isFilePreviewLoading || filePreviewUrl));

  const closeWorkspace = () => {
    setSelectedFile(null);
    setFilePreviewUrl(null);
    setSelectedQuiz(null);
    setResults([]);
    setIsRefining(false);
  };

  return (
    <div className="space-y-6 fade-in pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--color-border)] pb-5">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text)] tracking-tight">
            File manager
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            Upload documents, generate quizzes, and organize your library.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setIsGenerateModuleModalOpen(true)} variant="secondary" className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            Generate module
          </Button>
          <Button onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
            {isUploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            Upload
          </Button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            className="hidden"
            accept=".pdf,.doc,.docx"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[var(--color-border)] -mb-px">
        <TabButton
          active={tab === 'docs'}
          onClick={() => setTab('docs')}
          label="Documents"
          count={files.length}
        />
        <TabButton
          active={tab === 'quizzes'}
          onClick={() => setTab('quizzes')}
          label="Quizzes"
          count={quizzes.length}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Library column */}
        <div className={`lg:col-span-5 min-w-0 ${hasWorkspace ? 'hidden lg:block' : ''}`}>
          {tab === 'docs' ? (
            <DocsSection
              folders={filteredFolders}
              files={filteredFiles}
              allFiles={files}
              docPath={docPath}
              currentFolderId={currentFolderId}
              selectedFileId={selectedFile?.id}
              activeFileName={activeFileName}
              isGenerating={isGenerating}
              onSelectFile={handleFileSelect}
              onOpenFolder={(id) => setCurrentFolderId(id)}
              onAddFolder={() => setIsFolderModalOpen(true)}
              onRenameFolder={(folder) => {
                setFolderToEdit(folder);
                setNewFolderName(folder.name);
                setIsFolderEditModalOpen(true);
              }}
              onDeleteFolder={(folder) => {
                setFolderToDelete(folder);
                setIsFolderDeleteModalOpen(true);
              }}
              onGenerate={(name) => startAIGeneration(name)}
              onMoveFile={(file) => {
                setMovingFile(file);
                setIsMoveModalOpen(true);
              }}
              onShareFile={(file) => {
                setFileToShare(file);
                setIsShareModalOpen(true);
              }}
              onDeleteFile={(file) => {
                setFileToDelete(file);
                setIsFileDeleteModalOpen(true);
              }}
            />
          ) : (
            <QuizzesSection
              folders={filteredQuizFolders}
              quizzes={filteredQuizzes}
              allQuizzes={quizzes}
              quizPath={quizPath}
              currentFolderId={currentQuizFolderId}
              activeTestId={activeTestId}
              selectedQuizId={selectedQuiz?.id}
              onSelectQuiz={(q) => {
                setSelectedQuiz(q);
                setSelectedFile(null);
                setFilePreviewUrl(null);
                setResults([]);
              }}
              onOpenFolder={(id) => setCurrentQuizFolderId(id)}
              onAddFolder={() => setIsQuizFolderModalOpen(true)}
              onRenameFolder={(folder) => {
                setQuizFolderToEdit(folder);
                setNewQuizFolderName(folder.name);
                setIsQuizFolderEditModalOpen(true);
              }}
              onDeleteFolder={(folder) => {
                setQuizFolderToDelete(folder);
                setIsQuizFolderDeleteModalOpen(true);
              }}
              onSetAsTest={(q) => handleSetAsTest(q)}
              onMoveQuiz={(q) => {
                setMovingQuiz(q);
                setIsQuizMoveModalOpen(true);
              }}
              onDeleteQuiz={(q) => {
                setQuizToDelete(q);
                setIsDeleteConfirmOpen(true);
              }}
            />
          )}
        </div>

        {/* Workspace column */}
        <div
          className={`lg:col-span-7 min-w-0 ${
            hasWorkspace ? 'block' : 'hidden lg:block'
          }`}
        >
          <Workspace
            isGenerating={isGenerating}
            generationStep={generationStep}
            steps={steps}
            results={results}
            setResults={setResults}
            selectedQuiz={selectedQuiz}
            selectedFile={selectedFile}
            filePreviewUrl={filePreviewUrl}
            isFilePreviewLoading={isFilePreviewLoading}
            isRefining={isRefining}
            isSaving={isSaving}
            activeTestId={activeTestId}
            onCloseWorkspace={closeWorkspace}
            onToggleRefine={() => setIsRefining(!isRefining)}
            onSaveQuiz={handleSaveQuiz}
            onRefineSavedQuiz={handleRefineSavedQuiz}
            onCancelRefine={() => {
              setIsRefining(false);
              setResults([]);
            }}
            onSetAsTest={handleSetAsTest}
            onUploadImage={handleImageUpload}
          />
        </div>
      </div>

      {/* ─── Modals ─────────────────────────────────────────── */}
      <Modal
        isOpen={isFolderModalOpen}
        onClose={() => setIsFolderModalOpen(false)}
        title="New folder"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleCreateFolder();
          }}
          className="space-y-4"
        >
          <div>
            <Label htmlFor="folder-name">Name</Label>
            <Input
              id="folder-name"
              placeholder="e.g. Mathematics"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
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
        isOpen={isQuizFolderModalOpen}
        onClose={() => setIsQuizFolderModalOpen(false)}
        title="New quiz folder"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleCreateQuizFolder();
          }}
          className="space-y-4"
        >
          <div>
            <Label htmlFor="qf-name">Name</Label>
            <Input
              id="qf-name"
              placeholder="e.g. Final Exams 2026"
              value={newQuizFolderName}
              onChange={(e) => setNewQuizFolderName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsQuizFolderModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!newQuizFolderName.trim()}>
              Create
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isFolderEditModalOpen}
        onClose={() => {
          setIsFolderEditModalOpen(false);
          setFolderToEdit(null);
          setNewFolderName('');
        }}
        title="Rename folder"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleUpdateFolder();
          }}
          className="space-y-4"
        >
          <div>
            <Label htmlFor="rename-folder">New name</Label>
            <Input
              id="rename-folder"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsFolderEditModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!newFolderName.trim()}>
              Save
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isQuizFolderEditModalOpen}
        onClose={() => setIsQuizFolderEditModalOpen(false)}
        title="Rename quiz folder"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleRenameQuizFolder();
          }}
          className="space-y-4"
        >
          <div>
            <Label htmlFor="rename-qf">New name</Label>
            <Input
              id="rename-qf"
              value={newQuizFolderName}
              onChange={(e) => setNewQuizFolderName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsQuizFolderEditModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={!newQuizFolderName.trim()}>
              Save
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isMoveModalOpen}
        onClose={() => setIsMoveModalOpen(false)}
        title="Move file"
        description={movingFile ? `Choose a destination for "${movingFile.name}"` : ''}
      >
        <FolderPicker
          allFolders={folders}
          rootLabel="Root"
          onSelect={(id) => handleMoveFile(id)}
        />
      </Modal>

      <Modal
        isOpen={isQuizMoveModalOpen}
        onClose={() => setIsQuizMoveModalOpen(false)}
        title="Move quiz"
        description={movingQuiz ? `Choose a destination for "${movingQuiz.title}"` : ''}
      >
        <FolderPicker
          allFolders={quizFolders}
          rootLabel="Root"
          onSelect={(id) => handleMoveQuiz(id)}
        />
      </Modal>

      <Modal
        isOpen={isActivateModalOpen}
        onClose={() => setIsActivateModalOpen(false)}
        title="Activate test"
        description="Configure how students will see this test."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            confirmActivation();
          }}
          className="space-y-4"
        >
          <div>
            <Label htmlFor="act-title">Test title</Label>
            <Input
              id="act-title"
              value={activateConfig.title}
              onChange={(e) =>
                setActivateConfig({ ...activateConfig, title: e.target.value })
              }
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <Label htmlFor="act-rules" className="mb-0">
                Rules &amp; instructions
              </Label>
              <button
                type="button"
                onClick={() =>
                  setActivateConfig({
                    ...activateConfig,
                    rules: DEFAULT_TEST_RULES,
                  })
                }
                className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
              >
                Use default
              </button>
            </div>
            <textarea
              id="act-rules"
              className="input-field min-h-[100px] resize-y leading-relaxed"
              value={activateConfig.rules}
              onChange={(e) =>
                setActivateConfig({ ...activateConfig, rules: e.target.value })
              }
              placeholder="What should students keep in mind during the test?"
            />
            {targetQuiz?.rules && targetQuiz.rules === activateConfig.rules && (
              <p className="text-xs text-[var(--color-text-dim)] mt-1.5">
                Loaded from this quiz&rsquo;s saved settings.
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="act-time">Duration (minutes)</Label>
            <Input
              id="act-time"
              type="number"
              className="font-mono"
              min={1}
              value={activateConfig.time}
              onChange={(e) =>
                setActivateConfig({ ...activateConfig, time: e.target.value })
              }
            />
          </div>
          {/* Proctor mode toggle */}
          <label
            htmlFor="act-proctor"
            className="flex items-start gap-3 p-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]/40 cursor-pointer hover:border-[var(--color-border-strong)] transition-colors"
          >
            <input
              id="act-proctor"
              type="checkbox"
              checked={activateConfig.proctorMode}
              onChange={(e) =>
                setActivateConfig({
                  ...activateConfig,
                  proctorMode: e.target.checked,
                })
              }
              className="mt-0.5 w-4 h-4 accent-[var(--color-text)]"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-medium text-[var(--color-text)] flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Proctor mode
                </span>
                <Badge variant={activateConfig.proctorMode ? 'warning' : 'muted'}>
                  {activateConfig.proctorMode ? 'On' : 'Off'}
                </Badge>
              </div>
              <p className="text-xs text-[var(--color-text-dim)] mt-1 leading-relaxed">
                Track tab switches and require fullscreen during the test. Auto-submit
                after repeated violations.
              </p>
            </div>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsActivateModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Activate</Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isGenerateModuleModalOpen}
        onClose={() => !isGeneratingModule && !isSaving && setIsGenerateModuleModalOpen(false)}
        title={genModuleStep === 'input' ? "Generate module with AI" : "Review Generated Module"}
        description={
          genModuleStep === 'input'
            ? "Gemini will write a comprehensive learning module as a PDF document for your library."
            : `Draft content for "${genModuleTitle}"`
        }
        maxWidth={genModuleStep === 'preview' ? "4xl" : "md"}
      >
        {genModuleStep === 'input' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleGenerateModule();
            }}
            className="space-y-4"
          >
            <div>
              <Label htmlFor="mod-title">Module title</Label>
              <Input
                id="mod-title"
                placeholder="e.g., Trigonometri Dasar, Grammar 101"
                value={genModuleTitle}
                onChange={(e) => setGenModuleTitle(e.target.value)}
                disabled={isGeneratingModule}
                required
              />
            </div>
            <div>
              <Label htmlFor="mod-prompt">Topic / Instructions (optional)</Label>
              <textarea
                id="mod-prompt"
                className="input-field min-h-[100px] resize-y leading-relaxed"
                placeholder="e.g., Explanation of sin/cos/tan, standard formulas, and 5 example questions with detailed answers."
                value={genModulePrompt}
                onChange={(e) => setGenModulePrompt(e.target.value)}
                disabled={isGeneratingModule}
              />
              <p className="text-[11px] text-[var(--color-text-dim)] mt-1.5 leading-relaxed">
                💡 <strong>Tips Prompt:</strong> Tuliskan topik secara spesifik, ikuti dengan elemen yang ingin disertakan (misal: teori dasar, rumus, contoh kasus nyata, latihan soal) dan target audiens (misal: siswa SMA, umum).
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="text-[10px] text-[var(--color-text-dim)] w-full mb-0.5">Saran topik / Contoh prompt:</span>
                <button
                  type="button"
                  onClick={() => setGenModulePrompt("Penjelasan lengkap mengenai konsep dasar, rumus-rumus penting, arti masing-masing variabel, beserta 3 contoh soal dengan pembahasan lengkap.")}
                  className="px-2 py-1 rounded bg-[var(--color-surface-2)] text-[10px] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-1)] border border-[var(--color-border)] transition-colors"
                >
                  Rumus &amp; Contoh Soal
                </button>
                <button
                  type="button"
                  onClick={() => setGenModulePrompt("Ringkasan materi yang padat dan terstruktur (bullet points), bagan klasifikasi materi, serta daftar istilah penting dan definisinya.")}
                  className="px-2 py-1 rounded bg-[var(--color-surface-2)] text-[10px] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-1)] border border-[var(--color-border)] transition-colors"
                >
                  Ringkasan &amp; Istilah
                </button>
                <button
                  type="button"
                  onClick={() => setGenModulePrompt("Studi kasus dunia nyata mengenai implementasi topik ini, analisis mendalam, perbandingan opsi, dan kesimpulan praktis.")}
                  className="px-2 py-1 rounded bg-[var(--color-surface-2)] text-[10px] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-1)] border border-[var(--color-border)] transition-colors"
                >
                  Studi Kasus &amp; Analisis
                </button>
              </div>
            </div>
            {isPublicOrg && visibleTracks.length > 0 && (
              <div>
                <Label>Track / Topic category</Label>
                <Select
                  value={genModuleTrackId}
                  onChange={(val) => setGenModuleTrackId(val)}
                  disabled={isGeneratingModule}
                  options={[
                    { value: '', label: '— Select track (optional) —' },
                    ...visibleTracks.map((t) => ({ value: t.id, label: t.name })),
                  ]}
                  placeholder="— Select track (optional) —"
                  size="lg"
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setIsGenerateModuleModalOpen(false)}
                disabled={isGeneratingModule}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isGeneratingModule}>
                {isGeneratingModule && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {isGeneratingModule ? 'Writing module…' : 'Generate'}
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div 
              className="w-full border border-[var(--color-border)] rounded-md bg-white p-6 overflow-y-auto max-h-[60vh] text-left"
              style={{ color: '#1a1a1a' }}
            >
              <div className="module-preview prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: generatedContent }} />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => downloadModuleAsPDF(genModuleTitle, generatedContent)}
                  className="flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => downloadModuleAsDOC(genModuleTitle, generatedContent)}
                  className="flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Download DOCX
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setGenModuleStep('input');
                    setGeneratedContent('');
                  }}
                  disabled={isSaving}
                >
                  Back / Edit
                </Button>
                <Button 
                  onClick={handleSaveGeneratedModule} 
                  disabled={isSaving}
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />}
                  {isSaving ? 'Processing…' : 'Save'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={isGenConfirmOpen}
        onClose={() => setIsGenConfirmOpen(false)}
        title="Generate questions"
        description={
          pendingFileToGen
            ? `AI will analyze "${pendingFileToGen}" and draft questions you can review and save.`
            : ''
        }
      >
        <div className="space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="mb-0">Number of questions</Label>
              <span className="text-sm font-medium text-[var(--color-text)] tabular-nums">
                {questionCount}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[10, 25, 50, 100].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setQuestionCount(num)}
                  className={`h-9 rounded-md border text-sm font-medium tabular-nums transition-colors ${
                    questionCount === num
                      ? 'bg-[var(--color-surface-2)] border-[var(--color-text)] text-[var(--color-text)]'
                      : 'bg-[var(--color-surface-1)] border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {num}
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={200}
                value={
                  ![10, 25, 50, 100].includes(questionCount) && questionCount > 0
                    ? questionCount
                    : ''
                }
                onChange={(e) => setQuestionCount(parseInt(e.target.value) || 0)}
                placeholder="Custom"
                className={`h-9 text-center rounded-md border text-sm font-medium tabular-nums focus:outline-none transition-colors ${
                  ![10, 25, 50, 100].includes(questionCount) && questionCount > 0
                    ? 'bg-[var(--color-surface-2)] border-[var(--color-text)] text-[var(--color-text)]'
                    : 'bg-[var(--color-surface-1)] border-[var(--color-border)] text-[var(--color-text-muted)] focus:border-[var(--color-border-strong)]'
                } [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none placeholder:text-[var(--color-text-subtle)]`}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => setIsGenConfirmOpen(false)}>
              Cancel
            </Button>
            <Button onClick={confirmGeneration} disabled={!questionCount || questionCount < 1}>
              Generate
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={isFolderDeleteModalOpen}
        onClose={() => {
          setIsFolderDeleteModalOpen(false);
          setFolderToDelete(null);
        }}
        onConfirm={handleDeleteFolder}
        title="Delete folder?"
        description={`"${folderToDelete?.name}" will be deleted. Files inside will move to root.`}
        confirmText="Delete"
        type="danger"
      />

      <ConfirmationModal
        isOpen={isQuizFolderDeleteModalOpen}
        onClose={() => setIsQuizFolderDeleteModalOpen(false)}
        onConfirm={handleDeleteQuizFolder}
        title="Delete quiz folder?"
        description={`"${quizFolderToDelete?.name}" will be deleted. Quizzes inside will move to root.`}
        confirmText="Delete"
        type="danger"
      />

      <ConfirmationModal
        isOpen={isFileDeleteModalOpen}
        onClose={() => setIsFileDeleteModalOpen(false)}
        onConfirm={handleDeleteFile}
        title="Delete file?"
        description={`"${fileToDelete?.name}" will be permanently removed.`}
        confirmText="Delete"
        type="danger"
      />

      <ConfirmationModal
        isOpen={isDeleteConfirmOpen}
        onClose={() => {
          setIsDeleteConfirmOpen(false);
          setQuizToDelete(null);
        }}
        onConfirm={() => quizToDelete && handleDeleteQuiz(quizToDelete)}
        title="Delete quiz?"
        description={`"${quizToDelete?.title}" and all its results will be permanently removed.`}
        confirmText="Delete"
        type="danger"
      />

      <ConfirmationModal
        isOpen={isShareModalOpen}
        onClose={() => {
          setIsShareModalOpen(false);
          setFileToShare(null);
        }}
        onConfirm={() => fileToShare && handleShareModule(fileToShare)}
        title="Share as module?"
        description={`"${fileToShare?.name}" will be visible to all students in your school under the Modules section.`}
        confirmText="Share"
      />
    </div>
  );
}


// ─── Tab button ─────────────────────────────────────────────
function TabButton({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      onClick={onClick}
      className={`relative flex items-center gap-2 px-3 py-2.5 text-sm font-medium transition-colors ${
        active
          ? 'text-[var(--color-text)]'
          : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
      }`}
    >
      {label}
      <span
        className={`text-xs tabular-nums ${
          active ? 'text-[var(--color-text-muted)]' : 'text-[var(--color-text-dim)]'
        }`}
      >
        {count}
      </span>
      {active && (
        <span className="absolute bottom-0 left-0 right-0 h-px bg-[var(--color-text)]" />
      )}
    </button>
  );
}

// ─── Breadcrumb ─────────────────────────────────────────────
function Breadcrumb({
  rootLabel,
  path,
  onSelect,
}: {
  rootLabel: string;
  path: FolderType[];
  onSelect: (id: string | null) => void;
}) {
  return (
    <div className="flex items-center flex-wrap gap-1 text-xs text-[var(--color-text-muted)]">
      <button
        onClick={() => onSelect(null)}
        className={`hover:text-[var(--color-text)] transition-colors ${
          path.length === 0 ? 'text-[var(--color-text)]' : ''
        }`}
      >
        {rootLabel}
      </button>
      {path.map((folder, index) => (
        <React.Fragment key={folder.id}>
          <ChevronRight className="w-3 h-3 text-[var(--color-text-subtle)]" />
          <button
            onClick={() => onSelect(folder.id)}
            className={`hover:text-[var(--color-text)] transition-colors truncate max-w-[160px] ${
              index === path.length - 1 ? 'text-[var(--color-text)]' : ''
            }`}
          >
            {folder.name}
          </button>
        </React.Fragment>
      ))}
    </div>
  );
}

// ─── List row (folder / file / quiz) ────────────────────────
interface ListRowProps {
  key?: string;
  icon: React.ReactNode;
  name: string;
  meta?: string;
  isActive?: boolean;
  badge?: React.ReactNode;
  onOpen: () => void;
  actions: { label: string; icon: React.ReactNode; onClick: () => void; danger?: boolean }[];
}

function ListRow({ icon, name, meta, isActive, badge, onOpen, actions }: ListRowProps) {
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    };
    if (showMenu) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showMenu]);

  return (
    <div
      className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-md border transition-colors ${
        isActive
          ? 'border-[var(--color-border-strong)] bg-[var(--color-surface-2)]'
          : 'border-[var(--color-border)] bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-2)]'
      }`}
    >
      <button
        onClick={onOpen}
        className="flex-1 min-w-0 flex items-center gap-3 text-left"
      >
        <span className="shrink-0 text-[var(--color-text-muted)]">{icon}</span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-[var(--color-text)] truncate">{name}</p>
          {meta && <p className="text-xs text-[var(--color-text-dim)] mt-0.5">{meta}</p>}
        </div>
        {badge}
      </button>

      <div className="relative shrink-0" ref={menuRef}>
        <button
          onClick={() => setShowMenu((s) => !s)}
          className="p-1.5 rounded-md text-[var(--color-text-dim)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-1)] transition-colors"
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
              className="absolute right-0 top-full mt-1 z-50 min-w-[180px] bg-[var(--color-surface-1)] border border-[var(--color-border)] rounded-md shadow-lg overflow-hidden"
            >
              {actions.map((action, i) => (
                <button
                  key={i}
                  onClick={() => {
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

// ─── Folder tile (grid view) ────────────────────────────────
interface FolderTileProps {
  key?: string;
  name: string;
  meta?: string;
  onOpen: () => void;
  actions: { label: string; icon: React.ReactNode; onClick: () => void; danger?: boolean }[];
}

function FolderTile({ name, meta, onOpen, actions }: FolderTileProps) {
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    };
    if (showMenu) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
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

// ─── Documents section ──────────────────────────────────────
function DocsSection({
  folders,
  files,
  allFiles,
  docPath,
  currentFolderId,
  selectedFileId,
  activeFileName,
  isGenerating,
  onSelectFile,
  onOpenFolder,
  onAddFolder,
  onRenameFolder,
  onDeleteFolder,
  onGenerate,
  onMoveFile,
  onShareFile,
  onDeleteFile,
}: {
  folders: FolderType[];
  files: FileType[];
  allFiles: FileType[];
  docPath: FolderType[];
  currentFolderId: string | null;
  selectedFileId?: string;
  activeFileName: string;
  isGenerating: boolean;
  onSelectFile: (file: FileType) => void;
  onOpenFolder: (id: string | null) => void;
  onAddFolder: () => void;
  onRenameFolder: (folder: FolderType) => void;
  onDeleteFolder: (folder: FolderType) => void;
  onGenerate: (name: string) => void;
  onMoveFile: (file: FileType) => void;
  onShareFile: (file: FileType) => void;
  onDeleteFile: (file: FileType) => void;
}) {
  const isEmpty = folders.length === 0 && files.length === 0;

  return (
    <div className="space-y-6 pt-1">
      <div className="flex items-center justify-between gap-2 py-3 border-b border-[var(--color-border)]">
        <Breadcrumb rootLabel="Documents" path={docPath} onSelect={onOpenFolder} />
        <Button variant="secondary" size="sm" onClick={onAddFolder}>
          <FolderPlus className="w-3.5 h-3.5" />
          New folder
        </Button>
      </div>

      {isEmpty ? (
        <div className="surface p-8 text-center">
          <FileText className="w-5 h-5 text-[var(--color-text-subtle)] mx-auto mb-3" />
          <p className="text-sm text-[var(--color-text-muted)] mb-1">
            {currentFolderId ? 'This folder is empty' : 'No documents yet'}
          </p>
          <p className="text-xs text-[var(--color-text-dim)]">
            Upload PDF or DOC files to get started.
          </p>
        </div>
      ) : (
        <>
          {/* Folder grid */}
          {folders.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--color-text-muted)] px-0.5">
                Folders
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-2">
                {folders.map((folder) => {
                  const childCount = allFiles.filter(
                    (f) => f.folderId === folder.id,
                  ).length;
                  return (
                    <FolderTile
                      key={folder.id}
                      name={folder.name}
                      meta={`${childCount} ${childCount === 1 ? 'file' : 'files'}`}
                      onOpen={() => onOpenFolder(folder.id)}
                      actions={[
                        {
                          label: 'Rename',
                          icon: <Edit2 className="w-3.5 h-3.5" />,
                          onClick: () => onRenameFolder(folder),
                        },
                        {
                          label: 'Delete folder',
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          onClick: () => onDeleteFolder(folder),
                          danger: true,
                        },
                      ]}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* File list */}
          {files.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--color-text-muted)] px-0.5">
                Files
              </p>
              <div className="space-y-1.5">
                {files.map((file) => {
                  const isActive =
                    selectedFileId === file.id ||
                    (activeFileName === file.name && isGenerating);
                  return (
                    <ListRow
                      key={file.id}
                      icon={<FileText className="w-4 h-4" />}
                      name={file.name}
                      meta={file.size}
                      isActive={isActive}
                      onOpen={() => onSelectFile(file)}
                      actions={[
                        {
                          label: 'Generate quiz',
                          icon: <Sparkles className="w-3.5 h-3.5" />,
                          onClick: () => onGenerate(file.name),
                        },
                        {
                          label: 'Preview',
                          icon: <Eye className="w-3.5 h-3.5" />,
                          onClick: () => onSelectFile(file),
                        },
                        {
                          label: 'Move to folder',
                          icon: <FolderInput className="w-3.5 h-3.5" />,
                          onClick: () => onMoveFile(file),
                        },
                        {
                          label: 'Share as module',
                          icon: <Share2 className="w-3.5 h-3.5" />,
                          onClick: () => onShareFile(file),
                        },
                        {
                          label: 'Delete',
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          onClick: () => onDeleteFile(file),
                          danger: true,
                        },
                      ]}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─── Quizzes section ────────────────────────────────────────
function QuizzesSection({
  folders,
  quizzes,
  allQuizzes,
  quizPath,
  currentFolderId,
  activeTestId,
  selectedQuizId,
  onSelectQuiz,
  onOpenFolder,
  onAddFolder,
  onRenameFolder,
  onDeleteFolder,
  onSetAsTest,
  onMoveQuiz,
  onDeleteQuiz,
}: {
  folders: FolderType[];
  quizzes: QuizType[];
  allQuizzes: QuizType[];
  quizPath: FolderType[];
  currentFolderId: string | null;
  activeTestId?: string;
  selectedQuizId?: string;
  onSelectQuiz: (q: QuizType) => void;
  onOpenFolder: (id: string | null) => void;
  onAddFolder: () => void;
  onRenameFolder: (folder: FolderType) => void;
  onDeleteFolder: (folder: FolderType) => void;
  onSetAsTest: (q: QuizType) => void;
  onMoveQuiz: (q: QuizType) => void;
  onDeleteQuiz: (q: QuizType) => void;
}) {
  const isEmpty = folders.length === 0 && quizzes.length === 0;

  return (
    <div className="space-y-6 pt-1">
      <div className="flex items-center justify-between gap-2 py-3 border-b border-[var(--color-border)]">
        <Breadcrumb rootLabel="All quizzes" path={quizPath} onSelect={onOpenFolder} />
        <Button variant="secondary" size="sm" onClick={onAddFolder}>
          <FolderPlus className="w-3.5 h-3.5" />
          New folder
        </Button>
      </div>

      {isEmpty ? (
        <div className="surface p-8 text-center">
          <ListTodo className="w-5 h-5 text-[var(--color-text-subtle)] mx-auto mb-3" />
          <p className="text-sm text-[var(--color-text-muted)] mb-1">
            {currentFolderId ? 'This folder is empty' : 'No quizzes yet'}
          </p>
          <p className="text-xs text-[var(--color-text-dim)]">
            Generate from a document or create one in the Builder.
          </p>
        </div>
      ) : (
        <>
          {/* Folder grid */}
          {folders.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--color-text-muted)] px-0.5">
                Folders
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-2">
                {folders.map((folder) => {
                  const childCount = allQuizzes.filter(
                    (q) => q.folderId === folder.id,
                  ).length;
                  return (
                    <FolderTile
                      key={folder.id}
                      name={folder.name}
                      meta={`${childCount} ${childCount === 1 ? 'quiz' : 'quizzes'}`}
                      onOpen={() => onOpenFolder(folder.id)}
                      actions={[
                        {
                          label: 'Rename',
                          icon: <Edit2 className="w-3.5 h-3.5" />,
                          onClick: () => onRenameFolder(folder),
                        },
                        {
                          label: 'Delete folder',
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          onClick: () => onDeleteFolder(folder),
                          danger: true,
                        },
                      ]}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Quiz list */}
          {quizzes.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--color-text-muted)] px-0.5">
                Quizzes
              </p>
              <div className="space-y-1.5">
                {quizzes.map((quiz) => {
                  const isActiveTest = activeTestId === quiz.id;
                  return (
                    <ListRow
                      key={quiz.id}
                      icon={<ListTodo className="w-4 h-4" />}
                      name={quiz.title}
                      meta={`${quiz.questions.length} ${
                        quiz.questions.length === 1 ? 'question' : 'questions'
                      }`}
                      isActive={selectedQuizId === quiz.id || isActiveTest}
                      badge={
                        isActiveTest ? (
                          <Badge variant="success" className="ml-2 shrink-0">
                            Live
                          </Badge>
                        ) : null
                      }
                      onOpen={() => onSelectQuiz(quiz)}
                      actions={[
                        {
                          label: isActiveTest
                            ? 'Currently active'
                            : 'Set as active test',
                          icon: <Play className="w-3.5 h-3.5" />,
                          onClick: () => onSetAsTest(quiz),
                        },
                        {
                          label: 'Move to folder',
                          icon: <FolderInput className="w-3.5 h-3.5" />,
                          onClick: () => onMoveQuiz(quiz),
                        },
                        {
                          label: 'Delete',
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          onClick: () => onDeleteQuiz(quiz),
                          danger: true,
                        },
                      ]}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}


// ─── Folder picker (used in move modals) ────────────────────
function FolderPicker({
  allFolders,
  rootLabel,
  onSelect,
}: {
  allFolders: FolderType[];
  rootLabel: string;
  onSelect: (id: string | null) => void;
}) {
  const rootFolders = allFolders.filter((f) => !f.parent_id);

  return (
    <div className="space-y-1.5 max-h-[60vh] overflow-y-auto -mx-1 px-1">
      <button
        onClick={() => onSelect(null)}
        className="w-full flex items-center gap-3 p-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-2)] transition-colors text-left"
      >
        <Folder className="w-4 h-4 text-[var(--color-text-muted)]" />
        <span className="text-sm font-medium text-[var(--color-text)]">{rootLabel}</span>
      </button>
      {rootFolders.map((folder) => (
        <FolderPickerNode
          key={folder.id}
          folder={folder}
          allFolders={allFolders}
          depth={0}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

function FolderPickerNode({
  folder,
  allFolders,
  depth,
  onSelect,
}: {
  key?: string;
  folder: FolderType;
  allFolders: FolderType[];
  depth: number;
  onSelect: (id: string | null) => void;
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
            <FolderPickerNode
              key={child.id}
              folder={child}
              allFolders={allFolders}
              depth={depth + 1}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Workspace ──────────────────────────────────────────────
function Workspace({
  isGenerating,
  generationStep,
  steps,
  results,
  setResults,
  selectedQuiz,
  selectedFile,
  filePreviewUrl,
  isFilePreviewLoading,
  isRefining,
  isSaving,
  activeTestId,
  onCloseWorkspace,
  onToggleRefine,
  onSaveQuiz,
  onRefineSavedQuiz,
  onCancelRefine,
  onSetAsTest,
  onUploadImage,
}: {
  isGenerating: boolean;
  generationStep: number;
  steps: string[];
  results: GeneratedQuestion[];
  setResults: React.Dispatch<React.SetStateAction<GeneratedQuestion[]>>;
  selectedQuiz: QuizType | null;
  selectedFile: FileType | null;
  filePreviewUrl: string | null;
  isFilePreviewLoading: boolean;
  isRefining: boolean;
  isSaving: boolean;
  activeTestId?: string;
  onCloseWorkspace: () => void;
  onToggleRefine: () => void;
  onSaveQuiz: () => void;
  onRefineSavedQuiz: () => void;
  onCancelRefine: () => void;
  onSetAsTest: (q: QuizType) => void;
  onUploadImage: (file: File) => Promise<string>;
}) {
  // Generating
  if (isGenerating) {
    return (
      <div className="surface p-8 sm:p-10">
        <div className="max-w-md mx-auto space-y-6 text-center">
          <Loader2 className="w-5 h-5 text-[var(--color-text-muted)] animate-spin mx-auto" />
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-[var(--color-text)]">
              Generating questions
            </h3>
            <p className="text-xs font-mono text-[var(--color-text-muted)]">
              {steps[generationStep]}…
            </p>
          </div>
          <div className="h-1 w-full bg-[var(--color-surface-2)] rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-[var(--color-text)]"
              initial={{ width: 0 }}
              animate={{ width: `${((generationStep + 1) / steps.length) * 100}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
          <p className="text-xs text-[var(--color-text-dim)]">
            Keep this page open until generation completes.
          </p>
        </div>
      </div>
    );
  }

  // Generated results or selected quiz
  if (results.length > 0 || selectedQuiz) {
    const questions = results.length > 0 ? results : selectedQuiz?.questions || [];
    const isFresh = results.length > 0 && !selectedQuiz;
    const showEditor = isRefining;
    const isActiveTest = selectedQuiz && activeTestId === selectedQuiz.id;

    return (
      <div className="space-y-4 pt-1">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] py-3">
          <button
            onClick={onCloseWorkspace}
            className="lg:hidden btn-ghost px-2 -ml-2"
            aria-label="Back to library"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-[var(--color-text-dim)] mb-0.5">
              {isFresh ? 'Generated questions' : 'Saved quiz'}
            </p>
            <h2 className="text-base font-semibold text-[var(--color-text)] truncate">
              {selectedQuiz?.title || 'New quiz'}
            </h2>
          </div>
          <button
            onClick={onCloseWorkspace}
            className="hidden lg:flex p-1.5 rounded-md text-[var(--color-text-dim)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-1)] transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action bar */}
        <div className="flex items-center flex-wrap gap-2">
          {isFresh ? (
            <>
              <Button
                variant={showEditor ? 'secondary' : 'outline'}
                size="sm"
                onClick={onToggleRefine}
                disabled={isSaving}
              >
                <Settings2 className="w-3.5 h-3.5" />
                {showEditor ? 'Done editing' : 'Refine'}
              </Button>
              <Button size="sm" onClick={onSaveQuiz} disabled={isSaving || showEditor}>
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                Save to library
              </Button>
            </>
          ) : selectedQuiz ? (
            <>
              {!showEditor && (
                <Button variant="outline" size="sm" onClick={onRefineSavedQuiz}>
                  <Settings2 className="w-3.5 h-3.5" />
                  Refine
                </Button>
              )}
              {showEditor && (
                <Button variant="secondary" size="sm" onClick={onCancelRefine}>
                  Cancel
                </Button>
              )}
              {showEditor ? (
                <Button size="sm" onClick={onSaveQuiz} disabled={isSaving}>
                  {isSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  Update
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant={isActiveTest ? 'secondary' : 'primary'}
                  onClick={() => onSetAsTest(selectedQuiz)}
                >
                  <Play className="w-3.5 h-3.5" />
                  {isActiveTest ? 'Currently active' : 'Set as active test'}
                </Button>
              )}
            </>
          ) : null}
        </div>

        {/* Question list */}
        <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1 pb-2">
          {questions.map((q, idx) => (
            <QuestionItem
              key={q.id}
              q={q}
              idx={idx}
              showEditor={showEditor}
              onChange={(updates) => {
                const newResults = [...results];
                newResults[idx] = { ...newResults[idx], ...updates };
                setResults(newResults);
              }}
              onRemove={() => setResults(results.filter((_, i) => i !== idx))}
              onUploadImage={onUploadImage}
            />
          ))}

          {showEditor && (
            <button
              onClick={() => {
                const newQ: GeneratedQuestion = {
                  id: Math.random().toString(36).substring(2, 9),
                  text: 'New question',
                  type: 'multiple-choice',
                  options: ['Option 1', 'Option 2', 'Option 3', 'Option 4'],
                  correctAnswerIndex: 0,
                };
                setResults([...results, newQ]);
              }}
              className="w-full py-4 rounded-md border border-dashed border-[var(--color-border-strong)] text-sm font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:border-[var(--color-text-muted)] hover:bg-[var(--color-surface-1)] transition-colors flex items-center justify-center gap-2"
            >
              <Plus className="w-3.5 h-3.5" />
              Add question
            </button>
          )}
        </div>
      </div>
    );
  }

  // File preview
  if (selectedFile && (isFilePreviewLoading || filePreviewUrl)) {
    return (
      <div className="space-y-4 pt-1">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] py-3">
          <button
            onClick={onCloseWorkspace}
            className="lg:hidden btn-ghost px-2 -ml-2"
            aria-label="Back to library"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <FileText className="w-4 h-4 text-[var(--color-text-muted)] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--color-text)] truncate">
                {selectedFile.name}
              </p>
              <p className="text-xs text-[var(--color-text-dim)]">{selectedFile.size}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {filePreviewUrl && (
              <a
                href={filePreviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary h-8 px-3 text-xs"
              >
                <Eye className="w-3 h-3" />
                Open
              </a>
            )}
            <button
              onClick={onCloseWorkspace}
              className="p-1.5 rounded-md text-[var(--color-text-dim)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-1)] transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          className="w-full surface flat overflow-hidden"
          style={{ height: 'calc(100vh - 220px)', minHeight: '480px' }}
        >
          {isFilePreviewLoading ? (
            <div className="w-full h-full flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-4 h-4 text-[var(--color-text-muted)] animate-spin" />
              <p className="text-sm text-[var(--color-text-muted)]">Loading preview…</p>
            </div>
          ) : filePreviewUrl ? (
            selectedFile.name.toLowerCase().endsWith('.pdf') || selectedFile.name.toLowerCase().endsWith('.html') ? (
              <iframe
                src={selectedFile.name.toLowerCase().endsWith('.pdf') ? `${filePreviewUrl}#toolbar=1&navpanes=1&scrollbar=1&view=FitH` : filePreviewUrl}
                className="w-full h-full border-0 bg-white"
                title={selectedFile.name}
              />
            ) : (
              <iframe
                src={`https://docs.google.com/gview?url=${encodeURIComponent(
                  filePreviewUrl,
                )}&embedded=true`}
                className="w-full h-full border-0 bg-white"
                title={selectedFile.name}
                allow="autoplay"
              />
            )
          ) : null}
        </div>
      </div>
    );
  }

  // Empty workspace
  return (
    <div className="surface p-10 hidden lg:block">
      <div className="text-center max-w-sm mx-auto">
        <Eye className="w-5 h-5 text-[var(--color-text-subtle)] mx-auto mb-3" />
        <p className="text-sm font-medium text-[var(--color-text)] mb-1">Workspace</p>
        <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
          Select a document to preview it, generate questions from it, or open a saved
          quiz to review and edit.
        </p>
      </div>
    </div>
  );
}


// ─── Question item (view + edit) ────────────────────────────
function QuestionItem({
  q,
  idx,
  showEditor,
  onChange,
  onRemove,
  onUploadImage,
}: {
  key?: string | number;
  q: GeneratedQuestion;
  idx: number;
  showEditor: boolean;
  onChange: (updates: Partial<GeneratedQuestion>) => void;
  onRemove: () => void;
  onUploadImage: (file: File) => Promise<string>;
}) {
  const isEssay = q.type === 'essay';

  return (
    <article className="surface overflow-hidden">
      <header className="flex items-center justify-between px-3 py-2 border-b border-[var(--color-border)] bg-[var(--color-surface-2)]/30">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-[var(--color-text-dim)] tabular-nums">
            {String(idx + 1).padStart(2, '0')}
          </span>
          <Badge variant="muted">{isEssay ? 'Essay' : 'MCQ'}</Badge>
        </div>
        {showEditor && (
          <button
            onClick={onRemove}
            className="p-1 rounded text-[var(--color-text-dim)] hover:text-[var(--color-danger)] transition-colors"
            aria-label="Remove question"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </header>

      <div className="p-4 space-y-3">
        {showEditor ? (
          <textarea
            value={q.text}
            onChange={(e) => onChange({ text: e.target.value })}
            className="input-field min-h-[72px] resize-y leading-relaxed"
            placeholder="Question text"
          />
        ) : (
          <p className="text-sm text-[var(--color-text)] leading-relaxed">{q.text}</p>
        )}

        {!showEditor && q.imageUrl && (
          <div className="rounded-md overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface-2)] max-h-48">
            <img src={q.imageUrl} alt="Question" className="w-full h-full object-contain" />
          </div>
        )}

        {showEditor && (
          <ImageEditField
            label="Question image"
            imageUrl={q.imageUrl}
            onChange={(url) => onChange({ imageUrl: url })}
            onUploadImage={onUploadImage}
          />
        )}

        {isEssay ? (
          <EssayAnswer
            text={q.correctAnswerText}
            showEditor={showEditor}
            onChange={(text) => onChange({ correctAnswerText: text })}
          />
        ) : (
          <MCQOptions
            options={q.options}
            optionImages={q.optionImages}
            correctIndex={q.correctAnswerIndex}
            showEditor={showEditor}
            onChange={(options, correctAnswerIndex, optionImages) =>
              onChange({ options, correctAnswerIndex, optionImages })
            }
            onUploadImage={onUploadImage}
          />
        )}
      </div>
    </article>
  );
}

function EssayAnswer({
  text,
  showEditor,
  onChange,
}: {
  text?: string;
  showEditor: boolean;
  onChange: (text: string) => void;
}) {
  if (showEditor) {
    return (
      <div>
        <Label>Answer key / keywords</Label>
        <textarea
          value={text || ''}
          onChange={(e) => onChange(e.target.value)}
          className="input-field min-h-[72px] resize-y leading-relaxed"
          placeholder="Reference answer or keywords"
        />
      </div>
    );
  }

  if (!text) return null;

  return (
    <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]/50 p-3">
      <p className="text-xs text-[var(--color-text-dim)] mb-1.5">Answer reference</p>
      <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">{text}</p>
    </div>
  );
}

function MCQOptions({
  options,
  optionImages,
  correctIndex,
  showEditor,
  onChange,
  onUploadImage,
}: {
  options: string[];
  optionImages?: string[];
  correctIndex: number;
  showEditor: boolean;
  onChange: (options: string[], correctIndex: number, optionImages?: string[]) => void;
  onUploadImage: (file: File) => Promise<string>;
}) {
  return (
    <div className="space-y-1.5">
      {options.map((opt, optIdx) => {
        const isCorrect = correctIndex === optIdx;
        const letter = String.fromCharCode(65 + optIdx);

        if (showEditor) {
          return (
            <MCQOptionEdit
              key={optIdx}
              letter={letter}
              value={opt}
              imageUrl={optionImages?.[optIdx]}
              isCorrect={isCorrect}
              canRemove={options.length > 2}
              onMarkCorrect={() => onChange(options, optIdx, optionImages)}
              onChangeText={(text) => {
                const newOpts = [...options];
                newOpts[optIdx] = text;
                onChange(newOpts, correctIndex, optionImages);
              }}
              onChangeImage={(url) => {
                const newImg = optionImages
                  ? [...optionImages]
                  : new Array(options.length).fill('');
                newImg[optIdx] = url;
                onChange(options, correctIndex, newImg);
              }}
              onRemove={() => {
                const newOpts = [...options];
                newOpts.splice(optIdx, 1);
                let newCorrect = correctIndex;
                if (correctIndex === optIdx) newCorrect = 0;
                else if (correctIndex > optIdx) newCorrect -= 1;
                const newImg = optionImages ? [...optionImages] : undefined;
                if (newImg) newImg.splice(optIdx, 1);
                onChange(newOpts, newCorrect, newImg);
              }}
              onUploadImage={onUploadImage}
            />
          );
        }

        return (
          <div
            key={optIdx}
            className={`flex items-start gap-2.5 px-3 py-2 rounded-md border ${
              isCorrect
                ? 'bg-[var(--color-success)]/5 border-[var(--color-success)]/40'
                : 'bg-[var(--color-surface-2)]/40 border-[var(--color-border)]'
            }`}
          >
            <span
              className={`shrink-0 w-5 h-5 rounded-full border flex items-center justify-center text-[10px] font-medium mt-0.5 ${
                isCorrect
                  ? 'bg-[var(--color-success)] border-[var(--color-success)] text-white'
                  : 'border-[var(--color-border-strong)] text-[var(--color-text-dim)]'
              }`}
            >
              {isCorrect ? <Check className="w-3 h-3" /> : letter}
            </span>
            <div className="flex-1 min-w-0 space-y-1.5">
              <p
                className={`text-sm leading-relaxed ${
                  isCorrect
                    ? 'text-[var(--color-text)] font-medium'
                    : 'text-[var(--color-text-muted)]'
                }`}
              >
                {opt}
              </p>
              {optionImages?.[optIdx] && (
                <div className="rounded overflow-hidden border border-[var(--color-border)] max-h-24">
                  <img
                    src={optionImages[optIdx]}
                    alt={`Option ${letter}`}
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
            </div>
          </div>
        );
      })}

      {showEditor && (
        <button
          onClick={() =>
            onChange(
              [...options, `Option ${String.fromCharCode(65 + options.length)}`],
              correctIndex,
              optionImages ? [...optionImages, ''] : undefined,
            )
          }
          className="w-full py-2 rounded-md border border-dashed border-[var(--color-border-strong)] text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:border-[var(--color-text-muted)] transition-colors flex items-center justify-center gap-1.5"
        >
          <Plus className="w-3 h-3" />
          Add option
        </button>
      )}
    </div>
  );
}

function MCQOptionEdit({
  letter,
  value,
  imageUrl,
  isCorrect,
  canRemove,
  onMarkCorrect,
  onChangeText,
  onChangeImage,
  onRemove,
  onUploadImage,
}: {
  key?: string | number;
  letter: string;
  value: string;
  imageUrl?: string;
  isCorrect: boolean;
  canRemove: boolean;
  onMarkCorrect: () => void;
  onChangeText: (text: string) => void;
  onChangeImage: (url: string) => void;
  onRemove: () => void;
  onUploadImage: (file: File) => Promise<string>;
}) {
  const [showImage, setShowImage] = useState(!!imageUrl);

  return (
    <div
      className={`rounded-md border ${
        isCorrect
          ? 'border-[var(--color-success)]/50 bg-[var(--color-success)]/5'
          : 'border-[var(--color-border)] bg-[var(--color-surface-1)]'
      }`}
    >
      <div className="flex items-stretch gap-2 p-2">
        <button
          onClick={onMarkCorrect}
          className={`shrink-0 w-9 h-9 rounded-md border flex items-center justify-center transition-colors ${
            isCorrect
              ? 'bg-[var(--color-success)] border-[var(--color-success)] text-white'
              : 'border-[var(--color-border-strong)] text-[var(--color-text-dim)] hover:border-[var(--color-text-muted)] hover:text-[var(--color-text)]'
          }`}
          aria-label={`Mark ${letter} as correct`}
        >
          {isCorrect ? <Check className="w-3.5 h-3.5" /> : <span className="text-xs font-medium">{letter}</span>}
        </button>
        <input
          type="text"
          value={value}
          onChange={(e) => onChangeText(e.target.value)}
          placeholder={`Option ${letter}`}
          className="flex-1 min-w-0 h-9 px-3 rounded-md bg-transparent border border-transparent text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-subtle)] focus:bg-[var(--color-surface-2)] focus:border-[var(--color-border-strong)] focus:outline-none transition-colors"
        />
        {!showImage && !imageUrl && (
          <button
            onClick={() => setShowImage(true)}
            className="shrink-0 w-9 h-9 rounded-md text-[var(--color-text-dim)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors flex items-center justify-center"
            aria-label="Add image"
            title="Add image"
          >
            <ImageIcon className="w-3.5 h-3.5" />
          </button>
        )}
        {canRemove && (
          <button
            onClick={onRemove}
            className="shrink-0 w-9 h-9 rounded-md text-[var(--color-text-dim)] hover:text-[var(--color-danger)] hover:bg-[var(--color-surface-2)] transition-colors flex items-center justify-center"
            aria-label="Remove option"
            title="Remove"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      {(showImage || imageUrl) && (
        <div className="px-2 pb-2">
          <div className="ml-11">
            {imageUrl ? (
              <div className="flex items-start gap-2">
                <div className="relative w-16 h-16 rounded border border-[var(--color-border)] overflow-hidden bg-[var(--color-surface-2)] shrink-0">
                  <img
                    src={imageUrl}
                    alt={`Option ${letter}`}
                    className="w-full h-full object-contain"
                  />
                </div>
                <button
                  onClick={() => {
                    onChangeImage('');
                    setShowImage(false);
                  }}
                  className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-danger)] transition-colors mt-1"
                >
                  Remove image
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Image URL"
                  value={imageUrl || ''}
                  onChange={(e) => onChangeImage(e.target.value)}
                  className="flex-1 h-8 px-2 rounded bg-[var(--color-surface-2)] border border-[var(--color-border)] text-xs text-[var(--color-text)] placeholder:text-[var(--color-text-subtle)] focus:outline-none focus:border-[var(--color-border-strong)]"
                />
                <SmallUploadButton
                  onUpload={onUploadImage}
                  onResult={onChangeImage}
                />
                <button
                  onClick={() => setShowImage(false)}
                  className="text-xs text-[var(--color-text-dim)] hover:text-[var(--color-text)] transition-colors"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ImageEditField({
  label,
  imageUrl,
  onChange,
  onUploadImage,
}: {
  label: string;
  imageUrl?: string;
  onChange: (url: string) => void;
  onUploadImage: (file: File) => Promise<string>;
}) {
  return (
    <div>
      <Label className="flex items-center gap-1.5">
        <ImageIcon className="w-3 h-3" />
        {label}
        <span className="text-[var(--color-text-subtle)] font-normal">· optional</span>
      </Label>
      {imageUrl ? (
        <div className="flex items-start gap-3">
          <div className="relative w-24 h-24 rounded-md overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface-2)] shrink-0">
            <img src={imageUrl} alt="Preview" className="w-full h-full object-contain" />
          </div>
          <button
            onClick={() => onChange('')}
            className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-danger)] transition-colors mt-1"
          >
            Remove
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <Input
            placeholder="Paste image URL"
            value={imageUrl || ''}
            onChange={(e) => onChange(e.target.value)}
            className="flex-1"
          />
          <SmallUploadButton onUpload={onUploadImage} onResult={onChange} large />
        </div>
      )}
    </div>
  );
}

function SmallUploadButton({
  onUpload,
  onResult,
  large,
}: {
  onUpload: (file: File) => Promise<string>;
  onResult: (url: string) => void;
  large?: boolean;
}) {
  const [isUploading, setIsUploading] = useState(false);
  return (
    <label
      className={`shrink-0 cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-2)] hover:border-[var(--color-border-strong)] text-[var(--color-text-muted)] hover:text-[var(--color-text)] font-medium transition-colors ${
        large ? 'h-9 px-3 text-sm' : 'h-8 px-2 text-xs'
      } ${isUploading ? 'opacity-60 pointer-events-none' : ''}`}
    >
      {isUploading ? (
        <Loader2 className={large ? 'w-3.5 h-3.5 animate-spin' : 'w-3 h-3 animate-spin'} />
      ) : (
        <Upload className={large ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
      )}
      {large ? 'Upload' : 'Img'}
      <input
        type="file"
        className="hidden"
        accept="image/png, image/jpeg, image/jpg"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setIsUploading(true);
          try {
            const base64 = await onUpload(file);
            onResult(base64);
          } catch (_err) {
            /* toast already shown in onUpload */
          } finally {
            setIsUploading(false);
            e.target.value = '';
          }
        }}
      />
    </label>
  );
}
