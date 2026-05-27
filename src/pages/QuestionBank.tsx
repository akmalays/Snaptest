import React, { useMemo, useState } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { useTracks } from '../hooks/useTracks';
import {
  useQuestionBank,
  useBankQuestionStats,
  questionBankActions,
  type QuestionBankFilters,
  type BankQuestionStats,
} from '../hooks/useQuestionBank';
import { Button, Input, Label, Badge } from '../components/ui';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/modal/Modal';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';
import { TrackIcon } from '../components/IconPicker';
import {
  ImageField,
  OptionRow,
  useImageUpload,
} from '../components/ui/QuestionImageFields';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Loader2,
  Library,
  CheckCircle2,
  Archive,
  PencilLine,
  Tag as TagIcon,
  BarChart3,
} from 'lucide-react';
import type {
  BankQuestion,
  BankItemStatus,
  BankItemDifficulty,
} from '../types';

/**
 * Admin-only page: manage the per-workspace Question Bank.
 *
 * The bank stores reusable atomic questions independent from any quiz,
 * tagged with topic, difficulty, source, and arbitrary tags. Quizzes can
 * later attach bank items via the `quiz_bank_questions` junction (wired
 * in CustomTestBuilder via the BankPickerModal).
 *
 * v1 scope (this file):
 *  - List, search, filter (status / track / difficulty / topic / free-text)
 *  - Create / edit / delete items
 *  - Promote draft → published, archive when retired
 *  - Per-question stats (attempts + correct rate) when data is available
 */
