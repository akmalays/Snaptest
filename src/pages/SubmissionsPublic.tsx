import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { supabase } from '../lib/supabase';
import { mergeQuizQuestionsRaw } from '../lib/quizQuestions';
import { Badge, Button, Input } from '../components/ui';
import { Modal } from '../components/modal/Modal';
import {
  BarChart3,
  Users,
  TrendingUp,
  Trophy,
  Search,
  Download,
  ChevronLeft,
  ListChecks,
  AlertTriangle,
  Sparkles,
  Inbox,
  ShieldAlert,
} from 'lucide-react';

/**
 * Public-org submissions page (analytics-first).
 *
 * Differences from the school ScoresPage:
 *  - No folders, no per-attempt grading modal
 *  - Top-of-page header shows aggregate stats across all published quizzes
 *  - Per-quiz cards show distribution + average + top 5 leaderboard
 *  - Drill-down panel shows item analysis (per-question % correct) so the
 *    admin can identify ambiguous or too-hard questions
 *  - CSV export per quiz for offline analysis
 *
 * Backed by the same `attempts` table — no schema changes needed.
 */

interface Question {
  id: string;
  text: string;
  type: 'multiple-choice' | 'essay';
  options?: string[];
  correct_answer_index?: number;
}

interface Quiz {
  id: string;
  title: string;
  questions: Question[];
}

interface Attempt {
  id: string;
  student_id: string;
  student: { full_name: string } | null;
  quiz: Quiz | null;
  quiz_id: string;
  score: number;
  status: 'pending' | 'graded';
  completed_at: string;
  answers: Record<string, number | string>;
  correct_answers?: number;
  total_questions?: number;
  proctor_violations?: number;
  proctor_terminated?: boolean;
}

interface QuizGroup {
  quiz: Quiz;
  attempts: Attempt[];
  uniqueStudents: number;
  avgScore: number;
  bestScore: number;
  flaggedCount: number; // attempts with proctor violations
}

