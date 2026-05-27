import React, { useEffect, useState } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { useTracks } from '../hooks/useTracks';
import { supabase } from '../lib/supabase';
import { Button, Input, Label, Badge } from '../components/ui';
import { Modal } from '../components/modal/Modal';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';
import {
  Plus,
  Edit2,
  Trash2,
  Loader2,
  Sparkles,
  EyeOff,
  Eye,
} from 'lucide-react';
import type { Track } from '../types';
import { IconPicker, TrackIcon } from '../components/IconPicker';

/**
 * Admin-only page for managing tracks inside a public org (e.g. Career Prep).
 * Lets the admin add new tracks (CPNS, BUMN, etc), reorder them, edit
 * names/descriptions, and disable tracks they don't want shown.
 *
 * School orgs don't use tracks; this page is gated in Dashboard's menu.
 */
export function Tracks({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser } = store;
  const { toast } = useToast();
  const orgId = currentUser?.organizationId;
  const { tracks, loading, error, refetch } = useTracks(orgId);

  // Per-track quiz counts (so admins know how much content lives in each)
  const [counts, setCounts] = useState<Record<string, number>>({});

  const [editing, setEditing] = useState<Track | null>(null);
  const [creatingOpen, setCreatingOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Track | null>(null);

  useEffect(() => {
    if (!orgId) return;

    const fetchCounts = async () => {
      const { data } = await supabase
        .from('quizzes')
        .select('track_id')
        .eq('organization_id', orgId)
        .not('track_id', 'is', null);

      const map: Record<string, number> = {};
      (data || []).forEach((q: any) => {
        if (q.track_id) map[q.track_id] = (map[q.track_id] ?? 0) + 1;
      });
      setCounts(map);
    };
    fetchCounts();
  }, [orgId, tracks.length]);

  const handleToggleEnabled = async (t: Track) => {
    try {
      const { error: err } = await supabase
        .from('tracks')
        .update({ is_enabled: !t.isEnabled })
        .eq('id', t.id);
      if (err) throw err;
      await refetch();
      toast({
        type: 'success',
        title: t.isEnabled ? 'Track disabled' : 'Track enabled',
      });
    } catch (e: any) {
      toast({ type: 'error', title: 'Update failed', description: e.message });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      // Detach quizzes first (SET NULL via FK is implicit, but make it explicit
      // so users see what happens — quizzes become "untagged" rather than
      // orphaned)
      await supabase
        .from('quizzes')
        .update({ track_id: null })
        .eq('track_id', deleteTarget.id);

      const { error: err } = await supabase
        .from('tracks')
        .delete()
        .eq('id', deleteTarget.id);
      if (err) throw err;

      setDeleteTarget(null);
      await refetch();
      toast({
        type: 'success',
        title: 'Track deleted',
        description: 'Quizzes inside became untagged.',
      });
    } catch (e: any) {
      toast({ type: 'error', title: 'Delete failed', description: e.message });
    }
  };

  if (!orgId) return null;

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--color-border)] pb-5">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text)] tracking-tight">
            Tracks
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            Set up test categories like CPNS, BUMN, BPS, and so on.
          </p>
        </div>
        <Button onClick={() => setCreatingOpen(true)}>
          <Plus className="w-3.5 h-3.5" />
          New track
        </Button>
      </div>

      {/* Error state */}
      {error && (
        <div className="surface p-4 border-[var(--color-danger)]/30">
          <p className="text-sm text-[var(--color-danger)]">{error}</p>
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="surface h-32 animate-pulse" />
          ))}
        </div>
      ) : tracks.length === 0 ? (
        <div className="surface p-12 text-center">
          <Sparkles className="w-5 h-5 text-[var(--color-text-subtle)] mx-auto mb-3" />
          <p className="text-sm text-[var(--color-text-muted)] mb-1">No tracks yet</p>
          <p className="text-xs text-[var(--color-text-dim)] mb-4">
            Create your first track to organize tests by category.
          </p>
          <Button variant="secondary" onClick={() => setCreatingOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            Create track
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {tracks.map((t) => (
            <TrackCard
              key={t.id}
              track={t}
              count={counts[t.id] ?? 0}
              onEdit={() => setEditing(t)}
              onToggle={() => handleToggleEnabled(t)}
              onDelete={() => setDeleteTarget(t)}
            />
          ))}
        </div>
      )}

      {/* Create modal */}
      <TrackFormModal
        isOpen={creatingOpen}
        onClose={() => setCreatingOpen(false)}
        organizationId={orgId}
        onSaved={async () => {
          setCreatingOpen(false);
          await refetch();
        }}
      />

      {/* Edit modal */}
      <TrackFormModal
        isOpen={!!editing}
        onClose={() => setEditing(null)}
        organizationId={orgId}
        existing={editing ?? undefined}
        onSaved={async () => {
          setEditing(null);
          await refetch();
        }}
      />

      {/* Delete confirmation */}
      <ConfirmationModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete track?"
        description={
          deleteTarget
            ? `"${deleteTarget.name}" will be deleted. Quizzes inside will become uncategorized.`
            : ''
        }
        confirmText="Delete"
        type="danger"
      />
    </div>
  );
}

