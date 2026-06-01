import React, { useMemo, useState } from 'react';
import { Modal } from './modal/Modal';
import { Button, Badge, Input } from './ui';
import { Select } from './ui/Select';
import {
  Search,
  Loader2,
  Library,
  CheckSquare,
  Square,
  Check,
} from 'lucide-react';
import {
  useQuestionBank,
  type QuestionBankFilters,
} from '../hooks/useQuestionBank';
import { useTracks } from '../hooks/useTracks';
import type { BankQuestion, BankItemDifficulty } from '../types';

/**
 * Multi-select picker that lets an admin attach published bank questions to
 * a quiz. Returns the chosen items via onConfirm.
 *
 * Only published items appear; drafts and archived are hidden so accidental
 * inclusion is avoided.
 *
 * Items already attached to the quiz (passed via `excludeIds`) are shown but
 * disabled with a "Already added" badge.
 */
export function BankPickerModal({
  isOpen,
  onClose,
  organizationId,
  excludeIds = [],
  onConfirm,
}: {
  isOpen: boolean;
  onClose: () => void;
  organizationId: string;
  excludeIds?: string[];
  onConfirm: (selected: BankQuestion[]) => void;
}) {
  const { tracks } = useTracks(organizationId);

  const [search, setSearch] = useState('');
  const [trackFilter, setTrackFilter] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [topicFilter, setTopicFilter] = useState<string>('');
  const [selected, setSelected] = useState<Record<string, BankQuestion>>({});

  const filters: QuestionBankFilters = useMemo(
    () => ({
      status: 'published',
      trackId:
        trackFilter === 'all'
          ? undefined
          : trackFilter === 'untagged'
          ? null
          : trackFilter,
      difficulty:
        difficultyFilter === 'all'
          ? undefined
          : (difficultyFilter as BankItemDifficulty),
      topic: topicFilter.trim() || undefined,
      search,
    }),
    [trackFilter, difficultyFilter, topicFilter, search],
  );

  const { items, loading } = useQuestionBank(
    isOpen ? organizationId : undefined,
    filters,
  );

  // Reset selection on close
  React.useEffect(() => {
    if (!isOpen) {
      setSelected({});
      setSearch('');
      setTrackFilter('all');
      setDifficultyFilter('all');
      setTopicFilter('');
    }
  }, [isOpen]);

  const excludeSet = useMemo(() => new Set(excludeIds), [excludeIds]);

  const toggleAll = () => {
    const pickable = items.filter((it) => !excludeSet.has(it.id));
    const allPicked =
      pickable.length > 0 && pickable.every((it) => selected[it.id]);
    if (allPicked) {
      // Unselect only items in the current view
      const next = { ...selected };
      pickable.forEach((it) => delete next[it.id]);
      setSelected(next);
    } else {
      const next = { ...selected };
      pickable.forEach((it) => {
        next[it.id] = it;
      });
      setSelected(next);
    }
  };

  const selectedList = Object.values(selected) as BankQuestion[];
  const pickableInView = items.filter((it) => !excludeSet.has(it.id));
  const allInViewSelected =
    pickableInView.length > 0 && pickableInView.every((it) => selected[it.id]);

  const handleConfirm = () => {
    onConfirm(selectedList);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="3xl"
      title="Pick from Question Bank"
      description="Attach reusable questions to this quiz. Edits in the bank flow through to every quiz that references the same item."
    >
      <div className="space-y-4">
        {/* Filters */}
        <div className="space-y-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--color-text-dim)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by text, topic, or source…"
              className="input-field pl-9"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Select
              value={trackFilter}
              onChange={setTrackFilter}
              options={[
                { value: 'all', label: 'All tracks' },
                ...tracks
                  .filter((t) => t.isEnabled)
                  .map((t) => ({ value: t.id, label: t.name })),
                { value: 'untagged', label: 'Untagged' },
              ]}
            />
            <Select
              value={difficultyFilter}
              onChange={setDifficultyFilter}
              options={[
                { value: 'all', label: 'All difficulty' },
                { value: 'easy', label: 'Easy' },
                { value: 'medium', label: 'Medium' },
                { value: 'hard', label: 'Hard' },
              ]}
            />
            <Input
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              placeholder="Topic (exact)"
            />
          </div>
        </div>

        {/* Bulk header */}
        <div className="flex items-center justify-between text-xs text-[var(--color-text-muted)] px-1">
          <button
            type="button"
            onClick={toggleAll}
            disabled={pickableInView.length === 0}
            className="inline-flex items-center gap-1.5 hover:text-[var(--color-text)] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {allInViewSelected ? (
              <CheckSquare className="w-3.5 h-3.5" />
            ) : (
              <Square className="w-3.5 h-3.5" />
            )}
            {allInViewSelected ? 'Unselect all in view' : 'Select all in view'}
          </button>
          <span className="tabular-nums">
            {selectedList.length} selected · {items.length} shown
          </span>
        </div>

        {/* List */}
        <div className="max-h-[400px] overflow-y-auto -mx-1 px-1">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-[var(--color-text-dim)]">
              <Loader2 className="w-4 h-4 animate-spin" />
            </div>
          ) : items.length === 0 ? (
            <div className="surface p-12 text-center">
              <Library className="w-5 h-5 text-[var(--color-text-subtle)] mx-auto mb-3" />
              <p className="text-sm text-[var(--color-text-muted)] mb-1">
                No published questions match
              </p>
              <p className="text-xs text-[var(--color-text-dim)]">
                Try a different filter, or add new questions in the Question
                Bank.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {items.map((it) => {
                const isExcluded = excludeSet.has(it.id);
                const isSelected = !!selected[it.id];
                return (
                  <button
                    key={it.id}
                    type="button"
                    disabled={isExcluded}
                    onClick={() =>
                      setSelected((prev) => {
                        const next = { ...prev };
                        if (next[it.id]) delete next[it.id];
                        else next[it.id] = it;
                        return next;
                      })
                    }
                    className={`w-full text-left flex items-start gap-3 p-3 rounded-md border transition-colors ${
                      isExcluded
                        ? 'border-[var(--color-border)] bg-[var(--color-surface-1)]/50 opacity-60 cursor-not-allowed'
                        : isSelected
                        ? 'border-[var(--color-success)]/50 bg-[var(--color-success)]/5'
                        : 'border-[var(--color-border)] bg-[var(--color-surface-1)] hover:border-[var(--color-border-strong)]'
                    }`}
                  >
                    <div
                      className={`shrink-0 w-5 h-5 rounded border flex items-center justify-center mt-0.5 ${
                        isSelected
                          ? 'bg-[var(--color-success)] border-[var(--color-success)] text-white'
                          : 'bg-transparent border-[var(--color-border-strong)]'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3" />}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <p className="text-sm text-[var(--color-text)] leading-relaxed line-clamp-2">
                        {it.text}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        {it.type === 'essay' && (
                          <Badge variant="info" className="text-[10px]">
                            Essay
                          </Badge>
                        )}
                        {it.difficulty && (
                          <Badge variant="outline" className="text-[10px] capitalize">
                            {it.difficulty}
                          </Badge>
                        )}
                        {it.topic && (
                          <span className="text-[var(--color-text-dim)]">
                            {it.topic}
                          </span>
                        )}
                        {it.tags.length > 0 && (
                          <span className="text-[var(--color-text-dim)]">
                            · {it.tags.slice(0, 3).join(', ')}
                          </span>
                        )}
                        {isExcluded && (
                          <Badge variant="muted" className="text-[10px]">
                            Already added
                          </Badge>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={selectedList.length === 0}
          >
            <Check className="w-3.5 h-3.5" />
            Add {selectedList.length || ''}{' '}
            {selectedList.length === 1 ? 'question' : 'questions'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
