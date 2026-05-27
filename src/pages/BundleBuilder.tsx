import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { useTracks } from '../hooks/useTracks';
import { useTestBundles } from '../hooks/useTestBundles';
import { supabase } from '../lib/supabase';
import { Button, Input, Label, Badge } from '../components/ui';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/modal/Modal';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';
import {
  Plus,
  Trash2,
  Edit2,
  Loader2,
  Layers,
  GripVertical,
  ArrowUp,
  ArrowDown,
  X,
  EyeOff,
  Eye,
  ShieldAlert,
} from 'lucide-react';
import { TrackIcon } from '../components/IconPicker';
import type { TestBundle, BundleSection } from '../types';

/**
 * Admin page for managing test bundles in a public org (Career Prep).
 *
 * Bundle = an ordered list of existing quizzes that act as sections in a
 * single multi-section assessment. Admin picks the quizzes, sets per-section
 * duration/weight, and publishes. Section data is stored in
 * `bundle_sections`; the quizzes themselves remain reusable as standalone
 * tests in the catalog.
 */
export function BundleBuilder({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser } = store;
  const { toast } = useToast();
  const orgId = currentUser?.organizationId;

  const { bundles, loading, refetch } = useTestBundles(orgId);
  const { tracks } = useTracks(orgId);

  const [editing, setEditing] = useState<TestBundle | null>(null);
  const [creatingOpen, setCreatingOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TestBundle | null>(null);

  if (!orgId) return null;

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const { error } = await supabase
        .from('test_bundles')
        .delete()
        .eq('id', deleteTarget.id);
      if (error) throw error;
      setDeleteTarget(null);
      await refetch();
      toast({ type: 'success', title: 'Bundle deleted' });
    } catch (e: any) {
      toast({ type: 'error', title: 'Delete failed', description: e.message });
    }
  };

  const handleTogglePublish = async (b: TestBundle) => {
    try {
      const { error } = await supabase
        .from('test_bundles')
        .update({ is_published: !b.isPublished })
        .eq('id', b.id);
      if (error) throw error;
      await refetch();
      toast({
        type: 'success',
        title: b.isPublished ? 'Bundle unpublished' : 'Bundle published',
      });
    } catch (e: any) {
      toast({ type: 'error', title: 'Update failed', description: e.message });
    }
  };

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--color-border)] pb-5">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text)] tracking-tight">
            Test Bundles
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            Multi-section assessments like CPNS Try Out: a chain of quizzes,
            each with its own timer.
          </p>
        </div>
        <Button onClick={() => setCreatingOpen(true)}>
          <Plus className="w-3.5 h-3.5" />
          New bundle
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {[1, 2].map((i) => (
            <div key={i} className="surface h-44 animate-pulse" />
          ))}
        </div>
      ) : bundles.length === 0 ? (
        <div className="surface p-12 text-center">
          <Layers className="w-5 h-5 text-[var(--color-text-subtle)] mx-auto mb-3" />
          <p className="text-sm text-[var(--color-text-muted)] mb-1">
            Belum ada bundle
          </p>
          <p className="text-xs text-[var(--color-text-dim)] mb-4">
            Build your first bundle by composing existing quizzes as sections.
          </p>
          <Button variant="secondary" onClick={() => setCreatingOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            Create bundle
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {bundles.map((b) => {
            const track = tracks.find((t) => t.id === b.trackId);
            return (
              <BundleCard
                key={b.id}
                bundle={b}
                trackName={track?.name}
                trackIcon={track?.icon}
                onEdit={() => setEditing(b)}
                onDelete={() => setDeleteTarget(b)}
                onTogglePublish={() => handleTogglePublish(b)}
              />
            );
          })}
        </div>
      )}

      <BundleFormModal
        isOpen={creatingOpen}
        onClose={() => setCreatingOpen(false)}
        organizationId={orgId}
        onSaved={async () => {
          setCreatingOpen(false);
          await refetch();
        }}
      />

      <BundleFormModal
        isOpen={!!editing}
        onClose={() => setEditing(null)}
        organizationId={orgId}
        existing={editing ?? undefined}
        onSaved={async () => {
          setEditing(null);
          await refetch();
        }}
      />

      <ConfirmationModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete bundle?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" akan dihapus. Quiz di dalamnya tetap aman.`
            : ''
        }
        confirmText="Delete"
        type="danger"
      />
    </div>
  );
}

