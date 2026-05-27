import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import type {
  BankQuestion,
  BankItemStatus,
  BankItemDifficulty,
} from '../types';

export interface QuestionBankFilters {
  /** When set, only return items with this status. */
  status?: BankItemStatus;
  /** When set, only return items tagged to this track. */
  trackId?: string | null;
  /** When set, only return items in this topic (exact match). */
  topic?: string;
  /** When set, only return items at this difficulty. */
  difficulty?: BankItemDifficulty;
  /** Free-text search across `text`, `topic`, and `source`. */
  search?: string;
}

/**
 * Loads question-bank items for the active organization, with optional
 * filters. Used by:
 *   - admin Question Bank page (browse/curate)
 *   - quiz builder picker (attach existing items to a quiz)
 *
 * RLS scopes by org automatically; this hook just adds client-side filters
 * that the UI uses for fast list narrowing.
 */
export function useQuestionBank(
  organizationId: string | undefined,
  filters: QuestionBankFilters = {},
) {
  const [items, setItems] = useState<BankQuestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Stable filter signature so we don't refetch on every render
  const filterKey = useMemo(
    () =>
      JSON.stringify({
        status: filters.status ?? null,
        trackId: filters.trackId ?? null,
        topic: filters.topic ?? null,
        difficulty: filters.difficulty ?? null,
        search: filters.search?.trim() ?? '',
      }),
    [filters.status, filters.trackId, filters.topic, filters.difficulty, filters.search],
  );

  const fetchItems = useCallback(async () => {
    if (!organizationId) {
      setItems([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      let q = supabase
        .from('question_bank')
        .select('*')
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false });

      if (filters.status) q = q.eq('status', filters.status);
      if (filters.trackId === null) q = q.is('track_id', null);
      else if (filters.trackId) q = q.eq('track_id', filters.trackId);
      if (filters.topic) q = q.eq('topic', filters.topic);
      if (filters.difficulty) q = q.eq('difficulty', filters.difficulty);

      const search = filters.search?.trim();
      if (search) {
        // ilike on the most useful free-text columns. Postgrest 'or' takes
        // a comma-separated list of conditions.
        const escaped = search.replace(/[,()]/g, ' ');
        q = q.or(
          `text.ilike.%${escaped}%,topic.ilike.%${escaped}%,source.ilike.%${escaped}%`,
        );
      }

      const { data, error: err } = await q;
      if (err) throw err;

      setItems((data || []).map(mapRow));
    } catch (e: any) {
      setError(e.message || 'Failed to load question bank.');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationId, filterKey]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  return { items, loading, error, refetch: fetchItems };
}

/**
 * Side-effect helpers that any caller (page, builder modal) can reuse.
 * Kept outside the hook so they can be called without subscribing the
 * component to fetch state.
 */
export const questionBankActions = {
  async create(payload: {
    organizationId: string;
    trackId?: string | null;
    type: 'multiple-choice' | 'essay';
    text: string;
    options?: string[];
    correctAnswerIndex?: number | null;
    correctAnswerText?: string | null;
    imageUrl?: string | null;
    optionImages?: string[];
    explanation?: string | null;
    topic?: string | null;
    difficulty?: BankItemDifficulty | null;
    tags?: string[];
    source?: string | null;
    status?: BankItemStatus;
  }): Promise<BankQuestion> {
    const { data, error } = await supabase
      .from('question_bank')
      .insert({
        organization_id: payload.organizationId,
        track_id: payload.trackId ?? null,
        type: payload.type,
        text: payload.text,
        options: payload.options ?? null,
        correct_answer_index: payload.correctAnswerIndex ?? null,
        correct_answer_text: payload.correctAnswerText ?? null,
        image_url: payload.imageUrl ?? null,
        option_images: payload.optionImages ?? [],
        explanation: payload.explanation ?? null,
        topic: payload.topic ?? null,
        difficulty: payload.difficulty ?? null,
        tags: payload.tags ?? [],
        source: payload.source ?? null,
        status: payload.status ?? 'draft',
      })
      .select()
      .single();
    if (error) throw error;
    return mapRow(data);
  },

  async update(
    id: string,
    patch: Partial<{
      trackId: string | null;
      type: 'multiple-choice' | 'essay';
      text: string;
      options: string[] | null;
      correctAnswerIndex: number | null;
      correctAnswerText: string | null;
      imageUrl: string | null;
      optionImages: string[];
      explanation: string | null;
      topic: string | null;
      difficulty: BankItemDifficulty | null;
      tags: string[];
      source: string | null;
      status: BankItemStatus;
    }>,
  ): Promise<BankQuestion> {
    const dbPatch: Record<string, unknown> = {};
    if (patch.trackId !== undefined) dbPatch.track_id = patch.trackId;
    if (patch.type !== undefined) dbPatch.type = patch.type;
    if (patch.text !== undefined) dbPatch.text = patch.text;
    if (patch.options !== undefined) dbPatch.options = patch.options;
    if (patch.correctAnswerIndex !== undefined)
      dbPatch.correct_answer_index = patch.correctAnswerIndex;
    if (patch.correctAnswerText !== undefined)
      dbPatch.correct_answer_text = patch.correctAnswerText;
    if (patch.imageUrl !== undefined) dbPatch.image_url = patch.imageUrl;
    if (patch.optionImages !== undefined) dbPatch.option_images = patch.optionImages;
    if (patch.explanation !== undefined) dbPatch.explanation = patch.explanation;
    if (patch.topic !== undefined) dbPatch.topic = patch.topic;
    if (patch.difficulty !== undefined) dbPatch.difficulty = patch.difficulty;
    if (patch.tags !== undefined) dbPatch.tags = patch.tags;
    if (patch.source !== undefined) dbPatch.source = patch.source;
    if (patch.status !== undefined) dbPatch.status = patch.status;

    const { data, error } = await supabase
      .from('question_bank')
      .update(dbPatch)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return mapRow(data);
  },

  async remove(id: string): Promise<void> {
    const { error } = await supabase.from('question_bank').delete().eq('id', id);
    if (error) throw error;
  },
};

// ─── helpers ──────────────────────────────────────────────────────

function mapRow(row: any): BankQuestion {
  return {
    id: row.id,
    organizationId: row.organization_id,
    trackId: row.track_id ?? undefined,
    visibility: row.visibility,
    status: row.status,
    type: row.type,
    text: row.text,
    options: Array.isArray(row.options) ? row.options : undefined,
    correctAnswerIndex:
      row.correct_answer_index === null ? undefined : row.correct_answer_index,
    correctAnswerText: row.correct_answer_text ?? undefined,
    imageUrl: row.image_url ?? undefined,
    optionImages: Array.isArray(row.option_images) ? row.option_images : [],
    explanation: row.explanation ?? undefined,
    topic: row.topic ?? undefined,
    difficulty: row.difficulty ?? undefined,
    tags: Array.isArray(row.tags) ? row.tags : [],
    source: row.source ?? undefined,
    createdBy: row.created_by ?? undefined,
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
  };
}


// ─── Stats ──────────────────────────────────────────────────────

export interface BankQuestionStats {
  bankQuestionId: string;
  type: 'multiple-choice' | 'essay';
  attemptCount: number;
  correctCount: number;
  /** correctCount / attemptCount, or null when there's no data yet / for essay. */
  correctRate: number | null;
}

/**
 * Fetches per-bank-question stats for the active org via the
 * `get_bank_question_stats` RPC. Returns a Map keyed by bank id so callers
 * can do constant-time lookups while rendering long lists.
 */
export function useBankQuestionStats(organizationId: string | undefined) {
  const [statsMap, setStatsMap] = useState<Map<string, BankQuestionStats>>(
    new Map(),
  );
  const [loading, setLoading] = useState(false);

  const refetch = useCallback(async () => {
    if (!organizationId) {
      setStatsMap(new Map());
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('get_bank_question_stats', {
        p_organization_id: organizationId,
      });
      if (error) throw error;
      const next = new Map<string, BankQuestionStats>();
      (data || []).forEach((r: any) => {
        const attemptCount = r.attempt_count ?? 0;
        const correctCount = r.correct_count ?? 0;
        const isMcq = r.type === 'multiple-choice';
        next.set(r.bank_question_id, {
          bankQuestionId: r.bank_question_id,
          type: r.type,
          attemptCount,
          correctCount,
          correctRate:
            isMcq && attemptCount > 0 ? correctCount / attemptCount : null,
        });
      });
      setStatsMap(next);
    } catch (e) {
      // Stats are non-critical; surface in console only.
      console.warn('Failed to load bank question stats:', e);
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { statsMap, loading, refetch };
}
