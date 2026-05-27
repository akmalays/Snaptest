import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Track } from '../types';

/**
 * Loads tracks for a given organization. Used by the catalog (filter chips),
 * the Test Builder (track dropdown), and the admin Tracks management page.
 *
 * Tracks are an org-scoped concept; school orgs typically have none. If
 * `organizationId` is undefined, the hook stays idle.
 */
export function useTracks(organizationId: string | undefined) {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchTracks = useCallback(async () => {
    if (!organizationId) {
      setTracks([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('tracks')
        .select('*')
        .eq('organization_id', organizationId)
        .order('sort_order', { ascending: true });
      if (err) throw err;
      setTracks(
        (data || []).map((t: any) => ({
          id: t.id,
          organizationId: t.organization_id,
          name: t.name,
          slug: t.slug,
          description: t.description ?? undefined,
          icon: t.icon ?? undefined,
          color: t.color ?? undefined,
          sortOrder: t.sort_order ?? 0,
          isEnabled: !!t.is_enabled,
        })),
      );
    } catch (e: any) {
      setError(e.message || 'Failed to load tracks.');
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    fetchTracks();
  }, [fetchTracks]);

  return { tracks, loading, error, refetch: fetchTracks };
}