export function SubmissionsPublic({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser } = store;
  const { toast } = useToast();
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [drillQuizId, setDrillQuizId] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.organizationId]);

  const fetchData = async () => {
    if (!currentUser?.organizationId) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('attempts')
        .select(
          `id, student_id, score, status, completed_at, answers,
           correct_answers, total_questions, quiz_id,
           proctor_violations, proctor_terminated,
           student:profiles(full_name),
           quiz:quizzes(
             id, title,
             questions(id, text, type, options, correct_answer_index, correct_answer_text, image_url, option_images),
             bank_links:quiz_bank_questions(
               position,
               bank_question_id,
               bank_question:question_bank(
                 id, type, text, options,
                 correct_answer_index, correct_answer_text,
                 image_url, option_images
               )
             )
           )`,
        )
        .eq('organization_id', currentUser.organizationId)
        .order('completed_at', { ascending: false });

      if (err) throw err;

      // Defensive normalization — rows where the joined quiz/student couldn't
      // be resolved (RLS, deleted, etc.) are skipped.
      const safe = (data || [])
        .filter((a: any) => a.quiz)
        .map((a: any) => {
          const quizRaw = Array.isArray(a.quiz) ? a.quiz[0] : a.quiz;
          return {
            ...a,
            student: Array.isArray(a.student) ? a.student[0] : a.student,
            quiz: {
              ...quizRaw,
              // Merge inline + bank-sourced questions into a single ordered
              // list so renderers don't care about the source.
              questions: mergeQuizQuestionsRaw(quizRaw),
            },
          };
        });

      setAttempts(safe as Attempt[]);
    } catch (e: any) {
      setError(e.message || 'Gagal memuat data submissions.');
    } finally {
      setLoading(false);
    }
  };

  // ─── Aggregations ────────────────────────────────────────────────────────────
  const groups = useMemo<QuizGroup[]>(() => {
    const map = new Map<string, QuizGroup>();
    for (const a of attempts) {
      if (!a.quiz) continue;
      let g = map.get(a.quiz.id);
      if (!g) {
        g = {
          quiz: a.quiz,
          attempts: [],
          uniqueStudents: 0,
          avgScore: 0,
          bestScore: 0,
          flaggedCount: 0,
        };
        map.set(a.quiz.id, g);
      }
      g.attempts.push(a);
    }
    for (const g of map.values()) {
      const seen = new Set(g.attempts.map((a) => a.student_id));
      g.uniqueStudents = seen.size;
      g.avgScore =
        g.attempts.length > 0
          ? Math.round(
              g.attempts.reduce((s, a) => s + a.score, 0) / g.attempts.length,
            )
          : 0;
      g.bestScore =
        g.attempts.length > 0 ? Math.max(...g.attempts.map((a) => a.score)) : 0;
      g.flaggedCount = g.attempts.filter(
        (a) => (a.proctor_violations ?? 0) > 0,
      ).length;
    }
    return Array.from(map.values()).sort(
      (a, b) => b.attempts.length - a.attempts.length,
    );
  }, [attempts]);

  const filteredGroups = useMemo(() => {
    const t = searchTerm.trim().toLowerCase();
    if (!t) return groups;
    return groups.filter((g) => g.quiz.title.toLowerCase().includes(t));
  }, [groups, searchTerm]);

  const overall = useMemo(() => {
    const total = attempts.length;
    const unique = new Set(attempts.map((a) => a.student_id)).size;
    const avg =
      total > 0 ? Math.round(attempts.reduce((s, a) => s + a.score, 0) / total) : 0;
    const flagged = attempts.filter((a) => (a.proctor_violations ?? 0) > 0).length;
    return { total, unique, avg, flagged };
  }, [attempts]);

  // ─── Drill-down ─────────────────────────────────────────────────────────────
  const drillGroup = drillQuizId
    ? groups.find((g) => g.quiz.id === drillQuizId)
    : null;

  if (drillGroup) {
    return (
      <SubmissionsDrilldown
        group={drillGroup}
        onBack={() => setDrillQuizId(null)}
        onRefetch={fetchData}
      />
    );
  }

  // ─── Loading / error / empty ────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="surface h-24 animate-pulse" />
          ))}
        </div>
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="surface h-28 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-md mx-auto py-16 fade-in">
        <div className="surface p-6 space-y-3">
          <p className="text-sm font-semibold text-[var(--color-danger)]">
            Couldn&apos;t load submissions
          </p>
          <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
            {error}
          </p>
          <Button variant="secondary" size="sm" onClick={fetchData}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--color-border)] pb-5">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text)] tracking-tight">
            Submissions
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            Aggregate insights across every test in your catalog.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--color-text-dim)]" />
          <Input
            placeholder="Search quizzes…"
            className="pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Top-level stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[var(--color-border)] border border-[var(--color-border)] rounded-lg overflow-hidden">
        <Stat label="Total attempts" value={overall.total} icon={ListChecks} />
        <Stat label="Unique users" value={overall.unique} icon={Users} />
        <Stat label="Average score" value={`${overall.avg}%`} icon={TrendingUp} />
        <Stat
          label="Flagged"
          value={overall.flagged}
          icon={AlertTriangle}
          danger={overall.flagged > 0}
        />
      </div>

      {/* Quiz cards */}
      {filteredGroups.length === 0 ? (
        <div className="surface p-12 text-center">
          <Inbox className="w-5 h-5 text-[var(--color-text-subtle)] mx-auto mb-3" />
          <p className="text-sm text-[var(--color-text-muted)] mb-1">
            {groups.length === 0 ? 'No submissions yet' : 'No matching results'}
          </p>
          <p className="text-xs text-[var(--color-text-dim)]">
            {groups.length === 0
              ? 'Publish a quiz from the Builder so users can start attempting it.'
              : 'Try a different keyword.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {filteredGroups.map((group) => (
            <QuizInsightCard
              key={group.quiz.id}
              group={group}
              onClick={() => setDrillQuizId(group.quiz.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Stat card ──────────────────────────────────────────────────
function Stat({
  label,
  value,
  icon: Icon,
  danger,
}: {
  label: string;
  value: string | number;
  icon: React.ElementType;
  danger?: boolean;
}) {
  return (
    <div className="bg-[var(--color-bg)] p-5">
      <div className="flex items-center gap-2 mb-1.5">
        <Icon
          className={`w-3 h-3 ${
            danger
              ? 'text-[var(--color-danger)]'
              : 'text-[var(--color-text-muted)]'
          }`}
        />
        <p className="text-xs text-[var(--color-text-muted)]">{label}</p>
      </div>
      <p
        className={`text-2xl font-semibold tracking-tight tabular-nums leading-none ${
          danger ? 'text-[var(--color-danger)]' : 'text-[var(--color-text)]'
        }`}
      >
        {value}
      </p>
    </div>
  );
}

// ─── Quiz insight card ──────────────────────────────────────────
function QuizInsightCard({
  group,
  onClick,
}: {
  key?: string;
  group: QuizGroup;
  onClick: () => void;
}) {
  const distribution = useMemo(() => {
    const buckets = [0, 0, 0, 0, 0]; // 0-19, 20-39, 40-59, 60-79, 80-100
    for (const a of group.attempts) {
      const idx = Math.min(4, Math.floor(a.score / 20));
      buckets[idx]++;
    }
    return buckets;
  }, [group.attempts]);

  const max = Math.max(...distribution, 1);
  const top3 = [...group.attempts].sort((a, b) => b.score - a.score).slice(0, 3);

  return (
    <button
      onClick={onClick}
      className="surface text-left p-5 hover:border-[var(--color-border-strong)] transition-colors group"
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <h3 className="text-sm font-semibold text-[var(--color-text)] leading-snug line-clamp-2 flex-1">
          {group.quiz.title}
        </h3>
        {group.flaggedCount > 0 && (
          <span
            className="shrink-0 inline-flex items-center gap-1 px-1.5 h-5 rounded text-[10px] font-medium border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 text-[var(--color-danger)] tabular-nums"
            title={`${group.flaggedCount} attempts with violations`}
          >
            <ShieldAlert className="w-2.5 h-2.5" />
            {group.flaggedCount}
          </span>
        )}
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <MiniStat label="Attempts" value={group.attempts.length} />
        <MiniStat label="Users" value={group.uniqueStudents} />
        <MiniStat label="Avg" value={`${group.avgScore}%`} />
      </div>

      {/* Score distribution bars */}
      <div className="mb-4">
        <p className="text-[10px] text-[var(--color-text-dim)] uppercase tracking-wide mb-1.5">
          Score distribution
        </p>
        <div className="flex items-end gap-1 h-10">
          {distribution.map((count, idx) => {
            const heightPct = (count / max) * 100;
            const isTop = idx === 4;
            return (
              <div
                key={idx}
                className="flex-1 flex flex-col items-center gap-1"
                title={`${idx * 20}-${idx * 20 + 19}: ${count}`}
              >
                <div
                  className={`w-full rounded-sm transition-all ${
                    isTop
                      ? 'bg-[var(--color-success)]/40'
                      : idx === 0
                      ? 'bg-[var(--color-danger)]/40'
                      : 'bg-[var(--color-text-dim)]/30'
                  }`}
                  style={{ height: `${Math.max(heightPct, 4)}%` }}
                />
              </div>
            );
          })}
        </div>
        <div className="flex justify-between text-[9px] text-[var(--color-text-dim)] mt-1 tabular-nums">
          <span>0</span>
          <span>20</span>
          <span>40</span>
          <span>60</span>
          <span>80</span>
          <span>100</span>
        </div>
      </div>

      {/* Top performers */}
      {top3.length > 0 && (
        <div className="border-t border-[var(--color-border)] pt-3">
          <div className="flex items-center gap-1.5 mb-2">
            <Trophy className="w-3 h-3 text-[var(--color-text-muted)]" />
            <p className="text-[10px] text-[var(--color-text-dim)] uppercase tracking-wide">
              Top performers
            </p>
          </div>
          <div className="space-y-1">
            {top3.map((a, i) => (
              <div
                key={a.id}
                className="flex items-center gap-2 text-xs"
              >
                <span className="text-[var(--color-text-dim)] tabular-nums w-3">
                  {i + 1}
                </span>
                <span className="flex-1 text-[var(--color-text-muted)] truncate">
                  {a.student?.full_name || 'Unknown'}
                </span>
                <span className="font-semibold tabular-nums text-[var(--color-text)]">
                  {Math.round(a.score)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </button>
  );
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="text-[10px] text-[var(--color-text-dim)] uppercase tracking-wide leading-none">
        {label}
      </p>
      <p className="text-base font-semibold text-[var(--color-text)] tabular-nums leading-tight mt-1">
        {value}
      </p>
    </div>
  );
}

// ─── Drill-down panel ──────────────────────────────────────────
interface ItemStat {
  question: Question;
  attempts: number;
  correct: number;
  pctCorrect: number;
}

function SubmissionsDrilldown({
  group,
  onBack,
  onRefetch: _onRefetch,
}: {
  group: QuizGroup;
  onBack: () => void;
  onRefetch: () => void;
}) {
  const [selectedAttempt, setSelectedAttempt] = useState<Attempt | null>(null);

  // Item analysis: % of attempts that got each MCQ correct.
  // Skip essay questions since they need manual grading.
  const itemStats = useMemo<ItemStat[]>(() => {
    const mcqs = group.quiz.questions.filter((q) => q.type === 'multiple-choice');
    return mcqs.map((q) => {
      let correct = 0;
      let answered = 0;
      for (const a of group.attempts) {
        const ans = (a.answers as any)?.[q.id];
        if (ans === undefined || ans === null || ans === '') continue;
        answered++;
        if (ans === q.correct_answer_index) correct++;
      }
      const pct = answered > 0 ? Math.round((correct / answered) * 100) : 0;
      return { question: q, attempts: answered, correct, pctCorrect: pct };
    });
  }, [group]);

  // Sort hardest → easiest so admin sees problem questions first
  const sortedStats = useMemo(
    () => [...itemStats].sort((a, b) => a.pctCorrect - b.pctCorrect),
    [itemStats],
  );

  const handleExportCsv = () => {
    const rows = [
      [
        'Student',
        'Score (%)',
        'Status',
        'Completed at',
        'Violations',
        'Auto-submitted',
      ],
      ...group.attempts.map((a) => [
        a.student?.full_name ?? 'Unknown',
        String(Math.round(a.score)),
        a.status,
        new Date(a.completed_at).toISOString(),
        String(a.proctor_violations ?? 0),
        a.proctor_terminated ? 'yes' : 'no',
      ]),
    ];
    const csv = rows
      .map((r) =>
        r
          .map((cell) => {
            const s = String(cell ?? '');
            if (s.includes(',') || s.includes('"') || s.includes('\n')) {
              return `"${s.replace(/"/g, '""')}"`;
            }
            return s;
          })
          .join(','),
      )
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugify(group.quiz.title)}-submissions.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sortedAttempts = useMemo(
    () =>
      [...group.attempts].sort(
        (a, b) =>
          new Date(b.completed_at).getTime() -
          new Date(a.completed_at).getTime(),
      ),
    [group.attempts],
  );

  return (
    <div className="space-y-6 fade-in">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
        Back to overview
      </button>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 border-b border-[var(--color-border)] pb-5">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text)] tracking-tight">
            {group.quiz.title}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            {group.attempts.length} attempts · {group.uniqueStudents} unique users · avg{' '}
            {group.avgScore}%
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={handleExportCsv}>
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </Button>
      </div>

      {/* Item analysis */}
      <section>
        <div className="section-heading">
          <h2>Item analysis</h2>
          <span className="text-xs text-[var(--color-text-dim)]">
            {sortedStats.length} questions
          </span>
        </div>

        {sortedStats.length === 0 ? (
          <div className="surface p-6 text-center">
            <Sparkles className="w-4 h-4 text-[var(--color-text-subtle)] mx-auto mb-2" />
            <p className="text-sm text-[var(--color-text-muted)]">
              This quiz only has essay questions — item analysis needs multiple-choice items.
            </p>
          </div>
        ) : (
          <div className="surface flat overflow-hidden">
            {sortedStats.map((s, i) => (
              <ItemRow key={s.question.id} stat={s} idx={i} />
            ))}
          </div>
        )}
      </section>

      {/* Leaderboard */}
      <section>
        <div className="section-heading">
          <h2>Leaderboard</h2>
          <span className="text-xs text-[var(--color-text-dim)]">
            top {Math.min(10, group.attempts.length)}
          </span>
        </div>

        <div className="surface flat overflow-hidden">
          {[...group.attempts]
            .sort((a, b) => b.score - a.score)
            .slice(0, 10)
            .map((a, i) => (
              <div key={a.id} className="row">
                <span className="text-xs text-[var(--color-text-dim)] tabular-nums w-5">
                  {i + 1}
                </span>
                <div className="w-7 h-7 rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border)] flex items-center justify-center text-[11px] font-medium text-[var(--color-text-muted)] shrink-0">
                  {(a.student?.full_name || '?').charAt(0).toUpperCase()}
                </div>
                <p className="flex-1 text-sm text-[var(--color-text)] truncate">
                  {a.student?.full_name || 'Unknown'}
                </p>
                <span className="text-sm font-semibold tabular-nums text-[var(--color-text)]">
                  {Math.round(a.score)}%
                </span>
              </div>
            ))}
        </div>
      </section>

      {/* Recent attempts */}
      <section>
        <div className="section-heading">
          <h2>All attempts</h2>
          <span className="text-xs text-[var(--color-text-dim)]">
            {sortedAttempts.length}
          </span>
        </div>

        <div className="surface flat overflow-hidden max-h-[480px] overflow-y-auto">
          {sortedAttempts.map((a) => (
            <button
              key={a.id}
              onClick={() => setSelectedAttempt(a)}
              className="w-full row text-left hover:bg-[var(--color-surface-2)] transition-colors"
            >
              <div className="w-7 h-7 rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border)] flex items-center justify-center text-[11px] font-medium text-[var(--color-text-muted)] shrink-0">
                {(a.student?.full_name || '?').charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[var(--color-text)] truncate">
                  {a.student?.full_name || 'Unknown'}
                </p>
                <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
                  {new Date(a.completed_at).toLocaleString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
              {(a.proctor_violations ?? 0) > 0 && (
                <span
                  className="shrink-0 inline-flex items-center gap-1 px-1.5 h-5 rounded text-[10px] font-medium border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 text-[var(--color-danger)] tabular-nums"
                  title={`${a.proctor_violations} violation`}
                >
                  <ShieldAlert className="w-2.5 h-2.5" />
                  {a.proctor_violations}
                </span>
              )}
              <Badge variant={a.status === 'graded' ? 'success' : 'warning'}>
                {a.status === 'graded' ? 'Graded' : 'Pending'}
              </Badge>
              <span
                className={`text-sm font-semibold tabular-nums ${
                  a.score >= 70
                    ? 'text-[var(--color-success)]'
                    : 'text-[var(--color-text)]'
                }`}
              >
                {Math.round(a.score)}%
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Inspect attempt modal */}
      <Modal
        isOpen={!!selectedAttempt}
        onClose={() => setSelectedAttempt(null)}
        title={
          selectedAttempt ? `Inspect · ${selectedAttempt.student?.full_name ?? 'Unknown'}` : 'Inspect'
        }
        description={selectedAttempt?.quiz?.title}
        maxWidth="2xl"
      >
        {selectedAttempt && (
          <AttemptInspector attempt={selectedAttempt} questions={group.quiz.questions} />
        )}
      </Modal>
    </div>
  );
}

function ItemRow({ stat, idx }: { key?: string; stat: ItemStat; idx: number }) {
  const tone =
    stat.pctCorrect < 40
      ? 'text-[var(--color-danger)]'
      : stat.pctCorrect < 70
      ? 'text-[var(--color-warning)]'
      : 'text-[var(--color-success)]';

  return (
    <div className="row items-start">
      <span className="text-xs text-[var(--color-text-dim)] tabular-nums w-5 mt-0.5">
        {idx + 1}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-[var(--color-text)] leading-relaxed line-clamp-2">
          {stat.question.text}
        </p>
        <p className="text-[10px] text-[var(--color-text-dim)] tabular-nums mt-1">
          {stat.correct} / {stat.attempts} answered correctly
        </p>
      </div>
      <div className="w-24 shrink-0">
        <div className="h-1.5 bg-[var(--color-surface-2)] rounded-full overflow-hidden">
          <div
            className={`h-full ${
              stat.pctCorrect < 40
                ? 'bg-[var(--color-danger)]'
                : stat.pctCorrect < 70
                ? 'bg-[var(--color-warning)]'
                : 'bg-[var(--color-success)]'
            }`}
            style={{ width: `${stat.pctCorrect}%` }}
          />
        </div>
      </div>
      <span className={`text-sm font-semibold tabular-nums w-12 text-right ${tone}`}>
        {stat.pctCorrect}%
      </span>
    </div>
  );
}

function AttemptInspector({
  attempt,
  questions,
}: {
  attempt: Attempt;
  questions: Question[];
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-xs">
        <div>
          <p className="text-[var(--color-text-dim)]">Score</p>
          <p className="font-mono font-medium text-[var(--color-text)] tabular-nums mt-0.5">
            {Math.round(attempt.score)}%
          </p>
        </div>
        <div className="w-px h-8 bg-[var(--color-border)]" />
        <div>
          <p className="text-[var(--color-text-dim)]">Status</p>
          <Badge
            variant={attempt.status === 'graded' ? 'success' : 'warning'}
            className="mt-0.5"
          >
            {attempt.status === 'graded' ? 'Graded' : 'Pending'}
          </Badge>
        </div>
        {(attempt.proctor_violations ?? 0) > 0 && (
          <>
            <div className="w-px h-8 bg-[var(--color-border)]" />
            <div>
              <p className="text-[var(--color-text-dim)]">Violations</p>
              <p className="font-mono font-medium text-[var(--color-danger)] tabular-nums mt-0.5">
                {attempt.proctor_violations}
              </p>
            </div>
          </>
        )}
      </div>

      <div className="space-y-2">
        {questions.map((q, idx) => {
          const ans = (attempt.answers as any)?.[q.id];
          const isMcq = q.type === 'multiple-choice';
          const isCorrect = isMcq && ans === q.correct_answer_index;
          let display = ans;
          if (isMcq && typeof ans === 'number') {
            display = q.options?.[ans] ?? `Option ${String.fromCharCode(65 + ans)}`;
          }
          return (
            <div key={q.id} className="surface p-3 space-y-1.5">
              <div className="flex items-start gap-2">
                <span className="font-mono text-xs text-[var(--color-text-dim)] tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <p className="text-sm text-[var(--color-text)] flex-1 leading-relaxed">
                  {q.text}
                </p>
                {isMcq && (
                  <Badge variant={isCorrect ? 'success' : 'danger'}>
                    {isCorrect ? 'Correct' : 'Wrong'}
                  </Badge>
                )}
              </div>
              <div className="ml-7 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]/50 p-2.5">
                <p className="text-[10px] text-[var(--color-text-dim)] uppercase tracking-wide mb-0.5">
                  Answer
                </p>
                <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
                  {display !== undefined && display !== null && display !== ''
                    ? display
                    : '—'}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
