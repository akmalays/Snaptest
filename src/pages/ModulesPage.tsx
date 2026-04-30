import React, { useState, useEffect } from 'react';
import { Card, Button, Input, Badge } from '../components/ui';
import { 
  BookOpen, 
  Search, 
  FileText, 
  Download, 
  Eye, 
  User as UserIcon,
  Clock,
  Loader2,
  Trash2
} from 'lucide-react';
import { Modal } from '../components/modal/Modal';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';
import { supabase } from '../lib/supabase';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
interface Module {
  id: string;
  title: string;
  description: string;
  type: 'pdf' | 'doc';
  fileUrl: string;
  author: string;
  updatedAt: string;
  size: string;
}

interface ModulesPageProps {
  store: any;
}

export function ModulesPage({ store }: ModulesPageProps) {
  const [modules, setModules] = useState<Module[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedModule, setSelectedModule] = useState<Module | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [moduleToDelete, setModuleToDelete] = useState<Module | null>(null);
  
  const { currentUser } = store;
  const { toast } = useToast();
  const isAdmin = currentUser?.role === 'admin';

  useEffect(() => {
    const fetchModules = async () => {
      try {
        const { data, error } = await supabase
          .from('learning_modules')
          .select(`
            *,
            author_id,
            profiles:author_id (full_name)
          `)
          .order('created_at', { ascending: false });

        if (error) throw error;
        
        const formatted: Module[] = data.map(m => {
          // Handle profiles which might be an object or an array depending on the join
          const profile = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
          
          let fileUrl = m.file_url;
          // AUTO-REPAIR: If URL is missing the user folder ID (404 fix)
          const bucketMarker = '/public/materials/';
          if (fileUrl && fileUrl.includes(bucketMarker)) {
            const pathAfterMarker = fileUrl.split(bucketMarker)[1];
            // If there's no slash in the remaining path, it means the userId folder is missing
            if (pathAfterMarker && !pathAfterMarker.includes('/')) {
              fileUrl = fileUrl.replace(bucketMarker, `${bucketMarker}${m.author_id}/`);
              console.log(`Auto-repaired module URL: ${fileUrl}`);
            }
          }
          
          return {
            id: m.id,
            title: m.title,
            description: m.description,
            type: m.file_type as 'pdf' | 'doc',
            fileUrl: fileUrl,
            author: profile?.full_name || 'Administrator',
            updatedAt: new Date(m.created_at).toLocaleDateString(),
            size: m.file_size
          };
        });
        setModules(formatted);
      } catch (err) {
        console.error('Fetch error:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchModules();
  }, []);

  const filteredModules = modules.filter(m => 
    m.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
    m.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleDeleteModule = async () => {
    if (!moduleToDelete) return;

    try {
      const { error } = await supabase
        .from('learning_modules')
        .delete()
        .eq('id', moduleToDelete.id);

      if (error) throw error;

      setModules(prev => prev.filter(m => m.id !== moduleToDelete.id));
      toast({
        type: 'success',
        title: 'Module Deleted',
        description: `Successfully removed "${moduleToDelete.title}" from the library.`
      });
    } catch (err: any) {
      console.error('Delete error:', err);
      toast({
        type: 'error',
        title: 'Delete Failed',
        description: err.message || 'An unexpected error occurred while deleting the module.'
      });
    } finally {
      setIsDeleteModalOpen(false);
      setModuleToDelete(null);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Learning Modules</h1>
          <p className="text-[var(--color-text-secondary)] text-sm">Access and study shared learning materials and documentation.</p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
          <Input 
            placeholder="Search modules..." 
            className="pl-10 w-full md:w-80 bg-white/5 border-white/10"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Modules Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="w-10 h-10 text-[var(--color-accent-blue)] animate-spin mb-4" />
          <p className="text-[var(--color-text-secondary)]">Loading modules...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredModules.map((module) => (
          <Card key={module.id} className="group flex flex-col p-0 overflow-hidden border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-all duration-300">
            <div className="p-6 flex-1 space-y-4">
              <div className="flex items-start justify-between">
                <div className={`p-3 rounded-xl ${module.type === 'pdf' ? 'bg-red-500/10 text-red-400' : 'bg-blue-500/10 text-blue-400'}`}>
                  <FileText className="w-6 h-6" />
                </div>
                <Badge variant="secondary" className="bg-white/5 text-[10px] font-bold">{module.type}</Badge>
              </div>
              
              <div>
                <h3 className="text-lg font-bold text-white group-hover:text-[var(--color-accent-blue)] transition-colors line-clamp-1">{module.title}</h3>
                <p className="text-sm text-[var(--color-text-secondary)] line-clamp-2 mt-2 leading-relaxed">
                  {module.description}
                </p>
              </div>

              <div className="flex items-center gap-4 text-xs text-[var(--color-text-dim)] pt-2">
                <div className="flex items-center gap-1.5">
                  <UserIcon className="w-3 h-3" />
                  {module.author}
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3 h-3" />
                  {module.updatedAt}
                </div>
              </div>
            </div>

            <div className="p-4 bg-white/[0.02] border-t border-white/5 flex items-center justify-between">
              <span className="text-[10px] font-bold text-[var(--color-text-dim)]">{module.size}</span>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => setSelectedModule(module)}
                  className="p-2 text-[var(--color-text-secondary)] hover:text-white hover:bg-white/5 rounded-lg transition-colors"
                  title="Preview"
                >
                  <Eye className="w-4 h-4" />
                </button>
                <button className="p-2 text-[var(--color-text-secondary)] hover:text-[var(--color-accent-blue)] hover:bg-[var(--color-accent-blue)]/5 rounded-lg transition-colors" title="Download">
                  <Download className="w-4 h-4" />
                </button>
                {isAdmin && (
                  <button 
                    onClick={() => {
                      setModuleToDelete(module);
                      setIsDeleteModalOpen(true);
                    }}
                    className="p-2 text-red-500/50 hover:text-red-500 hover:bg-red-500/5 rounded-lg transition-colors" 
                    title="Delete Module"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </Card>
        ))}
        </div>
      )}

      {/* Empty State */}
      {filteredModules.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center mb-6">
            <BookOpen className="w-8 h-8 text-[var(--color-text-dim)]" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">No modules found</h2>
          <p className="text-[var(--color-text-secondary)] max-w-sm">
            Try adjusting your search terms or check back later for new shared materials.
          </p>
        </div>
      )}

      {/* Preview Modal */}
      <Modal 
        isOpen={!!selectedModule} 
        onClose={() => setSelectedModule(null)}
        title={selectedModule?.title}
        maxWidth="2xl"
      >
        <div className="space-y-6">
          <div className="aspect-[4/5] w-full bg-slate-900 rounded-xl border border-white/10 overflow-hidden relative group">
            {selectedModule?.type === 'pdf' ? (
              <div className="w-full h-full bg-white relative">
                <embed 
                  src={`${selectedModule.fileUrl}#toolbar=0&navpanes=0&scrollbar=0`} 
                  type="application/pdf"
                  className="w-full h-full"
                />
                <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                  <a 
                    href={selectedModule.fileUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="p-2 bg-slate-900/80 text-white rounded-lg hover:bg-[var(--color-accent-blue)] transition-colors flex items-center gap-2 text-xs font-bold backdrop-blur-md border border-white/10"
                  >
                    <Eye className="w-3 h-3" />
                    Open in New Tab
                  </a>
                </div>
              </div>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-12 text-center">
                <div className="w-20 h-20 bg-blue-500/10 rounded-3xl flex items-center justify-center mb-6">
                  <FileText className="w-10 h-10 text-blue-400" />
                </div>
                <h4 className="text-xl font-bold text-white mb-3">Document Preview Not Available</h4>
                <p className="text-sm text-[var(--color-text-secondary)] max-w-sm mb-8 leading-relaxed">
                  Rich document formats like .doc and .docx cannot be previewed directly in the browser for security reasons.
                </p>
                <Button className="px-8">
                  <Download className="w-4 h-4 mr-2" />
                  Download to View
                </Button>
              </div>
            )}
            
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-xl bg-white/5 border border-white/10">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-[var(--color-accent-blue)]/20 flex items-center justify-center">
                <UserIcon className="w-5 h-5 text-[var(--color-accent-blue)]" />
              </div>
              <div>
                <p className="text-xs text-[var(--color-text-dim)] font-medium">Shared by</p>
                <p className="text-sm font-bold text-white">{selectedModule?.author}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="secondary" onClick={() => setSelectedModule(null)}>
                Close
              </Button>
              <Button onClick={async () => {
                if (!selectedModule) return;
                const path = selectedModule.fileUrl.split('/public/materials/')[1];
                const { data, error } = await supabase.storage.from('materials').download(path);
                if (data) {
                  const url = window.URL.createObjectURL(data);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = selectedModule.title + (selectedModule.type === 'pdf' ? '.pdf' : '.doc');
                  document.body.appendChild(a);
                  a.click();
                  window.URL.revokeObjectURL(url);
                }
              }}>
                <Download className="w-4 h-4 mr-2" />
                Download ({selectedModule?.size})
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteModule}
        title="Delete Module"
        description={`Are you sure you want to delete "${moduleToDelete?.title}"? This action cannot be undone and the file will be removed from the library.`}
        confirmText="Delete Module"
        type="danger"
      />
    </div>
  );
}
