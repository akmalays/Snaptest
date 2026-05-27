import React, { useState, useEffect, useCallback } from 'react';
import { useStore } from '../hooks/useStore';
import { Badge, Button } from '../components/ui';
import { supabase } from '../lib/supabase';
import {
  FileText,
  BarChart3,
  Trophy,
  TrendingDown,
  Users,
  FolderOpen,
  Edit2,
  ArrowUpRight,
  Timer,
  CheckCircle2,
} from 'lucide-react';

interface StudentPerf {
  id: string;
  full_name: string;
  avgScore: number;
  submissions: number;
}

interface DashboardStats {
  totalSubmissions: number;
  avgScore: number;
  activeStudents: number;
  totalDocs: number;
  todaySubmissions: number;
  studentsNeverSubmitted: number;
}

export function AdminDashboard({
  store,
  onNavigate,
}: {
  store: ReturnType<typeof useStore>;
  onNavigate?: (tab: string) => void;
}) {
  const { currentUser, activeTest, setActiveTest } = store;

  const [stats, setStats] = useState<DashboardStats>({
    totalSubmissions: 0,
    avgScore: 0,
    activeStudents: 0,
    totalDocs: 0,
    todaySubmissions: 0,
    studentsNeverSubmitted: 0,
  });
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [topPerformers, setTopPerformers] = useState<StudentPerf[]>([]);
  const [bottomPerformers, setBottomPerformers] = useState<StudentPerf[]>([]);
  const [neverSubmitted, setNeverSubmitted] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeStudentCount, setActiveStudentCount] = useState(0);

  const fetchDashboardData = useCallback(async () => {
    if (!currentUser?.organizationId) return;
    const orgId = currentUser.organizationId;
    setLoading(true);
    try {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      // 1. Attempts in this org
      const { data: attempts } = await supabase
        .from('attempts')
        .select('score, completed_at, student_id, student:profiles(full_name)')
        .eq('organization_id', orgId);

      // 2. Student-role members of this org (role lives in memberships now)
      const { data: studentMembers } = await supabase
        .from('memberships')
        .select('user_id, profile:profiles(id, full_name)')
        .eq('organization_id', orgId)
        .eq('role', 'student');

      const students = (studentMembers || [])
        .map((m: any) => {
          const p = Array.isArray(m.profile) ? m.profile[0] : m.profile;
          return p ? { id: p.id, full_name: p.full_name } : null;
        })
        .filter((s): s is { id: string; full_name: string } => !!s);

      // 3. Quizzes count for this org
      const { count: docsCount } = await supabase
        .from('quizzes')
        .select('*', { count: 'exact', head: true })
        .eq('organization_id', orgId);

      // 4. Recent activity for this org
      const { data: activity } = await supabase
        .from('attempts')
        .select('*, student:profiles(full_name), quiz:quizzes(title)')
        .eq('organization_id', orgId)
        .order('completed_at', { ascending: false });

      if (attempts && students) {
        const total = attempts.length;
        const avg =
          total > 0
            ? Math.round(attempts.reduce((acc, curr) => acc + curr.score, 0) / total)
            : 0;
        const todayCount = attempts.filter(
          (a) => new Date(a.completed_at) >= todayStart,
        ).length;

        const studentIdSet = new Set(students.map((s) => s.id));
        // Only count attempts that actually belong to a student-member.
        // (Defends against admin attempts being counted as student stats.)
        const studentAttempts = attempts.filter(
          (a) => a.student_id && studentIdSet.has(a.student_id),
        );

        const submittedIds = new Set(studentAttempts.map((a) => a.student_id));
        const notSubmitted = students.filter((s) => !submittedIds.has(s.id));

        const byStudent: Record<string, { full_name: string; scores: number[] }> = {};
        studentAttempts.forEach((a: any) => {
          if (!a.student_id) return;
          if (!byStudent[a.student_id]) {
            byStudent[a.student_id] = {
              full_name: a.student?.full_name || 'Unknown',
              scores: [],
            };
          }
          byStudent[a.student_id].scores.push(a.score);
        });

        const performers: StudentPerf[] = Object.entries(byStudent).map(([id, s]) => ({
          id,
          full_name: s.full_name,
          avgScore: Math.round(s.scores.reduce((a, b) => a + b, 0) / s.scores.length),
          submissions: s.scores.length,
        }));

        performers.sort((a, b) => b.avgScore - a.avgScore);

        setStats({
          totalSubmissions: total,
          avgScore: avg,
          activeStudents: submittedIds.size,
          totalDocs: docsCount || 0,
          todaySubmissions: todayCount,
          studentsNeverSubmitted: notSubmitted.length,
        });
        setTopPerformers(performers.slice(0, 5));
        setBottomPerformers([...performers].reverse().slice(0, 5));
        setNeverSubmitted(notSubmitted.slice(0, 5));
        setActiveStudentCount(students.length);
      } else {
        // No data state — clear out previous workspace's snapshot
        setStats({
          totalSubmissions: 0,
          avgScore: 0,
          activeStudents: 0,
          totalDocs: docsCount || 0,
          todaySubmissions: 0,
          studentsNeverSubmitted: 0,
        });
        setTopPerformers([]);
        setBottomPerformers([]);
        setNeverSubmitted([]);
        setActiveStudentCount(students.length);
      }

      // Filter activity to only those involving members of this org
      // (joined student profile may be null if profile not visible under RLS)
      setRecentActivity((activity || []).filter((a: any) => a.student).slice(0, 6));
    } catch (err: any) {
      console.error('Dashboard fetch error:', err.message);
    } finally {
      setLoading(false);
    }
  }, [currentUser?.organizationId]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleDeactivateTest = async () => {
    await setActiveTest(null);
  };

  return (
    <div className="space-y-10 fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-text)] tracking-tight">
            Dashboard
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            Overview of submissions and student activity.
          </p>
        </div>
        <p className="text-xs text-[var(--color-text-dim)]">
          {new Date().toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })}
        </p>
      </div>

      {/* Active test banner */}
      {activeTest ? (
        <div className="surface p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 w-2 h-2 rounded-full bg-[var(--color-success)] animate-pulse" />
            <div>
              <p className="text-xs text-[var(--color-text-dim)] mb-0.5">Active test</p>
              <p className="text-sm font-medium text-[var(--color-text)]">
                {activeTest.title}
              </p>
              <div className="flex items-center gap-3 mt-1.5 text-xs text-[var(--color-text-muted)]">
                <span className="inline-flex items-center gap-1">
                  <Timer className="w-3 h-3" />
                  {Math.round(activeTest.durationSeconds / 60)} min
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  {activeStudentCount} students
                </span>
              </div>
            </div>
          </div>
          <Button variant="danger" size="sm" onClick={handleDeactivateTest}>
            End test
          </Button>
        </div>
      ) : (
        <div className="surface p-4 flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-[var(--color-text-subtle)]" />
          <p className="text-sm text-[var(--color-text-muted)]">No active test</p>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[var(--color-border)] border border-[var(--color-border)] rounded-lg overflow-hidden">
        <Stat
          label="Submissions"
          value={stats.totalSubmissions}
          delta={stats.todaySubmissions > 0 ? `+${stats.todaySubmissions} today` : 'No new today'}
          loading={loading}
        />
        <Stat
          label="Average score"
          value={`${stats.avgScore}%`}
          delta="all-time"
          loading={loading}
        />
        <Stat
          label="Active students"
          value={stats.activeStudents}
          delta={`of ${activeStudentCount}`}
          loading={loading}
        />
        <Stat
          label="Quizzes"
          value={stats.totalDocs}
          delta="in library"
          loading={loading}
        />
      </div>

      {/* Quick actions */}
      <section>
        <h2 className="text-sm font-semibold text-[var(--color-text)] mb-3">Quick actions</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {[
            { label: 'Upload document', icon: FileText, tab: 'library' },
            { label: 'Create test', icon: Edit2, tab: 'custom-test' },
            { label: 'View scores', icon: BarChart3, tab: 'results' },
            { label: 'Manage modules', icon: FolderOpen, tab: 'modules' },
          ].map(({ label, icon: Icon, tab }) => (
            <button
              key={tab}
              onClick={() => onNavigate?.(tab)}
              className="surface-interactive p-4 text-left group"
            >
              <Icon className="w-4 h-4 text-[var(--color-text-muted)] mb-3" />
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-[var(--color-text)]">
                  {label}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[var(--color-text-dim)] group-hover:text-[var(--color-text)] transition-colors" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Two columns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Recent submissions */}
        <section className="lg:col-span-7">
          <div className="section-heading">
            <h2>Recent submissions</h2>
            <span className="text-xs text-[var(--color-text-dim)]">
              {recentActivity.length}
            </span>
          </div>

          {loading ? (
            <div className="space-y-px">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-14 bg-[var(--color-surface-1)] animate-pulse rounded-md mb-px"
                />
              ))}
            </div>
          ) : recentActivity.length === 0 ? (
            <EmptyState message="No submissions yet" />
          ) : (
            <div className="surface flat overflow-hidden">
              {recentActivity.map((item) => (
                <div key={item.id} className="row">
                  <div className="w-7 h-7 rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border)] flex items-center justify-center text-[11px] font-medium text-[var(--color-text-muted)] shrink-0">
                    {(item.student?.full_name || '?').charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[var(--color-text)] truncate">
                      {item.student?.full_name || '—'}
                    </p>
                    <p className="text-xs text-[var(--color-text-muted)] truncate">
                      {item.quiz?.title || '—'}
                    </p>
                  </div>
                  <span className="text-xs text-[var(--color-text-dim)] hidden sm:inline tabular-nums">
                    {new Date(item.completed_at).toLocaleTimeString('en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <ScorePill score={item.score} />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right column */}
        <section className="lg:col-span-5 space-y-8">
          {/* Performance */}
          <div>
            <div className="section-heading">
              <h2>Student performance</h2>
            </div>

            {loading ? (
              <div className="h-40 bg-[var(--color-surface-1)] animate-pulse rounded-md" />
            ) : (
              <div className="surface flat overflow-hidden divide-y divide-[var(--color-border)]">
                <PerformerSection
                  label="Top"
                  icon={Trophy}
                  iconColor="text-[var(--color-success)]"
                  performers={topPerformers}
                  scoreColor="text-[var(--color-success)]"
                />
                <PerformerSection
                  label="Needs attention"
                  icon={TrendingDown}
                  iconColor="text-[var(--color-danger)]"
                  performers={bottomPerformers}
                  scoreColor="text-[var(--color-danger)]"
                />
              </div>
            )}
          </div>

          {/* Never submitted */}
          <div>
            <div className="section-heading">
              <h2>Never submitted</h2>
              {stats.studentsNeverSubmitted > 0 && (
                <Badge variant="warning">{stats.studentsNeverSubmitted}</Badge>
              )}
            </div>

            {loading ? (
              <div className="h-24 bg-[var(--color-surface-1)] animate-pulse rounded-md" />
            ) : neverSubmitted.length === 0 ? (
              <div className="surface p-3 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[var(--color-success)]" />
                <p className="text-sm text-[var(--color-text-muted)]">
                  All students have submitted
                </p>
              </div>
            ) : (
              <div className="surface flat overflow-hidden">
                {neverSubmitted.map((s) => (
                  <div key={s.id} className="row">
                    <div className="w-7 h-7 rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border)] flex items-center justify-center text-[11px] font-medium text-[var(--color-text-muted)] shrink-0">
                      {s.full_name.charAt(0).toUpperCase()}
                    </div>
                    <p className="flex-1 text-sm text-[var(--color-text)]">{s.full_name}</p>
                    <span className="text-xs text-[var(--color-text-dim)]">0 attempts</span>
                  </div>
                ))}
                {stats.studentsNeverSubmitted > 5 && (
                  <div className="px-4 py-2 text-center">
                    <p className="text-xs text-[var(--color-text-dim)]">
                      and {stats.studentsNeverSubmitted - 5} more
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  delta,
  loading,
}: {
  label: string;
  value: string | number;
  delta: string;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <div className="bg-[var(--color-bg)] p-5 space-y-2">
        <div className="h-3 w-20 bg-[var(--color-surface-2)] rounded animate-pulse" />
        <div className="h-8 w-16 bg-[var(--color-surface-2)] rounded animate-pulse" />
        <div className="h-3 w-24 bg-[var(--color-surface-2)] rounded animate-pulse" />
      </div>
    );
  }
  return (
    <div className="bg-[var(--color-bg)] p-5">
      <p className="text-xs text-[var(--color-text-muted)] mb-1.5">{label}</p>
      <p className="text-2xl font-semibold text-[var(--color-text)] tracking-tight tabular-nums leading-none">
        {value}
      </p>
      <p className="text-xs text-[var(--color-text-dim)] mt-1.5">{delta}</p>
    </div>
  );
}

function ScorePill({ score }: { score: number }) {
  const color =
    score >= 80
      ? 'text-[var(--color-success)]'
      : score >= 60
      ? 'text-[var(--color-warning)]'
      : 'text-[var(--color-danger)]';
  return (
    <span className={`text-sm font-semibold tabular-nums ${color}`}>
      {Math.round(score)}%
    </span>
  );
}

function PerformerSection({
  label,
  icon: Icon,
  iconColor,
  performers,
  scoreColor,
}: {
  label: string;
  icon: React.ElementType;
  iconColor: string;
  performers: StudentPerf[];
  scoreColor: string;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 px-4 py-2.5 bg-[var(--color-surface-2)]/40">
        <Icon className={`w-3.5 h-3.5 ${iconColor}`} />
        <p className="text-xs font-medium text-[var(--color-text-muted)]">{label}</p>
      </div>
      {performers.length === 0 ? (
        <p className="text-sm text-[var(--color-text-dim)] px-4 py-3">No data</p>
      ) : (
        performers.map((s, i) => (
          <div key={s.id} className="row">
            <span className="text-xs text-[var(--color-text-dim)] tabular-nums w-4">
              {i + 1}
            </span>
            <p className="flex-1 text-sm text-[var(--color-text)] truncate">{s.full_name}</p>
            <span className="text-xs text-[var(--color-text-dim)] tabular-nums">
              {s.submissions}×
            </span>
            <span className={`text-sm font-semibold tabular-nums ${scoreColor}`}>
              {Math.round(s.avgScore)}%
            </span>
          </div>
        ))
      )}
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="surface p-8 text-center">
      <p className="text-sm text-[var(--color-text-dim)]">{message}</p>
    </div>
  );
}
