import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Button, Input, Badge, Label, Select } from '../components/ui';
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
  EyeOff,
  Plus,
  Video,
  Play,
  PlayCircle,
  ChevronDown,
  Check,
} from 'lucide-react';
import { Modal } from '../components/modal/Modal';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../lib/supabase';
import { useToast } from '../hooks/useToast';
import { useTracks } from '../hooks/useTracks';
import { TrackIcon } from '../components/IconPicker';

interface Module {
  id: string;
  title: string;
  description: string;
  type: 'pdf' | 'doc' | 'video';
  fileUrl: string;
  authorId: string;
  author: string;
  updatedAt: string;
  size: string;
  trackId?: string;
  isPublished: boolean;
}

function getYouTubeEmbedUrl(url: string): string | null {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  if (match && match[2].length === 11) {
    return `https://www.youtube.com/embed/${match[2]}`;
  }
  return null;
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

  // Manual Add Module Form State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newModuleTitle, setNewModuleTitle] = useState('');
  const [newModuleDesc, setNewModuleDesc] = useState('');
  const [newModuleType, setNewModuleType] = useState<'pdf' | 'doc' | 'video'>('video');
  const [newModuleUrl, setNewModuleUrl] = useState('');
  const [newModuleTrackId, setNewModuleTrackId] = useState('');
  const [isSavingNewModule, setIsSavingNewModule] = useState(false);

  const { currentUser } = store;
  const { toast } = useToast();
  const isAdmin = currentUser?.role === 'admin';
  const orgType = currentUser?.organizationType ?? 'school';
  const isPublicOrg = orgType === 'public';

  // Tracks are only meaningful for public orgs (Career Prep). For school orgs
  // the hook just returns [], the UI hides the chips, and modules render flat.
  const { tracks } = useTracks(currentUser?.organizationId);
  const [trackFilter, setTrackFilter] = useState<'all' | string>('all');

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
    if (module.type === 'video') {
      setSignedUrl(module.fileUrl);
      setPreviewLoading(false);
      return;
    }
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

  const handleAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModuleTitle.trim() || !newModuleUrl.trim() || !currentUser) return;
    setIsSavingNewModule(true);
    try {
      const { data, error } = await supabase
        .from('learning_modules')
        .insert({
          title: newModuleTitle.trim(),
          description: newModuleDesc.trim() || null,
          file_url: newModuleUrl.trim(),
          file_type: newModuleType,
          file_size: newModuleType === 'video' ? 'Video' : 'Link',
          author_id: currentUser.id,
          organization_id: currentUser.organizationId,
          track_id: newModuleTrackId || null,
          is_published: true,
        })
        .select(`*, profiles:author_id (full_name)`)
        .single();
      
      if (error) throw error;

      const profile = Array.isArray(data.profiles) ? data.profiles[0] : data.profiles;
      const formatted: Module = {
        id: data.id,
        title: data.title,
        description: data.description || '',
        type: data.file_type as 'pdf' | 'doc' | 'video',
        fileUrl: data.file_url,
        authorId: data.author_id,
        author: profile?.full_name || 'Administrator',
        updatedAt: new Date(data.created_at).toLocaleDateString(),
        size: data.file_size,
        trackId: data.track_id ?? undefined,
        isPublished: data.is_published ?? true,
      };

      setModules((prev) => [formatted, ...prev]);
      toast({ type: 'success', title: 'Module added', description: newModuleTitle.trim() });
      
      setNewModuleTitle('');
      setNewModuleDesc('');
      setNewModuleUrl('');
      setNewModuleTrackId('');
      setIsAddModalOpen(false);
    } catch (err: any) {
      toast({ type: 'error', title: 'Failed to add module', description: err.message });
    } finally {
      setIsSavingNewModule(false);
    }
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
            type: m.file_type as 'pdf' | 'doc' | 'video',
            fileUrl,
            authorId: m.author_id,
            author: profile?.full_name || 'Administrator',
            updatedAt: new Date(m.created_at).toLocaleDateString(),
            size: m.file_size,
            trackId: m.track_id ?? undefined,
            // Default true for legacy rows missing the column value
            isPublished: m.is_published ?? true,
          };
        });
        // Non-admin users only see published modules
        setModules(
          isAdmin ? formatted : formatted.filter((m) => m.isPublished),
        );
      } catch (err) {
        console.error('Fetch error:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchModules();
  }, [currentUser?.organizationId, isAdmin]);

  const filteredModules = useMemo(() => {
    return modules.filter((m) => {
      if (trackFilter !== 'all') {
        if (trackFilter === 'untagged' && m.trackId) return false;
        if (trackFilter !== 'untagged' && m.trackId !== trackFilter) return false;
      }
      const term = searchTerm.toLowerCase();
      if (term) {
        if (
          !m.title.toLowerCase().includes(term) &&
          !m.description.toLowerCase().includes(term)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [modules, searchTerm, trackFilter]);

  const visibleTracks = useMemo(
    () => tracks.filter((t) => t.isEnabled),
    [tracks],
  );
  const hasUntagged = useMemo(
    () => modules.some((m) => !m.trackId),
    [modules],
  );

  const handleTogglePublish = async (m: Module) => {
    try {
      const { error } = await supabase
        .from('learning_modules')
        .update({ is_published: !m.isPublished })
        .eq('id', m.id);
      if (error) throw error;
      setModules((prev) =>
        prev.map((x) => (x.id === m.id ? { ...x, isPublished: !x.isPublished } : x)),
      );
      toast({
        type: 'success',
        title: m.isPublished ? 'Module hidden' : 'Module published',
      });
    } catch (err: any) {
      toast({ type: 'error', title: 'Update failed', description: err.message });
    }
  };

  const handleSetTrack = async (m: Module, trackId: string | null) => {
    try {
      const { error } = await supabase
        .from('learning_modules')
        .update({ track_id: trackId })
        .eq('id', m.id);
      if (error) throw error;
      setModules((prev) =>
        prev.map((x) =>
          x.id === m.id ? { ...x, trackId: trackId ?? undefined } : x,
        ),
      );
      toast({ type: 'success', title: 'Track updated' });
    } catch (err: any) {
      toast({ type: 'error', title: 'Update failed', description: err.message });
    }
  };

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
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--color-text-dim)]" />
            <Input
              placeholder="Search modules…"
              className="pl-8"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          {isAdmin && (
            <Button
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-1.5 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add module
            </Button>
          )}
        </div>
      </div>

      {/* Track filter chips (Career Prep) */}
      {isPublicOrg && visibleTracks.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1">
          <FilterChip
            active={trackFilter === 'all'}
            onClick={() => setTrackFilter('all')}
          >
            Semua
          </FilterChip>
          {visibleTracks.map((t) => (
            <FilterChip
              key={t.id}
              active={trackFilter === t.id}
              onClick={() => setTrackFilter(t.id)}
            >
              <TrackIcon value={t.icon} color={t.color} className="w-3 h-3" />
              <span>{t.name}</span>
            </FilterChip>
          ))}
          {hasUntagged && (
            <FilterChip
              active={trackFilter === 'untagged'}
              onClick={() => setTrackFilter('untagged')}
            >
              Other
            </FilterChip>
          )}
        </div>
      )}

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
                {module.type === 'video' ? (
                  <PlayCircle className="w-4 h-4 text-red-500 shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 text-[var(--color-text-muted)] shrink-0" />
                )}
                <div className="flex items-center gap-1">
                  {isPublicOrg && (() => {
                    const track = visibleTracks.find((t) => t.id === module.trackId);
                    return track ? (
                      <Badge variant="muted" className="text-[10px]">
                        <TrackIcon value={track.icon} className="w-2.5 h-2.5" />
                        {track.name}
                      </Badge>
                    ) : null;
                  })()}
                  {isAdmin && !module.isPublished && (
                    <Badge variant="warning" className="text-[10px]">
                      <EyeOff className="w-2.5 h-2.5" />
                      Draft
                    </Badge>
                  )}
                  {module.type === 'video' ? (
                    <Badge variant="muted" className="uppercase bg-red-950/40 text-red-400 border-red-900/30">
                      Video
                    </Badge>
                  ) : (
                    <Badge variant="muted" className="uppercase">
                      {module.type}
                    </Badge>
                  )}
                </div>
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
                    title={module.type === 'video' ? 'Watch' : 'Preview'}
                  >
                    {module.type === 'video' ? (
                      <Play className="w-3.5 h-3.5 text-red-400" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {isAdmin && isPublicOrg && visibleTracks.length > 0 && (
                    <Select
                      value={module.trackId ?? ''}
                      onChange={(val) =>
                        handleSetTrack(module, val || null)
                      }
                      options={[
                        { value: '', label: '— Untagged —' },
                        ...visibleTracks.map((t) => ({ value: t.id, label: t.name })),
                      ]}
                      size="sm"
                      className="w-28 shrink-0"
                    />
                  )}
                  {isAdmin && (
                    <button
                      onClick={() => handleTogglePublish(module)}
                      className="p-1.5 rounded text-[var(--color-text-dim)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-1)] transition-colors"
                      title={module.isPublished ? 'Hide from users' : 'Publish'}
                    >
                      {module.isPublished ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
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
              selectedModule?.type === 'video' ? (
                (() => {
                  const youtubeEmbedUrl = getYouTubeEmbedUrl(signedUrl);
                  const isDirectVideo = signedUrl.toLowerCase().endsWith('.mp4') || 
                                        signedUrl.toLowerCase().endsWith('.webm') || 
                                        signedUrl.toLowerCase().endsWith('.ogg');
                  if (youtubeEmbedUrl) {
                    return (
                      <iframe
                        src={youtubeEmbedUrl}
                        className="w-full h-full border-0 bg-black"
                        title={selectedModule?.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    );
                  } else if (isDirectVideo) {
                    return (
                      <video
                        src={signedUrl}
                        controls
                        className="w-full h-full bg-black object-contain"
                      />
                    );
                  } else {
                    return (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-4 text-center p-6 bg-[var(--color-surface-2)]">
                        <PlayCircle className="w-12 h-12 text-red-500 animate-pulse" />
                        <div>
                          <p className="text-sm font-medium text-[var(--color-text)]">
                            This video is hosted externally.
                          </p>
                          <p className="text-xs text-[var(--color-text-muted)] mt-1">
                            Click below to watch the video on the hosting platform.
                          </p>
                        </div>
                        <a
                          href={signedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-primary h-9 px-4 text-xs mt-2 flex items-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Watch Video
                        </a>
                      </div>
                    );
                  }
                })()
              ) : selectedModule?.type === 'pdf' || selectedModule?.fileUrl.toLowerCase().endsWith('.html') ? (
                <iframe
                  src={selectedModule?.type === 'pdf' ? `${signedUrl}#toolbar=1&navpanes=1&scrollbar=1&view=FitH` : signedUrl}
                  className="w-full h-full border-0 bg-white"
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
            {signedUrl && selectedModule?.type !== 'video' && (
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
            {selectedModule?.type === 'video' ? (
              <a
                href={selectedModule.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Link
              </a>
            ) : (
              <Button onClick={handleDownload}>
                <Download className="w-3.5 h-3.5" />
                Download
              </Button>
            )}
          </div>
        </div>
      </Modal>

      {/* Admin Add Module Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => !isSavingNewModule && setIsAddModalOpen(false)}
        title="Add module"
        description="Share a video link or resource with your organization."
      >
        <form onSubmit={handleAddModule} className="space-y-4">
          <div>
            <Label htmlFor="new-mod-title">Title</Label>
            <Input
              id="new-mod-title"
              placeholder="e.g., Belajar Present Continuous Tense"
              value={newModuleTitle}
              onChange={(e) => setNewModuleTitle(e.target.value)}
              disabled={isSavingNewModule}
              required
            />
          </div>
          <div>
            <Label htmlFor="new-mod-desc">Description (optional)</Label>
            <textarea
              id="new-mod-desc"
              className="input-field min-h-[72px] resize-y leading-relaxed"
              placeholder="Provide a brief summary of the material..."
              value={newModuleDesc}
              onChange={(e) => setNewModuleDesc(e.target.value)}
              disabled={isSavingNewModule}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Module type</Label>
              <Select
                options={[
                  { value: 'video', label: 'Video Link' },
                  { value: 'pdf', label: 'Document Link (PDF)' },
                  { value: 'doc', label: 'Document Link (Word)' },
                ]}
                value={newModuleType}
                onChange={(val) => setNewModuleType(val as any)}
                disabled={isSavingNewModule}
              />
            </div>
            {isPublicOrg && visibleTracks.length > 0 && (
              <div>
                <Label>Track / Category</Label>
                <Select
                  options={[
                    { value: '', label: '— Select track —' },
                    ...visibleTracks.map((t) => ({ value: t.id, label: t.name })),
                  ]}
                  value={newModuleTrackId}
                  onChange={(val) => setNewModuleTrackId(val)}
                  disabled={isSavingNewModule}
                  placeholder="— Select track —"
                />
              </div>
            )}
          </div>
          <div>
            <Label htmlFor="new-mod-url">
              {newModuleType === 'video' ? 'Video link / URL' : 'File link / URL'}
            </Label>
            <Input
              id="new-mod-url"
              placeholder={
                newModuleType === 'video' 
                  ? "e.g., https://www.youtube.com/watch?v=..." 
                  : "e.g., https://example.com/document.pdf"
              }
              value={newModuleUrl}
              onChange={(e) => setNewModuleUrl(e.target.value)}
              disabled={isSavingNewModule}
              required
            />
            <p className="text-[10px] text-[var(--color-text-dim)] mt-1.5 leading-relaxed">
              {newModuleType === 'video' 
                ? "💡 YouTube links will render inside the built-in video player automatically." 
                : "💡 Direct link to the shared document file."}
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsAddModalOpen(false)}
              disabled={isSavingNewModule}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSavingNewModule}>
              {isSavingNewModule && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isSavingNewModule ? 'Adding…' : 'Add module'}
            </Button>
          </div>
        </form>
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




// ─── Filter chip ────────────────────────────────────────────────
function FilterChip({
  active,
  onClick,
  children,
}: {
  key?: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 inline-flex items-center gap-1.5 px-3 h-9 rounded-md text-xs font-medium border transition-colors ${
        active
          ? 'bg-[var(--color-surface-2)] text-[var(--color-text)] border-[var(--color-border-strong)]'
          : 'bg-transparent text-[var(--color-text-muted)] border-[var(--color-border)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text)]'
      }`}
    >
      {children}
    </button>
  );
}
