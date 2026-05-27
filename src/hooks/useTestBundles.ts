import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { TestBundle, BundleSection } from '../types';

/**
 * Loads test bundles (with their sections) for the active organization.
 * Used by:
 *   - admin BundleBuilder list
 *   - student Catalog (alongside standalone quizzes)
 */
export function useTestBundles(
  organizationId: string | undefined,
  options?: { onlyPublished?: boolean },
) {
  const [bundles, setBundles] = useState<TestBundle[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchBundles = useCallback(async () => {
    if (!organizationId) {
      setBundles([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      let q = supabase
        .from('test_bundles')
        .select(
          `*,
           sections:bundle_sections(
             id, bundle_id, quiz_id, position, label, duration_seconds,
             weight, passing_grade,
             quiz:quizzes(id, title, questions(id))
           )`,
        )
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false });

      if (options?.onlyPublished) {
        q = q.eq('is_published', true);
      }

      const { data, error: err } = await q;
      if (err) throw err;

      const mapped: TestBundle[] = (data || []).map((b: any) => {
        const sections: BundleSection[] = (b.sections || [])
          .map((s: any): BundleSection => {
            const quiz = Array.isArray(s.quiz) ? s.quiz[0] : s.quiz;
            return {
              id: s.id,
              bundleId: s.bundle_id,
              quizId: s.quiz_id,
              position: s.position ?? 0,
              label: s.label ?? undefined,
              durationSeconds: s.duration_seconds ?? undefined,
              weight: s.weight ?? undefined,
              passingGrade: s.passing_grade ?? undefined,
              quizTitle: quiz?.title,
              quizQuestionCount: Array.isArray(quiz?.questions)
                ? quiz.questions.length
                : 0,
            };
          })
          .sort((a: BundleSection, b: BundleSection) => a.position - b.position);

        return {
          id: b.id,
          organizationId: b.organization_id,
          trackId: b.track_id ?? undefined,
          title: b.title,
          description: b.description ?? undefined,
          rules: b.rules ?? undefined,
          proctorMode: !!b.proctor_mode,
          isPublished: !!b.is_published,
          allowRetake: !!b.allow_retake,
          createdAt: new Date(b.created_at).getTime(),
          sections,
        };
      });

      setBundles(mapped);
    } catch (e: any) {
      setError(e.message || 'Failed to load bundles.');
    } finally {
      setLoading(false);
    }
  }, [organizationId, options?.onlyPublished]);

  useEffect(() => {
    fetchBundles();
  }, [fetchBundles]);

  return { bundles, loading, error, refetch: fetchBundles };
}
