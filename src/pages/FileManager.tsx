import React, { useState, useRef, useEffect } from 'react';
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
  Folder,
  FolderOpen,
  FolderPlus,
  Share2,
  Save,
  MoreVertical,
  ChevronLeft,
  Edit2,
  Move,
  ClipboardCheck,
  ListTodo,
  Play,
  FolderInput,
  Image as ImageIcon
} from 'lucide-react';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';
import { motion, AnimatePresence } from 'motion/react';
import { generateQuestionsFromText } from '../services/geminiService';
import { supabase } from '../lib/supabase';
import { Modal } from '../components/modal/Modal';
import { FileItem } from '../components/ui/FileManager/FileItem';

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

interface OSItemProps {
  type: 'folder' | 'file' | 'quiz_folder' | 'quiz';
  name: string;
  subtext?: string;
  isActive?: boolean;
  onOpen: () => void;
  actions: { label: string; icon: React.ReactNode; onClick: () => void; danger?: boolean }[];
}

const OSItem: React.FC<OSItemProps> = ({ 
  type, 
  name, 
  subtext, 
  isActive, 
  onOpen, 
  actions 
}) => {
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
    <div className="relative flex flex-col items-center gap-2 p-2 rounded-xl hover:bg-white/5 transition-colors cursor-pointer group" onClick={() => setShowMenu(!showMenu)} onDoubleClick={onOpen}>
      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${isActive ? 'bg-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.3)] ring-1 ring-blue-500/50' : 'bg-white/5 group-hover:bg-white/10 group-hover:scale-105'} transition-all duration-300`}>
        {type === 'folder' ? <Folder className="w-7 h-7 text-[var(--color-accent-blue)]" /> : 
         type === 'quiz_folder' ? <Folder className="w-7 h-7 text-emerald-500" /> :
         type === 'quiz' ? <ListTodo className="w-7 h-7 text-emerald-500" /> :
         <FileText className={`w-7 h-7 ${isActive ? 'text-[var(--color-accent-blue)]' : 'text-[var(--color-text-dim)]'}`} />}
      </div>
      <div className="text-center w-full px-1">
        <p className="text-xs font-bold text-white line-clamp-2 leading-tight mb-1 break-words">{name}</p>
        {subtext && <p className="text-[9px] text-[var(--color-text-dim)] uppercase tracking-wider">{subtext}</p>}
      </div>

      <AnimatePresence>
        {showMenu && (
          <motion.div 
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            ref={menuRef} 
            className="absolute top-[80%] left-1/2 -translate-x-1/2 z-50 min-w-[160px] bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.5)] py-1 overflow-hidden" 
            onClick={e => e.stopPropagation()}
          >
            <button onClick={() => { setShowMenu(false); onOpen(); }} className="w-full px-3 py-2 text-left text-xs font-bold text-white hover:bg-white/10 flex items-center gap-3 transition-colors">
              <FolderOpen className="w-3.5 h-3.5 text-blue-400" />
              {type.includes('folder') ? 'Open Folder' : 'Open / Preview'}
            </button>
            <div className="h-px bg-white/5 my-1" />
            {actions.map((action, i) => (
              <button key={i} onClick={() => { setShowMenu(false); action.onClick(); }} className={`w-full px-3 py-2 text-left text-xs font-bold hover:bg-white/10 flex items-center gap-3 transition-colors ${action.danger ? 'text-red-400 hover:bg-red-500/10' : 'text-gray-300'}`}>
                {action.icon}
                {action.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

interface FolderTreeNodeProps {
  folder: FolderType;
  allFolders: FolderType[];
  onSelect: (id: string | null) => void;
  iconClass: string;
  activeIconClass: string;
}

const FolderTreeNode: React.FC<FolderTreeNodeProps> = ({ folder, allFolders, onSelect, iconClass, activeIconClass }) => {
  const children = allFolders.filter(f => f.parent_id === folder.id);
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="w-full">
      <div className="flex items-center gap-2">
        <button 
          onClick={() => children.length > 0 && setIsOpen(!isOpen)}
          className={`w-6 h-6 flex items-center justify-center transition-colors rounded ${children.length > 0 ? 'hover:bg-white/10 text-[var(--color-text-dim)] hover:text-white' : 'opacity-0 cursor-default'}`}
          disabled={children.length === 0}
        >
          <ChevronRight className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
        </button>
        <button 
          onClick={() => onSelect(folder.id)}
          className="flex-1 p-4 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.05] text-left flex items-center gap-3 group transition-all"
        >
          <div className={`w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center group-hover:${activeIconClass} transition-colors`}>
            <Folder className={`w-4 h-4 text-[var(--color-text-dim)] group-hover:${iconClass}`} />
          </div>
          <span className="text-sm font-bold text-white">{folder.name}</span>
        </button>
      </div>
      
      {isOpen && children.length > 0 && (
        <div className="pl-6 mt-2 space-y-2 border-l border-white/10 ml-3">
          {children.map(child => (
            <FolderTreeNode 
              key={child.id}
              folder={child}
              allFolders={allFolders}
              onSelect={onSelect}
              iconClass={iconClass}
              activeIconClass={activeIconClass}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export function FileManager({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser, setActiveTest, activeTest } = store;
  const activeTestId = activeTest?.id;
  
  // File System State
  const [folders, setFolders] = useState<FolderType[]>([]);
  const [files, setFiles] = useState<FileType[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);

  // Quiz Management State
  const [quizFolders, setQuizFolders] = useState<FolderType[]>([]);
  const [currentQuizFolderId, setCurrentQuizFolderId] = useState<string | null>(null);
  const [quizzes, setQuizzes] = useState<QuizType[]>([]);
  
  // Sync Folders & Quizzes with Supabase
  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch Quiz Folders
        const { data: qFolders, error: qfError } = await supabase
          .from('quiz_folders')
          .select('*')
          .order('name');
        
        if (qfError) throw qfError;
        setQuizFolders(qFolders);

        // Fetch Quizzes
        const { data: quizData, error: quizError } = await supabase
          .from('quizzes')
          .select(`
            *,
            questions (*)
          `)
          .order('created_at', { ascending: false });

        if (quizError) throw quizError;

        const formattedQuizzes: QuizType[] = quizData.map(q => ({
          id: q.id,
          title: q.title,
          folderId: q.folder_id,
          questions: q.questions.map((quest: any) => ({
            id: quest.id,
            type: quest.type || 'multiple-choice',
            text: quest.text,
            options: quest.options,
            correctAnswerIndex: quest.correct_answer_index,
            correctAnswerText: quest.correct_answer_text,
            imageUrl: quest.image_url,
            optionImages: quest.option_images
          })),
          durationSeconds: q.duration_seconds || 1200,
          rules: q.rules || '',
          createdAt: new Date(q.created_at).toLocaleDateString()
        }));

        setQuizzes(formattedQuizzes);
        // Fetch File Folders
        const { data: fFolders, error: ffError } = await supabase
          .from('file_folders')
          .select('*')
          .order('name');
        
        if (ffError) throw ffError;
        setFolders(fFolders);
        
        console.log('Fetched file folders:', fFolders);
        console.log('Fetched quiz folders:', qFolders);

        // Fetch Files
        const { data: fileData, error: fError } = await supabase
          .from('files')
          .select('*')
          .order('created_at', { ascending: false });

        if (fError) throw fError;
        
        const formattedFiles: FileType[] = fileData.map(f => ({
          id: f.id,
          name: f.name,
          size: f.size,
          status: 'uploaded',
          folderId: f.folder_id,
          storagePath: f.storage_path
        }));
        setFiles(formattedFiles);
      } catch (err: any) {
        console.error('Error fetching data:', err.message);
      }
    };

    fetchData();
  }, []);

  const handleCreateQuizFolder = async (name: string) => {
    try {
      const { data, error } = await supabase
        .from('quiz_folders')
        .insert({ name, created_by: currentUser?.id, parent_id: currentQuizFolderId || null })
        .select()
        .single();

      if (error) throw error;
      setQuizFolders([...quizFolders, data]);
      toast({ type: 'success', title: 'Folder Created', description: `Quiz folder "${name}" is ready.` });
    } catch (err: any) {
      toast({ type: 'error', title: 'Failed', description: err.message });
    }
  };
  const [selectedQuiz, setSelectedQuiz] = useState<QuizType | null>(null);
  
  // Modal states
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [isQuizFolderModalOpen, setIsQuizFolderModalOpen] = useState(false);
  const [isGenConfirmOpen, setIsGenConfirmOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isFolderDeleteModalOpen, setIsFolderDeleteModalOpen] = useState(false);
  const [isFileDeleteModalOpen, setIsFileDeleteModalOpen] = useState(false);
  const [quizToDelete, setQuizToDelete] = useState<QuizType | null>(null);
  const [fileToShare, setFileToShare] = useState<FileType | null>(null);
  const [fileToDelete, setFileToDelete] = useState<FileType | null>(null);
  const [folderToDelete, setFolderToDelete] = useState<FolderType | null>(null);
  const [folderToEdit, setFolderToEdit] = useState<FolderType | null>(null);
  const [isFolderEditModalOpen, setIsFolderEditModalOpen] = useState(false);
  const [pendingFileToGen, setPendingFileToGen] = useState<string | null>(null);
  const [isActivateModalOpen, setIsActivateModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newQuizFolderName, setNewQuizFolderName] = useState('');
  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [movingFile, setMovingFile] = useState<FileType | null>(null);
  const [activateConfig, setActivateConfig] = useState({ title: '', rules: '', time: '20' });
  const [targetQuiz, setTargetQuiz] = useState<QuizType | null>(null);
  const [isQuizFolderEditModalOpen, setIsQuizFolderEditModalOpen] = useState(false);
  const [isQuizFolderDeleteModalOpen, setIsQuizFolderDeleteModalOpen] = useState(false);
  const [quizFolderToEdit, setQuizFolderToEdit] = useState<FolderType | null>(null);
  const [quizFolderToDelete, setQuizFolderToDelete] = useState<FolderType | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [generationStep, setGenerationStep] = useState(0);
  const [results, setResults] = useState<GeneratedQuestion[]>([]);
  const [activeFileName, setActiveFileName] = useState('');
  const [detectedAnswers, setDetectedAnswers] = useState(false);
  const [questionCount, setQuestionCount] = useState(5);
  const [isRefining, setIsRefining] = useState(false);
  const [selectedFile, setSelectedFile] = useState<FileType | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [isFilePreviewLoading, setIsFilePreviewLoading] = useState(false);
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (file: FileType) => {
    // If clicking the same file, deselect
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
      toast({ type: 'error', title: 'Preview Failed', description: err.message });
    } finally {
      setIsFilePreviewLoading(false);
    }
  };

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
      // Check for duplicate filename in the current context
      const isDuplicate = files.some(f => f.name === file.name && f.folderId === currentFolderId);
      
      if (isDuplicate) {
        toast({
          type: 'error',
          title: 'Duplicate File',
          description: `A file named "${file.name}" already exists in this folder.`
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

      // Insert into database
      const { data: dbFile, error: dbError } = await supabase
        .from('files')
        .insert({
          name: file.name,
          size: fileSizeStr,
          folder_id: currentFolderId,
          created_by: currentUser.id,
          storage_path: filePath
        })
        .select()
        .single();

      if (dbError) throw dbError;

      const newFile: FileType = {
        id: dbFile.id,
        name: dbFile.name,
        size: dbFile.size,
        status: 'uploaded',
        folderId: dbFile.folder_id,
        storagePath: dbFile.storage_path
      };
      
      setFiles(prev => [newFile, ...prev]);

      toast({
        type: 'success',
        title: 'File Uploaded',
        description: `${file.name} saved to ${currentFolderId ? 'current folder' : 'library root'}.`
      });
    } catch (error: any) {
      toast({ type: 'error', title: 'Upload Failed', description: error.message });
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
      // 1. Find the file in our local state to get its storage path
      console.log("Starting generation for file:", fileName);
      const targetFile = files.find(f => f.name === fileName);
      
      if (!targetFile) {
        console.error("Available files:", files);
        throw new Error(`File "${fileName}" not found in your library.`);
      }

      // 2. Access the file via Public URL (since it's a PUBLIC bucket)
      const path = targetFile.storagePath;
      console.log("Accessing file via Public URL:", path);
      
      if (!path) {
        throw new Error(`File "${fileName}" does not have a valid storage path.`);
      }

      // ---------------------------------------------------------
      // SMART SEARCH: Ensure we are looking in the user's specific folder
      // ---------------------------------------------------------
      const folderPath = path.includes('/') ? path.split('/')[0] : (currentUser?.id || '');
      console.log("Listing files in folder:", folderPath);
      
      const { data: folderFiles, error: listError } = await supabase.storage
        .from('materials')
        .list(folderPath, {
          limit: 100,
          offset: 0,
          sortBy: { column: 'name', order: 'desc' }
        });

      if (listError) console.warn("Could not list files for smart search:", listError);
      
      // Try to find the actual file in the folder by name if direct path fails
      let actualPath = path;
      if (folderFiles && folderFiles.length > 0) {
        console.log("Files found in storage folder:", folderFiles.map(f => f.name));
        
        // Find the first file in that folder if we can't find a perfect name match
        // Since usually there's only 1 file being processed per session
        const matchingFile = folderFiles.find(f => 
          f.name === path.split('/').pop() || 
          fileName.includes(f.name) ||
          f.name.includes(fileName.split('.')[0])
        ) || folderFiles[0]; // Fallback to the first file found in the user's folder
        
        if (matchingFile) {
          // ENSURE the path is folder/filename
          actualPath = `${folderPath}/${matchingFile.name}`;
          console.log("Smart search found matching file at:", actualPath);
        }
      }

      const { data: publicUrlData } = supabase.storage
        .from('materials')
        .getPublicUrl(actualPath);

      console.log("Final Fetch URL:", publicUrlData?.publicUrl);
      
      try {
        const response = await fetch(publicUrlData.publicUrl);
        if (!response.ok) {
          throw new Error(`HTTP Error: ${response.status} - ${response.statusText}`);
        }
        
        const blob = await response.blob();
        await processFileData(blob, fileName);
      } catch (fetchError: any) {
        console.warn("Public fetch failed, trying direct SDK download as fallback...", fetchError);
        
        const { data, error } = await supabase.storage
          .from('materials')
          .download(actualPath);

        if (error) throw error;
        if (!data) throw new Error("Could not retrieve file data");
        await processFileData(data, fileName);
      }
    } catch (error: any) {
      console.error("AI Generation Error:", error);
      setIsGenerating(false);
      toast({ 
        type: 'error', 
        title: 'AI Error', 
        description: error.message || 'Failed to process document.' 
      });
    }
  };

  const processFileData = async (data: Blob, fileName: string) => {
    try {
      // 3. Convert Blob to Base64 for Gemini
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve) => {
        reader.onloadend = () => {
          const base64 = (reader.result as string).split(',')[1];
          resolve(base64);
        };
      });
      reader.readAsDataURL(data);
      const fileBase64 = await base64Promise;

      // 4. Send to Gemini with the real data
      const aiQuestions = await generateQuestionsFromText(
        `File name: ${fileName}`, 
        questionCount, 
        fileBase64, 
        data.type
      );
      
      const hasAnswers = fileName.toLowerCase().includes('quiz');
      setDetectedAnswers(hasAnswers);
      setResults(aiQuestions);
      setIsGenerating(false);
      
      toast({
        type: 'success',
        title: 'AI Analysis Complete',
        description: `Produced ${aiQuestions.length} professional questions based on ${fileName}.`
      });
    } catch (error: any) {
      console.error("AI Generation Error:", error);
      setIsGenerating(false);
      toast({ 
        type: 'error', 
        title: 'AI Error', 
        description: error.message || 'Failed to process document.' 
      });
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
          parent_id: currentFolderId || null
        })
        .select()
        .single();

      if (error) throw error;

      setFolders([...folders, data]);
      setNewFolderName('');
      setIsFolderModalOpen(false);
      toast({ type: 'success', title: 'Folder Created', description: `"${data.name}" has been added.` });
    } catch (err: any) {
      toast({ type: 'error', title: 'Error', description: err.message });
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
      setFolders(folders.map(f => f.id === folderToEdit.id ? { ...f, name: newFolderName.trim() } : f));
      setIsFolderEditModalOpen(false);
      setFolderToEdit(null);
      setNewFolderName('');
      toast({ type: 'success', title: 'Folder Updated', description: 'Folder name has been changed.' });
    } catch (err: any) {
      toast({ type: 'error', title: 'Update Failed', description: err.message });
    }
  };

  const handleDeleteFolder = async () => {
    if (!folderToDelete) return;
    try {
      // Logic: Move all files in this folder to Root (null)
      const { error: moveError } = await supabase
        .from('files')
        .update({ folder_id: null })
        .eq('folder_id', folderToDelete.id);

      if (moveError) throw moveError;

      // Delete the folder
      const { error: deleteError } = await supabase
        .from('file_folders')
        .delete()
        .eq('id', folderToDelete.id);

      if (deleteError) throw deleteError;

      setFolders(folders.filter(f => f.id !== folderToDelete.id));
      setFiles(files.map(f => f.folderId === folderToDelete.id ? { ...f, folderId: null } : f));
      
      if (currentFolderId === folderToDelete.id) setCurrentFolderId(null);
      
      setIsFolderDeleteModalOpen(false);
      setFolderToDelete(null);
      toast({ 
        type: 'success', 
        title: 'Folder Deleted', 
        description: 'Folder removed. All files have been moved to Root.' 
      });
    } catch (err: any) {
      toast({ type: 'error', title: 'Delete Failed', description: err.message });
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
      
      setFiles(files.map(f => f.id === movingFile.id ? { ...f, folderId } : f));
      setIsMoveModalOpen(false);
      setMovingFile(null);
      toast({ type: 'success', title: 'File Moved', description: `Moved to ${folderId ? folders.find(f => f.id === folderId)?.name : 'Root'}.` });
    } catch (err: any) {
      toast({ type: 'error', title: 'Failed to move file', description: err.message });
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
      setQuizFolders(quizFolders.map(f => f.id === quizFolderToEdit.id ? { ...f, name: newQuizFolderName.trim() } : f));
      setIsQuizFolderEditModalOpen(false);
      setQuizFolderToEdit(null);
      setNewQuizFolderName('');
      toast({ type: 'success', title: 'Folder Renamed', description: 'Organization updated.' });
    } catch (err: any) {
      toast({ type: 'error', title: 'Rename Failed', description: err.message });
    }
  };

  const handleDeleteQuizFolder = async () => {
    if (!quizFolderToDelete) return;
    try {
      // 1. Move all quizzes in this folder to Root (null)
      const { error: moveError } = await supabase
        .from('quizzes')
        .update({ folder_id: null })
        .eq('folder_id', quizFolderToDelete.id);

      if (moveError) throw moveError;

      // 2. Delete the folder
      const { error: deleteError } = await supabase
        .from('quiz_folders')
        .delete()
        .eq('id', quizFolderToDelete.id);

      if (deleteError) throw deleteError;

      setQuizFolders(quizFolders.filter(f => f.id !== quizFolderToDelete.id));
      setQuizzes(quizzes.map(q => q.folderId === quizFolderToDelete.id ? { ...q, folderId: null } : q));
      
      if (currentQuizFolderId === quizFolderToDelete.id) setCurrentQuizFolderId(null);
      
      setIsQuizFolderDeleteModalOpen(false);
      setQuizFolderToDelete(null);
      toast({ type: 'info', title: 'Folder Deleted', description: 'Folder removed. All tests moved to Root.' });
    } catch (err: any) {
      toast({ type: 'error', title: 'Delete Failed', description: err.message });
    }
  };

  const handleDeleteFile = async () => {
    if (!fileToDelete) return;
    try {
      if (fileToDelete.storagePath) {
        const { error: storageError } = await supabase.storage
          .from('materials')
          .remove([fileToDelete.storagePath]);
        if (storageError) console.error('Error removing from storage:', storageError);
      }
      const { error } = await supabase.from('files').delete().eq('id', fileToDelete.id);
      if (error) throw error;
      
      setFiles(files.filter(f => f.id !== fileToDelete.id));
      if (selectedFile?.id === fileToDelete.id) {
        setSelectedFile(null);
        setFilePreviewUrl(null);
      }
      toast({ type: 'success', title: 'File Deleted', description: `"${fileToDelete.name}" has been removed.` });
      setIsFileDeleteModalOpen(false);
      setFileToDelete(null);
    } catch (err: any) {
      toast({ type: 'error', title: 'Failed to delete file', description: err.message });
    }
  };

  const [isQuizMoveModalOpen, setIsQuizMoveModalOpen] = useState(false);
  const [movingQuiz, setMovingQuiz] = useState<QuizType | null>(null);

  const handleMoveQuiz = async (folderId: string | null) => {
    if (!movingQuiz) return;
    try {
      const { error } = await supabase
        .from('quizzes')
        .update({ folder_id: folderId })
        .eq('id', movingQuiz.id);

      if (error) throw error;

      setQuizzes(quizzes.map(q => q.id === movingQuiz.id ? { ...q, folderId } : q));
      setIsQuizMoveModalOpen(false);
      setMovingQuiz(null);
      toast({ type: 'success', title: 'Quiz Moved', description: 'Organization updated.' });
    } catch (err: any) {
      toast({ type: 'error', title: 'Move Failed', description: err.message });
    }
  };

  const handleDeleteQuiz = async (quiz: QuizType) => {
    try {
      const { error } = await supabase
        .from('quizzes')
        .delete()
        .eq('id', quiz.id);

      if (error) throw error;

      setQuizzes(quizzes.filter(q => q.id !== quiz.id));
      if (selectedQuiz?.id === quiz.id) setSelectedQuiz(null);
      toast({ type: 'info', title: 'Quiz Deleted', description: `"${quiz.title}" has been removed.` });
    } catch (err: any) {
      toast({ type: 'error', title: 'Delete Failed', description: err.message });
    }
  };

  const handleShareModule = async (file: FileType) => {
    try {
      // Use the raw storage path directly (works for both public and private buckets)
      const fullPath = file.storagePath.includes('/') 
        ? file.storagePath 
        : `${currentUser?.id}/${file.storagePath}`;

      const { error } = await supabase
        .from('learning_modules')
        .insert({
          title: file.name.replace(/\.[^/.]+$/, ""), // Remove extension
          description: `Comprehensive learning material extracted from ${file.name}.`,
          file_url: fullPath,  // Store raw storage path, not public URL
          file_type: file.name.toLowerCase().endsWith('.pdf') ? 'pdf' : 'doc',
          file_size: file.size,
          author_id: currentUser?.id,
          school_id: currentUser?.schoolId
        });

      if (error) throw error;
      toast({ type: 'success', title: 'Module Shared', description: `"${file.name}" is now live in the Modules section.` });
    } catch (err: any) {
      toast({ type: 'error', title: 'Share Failed', description: 'Please ensure the learning_modules table exists in your database.' });
    }
  };

  const handleSetAsTest = (quiz: QuizType) => {
    setTargetQuiz(quiz);
    setActivateConfig({
      title: quiz.title,
      rules: '1. No cheating. 2. Stay focused. 3. System will auto-submit.',
      time: '20'
    });
    setIsActivateModalOpen(true);
  };

  const confirmActivation = async () => {
    if (!targetQuiz) return;
    
    const quizData = {
      ...targetQuiz,
      title: activateConfig.title,
      durationSeconds: parseInt(activateConfig.time) * 60,
      rules: activateConfig.rules
    };

    try {
      // Update metadata in DB
      await supabase.from('quizzes').update({
        title: activateConfig.title,
        duration_seconds: parseInt(activateConfig.time) * 60,
        rules: activateConfig.rules
      }).eq('id', targetQuiz.id);

      await setActiveTest(quizData);
      setIsActivateModalOpen(false);
    } catch (err: any) {
      toast({ type: 'error', title: 'Activation Failed', description: err.message });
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

  const handleSaveQuiz = async () => {
    if (!currentUser || results.length === 0) return;
    setIsSaving(true);

    try {
      const userId = currentUser?.id && currentUser.id.includes('-') ? currentUser.id : null;
      let targetQuizId = selectedQuiz?.id;

      if (!targetQuizId) {
        // Create NEW quiz metadata
        const { data: quizData, error: quizError } = await supabase
          .from('quizzes')
          .insert({
            title: activeFileName.split('.')[0] || 'New Quiz',
            created_by: userId,
            description: `Generated from ${activeFileName || 'Manual Edit'}`,
            folder_id: currentQuizFolderId,
            school_id: currentUser?.schoolId
          })
          .select()
          .single();

        if (quizError) throw quizError;
        targetQuizId = quizData.id;
      } else {
        // UPDATE existing quiz (just questions for now, as metadata is handled separately)
        // Clear existing questions first
        const { error: deleteError } = await supabase
          .from('questions')
          .delete()
          .eq('quiz_id', targetQuizId);

        if (deleteError) throw deleteError;
      }

      const questionsToInsert = results.map(q => ({
        quiz_id: targetQuizId,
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

      // Update local state
      if (!selectedQuiz) {
        const newQuiz: QuizType = {
          id: targetQuizId,
          title: activeFileName.split('.')[0] || 'New Quiz',
          questions: results,
          folderId: currentQuizFolderId,
          createdAt: new Date().toISOString().split('T')[0]
        };
        setQuizzes([newQuiz, ...quizzes]);
      } else {
        setQuizzes(quizzes.map(q => q.id === targetQuizId ? { ...q, questions: results } : q));
      }

      toast({
        type: 'success',
        title: selectedQuiz ? 'Quiz Updated' : 'Quiz Saved',
        description: selectedQuiz ? 'Changes have been saved to the existing quiz.' : 'Quiz and questions have been added to the database.'
      });
      
      setIsRefining(false);
      setResults([]);
      // If we were updating, refresh the selection to show new questions
      if (selectedQuiz) {
        setSelectedQuiz({ ...selectedQuiz, questions: [...results] });
      }
    } catch (error: any) {
      toast({ type: 'error', title: 'Save Failed', description: error.message });
    } finally {
      setIsSaving(false);
    }
  };

  const getFolderPath = (folderId: string | null, type: 'file' | 'quiz'): FolderType[] => {
    const path: FolderType[] = [];
    let currentId = folderId;
    const allFolders = type === 'file' ? folders : quizFolders;
    
    while (currentId) {
      const folder = allFolders.find(f => f.id === currentId);
      if (!folder) break;
      path.unshift(folder);
      currentId = folder.parent_id || null;
    }
    return path;
  };

  const docPath = getFolderPath(currentFolderId, 'file');
  const quizPath = getFolderPath(currentQuizFolderId, 'quiz');

  const currentFolder = folders.find(f => f.id === currentFolderId);
  const filteredFolders = folders.filter(f => (f.parent_id || null) === currentFolderId);
  const filteredFiles = files.filter(f => f.folderId === currentFolderId);

  const currentQuizFolder = quizFolders.find(f => f.id === currentQuizFolderId);
  const filteredQuizFolders = quizFolders.filter(f => (f.parent_id || null) === currentQuizFolderId);
  const filteredQuizzes = quizzes.filter(q => q.folderId === currentQuizFolderId);

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">File Manager</h1>
          <p className="text-[var(--color-text-secondary)] text-sm">Upload documents to generate evaluations.</p>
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
        {/* Sidebar Library */}
        <div className="lg:col-span-6 min-w-0 space-y-8">
          {/* Documents Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-4">
              <h2 className="font-bold text-white flex items-center gap-2">
                <FileUp className="w-4 h-4 text-[var(--color-accent-blue)]" />
                Documents
              </h2>
              <div className="flex items-center gap-2">
                <Badge className="bg-[var(--color-accent-blue)]/10 text-[var(--color-accent-blue)] border-[var(--color-accent-blue)]/20">{files.length}</Badge>
                <Button variant="secondary" size="sm" onClick={() => setIsFolderModalOpen(true)}>
                  <FolderPlus className="w-3 h-3" />
                </Button>
              </div>
            </div>

            <div className="flex items-center flex-wrap gap-2 text-[10px] uppercase tracking-widest font-bold">
              <button 
                onClick={() => setCurrentFolderId(null)}
                className={`${currentFolderId === null ? 'text-[var(--color-accent-blue)]' : 'text-[var(--color-text-dim)] hover:text-white'} transition-colors`}
              >
                Root
              </button>
              {docPath.map((folder, index) => (
                <React.Fragment key={folder.id}>
                  <ChevronRight className="w-3 h-3 text-[var(--color-text-dim)]" />
                  <button 
                    onClick={() => setCurrentFolderId(folder.id)}
                    className={`${index === docPath.length - 1 ? 'text-[var(--color-accent-blue)]' : 'text-[var(--color-text-dim)] hover:text-white'} transition-colors`}
                  >
                    {folder.name}
                  </button>
                </React.Fragment>
              ))}
            </div>
            
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-4 p-2 pb-10">
              {filteredFolders.map(folder => (
                <OSItem
                  key={folder.id}
                  type="folder"
                  name={folder.name}
                  subtext={`${files.filter(f => f.folderId === folder.id).length} files`}
                  onOpen={() => setCurrentFolderId(folder.id)}
                  actions={[
                    { label: 'Rename', icon: <Edit2 className="w-3.5 h-3.5" />, onClick: () => { setFolderToEdit(folder); setNewFolderName(folder.name); setIsFolderEditModalOpen(true); } },
                    { label: 'Delete', icon: <Trash2 className="w-3.5 h-3.5" />, danger: true, onClick: () => { setFolderToDelete(folder); setIsFolderDeleteModalOpen(true); } }
                  ]}
                />
              ))}

              {filteredFiles.map(file => (
                <OSItem
                  key={file.id}
                  type="file"
                  name={file.name}
                  subtext={file.size}
                  isActive={selectedFile?.id === file.id || (activeFileName === file.name && isGenerating)}
                  onOpen={() => handleFileSelect(file)}
                  actions={[
                    { label: 'Generate Quiz', icon: <ChevronRight className="w-3.5 h-3.5" />, onClick: () => startAIGeneration(file.name) },
                    { label: 'Move to Folder', icon: <FolderInput className="w-3.5 h-3.5" />, onClick: () => { setMovingFile(file); setIsMoveModalOpen(true); } },
                    { label: 'Share', icon: <Share2 className="w-3.5 h-3.5" />, onClick: () => { setFileToShare(file); setIsShareModalOpen(true); } },
                    { label: 'Delete', icon: <Trash2 className="w-3.5 h-3.5" />, danger: true, onClick: () => { setFileToDelete(file); setIsFileDeleteModalOpen(true); } }
                  ]}
                />
              ))}
            </div>
          </div>

          {/* Quizzes Section */}
          <div className="space-y-4 pt-4 border-t border-white/5">
            <div className="flex items-center justify-between border-b border-white/5 pb-4">
              <h2 className="font-bold text-white flex items-center gap-2">
                <ListTodo className="w-4 h-4 text-emerald-500" />
                Saved Quizzes
              </h2>
              <div className="flex items-center gap-2">
                <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">{quizzes.length}</Badge>
                <Button variant="secondary" size="sm" onClick={() => setIsQuizFolderModalOpen(true)}>
                  <FolderPlus className="w-3 h-3" />
                </Button>
              </div>
            </div>

            <div className="flex items-center flex-wrap gap-2 text-[10px] uppercase tracking-widest font-bold">
              <button 
                onClick={() => setCurrentQuizFolderId(null)}
                className={`${currentQuizFolderId === null ? 'text-emerald-400' : 'text-[var(--color-text-dim)] hover:text-white'} transition-colors`}
              >
                All Tests
              </button>
              {quizPath.map((folder, index) => (
                <React.Fragment key={folder.id}>
                  <ChevronRight className="w-3 h-3 text-[var(--color-text-dim)]" />
                  <button 
                    onClick={() => setCurrentQuizFolderId(folder.id)}
                    className={`${index === quizPath.length - 1 ? 'text-emerald-400' : 'text-[var(--color-text-dim)] hover:text-white'} transition-colors`}
                  >
                    {folder.name}
                  </button>
                </React.Fragment>
              ))}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-4 p-2 pb-10">
              {/* Quiz Folders */}
              {filteredQuizFolders.map(folder => (
                <OSItem
                  key={folder.id}
                  type="quiz_folder"
                  name={folder.name}
                  subtext={`${quizzes.filter(q => q.folderId === folder.id).length} quizzes`}
                  onOpen={() => setCurrentQuizFolderId(folder.id)}
                  actions={[
                    { label: 'Rename', icon: <Edit2 className="w-3.5 h-3.5" />, onClick: () => { setQuizFolderToEdit(folder); setNewQuizFolderName(folder.name); setIsQuizFolderEditModalOpen(true); } },
                    { label: 'Delete', icon: <Trash2 className="w-3.5 h-3.5" />, danger: true, onClick: () => { setQuizFolderToDelete(folder); setIsQuizFolderDeleteModalOpen(true); } }
                  ]}
                />
              ))}

              {/* Filtered Quizzes */}
              {filteredQuizzes.map(quiz => {
                const isActiveTest = activeTestId === quiz.id;
                return (
                  <OSItem
                    key={quiz.id}
                    type="quiz"
                    name={quiz.title}
                    subtext={`${quiz.questions.length} Qs`}
                    isActive={selectedQuiz?.id === quiz.id || isActiveTest}
                    onOpen={() => { setSelectedQuiz(quiz); setResults([]); }}
                    actions={[
                      { label: isActiveTest ? 'Active Test' : 'Set as Active Test', icon: <Play className="w-3.5 h-3.5" />, onClick: () => handleSetAsTest(quiz) },
                      { label: 'Move to Folder', icon: <FolderInput className="w-3.5 h-3.5" />, onClick: () => { setMovingQuiz(quiz); setIsQuizMoveModalOpen(true); } },
                      { label: 'Delete', icon: <Trash2 className="w-3.5 h-3.5" />, danger: true, onClick: () => { setQuizToDelete(quiz); setIsDeleteConfirmOpen(true); } }
                    ]}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Workspace Area */}
        <div className="lg:col-span-6 h-full min-h-[60vh]">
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
                  <div className="absolute inset-0 bg-[var(--color-accent-blue)]/20 blur-2xl rounded-full -z-10"></div>
                </div>
                <h3 className="text-xl font-bold text-white mb-6">AI Engine Active</h3>
                <div className="w-full max-w-sm space-y-4 text-center">
                  <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                    <motion.div className="h-full bg-[var(--color-accent-blue)]" initial={{ width: 0 }} animate={{ width: `${(generationStep + 1) / steps.length * 100}%` }} />
                  </div>
                  <p className="text-xs font-mono text-[var(--color-text-dim)] uppercase tracking-widest">{steps[generationStep]}</p>
                  
                  <div className="pt-6 mt-6 border-t border-white/5">
                    <p className="text-[10px] text-amber-500/80 font-bold uppercase tracking-wider">
                      Please do not close or leave this page until the process is complete
                    </p>
                  </div>
                </div>
              </motion.div>
            ) : (results.length > 0 || selectedQuiz) ? (
              <motion.div 
                key={selectedQuiz?.id || 'new-gen'}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <div className="border-b border-white/5 pb-4 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`p-2 rounded-lg border flex-shrink-0 ${results.length > 0 ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-white/5 border-white/10'}`}>
                        {results.length > 0 ? <Sparkles className="w-4 h-4 text-emerald-500" /> : <Eye className="w-4 h-4 text-white" />}
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-bold text-white leading-tight truncate">{selectedQuiz?.title || 'Newly Generated Questions'}</h2>
                        <p className="text-[12px] text-[var(--color-text-dim)] truncate">
                          {results.length > 0 ? 'Review and save to your library' : 'Viewing saved content'}
                        </p>
                      </div>
                    </div>
                    
                    <button
                      onClick={() => { setSelectedQuiz(null); setResults([]); setIsRefining(false); }}
                      className="p-1.5 rounded-lg flex-shrink-0 text-[var(--color-text-dim)] hover:text-white hover:bg-white/5 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  
                  <div className="flex items-center justify-end flex-wrap gap-3">
                    {results.length > 0 && (
                      <>
                        <Button 
                          variant={isRefining ? "secondary" : "outline"} 
                          size="sm" 
                          disabled={isSaving}
                          onClick={() => setIsRefining(!isRefining)}
                        >
                          <Settings2 className="w-3 h-3 mr-2" />
                          {isRefining ? 'Finish Editing' : 'Refine'}
                        </Button>
                        <Button size="sm" onClick={handleSaveQuiz} disabled={isSaving || isRefining}>
                          {isSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3 mr-2" />}
                          {isSaving ? 'Saving...' : 'Save to Library'}
                        </Button>
                      </>
                    )}
                    
                    {selectedQuiz && (
                      <>
                        {!isRefining && (
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={handleRefineSavedQuiz}
                          >
                            <Settings2 className="w-3 h-3 mr-2" />
                            Refine
                          </Button>
                        )}
                        {isRefining && (
                          <Button 
                            variant="secondary" 
                            size="sm" 
                            onClick={() => {
                              setIsRefining(false);
                              setResults([]);
                            }}
                          >
                            <X className="w-3 h-3 mr-2" />
                            Cancel
                          </Button>
                        )}
                        {isRefining ? (
                          <Button 
                            size="sm" 
                            onClick={handleSaveQuiz} 
                            disabled={isSaving}
                          >
                            {isSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3 mr-2" />}
                            Update Quiz
                          </Button>
                        ) : (
                          <Button 
                            size="sm" 
                            onClick={() => handleSetAsTest(selectedQuiz)}
                            className={activeTestId === selectedQuiz.id ? 'bg-emerald-600' : ''}
                          >
                            <Play className="w-3 h-3 mr-2" />
                            {activeTestId === selectedQuiz.id ? 'Active Test' : 'Set as Test'}
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {isRefining && (
                  <div className="bg-[var(--color-accent-blue)]/5 border border-[var(--color-accent-blue)]/20 p-4 rounded-xl flex items-start gap-4">
                    <div className="p-2 bg-[var(--color-accent-blue)]/20 rounded-lg text-[var(--color-accent-blue)]">
                      <Sparkles className="w-3 h-3" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-white">Image Optimization</p>
                      <p className="text-[10px] text-[var(--color-text-dim)] leading-relaxed">
                        Max size 500KB per image. Use compressed JPG/PNG for the best student experience.
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-2 custom-scrollbar pb-10">
                  {(results.length > 0 ? results : selectedQuiz?.questions || []).map((q, idx) => (
                    <Card key={q.id} className={`p-6 border-white/5 bg-white/[0.02] transition-all relative group ${isRefining ? 'ring-1 ring-emerald-500/30' : ''}`}>
                      <div className="flex gap-6">
                        <div className="flex flex-col items-center gap-2 mt-1">
                          <span className="font-mono text-xs text-[var(--color-text-dim)]">{String(idx + 1).padStart(2, '0')}</span>
                          <Badge variant="outline" className="text-[8px] px-1.5 py-0">
                            {q.type === 'essay' ? 'Essay' : 'MCQ'}
                          </Badge>
                          {isRefining && (
                            <button 
                              onClick={() => setResults(results.filter(rq => rq.id !== q.id))}
                              className="mt-4 p-1.5 text-red-500/50 hover:text-red-500 hover:bg-red-500/5 rounded-md transition-all"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <div className="space-y-4 flex-1">
                          {isRefining ? (
                            <textarea 
                              value={q.text}
                              onChange={(e) => {
                                const newResults = [...results];
                                newResults[idx].text = e.target.value;
                                setResults(newResults);
                              }}
                              className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-sm text-white outline-none focus:border-emerald-500/50 min-h-[80px]"
                            />
                          ) : (
                            <div className="space-y-4">
                              <p className="text-sm font-bold text-white leading-relaxed">{q.text}</p>
                              {q.imageUrl && (
                                <div className="w-full max-h-48 rounded-xl overflow-hidden border border-white/10 bg-white/5">
                                  <img src={q.imageUrl} alt="Question visual" className="w-full h-full object-contain" />
                                </div>
                              )}
                            </div>
                          )}

                          {isRefining && (
                            <div className="space-y-2">
                              <Label className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-[var(--color-text-dim)]">
                                <ImageIcon className="w-3 h-3" />
                                Question Image
                              </Label>
                              <div className="flex gap-2">
                                <Input 
                                  placeholder="Image URL..."
                                  value={q.imageUrl || ''}
                                  onChange={(e) => {
                                    const newResults = [...results];
                                    newResults[idx].imageUrl = e.target.value;
                                    setResults(newResults);
                                  }}
                                  className="h-8 text-[10px] bg-white/5"
                                />
                                <label className="flex-shrink-0 cursor-pointer h-8 px-3 bg-white/5 hover:bg-white/10 rounded-lg border border-white/10 text-[9px] font-bold text-white flex items-center transition-all">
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
                                          const newResults = [...results];
                                          newResults[idx].imageUrl = base64;
                                          setResults(newResults);
                                        } catch (err) {}
                                      }
                                    }}
                                  />
                                </label>
                              </div>
                            </div>
                          )}
                          
                          {q.type === 'essay' ? (
                            q.correctAnswerText ? (
                              <div className="p-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5">
                                <p className="text-[10px] uppercase tracking-widest text-emerald-500 font-bold mb-1">Answer Reference</p>
                                {isRefining ? (
                                  <textarea 
                                    value={q.correctAnswerText}
                                    onChange={(e) => {
                                      const newResults = [...results];
                                      newResults[idx].correctAnswerText = e.target.value;
                                      setResults(newResults);
                                    }}
                                    className="w-full bg-transparent border-none text-[11px] text-emerald-400/90 italic outline-none p-0 min-h-[40px]"
                                  />
                                ) : (
                                  <p className="text-[11px] text-emerald-400/90 italic">{q.correctAnswerText}</p>
                                )}
                              </div>
                            ) : null
                          ) : (
                            <div className="grid grid-cols-2 gap-3">
                              {q.options.map((opt, optIdx) => (
                                <div 
                                  key={optIdx} 
                                  className={`p-3 rounded-xl border text-xs transition-all relative group/option ${
                                    !isRefining && optIdx === q.correctAnswerIndex 
                                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 font-bold' 
                                      : 'bg-white/5 border-white/5 text-[var(--color-text-secondary)]'
                                  }`}
                                >
                                  {isRefining ? (
                                    <div className="space-y-2">
                                      <div className="flex items-center gap-2">
                                        <input 
                                          type="radio" 
                                          name={`correct-${q.id}`}
                                          checked={optIdx === q.correctAnswerIndex}
                                          onChange={() => {
                                            const newResults = [...results];
                                            newResults[idx].correctAnswerIndex = optIdx;
                                            setResults(newResults);
                                          }}
                                          className="w-3 h-3 accent-emerald-500"
                                        />
                                        <input 
                                          value={opt}
                                          onChange={(e) => {
                                            const newResults = [...results];
                                            newResults[idx].options[optIdx] = e.target.value;
                                            setResults(newResults);
                                          }}
                                          className="bg-transparent border-none outline-none text-white w-full"
                                        />
                                        <button 
                                          onClick={() => {
                                            const newResults = [...results];
                                            newResults[idx].options.splice(optIdx, 1);
                                            if (newResults[idx].correctAnswerIndex === optIdx) newResults[idx].correctAnswerIndex = 0;
                                            else if (newResults[idx].correctAnswerIndex > optIdx) newResults[idx].correctAnswerIndex--;
                                            setResults(newResults);
                                          }}
                                          className="opacity-0 group-hover/option:opacity-100 p-1 hover:text-red-500"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      </div>
                                      <div className="flex gap-1.5">
                                        <Input 
                                          placeholder="Option Image URL..."
                                          value={q.optionImages?.[optIdx] || ''}
                                          onChange={(e) => {
                                            const newResults = [...results];
                                            if (!newResults[idx].optionImages) newResults[idx].optionImages = new Array(q.options.length).fill('');
                                            newResults[idx].optionImages![optIdx] = e.target.value;
                                            setResults(newResults);
                                          }}
                                          className="h-6 text-[9px] bg-white/5 border-white/5"
                                        />
                                        <label className="flex-shrink-0 cursor-pointer h-6 px-2 bg-white/5 hover:bg-white/10 rounded-md border border-white/10 text-[8px] font-bold text-white flex items-center transition-all">
                                          Img
                                          <input 
                                            type="file" 
                                            className="hidden" 
                                            accept="image/png, image/jpeg, image/jpg"
                                            onChange={async (e) => {
                                              const file = e.target.files?.[0];
                                              if (file) {
                                                try {
                                                  const base64 = await handleImageUpload(file);
                                                  const newResults = [...results];
                                                  if (!newResults[idx].optionImages) newResults[idx].optionImages = new Array(q.options.length).fill('');
                                                  newResults[idx].optionImages![optIdx] = base64;
                                                  setResults(newResults);
                                                } catch (err) {}
                                              }
                                            }}
                                          />
                                        </label>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="flex flex-col gap-2">
                                      <div className="flex items-center justify-between">
                                        <span>{opt}</span>
                                        {optIdx === q.correctAnswerIndex && <CheckCircle2 className="w-3 h-3" />}
                                      </div>
                                      {q.optionImages?.[optIdx] && (
                                        <div className="w-full h-20 rounded-lg overflow-hidden border border-white/10">
                                          <img src={q.optionImages[optIdx]} alt={`Option ${optIdx}`} className="w-full h-full object-cover" />
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              ))}
                              {isRefining && (
                                <button 
                                  onClick={() => {
                                    const newResults = [...results];
                                    newResults[idx].options.push('New Option');
                                    setResults(newResults);
                                  }}
                                  className="p-3 rounded-xl border border-dashed border-white/10 text-xs text-[var(--color-text-dim)] hover:border-emerald-500/30 hover:text-white transition-all flex items-center justify-center gap-2"
                                >
                                  <Plus className="w-3 h-3" />
                                  Add Option
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}
                  
                  {isRefining && (
                    <button 
                      onClick={() => {
                        const newQ = {
                          id: Math.random().toString(36).substring(2, 9),
                          text: 'New Question',
                          type: 'mcq' as const,
                          options: ['Option 1', 'Option 2', 'Option 3', 'Option 4'],
                          correctAnswerIndex: 0
                        };
                        setResults([...results, newQ]);
                      }}
                      className="w-full py-8 border-2 border-dashed border-white/10 rounded-2xl flex flex-col items-center justify-center gap-3 text-[var(--color-text-dim)] hover:border-emerald-500/30 hover:text-white hover:bg-emerald-500/5 transition-all group"
                    >
                      <Plus className="w-8 h-8 group-hover:scale-110 transition-transform" />
                      <span className="font-bold text-sm">Add New Question</span>
                    </button>
                  )}
                </div>
              </motion.div>
            ) : (selectedFile && (isFilePreviewLoading || filePreviewUrl)) ? (
              <motion.div
                key={selectedFile.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                {/* Preview Header */}
                <div className="border-b border-white/5 pb-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2 rounded-lg bg-[var(--color-accent-blue)]/10 border border-[var(--color-accent-blue)]/20 flex-shrink-0">
                      <FileText className="w-4 h-4 text-[var(--color-accent-blue)]" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-bold text-white truncate">{selectedFile.name}</h2>
                      <p className="text-[12px] text-[var(--color-text-dim)]">{selectedFile.size}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {filePreviewUrl && (
                      <a
                        href={filePreviewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 text-white border border-white/10 transition-colors"
                      >
                        <Eye className="w-3 h-3" />
                        Open in Tab
                      </a>
                    )}
                    <button
                      onClick={() => { setSelectedFile(null); setFilePreviewUrl(null); }}
                      className="p-1.5 rounded-lg text-[var(--color-text-dim)] hover:text-white hover:bg-white/5 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Preview Area */}
                <div className="w-full bg-slate-900/50 rounded-xl border border-white/10 overflow-hidden" style={{ height: '65vh' }}>
                  {isFilePreviewLoading ? (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-4">
                      <Loader2 className="w-10 h-10 text-[var(--color-accent-blue)] animate-spin" />
                      <p className="text-sm text-[var(--color-text-secondary)]">Loading preview...</p>
                    </div>
                  ) : filePreviewUrl ? (
                    selectedFile.name.toLowerCase().endsWith('.pdf') ? (
                      <iframe
                        src={`${filePreviewUrl}#toolbar=1&navpanes=1&scrollbar=1&view=FitH`}
                        className="w-full h-full border-0"
                        title={selectedFile.name}
                      />
                    ) : (
                      <iframe
                        src={`https://docs.google.com/gview?url=${encodeURIComponent(filePreviewUrl)}&embedded=true`}
                        className="w-full h-full border-0 bg-white"
                        title={selectedFile.name}
                        allow="autoplay"
                      />
                    )
                  ) : null}
                </div>
              </motion.div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center py-24 text-center glass-card bg-white/[0.01] border-dashed border-white/10 rounded-2xl">
                <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center mb-6 border border-white/5 shadow-xl">
                  <Eye className="w-8 h-8 text-[var(--color-text-dim)]" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">Workspace Empty</h3>
                <p className="text-[var(--color-text-secondary)] text-sm max-w-xs mx-auto">
                  Select a document to preview it, or a saved quiz to view its content.
                </p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
      {/* Modals */}
      <Modal 
        isOpen={isFolderModalOpen} 
        onClose={() => setIsFolderModalOpen(false)}
        title="Create New Folder"
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Folder Name</Label>
            <Input 
              placeholder="e.g., Mathematics" 
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="secondary" onClick={() => setIsFolderModalOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateFolder}>Create Folder</Button>
          </div>
        </div>
      </Modal>

      <Modal 
        isOpen={isMoveModalOpen} 
        onClose={() => setIsMoveModalOpen(false)}
        title="Move to Folder"
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--color-text-dim)]">Select target folder for <strong>{movingFile?.name}</strong>:</p>
          <div className="space-y-2 max-h-[350px] overflow-y-auto custom-scrollbar pr-2">
            <button 
              onClick={() => handleMoveFile(null)}
              className="w-full p-4 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.05] text-left flex items-center gap-3 group transition-all"
            >
              <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center group-hover:bg-[var(--color-accent-blue)]/10 transition-colors">
                <FileUp className="w-4 h-4 text-[var(--color-text-dim)] group-hover:text-[var(--color-accent-blue)]" />
              </div>
              <span className="text-sm font-bold text-white">Library Root</span>
            </button>
            
            {folders.filter(f => !f.parent_id).map(folder => (
              <FolderTreeNode 
                key={folder.id}
                folder={folder}
                allFolders={folders}
                onSelect={handleMoveFile}
                iconClass="text-[var(--color-accent-blue)]"
                activeIconClass="bg-[var(--color-accent-blue)]/10"
              />
            ))}
          </div>
          <div className="flex justify-end pt-4">
            <Button variant="secondary" onClick={() => setIsMoveModalOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={isGenConfirmOpen}
        onClose={() => setIsGenConfirmOpen(false)}
        onConfirm={() => pendingFileToGen && confirmGeneration()}
        title="AI Question Generation"
        description="Snaptest AI will analyze your document and generate professional assessment questions based on its content."
        confirmText="Generate Questions"
        type="info"
      >
        <div className="space-y-4">
          {pendingFileToGen && (
            <div className="p-3 bg-white/5 border border-white/10 rounded-xl mb-4">
              <p className="text-[10px] text-[var(--color-text-dim)] uppercase tracking-widest font-bold mb-1">Target Document</p>
              <p className="text-sm font-bold text-white truncate">{pendingFileToGen}</p>
            </div>
          )}
          
          <div className="flex items-center justify-between">
            <span className="text-sm text-[var(--color-text-dim)]">Number of Questions</span>
            <span className="text-sm font-bold text-[var(--color-accent-blue)]">{questionCount}</span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {[10,25,50,100].map(num => (
              <button
                key={num}
                onClick={() => setQuestionCount(num)}
                className={`py-2 rounded-lg border text-sm font-bold transition-all ${
                  questionCount === num 
                  ? 'bg-[var(--color-accent-blue)]/10 border-[var(--color-accent-blue)] text-white shadow-[0_0_15px_rgba(59,130,246,0.2)]' 
                  : 'bg-white/5 border-white/5 text-[var(--color-text-dim)] hover:bg-white/10'
                }`}
              >
                {num}
              </button>
            ))}
            <div className="relative">
              <input 
                type="number"
                min="1"
                max="200"
                value={![10,25,50,100].includes(questionCount) && questionCount > 0 ? questionCount : ''}
                onChange={(e) => setQuestionCount(parseInt(e.target.value) || 0)}
                className={`w-full h-full text-center bg-transparent border rounded-lg text-sm font-bold transition-all focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                  ![10,25,50,100].includes(questionCount) && questionCount > 0
                  ? 'bg-[var(--color-accent-blue)]/10 border-[var(--color-accent-blue)] text-white shadow-[0_0_15px_rgba(59,130,246,0.2)]' 
                  : 'bg-white/5 border-white/5 text-[var(--color-text-dim)] focus:border-white/20 hover:bg-white/10'
                }`}
              />
            </div>
          </div>
        </div>
      </ConfirmationModal>
      <Modal 
        isOpen={isActivateModalOpen} 
        onClose={() => setIsActivateModalOpen(false)}
        title="Deploy Assessment"
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--color-text-dim)]">Configure the examination details for students.</p>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Test Title</Label>
              <Input 
                value={activateConfig.title}
                onChange={(e) => setActivateConfig({ ...activateConfig, title: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Rules & Instructions</Label>
              <textarea 
                className="w-full h-24 p-3 rounded-xl border border-white/5 bg-white/[0.02] text-sm text-white placeholder:text-[var(--color-text-dim)] focus:outline-none focus:ring-1 focus:ring-[var(--color-accent-blue)]/30"
                value={activateConfig.rules}
                onChange={(e) => setActivateConfig({ ...activateConfig, rules: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Duration (Minutes)</Label>
              <Input 
                type="number"
                value={activateConfig.time}
                onChange={(e) => setActivateConfig({ ...activateConfig, time: e.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="secondary" onClick={() => setIsActivateModalOpen(false)}>Cancel</Button>
            <Button onClick={confirmActivation}>Activate & Deploy</Button>
          </div>
        </div>
      </Modal>
      <Modal 
        isOpen={isQuizFolderModalOpen} 
        onClose={() => setIsQuizFolderModalOpen(false)}
        title="Create Quiz Folder"
      >
        <form onSubmit={(e) => { e.preventDefault(); handleCreateQuizFolder(newQuizFolderName); setIsQuizFolderModalOpen(false); setNewQuizFolderName(''); }} className="space-y-4">
          <div className="space-y-2">
            <Label>Folder Name</Label>
            <Input 
              placeholder="e.g., Final Exams 2024"
              value={newQuizFolderName}
              onChange={(e) => setNewQuizFolderName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsQuizFolderModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={!newQuizFolderName.trim()}>
              Create Folder
            </Button>
          </div>
        </form>
      </Modal>

      <Modal 
        isOpen={isQuizFolderEditModalOpen} 
        onClose={() => setIsQuizFolderEditModalOpen(false)}
        title="Rename Quiz Folder"
      >
        <form onSubmit={(e) => { e.preventDefault(); handleRenameQuizFolder(); }} className="space-y-4">
          <div className="space-y-2">
            <Label>New Name</Label>
            <Input 
              placeholder="Enter new name..."
              value={newQuizFolderName}
              onChange={(e) => setNewQuizFolderName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsQuizFolderEditModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={!newQuizFolderName.trim()}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmationModal
        isOpen={isQuizFolderDeleteModalOpen}
        onClose={() => setIsQuizFolderDeleteModalOpen(false)}
        onConfirm={handleDeleteQuizFolder}
        title="Delete Quiz Folder?"
        description={`Are you sure you want to delete "${quizFolderToDelete?.name}"? All quizzes in this folder will be moved back to Root.`}
        confirmText="Delete Folder"
        cancelText="Cancel"
        type="danger"
      />
      <Modal 
        isOpen={isQuizMoveModalOpen} 
        onClose={() => setIsQuizMoveModalOpen(false)}
        title="Move Quiz"
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--color-text-dim)]">Select target folder for <strong>{movingQuiz?.title}</strong>:</p>
          <div className="space-y-2 max-h-[350px] overflow-y-auto custom-scrollbar pr-2">
            <button 
              onClick={() => handleMoveQuiz(null)}
              className="w-full p-4 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.05] text-left flex items-center gap-3 group transition-all"
            >
              <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center group-hover:bg-emerald-500/10 transition-colors">
                <ListTodo className="w-4 h-4 text-[var(--color-text-dim)] group-hover:text-emerald-500" />
              </div>
              <span className="text-sm font-bold text-white">All Tests (Root)</span>
            </button>
            
            {quizFolders.filter(f => !f.parent_id).map(folder => (
              <FolderTreeNode 
                key={folder.id}
                folder={folder}
                allFolders={quizFolders}
                onSelect={handleMoveQuiz}
                iconClass="text-emerald-500"
                activeIconClass="bg-emerald-500/10"
              />
            ))}
          </div>
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={isDeleteConfirmOpen}
        onClose={() => {
          setIsDeleteConfirmOpen(false);
          setQuizToDelete(null);
        }}
        onConfirm={() => quizToDelete && handleDeleteQuiz(quizToDelete)}
        title="Delete Quiz"
        description={`Are you sure you want to delete "${quizToDelete?.title}"? This action cannot be undone and all associated results will be lost.`}
        confirmText="Delete Quiz"
        cancelText="Cancel"
        type="danger"
      />

      <ConfirmationModal
        isOpen={isShareModalOpen}
        onClose={() => {
          setIsShareModalOpen(false);
          setFileToShare(null);
        }}
        onConfirm={() => fileToShare && handleShareModule(fileToShare)}
        title="Share as Learning Module"
        description={`You are about to share "${fileToShare?.name}" to the public Modules page. This will allow all students to view and download this material.`}
        confirmText="Share Now"
        cancelText="Cancel"
        type="info"
      />

      <Modal
        isOpen={isFolderEditModalOpen}
        onClose={() => {
          setIsFolderEditModalOpen(false);
          setFolderToEdit(null);
          setNewFolderName('');
        }}
        title="Rename Folder"
      >
        <div className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="editFolderName">Folder Name</Label>
            <Input 
              id="editFolderName"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Enter new name..."
              autoFocus
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setIsFolderEditModalOpen(false)}>Cancel</Button>
            <Button onClick={handleUpdateFolder}>Save Changes</Button>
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
        title="Delete Folder"
        description={`Are you sure you want to delete "${folderToDelete?.name}"? All files inside this folder will be moved to Root.`}
        confirmText="Delete Folder"
        cancelText="Cancel"
        type="danger"
      />

      <ConfirmationModal
        isOpen={isFileDeleteModalOpen}
        onClose={() => setIsFileDeleteModalOpen(false)}
        onConfirm={handleDeleteFile}
        title="Delete File"
        description={`Are you sure you want to delete "${fileToDelete?.name}"? This action cannot be undone.`}
        confirmText="Delete File"
        type="danger"
      />
    </div>
  );
}