// ─── Card ──────────────────────────────────────────────────────
function BundleCard({
  bundle,
  trackName,
  trackIcon,
  onEdit,
  onDelete,
  onTogglePublish,
}: {
  key?: string;
  bundle: TestBundle;
  trackName?: string;
  trackIcon?: string;
  onEdit: () => void;
  onDelete: () => void;
  onTogglePublish: () => void;
}) {
  const totalDuration = useMemo(() => {
    return bundle.sections.reduce(
      (acc, s) => acc + (s.durationSeconds ?? 1200),
      0,
    );
  }, [bundle.sections]);

  const totalQuestions = useMemo(
    () =>
      bundle.sections.reduce((acc, s) => acc + (s.quizQuestionCount ?? 0), 0),
    [bundle.sections],
  );

  return (
    <div className="surface p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
            {trackName && (
              <Badge variant="muted" className="text-[10px]">
                {trackIcon && <TrackIcon value={trackIcon} className="w-2.5 h-2.5" />}
                {trackName}
              </Badge>
            )}
            {bundle.proctorMode && (
              <Badge variant="warning" className="text-[10px]">
                <ShieldAlert className="w-2.5 h-2.5" />
                Proctor
              </Badge>
            )}
            <Badge variant={bundle.isPublished ? 'success' : 'muted'} className="text-[10px]">
              {bundle.isPublished ? 'Published' : 'Draft'}
            </Badge>
          </div>
          <h3 className="text-sm font-semibold text-[var(--color-text)] leading-snug">
            {bundle.title}
          </h3>
          {bundle.description && (
            <p className="text-xs text-[var(--color-text-muted)] mt-1 leading-relaxed line-clamp-2">
              {bundle.description}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 py-2 border-y border-[var(--color-border)]">
        <MiniStat label="Sections" value={bundle.sections.length} />
        <MiniStat label="Questions" value={totalQuestions} />
        <MiniStat
          label="Duration"
          value={`${Math.round(totalDuration / 60)}m`}
        />
      </div>

      {/* Section list preview */}
      {bundle.sections.length > 0 && (
        <div className="space-y-1">
          {bundle.sections.slice(0, 4).map((s, i) => (
            <div
              key={s.id}
              className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]"
            >
              <span className="font-mono text-[var(--color-text-dim)] tabular-nums w-3">
                {i + 1}
              </span>
              <span className="flex-1 truncate">
                {s.label || s.quizTitle || 'Untitled'}
              </span>
              <span className="text-[var(--color-text-dim)] tabular-nums">
                {Math.round((s.durationSeconds ?? 1200) / 60)}m
              </span>
            </div>
          ))}
          {bundle.sections.length > 4 && (
            <p className="text-[10px] text-[var(--color-text-dim)] tabular-nums">
              +{bundle.sections.length - 4} more
            </p>
          )}
        </div>
      )}

      <div className="flex items-center gap-1 mt-2 pt-3 border-t border-[var(--color-border)]">
        <button
          onClick={onEdit}
          className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-md text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors"
        >
          <Edit2 className="w-3 h-3" />
          Edit
        </button>
        <button
          onClick={onTogglePublish}
          className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-md text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors"
        >
          {bundle.isPublished ? (
            <>
              <EyeOff className="w-3 h-3" />
              Unpublish
            </>
          ) : (
            <>
              <Eye className="w-3 h-3" />
              Publish
            </>
          )}
        </button>
        <button
          onClick={onDelete}
          className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-md text-xs text-[var(--color-text-dim)] hover:text-[var(--color-danger)] hover:bg-[var(--color-surface-2)] transition-colors"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="text-[10px] text-[var(--color-text-dim)] uppercase tracking-wide leading-none">
        {label}
      </p>
      <p className="text-sm font-semibold text-[var(--color-text)] tabular-nums leading-tight mt-1">
        {value}
      </p>
    </div>
  );
}

// ─── Form modal (create/edit) ──────────────────────────────────

interface QuizOption {
  id: string;
  title: string;
  durationSeconds: number;
  questionCount: number;
}

interface SectionDraft {
  // Stable id for React keys; not persisted unless coming from DB
  key: string;
  // DB id (only present when editing existing bundle)
  id?: string;
  quizId: string;
  label: string;
  durationSeconds: number;
  weight: number | null;
}

function BundleFormModal({
  isOpen,
  onClose,
  organizationId,
  existing,
  onSaved,
}: {
  isOpen: boolean;
  onClose: () => void;
  organizationId: string;
  existing?: TestBundle;
  onSaved: () => void | Promise<void>;
}) {
  const { toast } = useToast();
  const { tracks } = useTracks(organizationId);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [rules, setRules] = useState('');
  const [trackId, setTrackId] = useState<string | null>(null);
  const [proctorMode, setProctorMode] = useState(false);
  const [allowRetake, setAllowRetake] = useState(true);
  const [isPublished, setIsPublished] = useState(false);
  const [sections, setSections] = useState<SectionDraft[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [availableQuizzes, setAvailableQuizzes] = useState<QuizOption[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Hydrate form when modal opens
  useEffect(() => {
    if (!isOpen) return;
    if (existing) {
      setTitle(existing.title);
      setDescription(existing.description ?? '');
      setRules(existing.rules ?? '');
      setTrackId(existing.trackId ?? null);
      setProctorMode(existing.proctorMode);
      setAllowRetake(existing.allowRetake);
      setIsPublished(existing.isPublished);
      setSections(
        existing.sections.map((s) => ({
          key: s.id,
          id: s.id,
          quizId: s.quizId,
          label: s.label ?? s.quizTitle ?? '',
          durationSeconds: s.durationSeconds ?? 1200,
          weight: s.weight ?? null,
        })),
      );
    } else {
      setTitle('');
      setDescription('');
      setRules('');
      setTrackId(null);
      setProctorMode(false);
      setAllowRetake(true);
      setIsPublished(false);
      setSections([]);
    }
    setSubmitting(false);
  }, [isOpen, existing]);

  // Load all quizzes in this org so admin can pick from them as sections
  useEffect(() => {
    if (!isOpen) return;
    const loadQuizzes = async () => {
      const { data } = await supabase
        .from('quizzes')
        .select('id, title, duration_seconds, questions(id)')
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false });
      setAvailableQuizzes(
        (data || []).map((q: any) => ({
          id: q.id,
          title: q.title,
          durationSeconds: q.duration_seconds || 1200,
          questionCount: Array.isArray(q.questions) ? q.questions.length : 0,
        })),
      );
    };
    loadQuizzes();
  }, [isOpen, organizationId]);

  const moveSection = (idx: number, dir: -1 | 1) => {
    const next = [...sections];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setSections(next);
  };

  const removeSection = (idx: number) => {
    setSections(sections.filter((_, i) => i !== idx));
  };

  const updateSection = (idx: number, patch: Partial<SectionDraft>) => {
    setSections(sections.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const addSectionFromQuiz = (q: QuizOption) => {
    const draft: SectionDraft = {
      key: `new_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      quizId: q.id,
      label: q.title,
      durationSeconds: q.durationSeconds,
      weight: null,
    };
    setSections([...sections, draft]);
    setPickerOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (sections.length === 0) {
      toast({
        type: 'error',
        title: 'Tambahkan section',
        description: 'Bundle harus punya minimal 1 section.',
      });
      return;
    }
    setSubmitting(true);

    try {
      let bundleId = existing?.id;
      if (!existing) {
        // Create new bundle
        const { data: created, error } = await supabase
          .from('test_bundles')
          .insert({
            organization_id: organizationId,
            track_id: trackId,
            title: title.trim(),
            description: description.trim() || null,
            rules: rules.trim() || null,
            proctor_mode: proctorMode,
            allow_retake: allowRetake,
            is_published: isPublished,
          })
          .select('id')
          .single();
        if (error) throw error;
        bundleId = created.id;
      } else {
        const { error } = await supabase
          .from('test_bundles')
          .update({
            track_id: trackId,
            title: title.trim(),
            description: description.trim() || null,
            rules: rules.trim() || null,
            proctor_mode: proctorMode,
            allow_retake: allowRetake,
            is_published: isPublished,
          })
          .eq('id', existing.id);
        if (error) throw error;
      }

      // Sync sections: simplest correct approach is delete-all + reinsert.
      // For a typical bundle (3-10 sections) this is fine and keeps the
      // ordering logic trivial. We do it inside two awaits, accepting the
      // brief inconsistency window because there are no users yet.
      if (existing) {
        await supabase
          .from('bundle_sections')
          .delete()
          .eq('bundle_id', existing.id);
      }

      const rows = sections.map((s, i) => ({
        bundle_id: bundleId,
        quiz_id: s.quizId,
        position: i,
        label: s.label.trim() || null,
        duration_seconds: s.durationSeconds,
        weight: s.weight,
      }));
      if (rows.length > 0) {
        const { error: insErr } = await supabase
          .from('bundle_sections')
          .insert(rows);
        if (insErr) throw insErr;
      }

      toast({
        type: 'success',
        title: existing ? 'Bundle updated' : 'Bundle created',
      });
      await onSaved();
    } catch (e: any) {
      toast({ type: 'error', title: 'Save failed', description: e.message });
    } finally {
      setSubmitting(false);
    }
  };

  const totalDuration = sections.reduce((a, s) => a + (s.durationSeconds || 0), 0);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={existing ? 'Edit bundle' : 'New bundle'}
      description="Compose multiple quizzes into a single multi-section assessment."
      maxWidth="3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label htmlFor="bundle-title">Title</Label>
            <Input
              id="bundle-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Try Out CPNS #1"
              autoFocus
            />
          </div>
          <div>
            <Label htmlFor="bundle-track">Track</Label>
            <Select
              value={trackId ?? ''}
              onChange={(v) => setTrackId(v || null)}
              options={[
                { value: '', label: 'No track' },
                ...tracks
                  .filter((t) => t.isEnabled)
                  .map((t) => ({
                    value: t.id,
                    label: t.name,
                    icon: t.icon ? (
                      <TrackIcon
                        value={t.icon}
                        color={t.color}
                        className="w-3.5 h-3.5"
                      />
                    ) : undefined,
                  })),
              ]}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="bundle-desc">Description</Label>
          <textarea
            id="bundle-desc"
            className="input-field min-h-[60px] resize-y leading-relaxed"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Deskripsi singkat ujian ini"
          />
        </div>

        <div>
          <Label htmlFor="bundle-rules">Rules</Label>
          <textarea
            id="bundle-rules"
            className="input-field min-h-[60px] resize-y leading-relaxed"
            value={rules}
            onChange={(e) => setRules(e.target.value)}
            placeholder="Rules shown to the user before they begin"
          />
        </div>

        {/* Sections */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div>
              <Label className="mb-0">Sections</Label>
              <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
                Diurutkan dari atas ke bawah. Total durasi:{' '}
                <span className="font-mono">
                  {Math.round(totalDuration / 60)} m
                </span>
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setPickerOpen(true)}
            >
              <Plus className="w-3.5 h-3.5" />
              Add section
            </Button>
          </div>

          {sections.length === 0 ? (
            <div className="surface p-6 text-center">
              <p className="text-xs text-[var(--color-text-muted)]">
                No sections yet. Click &ldquo;Add section&rdquo; to pick a quiz.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {sections.map((s, i) => (
                <SectionRow
                  key={s.key}
                  index={i}
                  draft={s}
                  available={availableQuizzes}
                  onMove={moveSection}
                  onRemove={() => removeSection(i)}
                  onUpdate={(patch) => updateSection(i, patch)}
                  isFirst={i === 0}
                  isLast={i === sections.length - 1}
                />
              ))}
            </div>
          )}
        </div>

        {/* Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <ToggleCard
            label="Proctor"
            description="Track tab switch & violations"
            checked={proctorMode}
            onChange={setProctorMode}
          />
          <ToggleCard
            label="Allow retake"
            description="Users can take it again after finishing"
            checked={allowRetake}
            onChange={setAllowRetake}
          />
          <ToggleCard
            label="Published"
            description="Visible in the user catalog"
            checked={isPublished}
            onChange={setIsPublished}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting || !title.trim()}>
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {existing ? 'Save' : 'Create'}
          </Button>
        </div>
      </form>

      {/* Quiz picker mini-modal layered on top */}
      <Modal
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Pick a quiz"
        description="Quiz yang ada di workspace ini, akan jadi section di bundle."
        maxWidth="2xl"
      >
        {availableQuizzes.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)] text-center py-8">
            No quizzes in this workspace yet. Create one in the Builder first.
          </p>
        ) : (
          <div className="space-y-1 max-h-[60vh] overflow-y-auto">
            {availableQuizzes.map((q) => {
              const alreadyAdded = sections.some((s) => s.quizId === q.id);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => !alreadyAdded && addSectionFromQuiz(q)}
                  disabled={alreadyAdded}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md border text-left transition-colors ${
                    alreadyAdded
                      ? 'border-[var(--color-border)] bg-[var(--color-surface-2)]/40 cursor-not-allowed opacity-60'
                      : 'border-[var(--color-border)] bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-2)]'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[var(--color-text)] truncate">
                      {q.title}
                    </p>
                    <p className="text-xs text-[var(--color-text-dim)] mt-0.5 tabular-nums">
                      {q.questionCount} soal · {Math.round(q.durationSeconds / 60)} m
                    </p>
                  </div>
                  {alreadyAdded && (
                    <Badge variant="muted" className="text-[10px]">
                      Already added
                    </Badge>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </Modal>
    </Modal>
  );
}

function SectionRow({
  draft,
  index,
  available,
  onMove,
  onRemove,
  onUpdate,
  isFirst,
  isLast,
}: {
  key?: string;
  draft: SectionDraft;
  index: number;
  available: QuizOption[];
  onMove: (idx: number, dir: -1 | 1) => void;
  onRemove: () => void;
  onUpdate: (patch: Partial<SectionDraft>) => void;
  isFirst: boolean;
  isLast: boolean;
}) {
  const quiz = available.find((q) => q.id === draft.quizId);
  return (
    <div className="surface p-3">
      <div className="flex items-start gap-2">
        <div className="flex flex-col gap-0.5 pt-0.5">
          <button
            type="button"
            onClick={() => onMove(index, -1)}
            disabled={isFirst}
            className="p-0.5 rounded text-[var(--color-text-dim)] hover:text-[var(--color-text)] disabled:opacity-30 disabled:hover:text-[var(--color-text-dim)]"
          >
            <ArrowUp className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => onMove(index, 1)}
            disabled={isLast}
            className="p-0.5 rounded text-[var(--color-text-dim)] hover:text-[var(--color-text)] disabled:opacity-30 disabled:hover:text-[var(--color-text-dim)]"
          >
            <ArrowDown className="w-3 h-3" />
          </button>
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-[var(--color-text-dim)] tabular-nums">
              {String(index + 1).padStart(2, '0')}
            </span>
            <p className="text-sm text-[var(--color-text)] truncate flex-1">
              {quiz?.title || 'Quiz not found'}
            </p>
            <span className="text-xs text-[var(--color-text-dim)] tabular-nums">
              {quiz?.questionCount ?? 0} soal
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] text-[var(--color-text-dim)] uppercase tracking-wide">
                Label
              </label>
              <input
                type="text"
                value={draft.label}
                onChange={(e) => onUpdate({ label: e.target.value })}
                placeholder={quiz?.title || 'Section name'}
                className="input-field text-xs h-8"
              />
            </div>
            <div>
              <label className="text-[10px] text-[var(--color-text-dim)] uppercase tracking-wide">
                Duration (min)
              </label>
              <input
                type="number"
                min={1}
                value={Math.round(draft.durationSeconds / 60)}
                onChange={(e) =>
                  onUpdate({
                    durationSeconds: Math.max(60, parseInt(e.target.value) * 60 || 60),
                  })
                }
                className="input-field text-xs h-8 font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-[var(--color-text-dim)] uppercase tracking-wide">
                Weight (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={draft.weight ?? ''}
                onChange={(e) =>
                  onUpdate({
                    weight: e.target.value === '' ? null : parseInt(e.target.value),
                  })
                }
                placeholder="auto"
                className="input-field text-xs h-8 font-mono"
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onRemove}
          className="p-1 rounded text-[var(--color-text-dim)] hover:text-[var(--color-danger)] hover:bg-[var(--color-surface-2)]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

function ToggleCard({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label
      className={`flex items-start gap-2.5 p-3 rounded-md border cursor-pointer transition-colors ${
        checked
          ? 'border-[var(--color-border-strong)] bg-[var(--color-surface-2)]/40'
          : 'border-[var(--color-border)] bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-2)]/40'
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 w-3.5 h-3.5 accent-[var(--color-text)]"
      />
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-[var(--color-text)]">{label}</p>
        <p className="text-[10px] text-[var(--color-text-dim)] leading-snug mt-0.5">
          {description}
        </p>
      </div>
    </label>
  );
}
