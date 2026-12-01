export interface SavedFormasiStorage {
  savedIds: string[];
  notes: Record<string, string>;
  primaryId?: string | null;
}

export const SAVED_FORMASI_STORAGE_KEY = 'snaptest_cpns_2026_saved_formasi';

function normalizeLegacyId(rawId: unknown): string | null {
  if (typeof rawId === 'string' && rawId.trim()) return rawId.trim();
  if (typeof rawId === 'number' && Number.isFinite(rawId)) return `bps-${rawId}`;
  return null;
}

export function loadSavedFormasiStorage(): SavedFormasiStorage {
  if (typeof window === 'undefined') {
    return { savedIds: [], notes: {}, primaryId: null };
  }
  try {
    const raw = window.localStorage.getItem(SAVED_FORMASI_STORAGE_KEY);
    if (!raw) return { savedIds: [], notes: {}, primaryId: null };
    const parsed = JSON.parse(raw);

    const savedIds: string[] = Array.isArray(parsed?.savedIds)
      ? Array.from(
          new Set(
            parsed.savedIds
              .map(normalizeLegacyId)
              .filter((id: string | null): id is string => Boolean(id))
          )
        )
      : [];

    const notes: Record<string, string> = {};
    if (parsed?.notes && typeof parsed.notes === 'object') {
      for (const [k, v] of Object.entries(parsed.notes)) {
        if (typeof v !== 'string' || !v.trim()) continue;
        const normalizedKey = /^\d+$/.test(k) ? `bps-${k}` : k;
        notes[normalizedKey] = v;
      }
    }

    const primaryId =
      typeof parsed?.primaryId === 'string' && savedIds.includes(parsed.primaryId)
        ? parsed.primaryId
        : null;

    return { savedIds, notes, primaryId };
  } catch {
    return { savedIds: [], notes: {}, primaryId: null };
  }
}

export function persistSavedFormasiStorage(payload: SavedFormasiStorage) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVED_FORMASI_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}
