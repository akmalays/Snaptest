import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { useTracks } from '../hooks/useTracks';
import { useTestBundles } from '../hooks/useTestBundles';
import { supabase } from '../lib/supabase';
import { Badge, Button } from '../components/ui';
import { TrackIcon } from '../components/IconPicker';
import { StudentBundle } from './StudentBundle';
import {
  Clock,
  ListChecks,
  PlayCircle,
  ShieldAlert,
  Sparkles,
  Search,
  CheckCircle2,
  Loader2,
  Layers,
} from 'lucide-react';
import type { Quiz, TestBundle } from '../types';

interface CatalogQuiz extends Quiz {
  hasAttempt: boolean;
  bestScore?: number;
}

interface Props {
  store: ReturnType<typeof useStore>;
  onStartTest: () => void;
}

/**
 * Always-on catalog of published quizzes for a public organization (CPNS, BUMN).
 *
 * Difference from the school flow:
 *  - All published quizzes are visible at once (no admin "activate" step)
 *  - User picks one and the chosen quiz becomes their active test
 *  - User's previous attempts decorate each card so they remember what they
 *    already did and how they scored
 */
export function Catalog({ store, onStartTest }: Props) {
  const { currentUser, startCatalogQuiz } = store;
  const { toast } = useToast();
  const { tracks } = useTracks(currentUser?.organizationId);
  const { bundles } = useTestBundles(currentUser?.organizationId, {
    onlyPublished: true,
  });
  const [quizzes, setQuizzes] = useState<CatalogQuiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [trackFilter, setTrackFilter] = useState<'all' | string>('all');
  const [startingId, setStartingId] = useState<string | null>(null);
  // When set, we render StudentBundle in place of the catalog grid.
  const [activeBundle, setActiveBundle] = useState<TestBundle | null>(null);

  useEffect(() => {
    if (!currentUser?.organizationId) return;

    const fetchCatalog = async () => {
      setLoading(true);
      try {
        const { data: rawQuizzes, error } = await supabase
          .from('quizzes')
          .select('*, questions(id, type)')
          .eq('organization_id', currentUser.organizationId)
          .eq('is_published', true)
          .order('created_at', { ascending: false });

        if (error) throw error;

        // Per-user attempts so we can show "Completed" + best score on each card.
        const { data: userAttempts } = await supabase
          .from('attempts')
          .select('quiz_id, score')
          .eq('student_id', currentUser.id);

        const bestByQuiz = new Map<string, number>();
        (userAttempts || []).forEach((a: any) => {
          const prev = bestByQuiz.get(a.quiz_id) ?? -1;
          if (a.score > prev) bestByQuiz.set(a.quiz_id, a.score);
        });

        setQuizzes(
          (rawQuizzes || []).map((q: any) => ({
            id: q.id,
            title: q.title,
            durationSeconds: q.duration_seconds || 1200,
            rules: q.rules || '',
            proctorMode: !!q.proctor_mode,
            trackId: q.track_id ?? undefined,
            isPublished: !!q.is_published,
            isActive: !!q.is_active,
            createdAt: new Date(q.created_at).getTime(),
            // we only need question count + type breakdown, not full content
            questions: q.questions || [],
            hasAttempt: bestByQuiz.has(q.id),
            bestScore: bestByQuiz.get(q.id),
          })),
        );
      } catch (err: any) {
        toast({
          type: 'error',
          title: 'Failed to load catalog',
          description: err.message,
        });
      } finally {
        setLoading(false);
      }
    };

    fetchCatalog();
  }, [currentUser?.organizationId, currentUser?.id, toast]);

  const filtered = useMemo(() => {
    return quizzes.filter((q) => {
      if (trackFilter !== 'all') {
        if (trackFilter === 'untagged') {
          if (q.trackId) return false;
        } else if (q.trackId !== trackFilter) {
          return false;
        }
      }
      if (searchTerm.trim()) {
        const t = searchTerm.toLowerCase();
        if (!q.title.toLowerCase().includes(t)) return false;
      }
      return true;
    });
  }, [quizzes, searchTerm, trackFilter]);

  const filteredBundles = useMemo(() => {
    return bundles.filter((b) => {
      if (trackFilter !== 'all') {
        if (trackFilter === 'untagged') {
          if (b.trackId) return false;
        } else if (b.trackId !== trackFilter) {
          return false;
        }
      }
      if (searchTerm.trim()) {
        const t = searchTerm.toLowerCase();
        if (!b.title.toLowerCase().includes(t)) return false;
      }
      return true;
    });
  }, [bundles, searchTerm, trackFilter]);

  // Show track filter chips only when there are tracks defined for the org.
  // Always include "All", and an "Untagged" chip if there are quizzes without
  // a track to give them a home.
  const visibleTracks = useMemo(
    () => tracks.filter((t) => t.isEnabled),
    [tracks],
  );
  const hasUntagged = useMemo(
    () => quizzes.some((q) => !q.trackId) || bundles.some((b) => !b.trackId),
    [quizzes, bundles],
  );

  const handleStart = async (quizId: string) => {
    setStartingId(quizId);
    const ok = await startCatalogQuiz(quizId);
    setStartingId(null);
    if (ok) {
      onStartTest();
    } else {
      toast({
        type: 'error',
        title: 'Could not start',
        description: 'This test is no longer available. Try another.',
      });
    }
  };

  // ─── If user picked a bundle, render the bundle flow inline ─────────────
  if (activeBundle) {
    return (
      <StudentBundle
        bundle={activeBundle}
        store={store}
        onExit={() => setActiveBundle(null)}
      />
    );
  }

  const totalCount = filtered.length + filteredBundles.length;

  return (
    <div className="space-y-8 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--color-border)] pb-5">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text)] tracking-tight">
            {currentUser?.organizationName || 'Catalog'}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            Pick a tryout to work on. Results show up right after you finish.
          </p>
        </div>
        <p className="text-xs text-[var(--color-text-dim)] tabular-nums">
          {quizzes.length} {quizzes.length === 1 ? 'test' : 'tests'} available
        </p>
      </div>

      {/* Search & filters */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--color-text-dim)]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search tests…"
            className="input-field pl-9"
          />
        </div>

        {visibleTracks.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1">
            <FilterChip
              active={trackFilter === 'all'}
              onClick={() => setTrackFilter('all')}
            >
              All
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
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-44 surface animate-pulse"
            />
          ))}
        </div>
      ) : totalCount === 0 ? (
        <div className="surface p-12 text-center">
          <Sparkles className="w-5 h-5 text-[var(--color-text-subtle)] mx-auto mb-3" />
          <p className="text-sm text-[var(--color-text-muted)] mb-1">
            {quizzes.length === 0 && bundles.length === 0
              ? 'No tests yet'
              : 'No results'}
          </p>
          <p className="text-xs text-[var(--color-text-dim)]">
            {quizzes.length === 0 && bundles.length === 0
              ? 'New tests will show up here once your admin publishes them.'
              : 'Try a different keyword or filter.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Bundles section — emphasized as the marquee offering */}
          {filteredBundles.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-medium text-[var(--color-text-muted)] flex items-center gap-1.5">
                  <Layers className="w-3 h-3" />
                  Test bundles
                </p>
                <span className="text-xs text-[var(--color-text-dim)] tabular-nums">
                  {filteredBundles.length}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredBundles.map((bundle) => {
                  const track = bundle.trackId
                    ? visibleTracks.find((t) => t.id === bundle.trackId)
                    : undefined;
                  return (
                    <BundleCatalogCard
                      key={bundle.id}
                      bundle={bundle}
                      trackName={track?.name}
                      trackIcon={track?.icon}
                      onStart={() => setActiveBundle(bundle)}
                    />
                  );
                })}
              </div>
            </section>
          )}

          {/* Single quizzes */}
          {filtered.length > 0 && (
            <section>
              {filteredBundles.length > 0 && (
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-medium text-[var(--color-text-muted)]">
                    Single tests
                  </p>
                  <span className="text-xs text-[var(--color-text-dim)] tabular-nums">
                    {filtered.length}
                  </span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filtered.map((quiz) => {
                  const track = quiz.trackId
                    ? visibleTracks.find((t) => t.id === quiz.trackId)
                    : undefined;
                  return (
                    <CatalogCard
                      key={quiz.id}
                      quiz={quiz}
                      trackName={track?.name}
                      trackIcon={track?.icon}
                      starting={startingId === quiz.id}
                      onStart={() => handleStart(quiz.id)}
                    />
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Card ──────────────────────────────────────────────────────
function CatalogCard({
  quiz,
  trackName,
  trackIcon,
  starting,
  onStart,
}: {
  key?: string;
  quiz: CatalogQuiz;
  trackName?: string;
  trackIcon?: string;
  starting: boolean;
  onStart: () => void;
}) {
  const minutes = Math.round(quiz.durationSeconds / 60);
  const totalQuestions = quiz.questions.length;
  const mcqCount = quiz.questions.filter(
    (q: any) => (q.type || 'multiple-choice') === 'multiple-choice',
  ).length;
  const essayCount = totalQuestions - mcqCount;

  return (
    <div className="surface flex flex-col p-5 gap-4 group hover:border-[var(--color-border-strong)] transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
            {trackName && (
              <Badge variant="muted" className="text-[10px]">
                {trackIcon && (
                  <TrackIcon value={trackIcon} className="w-2.5 h-2.5" />
                )}
                {trackName}
              </Badge>
            )}
            {quiz.proctorMode && (
              <Badge variant="warning" className="text-[10px]">
                <ShieldAlert className="w-2.5 h-2.5" />
                Proctor
              </Badge>
            )}
          </div>
          <h3 className="text-sm font-semibold text-[var(--color-text)] leading-snug line-clamp-2">
            {quiz.title}
          </h3>
        </div>
        {quiz.hasAttempt && (
          <span title="You already attempted this test">
            <CheckCircle2 className="w-4 h-4 text-[var(--color-success)] shrink-0" />
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <Stat icon={ListChecks} label="Questions" value={`${totalQuestions}`} />
        <Stat icon={Clock} label="Duration" value={`${minutes} m`} />
      </div>

      {(mcqCount > 0 || essayCount > 0) && (
        <p className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
          {mcqCount} multiple-choice
          {essayCount > 0 ? ` · ${essayCount} essay` : ''}
        </p>
      )}

      <div className="mt-auto flex items-center justify-between gap-2 pt-2 border-t border-[var(--color-border)]">
        {quiz.hasAttempt ? (
          <p className="text-xs text-[var(--color-text-muted)]">
            Best score:{' '}
            <span className="font-semibold tabular-nums text-[var(--color-text)]">
              {Math.round(quiz.bestScore ?? 0)}%
            </span>
          </p>
        ) : (
          <p className="text-xs text-[var(--color-text-dim)]">Not attempted yet</p>
        )}
        <Button size="sm" onClick={onStart} disabled={starting}>
          {starting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <PlayCircle className="w-3.5 h-3.5" />
          )}
          {quiz.hasAttempt ? 'Retake' : 'Start'}
        </Button>
      </div>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[var(--color-surface-2)]/50 border border-[var(--color-border)]">
      <Icon className="w-3 h-3 text-[var(--color-text-dim)] shrink-0" />
      <div className="min-w-0">
        <p className="text-[10px] text-[var(--color-text-dim)] leading-none">{label}</p>
        <p className="text-xs font-medium text-[var(--color-text)] tabular-nums leading-tight mt-0.5">
          {value}
        </p>
      </div>
    </div>
  );
}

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
      className={`shrink-0 px-3 h-9 rounded-md text-xs font-medium border transition-colors ${
        active
          ? 'bg-[var(--color-surface-2)] text-[var(--color-text)] border-[var(--color-border-strong)]'
          : 'bg-transparent text-[var(--color-text-muted)] border-[var(--color-border)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text)]'
      }`}
    >
      {children}
    </button>
  );
}


// ─── Bundle card (catalog) ──────────────────────────────────────
function BundleCatalogCard({
  bundle,
  trackName,
  trackIcon,
  onStart,
}: {
  key?: string;
  bundle: TestBundle;
  trackName?: string;
  trackIcon?: string;
  onStart: () => void;
}) {
  const totalDuration = bundle.sections.reduce(
    (acc, s) => acc + (s.durationSeconds ?? 1200),
    0,
  );
  const totalQuestions = bundle.sections.reduce(
    (acc, s) => acc + (s.quizQuestionCount ?? 0),
    0,
  );

  return (
    <div className="surface flex flex-col p-5 gap-4 group hover:border-[var(--color-border-strong)] transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
            <Badge variant="muted" className="text-[10px]">
              <Layers className="w-2.5 h-2.5" />
              Bundle
            </Badge>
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
          </div>
          <h3 className="text-sm font-semibold text-[var(--color-text)] leading-snug line-clamp-2">
            {bundle.title}
          </h3>
          {bundle.description && (
            <p className="text-xs text-[var(--color-text-muted)] mt-1 line-clamp-2 leading-relaxed">
              {bundle.description}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-xs">
        <Stat
          icon={Layers}
          label="Sections"
          value={String(bundle.sections.length)}
        />
        <Stat
          icon={ListChecks}
          label="Questions"
          value={String(totalQuestions)}
        />
        <Stat
          icon={Clock}
          label="Duration"
          value={`${Math.round(totalDuration / 60)} m`}
        />
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 pt-2 border-t border-[var(--color-border)]">
        <p className="text-xs text-[var(--color-text-dim)]">
          {bundle.sections.length} section
          {bundle.sections.length === 1 ? '' : 's'}, locked after submit
        </p>
        <Button size="sm" onClick={onStart}>
          <PlayCircle className="w-3.5 h-3.5" />
          Start
        </Button>
      </div>
    </div>
  );
}