export function QuestionBank({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser } = store;
  const { toast } = useToast();
  const orgId = currentUser?.organizationId;
  const { tracks } = useTracks(orgId);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<BankItemStatus | 'all'>(
    'all',
  );
  const [trackFilter, setTrackFilter] = useState<'all' | 'untagged' | string>(
    'all',
  );
  const [difficultyFilter, setDifficultyFilter] = useState<
    'all' | BankItemDifficulty
  >('all');

  const filters: QuestionBankFilters = useMemo(
    () => ({
      status: statusFilter === 'all' ? undefined : statusFilter,
      trackId:
        trackFilter === 'all'
          ? undefined
          : trackFilter === 'untagged'
          ? null
          : trackFilter,
      difficulty: difficultyFilter === 'all' ? undefined : difficultyFilter,
      search: searchTerm,
    }),
    [statusFilter, trackFilter, difficultyFilter, searchTerm],
  );

  const { items, loading, error, refetch } = useQuestionBank(orgId, filters);
  const { statsMap, refetch: refetchStats } = useBankQuestionStats(orgId);

  const [editing, setEditing] = useState<BankQuestion | null>(null);
  const [creatingOpen, setCreatingOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BankQuestion | null>(null);

  if (!orgId) return null;

  const stats = useMemo(() => {
    const counts = { draft: 0, published: 0, archived: 0 };
    items.forEach((it) => {
      counts[it.status] += 1;
    });
    return counts;
  }, [items]);

  const hasActiveFilters =
    !!searchTerm ||
    statusFilter !== 'all' ||
    trackFilter !== 'all' ||
    difficultyFilter !== 'all';

  const clearFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setTrackFilter('all');
    setDifficultyFilter('all');
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await questionBankActions.remove(deleteTarget.id);
      setDeleteTarget(null);
      await refetch();
      toast({ type: 'success', title: 'Question deleted' });
    } catch (e: any) {
      toast({ type: 'error', title: 'Delete failed', description: e.message });
    }
  };

  const handleStatusChange = async (
    item: BankQuestion,
    status: BankItemStatus,
  ) => {
    try {
      await questionBankActions.update(item.id, { status });
      await refetch();
      toast({
        type: 'success',
        title:
          status === 'published'
            ? 'Question published'
            : status === 'archived'
            ? 'Question archived'
            : 'Moved to draft',
      });
    } catch (e: any) {
      toast({ type: 'error', title: 'Update failed', description: e.message });
    }
  };

  const enabledTracks = tracks.filter((t) => t.isEnabled);

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--color-border)] pb-5">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text)] tracking-tight">
            Question Bank
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            Reusable question library. Tag, curate, and pull into any quiz.
          </p>
        </div>
        <Button onClick={() => setCreatingOpen(true)}>
          <Plus className="w-3.5 h-3.5" />
          New question
        </Button>
      </div>

      {/* Mini stats */}
      <div className="grid grid-cols-3 gap-2">
        <StatPill
          label="Published"
          value={stats.published}
          tone="success"
          icon={CheckCircle2}
        />
        <StatPill
          label="Draft"
          value={stats.draft}
          tone="muted"
          icon={PencilLine}
        />
        <StatPill
          label="Archived"
          value={stats.archived}
          tone="muted"
          icon={Archive}
        />
      </div>

      {/* Search + filter row (compact) */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--color-text-dim)]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by question text, topic, or source…"
            className="input-field pl-9"
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Select
            value={statusFilter}
            onChange={(v) => setStatusFilter(v as BankItemStatus | 'all')}
            options={[
              { value: 'all', label: 'All status' },
              { value: 'published', label: 'Published' },
              { value: 'draft', label: 'Draft' },
              { value: 'archived', label: 'Archived' },
            ]}
          />
          <Select
            value={difficultyFilter}
            onChange={(v) =>
              setDifficultyFilter(v as 'all' | BankItemDifficulty)
            }
            options={[
              { value: 'all', label: 'All difficulty' },
              { value: 'easy', label: 'Easy' },
              { value: 'medium', label: 'Medium' },
              { value: 'hard', label: 'Hard' },
            ]}
          />
          <Select
            value={trackFilter}
            onChange={setTrackFilter}
            options={[
              { value: 'all', label: 'All tracks' },
              ...enabledTracks.map((t) => ({ value: t.id, label: t.name })),
              { value: 'untagged', label: 'Untagged' },
            ]}
          />
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-9 px-3 rounded-md text-xs font-medium border border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text)] transition-colors"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Error / Loading / Empty / List */}
      {error && (
        <div className="surface p-4 border-[var(--color-danger)]/30">
          <p className="text-sm text-[var(--color-danger)]">{error}</p>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="surface h-32 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="surface p-12 text-center">
          <Library className="w-5 h-5 text-[var(--color-text-subtle)] mx-auto mb-3" />
          <p className="text-sm text-[var(--color-text-muted)] mb-1">
            {hasActiveFilters ? 'No matches' : 'Bank is empty'}
          </p>
          <p className="text-xs text-[var(--color-text-dim)] mb-4">
            {hasActiveFilters
              ? 'Try a different keyword or clear the filters.'
              : 'Add your first question — these can be reused across many quizzes.'}
          </p>
          {!hasActiveFilters && (
            <Button variant="secondary" onClick={() => setCreatingOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              Add question
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {items.map((it) => {
            const track = tracks.find((t) => t.id === it.trackId);
            return (
              <BankCard
                key={it.id}
                item={it}
                stats={statsMap.get(it.id)}
                trackName={track?.name}
                trackIcon={track?.icon}
                trackColor={track?.color}
                onEdit={() => setEditing(it)}
                onDelete={() => setDeleteTarget(it)}
                onStatusChange={(s) => handleStatusChange(it, s)}
              />
            );
          })}
        </div>
      )}

      {/* Create */}
      <BankFormModal
        isOpen={creatingOpen}
        onClose={() => setCreatingOpen(false)}
        organizationId={orgId}
        onSaved={async () => {
          setCreatingOpen(false);
          await refetch();
          await refetchStats();
        }}
      />

      {/* Edit */}
      <BankFormModal
        isOpen={!!editing}
        onClose={() => setEditing(null)}
        organizationId={orgId}
        existing={editing ?? undefined}
        onSaved={async () => {
          setEditing(null);
          await refetch();
          await refetchStats();
        }}
      />

      {/* Delete */}
      <ConfirmationModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete question?"
        description={
          deleteTarget
            ? 'This question will be permanently removed from the bank. Quizzes that already use it via the junction table will lose access to it. Inline question copies inside quizzes are not affected.'
            : ''
        }
        confirmText="Delete"
        type="danger"
      />
    </div>
  );
}

// ─── Stat pill ──────────────────────────────────────────────────
function StatPill({
  label,
  value,
  tone,
  icon: Icon,
}: {
  label: string;
  value: number;
  tone: 'success' | 'muted';
  icon: React.ElementType;
}) {
  const toneClasses =
    tone === 'success'
      ? 'text-[var(--color-success)]'
      : 'text-[var(--color-text-muted)]';
  return (
    <div className="surface p-3 flex items-center gap-2.5">
      <Icon className={`w-4 h-4 ${toneClasses} shrink-0`} />
      <div>
        <p className="text-[10px] text-[var(--color-text-dim)] leading-none">
          {label}
        </p>
        <p className="text-sm font-semibold text-[var(--color-text)] tabular-nums leading-tight mt-1">
          {value}
        </p>
      </div>
    </div>
  );
}

// ─── Bank card ──────────────────────────────────────────────────
function BankCard({
  item,
  stats,
  trackName,
  trackIcon,
  trackColor,
  onEdit,
  onDelete,
  onStatusChange,
}: {
  key?: string | number;
  item: BankQuestion;
  stats?: BankQuestionStats;
  trackName?: string;
  trackIcon?: string;
  trackColor?: string;
  onEdit: () => void;
  onDelete: () => void;
  onStatusChange: (s: BankItemStatus) => void;
}) {
  const statusBadge =
    item.status === 'published' ? (
      <Badge variant="success" className="text-[10px]">
        Published
      </Badge>
    ) : item.status === 'archived' ? (
      <Badge variant="muted" className="text-[10px]">
        Archived
      </Badge>
    ) : (
      <Badge variant="warning" className="text-[10px]">
        Draft
      </Badge>
    );

  return (
    <div
      className={`surface p-4 flex flex-col gap-3 ${
        item.status === 'archived' ? 'opacity-60' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {statusBadge}
          {item.type === 'essay' && (
            <Badge variant="info" className="text-[10px]">
              Essay
            </Badge>
          )}
          {item.difficulty && (
            <Badge variant="outline" className="text-[10px] capitalize">
              {item.difficulty}
            </Badge>
          )}
          {trackName && (
            <Badge variant="muted" className="text-[10px]">
              {trackIcon && (
                <TrackIcon
                  value={trackIcon}
                  color={trackColor}
                  className="w-2.5 h-2.5"
                />
              )}
              {trackName}
            </Badge>
          )}
        </div>
      </div>

      <p className="text-sm text-[var(--color-text)] leading-relaxed line-clamp-3">
        {item.text || (
          <span className="italic text-[var(--color-text-dim)]">
            (No text yet)
          </span>
        )}
      </p>

      {(item.topic || item.source || item.tags.length > 0) && (
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--color-text-dim)]">
          {item.topic && (
            <span className="inline-flex items-center gap-1">
              <span className="w-1 h-1 rounded-full bg-[var(--color-text-dim)]" />
              {item.topic}
            </span>
          )}
          {item.source && <span className="italic">· {item.source}</span>}
          {item.tags.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <TagIcon className="w-2.5 h-2.5" />
              {item.tags.slice(0, 4).join(', ')}
              {item.tags.length > 4 && ` +${item.tags.length - 4}`}
            </span>
          )}
        </div>
      )}

      {stats && stats.attemptCount > 0 && (
        <div className="flex items-center gap-3 text-[10px] text-[var(--color-text-dim)] tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <BarChart3 className="w-2.5 h-2.5" />
            {stats.attemptCount}{' '}
            {stats.attemptCount === 1 ? 'attempt' : 'attempts'}
          </span>
          {stats.correctRate !== null && (
            <span
              className={
                stats.correctRate >= 0.7
                  ? 'text-[var(--color-success)]'
                  : stats.correctRate >= 0.4
                  ? 'text-[var(--color-warning)]'
                  : 'text-[var(--color-danger)]'
              }
            >
              {Math.round(stats.correctRate * 100)}% correct
            </span>
          )}
        </div>
      )}

      <div className="flex items-center gap-1 mt-auto pt-2 border-t border-[var(--color-border)]">
        <button
          onClick={onEdit}
          className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-md text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors"
        >
          <Edit2 className="w-3 h-3" />
          Edit
        </button>
        {item.status === 'published' ? (
          <button
            onClick={() => onStatusChange('archived')}
            className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-md text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors"
          >
            <Archive className="w-3 h-3" />
            Archive
          </button>
        ) : item.status === 'archived' ? (
          <button
            onClick={() => onStatusChange('draft')}
            className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-md text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors"
          >
            <PencilLine className="w-3 h-3" />
            Restore
          </button>
        ) : (
          <button
            onClick={() => onStatusChange('published')}
            className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-md text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors"
          >
            <CheckCircle2 className="w-3 h-3" />
            Publish
          </button>
        )}
        <button
          onClick={onDelete}
          className="inline-flex items-center justify-center w-8 h-8 rounded-md text-[var(--color-text-dim)] hover:text-[var(--color-danger)] hover:bg-[var(--color-surface-2)] transition-colors"
          title="Delete"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}

// ─── Form modal ─────────────────────────────────────────────────
// Create + edit unified. `existing` undefined means create.
function BankFormModal({
  isOpen,
  onClose,
  organizationId,
  existing,
  onSaved,
}: {
  isOpen: boolean;
  onClose: () => void;
  organizationId: string;
  existing?: BankQuestion;
  onSaved: () => void | Promise<void>;
}) {
  const { toast } = useToast();
  const { tracks } = useTracks(organizationId);
  const handleImageUpload = useImageUpload();

  // ── Form state ──
  const [type, setType] = useState<'multiple-choice' | 'essay'>(
    existing?.type ?? 'multiple-choice',
  );
  const [text, setText] = useState(existing?.text ?? '');
  const [imageUrl, setImageUrl] = useState(existing?.imageUrl ?? '');
  const [options, setOptions] = useState<string[]>(
    existing?.options ?? ['', '', '', ''],
  );
  const [optionImages, setOptionImages] = useState<string[]>(
    existing?.optionImages ?? ['', '', '', ''],
  );
  const [correctIndex, setCorrectIndex] = useState<number>(
    existing?.correctAnswerIndex ?? 0,
  );
  const [correctText, setCorrectText] = useState(existing?.correctAnswerText ?? '');
  const [explanation, setExplanation] = useState(existing?.explanation ?? '');
  const [topic, setTopic] = useState(existing?.topic ?? '');
  const [difficulty, setDifficulty] = useState<BankItemDifficulty | ''>(
    existing?.difficulty ?? '',
  );
  const [source, setSource] = useState(existing?.source ?? '');
  const [tagsInput, setTagsInput] = useState((existing?.tags ?? []).join(', '));
  const [trackId, setTrackId] = useState<string | null>(
    existing?.trackId ?? null,
  );
  const [status, setStatus] = useState<BankItemStatus>(
    existing?.status ?? 'draft',
  );
  const [saving, setSaving] = useState(false);

  // Reset when opening with different existing item
  React.useEffect(() => {
    if (!isOpen) return;
    setType(existing?.type ?? 'multiple-choice');
    setText(existing?.text ?? '');
    setImageUrl(existing?.imageUrl ?? '');
    setOptions(existing?.options ?? ['', '', '', '']);
    setOptionImages(existing?.optionImages ?? ['', '', '', '']);
    setCorrectIndex(existing?.correctAnswerIndex ?? 0);
    setCorrectText(existing?.correctAnswerText ?? '');
    setExplanation(existing?.explanation ?? '');
    setTopic(existing?.topic ?? '');
    setDifficulty(existing?.difficulty ?? '');
    setSource(existing?.source ?? '');
    setTagsInput((existing?.tags ?? []).join(', '));
    setTrackId(existing?.trackId ?? null);
    setStatus(existing?.status ?? 'draft');
  }, [isOpen, existing?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAddOption = () => {
    if (options.length >= 6) return;
    setOptions([...options, '']);
    setOptionImages([...optionImages, '']);
  };

  const handleRemoveOption = (idx: number) => {
    if (options.length <= 2) return;
    const next = options.filter((_, i) => i !== idx);
    const nextImg = optionImages.filter((_, i) => i !== idx);
    setOptions(next);
    setOptionImages(nextImg);
    if (correctIndex >= next.length) setCorrectIndex(0);
  };

  const handleSave = async () => {
    if (!text.trim()) {
      toast({ type: 'error', title: 'Question text required' });
      return;
    }
    if (type === 'multiple-choice') {
      const filled = options.filter((o) => o.trim()).length;
      if (filled < 2) {
        toast({
          type: 'error',
          title: 'Need at least 2 options',
          description: 'Multiple choice needs two filled options minimum.',
        });
        return;
      }
      if (!options[correctIndex]?.trim()) {
        toast({
          type: 'error',
          title: 'Correct option is empty',
          description: 'Pick a correct option that has text.',
        });
        return;
      }
    }

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      if (existing) {
        await questionBankActions.update(existing.id, {
          type,
          text: text.trim(),
          options: type === 'multiple-choice' ? options : null,
          correctAnswerIndex: type === 'multiple-choice' ? correctIndex : null,
          correctAnswerText:
            type === 'essay' ? correctText.trim() || null : null,
          imageUrl: imageUrl.trim() || null,
          optionImages: type === 'multiple-choice' ? optionImages : [],
          explanation: explanation.trim() || null,
          topic: topic.trim() || null,
          difficulty: difficulty || null,
          source: source.trim() || null,
          tags,
          trackId,
          status,
        });
        toast({ type: 'success', title: 'Question updated' });
      } else {
        await questionBankActions.create({
          organizationId,
          type,
          text: text.trim(),
          options: type === 'multiple-choice' ? options : undefined,
          correctAnswerIndex:
            type === 'multiple-choice' ? correctIndex : null,
          correctAnswerText: type === 'essay' ? correctText.trim() : null,
          imageUrl: imageUrl.trim() || null,
          optionImages: type === 'multiple-choice' ? optionImages : [],
          explanation: explanation.trim() || null,
          topic: topic.trim() || null,
          difficulty: difficulty || null,
          source: source.trim() || null,
          tags,
          trackId,
          status,
        });
        toast({ type: 'success', title: 'Question added' });
      }
      await onSaved();
    } catch (e: any) {
      toast({ type: 'error', title: 'Save failed', description: e.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="2xl"
      title={existing ? 'Edit question' : 'New question'}
      description="Atomic question that can be reused across many quizzes."
    >
      <div className="space-y-5">
        {/* Type + status */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Type</Label>
            <Select
              value={type}
              onChange={(v) => setType(v as 'multiple-choice' | 'essay')}
              options={[
                { value: 'multiple-choice', label: 'Multiple choice' },
                { value: 'essay', label: 'Essay' },
              ]}
            />
          </div>
          <div>
            <Label>Status</Label>
            <Select
              value={status}
              onChange={(v) => setStatus(v as BankItemStatus)}
              options={[
                { value: 'draft', label: 'Draft' },
                { value: 'published', label: 'Published' },
                { value: 'archived', label: 'Archived' },
              ]}
            />
          </div>
        </div>

        {/* Question text */}
        <div>
          <Label>Question</Label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type the question…"
            className="input-field min-h-[100px] resize-none leading-relaxed"
          />
        </div>

        {/* Question image */}
        <ImageField
          label="Question image"
          imageUrl={imageUrl}
          onChange={setImageUrl}
          onUpload={handleImageUpload}
        />

        {/* Answer area */}
        {type === 'multiple-choice' ? (
          <div className="space-y-2">
            <Label>Options · pick the correct one</Label>
            {options.map((opt, idx) => (
              <OptionRow
                key={idx}
                letter={String.fromCharCode(65 + idx)}
                value={opt}
                imageUrl={optionImages[idx]}
                isCorrect={correctIndex === idx}
                canRemove={options.length > 2}
                onMarkCorrect={() => setCorrectIndex(idx)}
                onChangeText={(t) => {
                  const next = [...options];
                  next[idx] = t;
                  setOptions(next);
                }}
                onChangeImage={(url) => {
                  const next = [...optionImages];
                  next[idx] = url;
                  setOptionImages(next);
                }}
                onRemove={() => handleRemoveOption(idx)}
                onUpload={handleImageUpload}
              />
            ))}
            {options.length < 6 && (
              <button
                type="button"
                onClick={handleAddOption}
                className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] inline-flex items-center gap-1.5"
              >
                <Plus className="w-3 h-3" />
                Add option
              </button>
            )}
          </div>
        ) : (
          <div>
            <Label>Answer key (used as a grading reference)</Label>
            <textarea
              value={correctText}
              onChange={(e) => setCorrectText(e.target.value)}
              placeholder="Sample answer or keywords graders should look for…"
              className="input-field min-h-[80px] resize-none leading-relaxed"
            />
          </div>
        )}

        {/* Explanation */}
        <div>
          <Label>Explanation (optional)</Label>
          <textarea
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="Shown after the test in review screens…"
            className="input-field min-h-[60px] resize-none leading-relaxed"
          />
        </div>

        {/* Metadata grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label>Topic</Label>
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Civics · Pancasila"
            />
          </div>
          <div>
            <Label>Difficulty</Label>
            <Select
              value={difficulty || ''}
              onChange={(v) => setDifficulty((v as BankItemDifficulty) || '')}
              options={[
                { value: '', label: '—' },
                { value: 'easy', label: 'Easy' },
                { value: 'medium', label: 'Medium' },
                { value: 'hard', label: 'Hard' },
              ]}
            />
          </div>
          <div>
            <Label>Source</Label>
            <Input
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="e.g. Civil Service Exam 2023"
            />
          </div>
          <div>
            <Label>Track</Label>
            <Select
              value={trackId ?? ''}
              onChange={(v) => setTrackId(v || null)}
              options={[
                { value: '', label: 'Untagged' },
                ...tracks.map((t) => ({ value: t.id, label: t.name })),
              ]}
            />
          </div>
          <div className="sm:col-span-2">
            <Label>Tags (comma separated)</Label>
            <Input
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="e.g. integrals, calculus, advanced"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            {existing ? 'Save changes' : 'Create question'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
