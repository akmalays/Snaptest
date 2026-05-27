import React, { useState, useEffect } from 'react';
import { Button, Input, Badge } from '../components/ui';
import {
  BookOpen,
  Search,
  FileText,
  Download,
  Eye,
  User as UserIcon,
  Loader2,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import { Modal } from '../components/modal/Modal';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';
import { supabase } from '../lib/supabase';
import { useToast } from '../hooks/useToast';

interface Module {
  id: string;
  title: string;
  description: string;
  type: 'pdf' | 'doc';
  fileUrl: string;
  authorId: string;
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
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [moduleToDelete, setModuleToDelete] = useState<Module | null>(null);

  const { currentUser } = store;
  const { toast } = useToast();
  const isAdmin = currentUser?.role === 'admin';

  const getFilePath = (fileUrl: string): string => {
    if (!fileUrl.startsWith('http')) return fileUrl;
    const marker = '/public/materials/';
    const parts = fileUrl.split(marker);
    return parts.length > 1 ? parts[1] : fileUrl;
  };

  const tryCreateSignedUrl = async (
    fileUrl: string,
    authorId: string,
  ): Promise<string> => {
    const rawPath = getFilePath(fileUrl);
    const candidates: string[] = [rawPath];
    const withoutUserId = rawPath.startsWith(authorId + '/')
      ? rawPath.slice(authorId.length + 1)
      : null;
    if (withoutUserId) candidates.push(withoutUserId);
    if (!rawPath.includes('/') && authorId) candidates.push(`${authorId}/${rawPath}`);

    for (const path of candidates) {
      const { data, error } = await supabase.storage
        .from('materials')
        .createSignedUrl(path, 3600);
      if (!error && data?.signedUrl) return data.signedUrl;
    }
    throw new Error('File not found in storage. It may have been moved or deleted.');
  };

  const handleOpenPreview = async (module: Module) => {
    setSelectedModule(module);
    setSignedUrl(null);
    setPreviewLoading(true);
    try {
      const url = await tryCreateSignedUrl(module.fileUrl, module.authorId);
      setSignedUrl(url);
    } catch (err: any) {
      const isAuthError =
        err?.message?.toLowerCase().includes('token') ||
        err?.message?.toLowerCase().includes('auth');
      toast({
        type: 'error',
        title: isAuthError ? 'Session expired' : 'Preview failed',
        description: isAuthError
          ? 'Sign out and sign back in.'
          : err.message || 'Could not load preview. Try downloading instead.',
      });
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleClosePreview = () => {
    setSelectedModule(null);
    setSignedUrl(null);
  };

  useEffect(() => {
    const orgId = currentUser?.organizationId;
    setModules([]);
    if (!orgId) {
      setLoading(false);
      return;
    }

    const fetchModules = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('learning_modules')
          .select(
            `*,
            author_id,
            profiles:author_id (full_name)`,
          )
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false });
        if (error) throw error;

        const formatted: Module[] = (data || []).map((m: any) => {
          const profile = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;

          let fileUrl = m.file_url;
          const bucketMarker = '/public/materials/';
          if (fileUrl && fileUrl.includes(bucketMarker)) {
            const pathAfterMarker = fileUrl.split(bucketMarker)[1];
            if (pathAfterMarker && !pathAfterMarker.includes('/')) {
              fileUrl = fileUrl.replace(
                bucketMarker,
                `${bucketMarker}${m.author_id}/`,
              );
            }
          }

          return {
            id: m.id,
            title: m.title,
            description: m.description,
            type: m.file_type as 'pdf' | 'doc',
            fileUrl,
            authorId: m.author_id,
            author: profile?.full_name || 'Administrator',
            updatedAt: new Date(m.created_at).toLocaleDateString(),
            size: m.file_size,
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
  }, [currentUser?.organizationId]);

  const filteredModules = modules.filter(
    (m) =>
      m.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.description.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const handleDeleteModule = async () => {
    if (!moduleToDelete) return;
    try {
      const { error } = await supabase
        .from('learning_modules')
        .delete()
        .eq('id', moduleToDelete.id);
      if (error) throw error;
      setModules((prev) => prev.filter((m) => m.id !== moduleToDelete.id));
      toast({
        type: 'success',
        title: 'Module deleted',
        description: moduleToDelete.title,
      });
    } catch (err: any) {
      toast({ type: 'error', title: 'Delete failed', description: err.message });
    } finally {
      setIsDeleteModalOpen(false);
      setModuleToDelete(null);
    }
  };

  const handleDownload = async () => {
    if (!selectedModule) return;
    const path = getFilePath(selectedModule.fileUrl);
    const { data } = await supabase.storage.from('materials').download(path);
    if (data) {
      const url = window.URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        selectedModule.title + (selectedModule.type === 'pdf' ? '.pdf' : '.docx');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--color-border)] pb-5">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text)] tracking-tight">
            Modules
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            Browse shared learning materials.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--color-text-dim)]" />
          <Input
            placeholder="Search modules…"
            className="pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-2">
          <Loader2 className="w-4 h-4 text-[var(--color-text-muted)] animate-spin" />
          <p className="text-sm text-[var(--color-text-muted)]">Loading modules…</p>
        </div>
      ) : filteredModules.length === 0 ? (
        <div className="surface p-12 text-center">
          <BookOpen className="w-5 h-5 text-[var(--color-text-subtle)] mx-auto mb-3" />
          <p className="text-sm text-[var(--color-text-muted)] mb-1">
            {searchTerm ? 'No modules match your search.' : 'No modules yet'}
          </p>
          <p className="text-xs text-[var(--color-text-dim)]">
            {searchTerm
              ? 'Try a different keyword.'
              : 'Materials shared by teachers will appear here.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredModules.map((module) => (
            <article
              key={module.id}
              className="surface p-4 flex flex-col gap-3 hover:bg-[var(--color-surface-2)] transition-colors group"
            >
              <div className="flex items-start justify-between">
                <FileText className="w-4 h-4 text-[var(--color-text-muted)]" />
                <Badge variant="muted" className="uppercase">
                  {module.type}
                </Badge>
              </div>

              <div>
                <h3 className="text-sm font-medium text-[var(--color-text)] line-clamp-2 leading-snug">
                  {module.title}
                </h3>
                {module.description && (
                  <p className="text-xs text-[var(--color-text-muted)] line-clamp-2 mt-1.5 leading-relaxed">
                    {module.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs text-[var(--color-text-dim)]">
                <UserIcon className="w-3 h-3" />
                <span className="truncate">{module.author}</span>
                <span>·</span>
                <span>{module.updatedAt}</span>
              </div>

              <div className="flex items-center justify-between pt-3 mt-auto border-t border-[var(--color-border)]">
                <span className="text-xs text-[var(--color-text-dim)] tabular-nums">
                  {module.size}
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    onClick={() => handleOpenPreview(module)}
                    className="p-1.5 rounded text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-1)] transition-colors"
                    title="Preview"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  {isAdmin && (
                    <button
                      onClick={() => {
                        setModuleToDelete(module);
                        setIsDeleteModalOpen(true);
                      }}
                      className="p-1.5 rounded text-[var(--color-text-dim)] hover:text-[var(--color-danger)] hover:bg-[var(--color-surface-1)] transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Preview modal */}
      <Modal
        isOpen={!!selectedModule}
        onClose={handleClosePreview}
        title={selectedModule?.title}
        description={
          selectedModule
            ? `Shared by ${selectedModule.author} · ${selectedModule.size}`
            : ''
        }
        maxWidth="5xl"
      >
        <div className="space-y-3">
          <div
            className="w-full surface flat overflow-hidden"
            style={{ height: '70vh', minHeight: '420px' }}
          >
            {previewLoading ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 text-[var(--color-text-muted)] animate-spin" />
                <p className="text-sm text-[var(--color-text-muted)]">
                  Loading preview…
                </p>
              </div>
            ) : signedUrl ? (
              selectedModule?.type === 'pdf' ? (
                <iframe
                  src={`${signedUrl}#toolbar=1&navpanes=1&scrollbar=1&view=FitH`}
                  className="w-full h-full border-0"
                  title={selectedModule?.title}
                />
              ) : (
                <iframe
                  src={`https://docs.google.com/gview?url=${encodeURIComponent(
                    signedUrl,
                  )}&embedded=true`}
                  className="w-full h-full border-0 bg-white"
                  title={selectedModule?.title}
                  allow="autoplay"
                />
              )
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-center px-6">
                <FileText className="w-5 h-5 text-[var(--color-text-subtle)]" />
                <p className="text-sm text-[var(--color-text-muted)]">
                  Preview unavailable. Try downloading the file.
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            {signedUrl && (
              <a
                href={signedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open in tab
              </a>
            )}
            <Button onClick={handleDownload}>
              <Download className="w-3.5 h-3.5" />
              Download
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteModule}
        title="Delete module?"
        description={`"${moduleToDelete?.title}" will be removed from the library.`}
        confirmText="Delete"
        type="danger"
      />
    </div>
  );
}