// ─── Card ──────────────────────────────────────────────────────
function TrackCard({
  track,
  count,
  onEdit,
  onToggle,
  onDelete,
}: {
  key?: string;
  track: Track;
  count: number;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      className={`surface p-4 ${
        !track.isEnabled ? 'opacity-60' : ''
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-10 h-10 rounded-md flex items-center justify-center shrink-0"
          style={{
            backgroundColor: track.color
              ? `${track.color}1a` // ~10% alpha hex
              : 'var(--color-surface-2)',
          }}
        >
          {track.icon ? (
            <TrackIcon
              value={track.icon}
              color={track.color}
              className="w-4 h-4"
            />
          ) : (
            <span
              className="text-sm font-semibold"
              style={{ color: track.color || 'var(--color-text)' }}
            >
              {track.name.charAt(0).toUpperCase()}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h3 className="text-sm font-semibold text-[var(--color-text)] truncate">
              {track.name}
            </h3>
            {!track.isEnabled && (
              <Badge variant="muted" className="text-[9px]">
                Hidden
              </Badge>
            )}
          </div>
          <p className="text-[10px] font-mono text-[var(--color-text-dim)] mt-0.5">
            /{track.slug}
          </p>
          {track.description && (
            <p className="text-xs text-[var(--color-text-muted)] mt-1.5 line-clamp-2">
              {track.description}
            </p>
          )}
          <p className="text-xs text-[var(--color-text-dim)] mt-2 tabular-nums">
            {count} {count === 1 ? 'quiz' : 'quizzes'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1 mt-3 pt-3 border-t border-[var(--color-border)]">
        <button
          onClick={onEdit}
          className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-md text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors"
        >
          <Edit2 className="w-3 h-3" />
          Edit
        </button>
        <button
          onClick={onToggle}
          className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-md text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors"
        >
          {track.isEnabled ? (
            <>
              <EyeOff className="w-3 h-3" />
              Hide
            </>
          ) : (
            <>
              <Eye className="w-3 h-3" />
              Show
            </>
          )}
        </button>
        <button
          onClick={onDelete}
          className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-md text-xs text-[var(--color-text-dim)] hover:text-[var(--color-danger)] hover:bg-[var(--color-surface-2)] transition-colors"
          aria-label="Delete track"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}

// ─── Form modal (create/edit) ──────────────────────────────────
function TrackFormModal({
  isOpen,
  onClose,
  organizationId,
  existing,
  onSaved,
}: {
  isOpen: boolean;
  onClose: () => void;
  organizationId: string;
  existing?: Track;
  onSaved: () => void | Promise<void>;
}) {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('');
  const [color, setColor] = useState('#3b82f6');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (existing) {
      setName(existing.name);
      setSlug(existing.slug);
      setSlugEdited(true);
      setDescription(existing.description ?? '');
      setIcon(existing.icon ?? '');
      setColor(existing.color ?? '#3b82f6');
    } else {
      setName('');
      setSlug('');
      setSlugEdited(false);
      setDescription('');
      setIcon('');
      setColor('#3b82f6');
    }
    setSubmitting(false);
  }, [isOpen, existing]);

  const slugify = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugEdited) setSlug(slugify(val));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !slug.trim()) return;
    setSubmitting(true);
    try {
      if (existing) {
        const { error } = await supabase
          .from('tracks')
          .update({
            name: name.trim(),
            slug: slug.trim(),
            description: description.trim() || null,
            icon: icon.trim() || null,
            color: color || null,
          })
          .eq('id', existing.id);
        if (error) throw error;
        toast({ type: 'success', title: 'Track updated' });
      } else {
        const { error } = await supabase.from('tracks').insert({
          organization_id: organizationId,
          name: name.trim(),
          slug: slug.trim(),
          description: description.trim() || null,
          icon: icon.trim() || null,
          color: color || null,
          sort_order: 999, // appended at the end; admin can reorder later
        });
        if (error) throw error;
        toast({ type: 'success', title: 'Track created' });
      }
      await onSaved();
    } catch (e: any) {
      toast({ type: 'error', title: 'Save failed', description: e.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={existing ? 'Edit track' : 'New track'}
      description={
        existing
          ? 'Update the name, description, or styling for this track.'
          : 'Create a new category, e.g. BUMN 2026, PPPK Tenaga Teknis, etc.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="track-name">Name</Label>
          <Input
            id="track-name"
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="e.g. CPNS, BUMN, BPS"
            autoFocus
          />
        </div>

        <div>
          <Label htmlFor="track-slug">Slug</Label>
          <Input
            id="track-slug"
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              setSlugEdited(true);
            }}
            placeholder="cpns"
            className="font-mono text-sm"
          />
          <p className="text-xs text-[var(--color-text-dim)] mt-1.5">
            URL-friendly identifier. Not shown to end users.
          </p>
        </div>

        <div>
          <Label htmlFor="track-description">Description</Label>
          <textarea
            id="track-description"
            className="input-field min-h-[60px] resize-y leading-relaxed"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description of this track"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_120px] gap-3">
          <div>
            <Label htmlFor="track-icon">Icon</Label>
            <IconPicker value={icon} onChange={setIcon} color={color} />
          </div>
          <div>
            <Label htmlFor="track-color">Color</Label>
            <input
              id="track-color"
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-full h-9 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)] cursor-pointer"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting || !name.trim() || !slug.trim()}>
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {existing ? 'Save' : 'Create'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
