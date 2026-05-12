import React, { useState, useEffect, useCallback } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { Card, Badge, Button } from '../components/ui';
import { supabase } from '../lib/supabase';
import {
  FileText,
  BarChart3,
  Trophy,
  Hourglass,
  Zap,
  TrendingUp,
  TrendingDown,
  MonitorPlay,
  ChevronRight,
  CheckCircle2,
  Building2,
  Users,
  FolderOpen,
  Edit2,
  ArrowRight,
  Loader2,
  UserCircle2,
  Timer,
  AlertCircle,
  XCircle
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────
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

// ─── Component ─────────────────────────────────────────────
export function AdminDashboard({ store, onNavigate }: { store: ReturnType<typeof useStore>, onNavigate?: (tab: string) => void }) {
  const { currentUser, activeTest, setActiveTest, quizzes } = store;
  const { toast } = useToast();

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
    if (!currentUser?.schoolId) return;
    setLoading(true);
    try {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      // Fetch all attempts for this school (RLS handles isolation)
      const { data: attempts } = await supabase
        .from('attempts')
        .select('score, completed_at, student_id, student:profiles(full_name, role)');

      // Fetch all students in this school
      const { data: students } = await supabase
        .from('profiles')
        .select('id, full_name')
        .eq('role', 'student');

      // Fetch quiz count
      const { count: docsCount } = await supabase
        .from('quizzes')
        .select('*', { count: 'exact', head: true });

      // Fetch recent activity (last 6)
      const { data: activity } = await supabase
        .from('attempts')
        .select('*, student:profiles(full_name, role), quiz:quizzes(title)')
        .order('completed_at', { ascending: false });

      if (attempts && students) {
        const total = attempts.length;
        const avg = total > 0
          ? Math.round(attempts.reduce((acc, curr) => acc + curr.score, 0) / total)
          : 0;
        const todayCount = attempts.filter(a =>
          new Date(a.completed_at) >= todayStart
        ).length;

        // Who has submitted
        const submittedIds = new Set(attempts.map(a => a.student_id));
        const notSubmitted = students.filter(s => !submittedIds.has(s.id));

        // Performers: group attempts by student
        const byStudent: Record<string, { full_name: string; scores: number[] }> = {};
        attempts.forEach((a: any) => {
          if (!a.student_id || a.student?.role === 'admin') return;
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
        setTopPerformers(performers.slice(0, 3));
        setBottomPerformers([...performers].reverse().slice(0, 3));
        setNeverSubmitted(notSubmitted.slice(0, 5));
        setActiveStudentCount(students.length);
      }

      setRecentActivity((activity || [])
        .filter((a: any) => a.student?.role !== 'admin')
        .slice(0, 6)
      );
    } catch (err: any) {
      console.error('Dashboard fetch error:', err.message);
    } finally {
      setLoading(false);
    }
  }, [currentUser?.schoolId]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleDeactivateTest = async () => {
    await setActiveTest(null);
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-700">

      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 border-b border-white/5 pb-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold text-white tracking-tight leading-none">System Oversight</h1>
          <p className="text-sm text-[var(--color-text-secondary)] font-medium">
            Real-time metrics for Student Assessment.
          </p>
        </div>
        <div className="flex items-center gap-4 bg-white/[0.02] border border-white/5 p-4 rounded-2xl">
          <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-blue)]/10 flex items-center justify-center border border-[var(--color-accent-blue)]/20">
            <Building2 className="w-5 h-5 text-[var(--color-accent-blue)]" />
          </div>
          <div className="text-right">
            <p className="text-sm font-bold text-white leading-tight">{currentUser?.schoolName || 'Default School'}</p>
            <p className="text-[10px] font-bold text-[var(--color-text-dim)] uppercase tracking-widest">{currentUser?.role || 'Teacher'}</p>
          </div>
        </div>
      </div>

      {/* ── Active Test Status Banner ── */}
      {activeTest ? (
        <div className="relative overflow-hidden rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-6">
          <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/10 via-transparent to-transparent" />
          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center animate-pulse">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
              </div>
              <div>
                <p className="text-[10px] font-black text-emerald-400 uppercase tracking-[0.2em] mb-0.5">Test in Progress</p>
                <h3 className="text-lg font-bold text-white">{activeTest.title}</h3>
                <div className="flex items-center gap-4 mt-1">
                  <span className="text-xs text-emerald-400/80 flex items-center gap-1.5 font-semibold">
                    <Timer className="w-3.5 h-3.5" /> {activeTest.durationSeconds / 60} minutes
                  </span>
                  <span className="text-xs text-white/40 flex items-center gap-1.5 font-semibold">
                    <Users className="w-3.5 h-3.5" /> {activeStudentCount} students registered
                  </span>
                </div>
              </div>
            </div>
            <Button variant="secondary" onClick={handleDeactivateTest} className="border-red-500/30 text-red-400 hover:bg-red-500/10 shrink-0">
              <XCircle className="w-4 h-4 mr-2" />
              Deactivate Test
            </Button>
          </div>
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-2xl border border-white/5 bg-white/[0.02] p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                <MonitorPlay className="w-6 h-6 text-white/30" />
              </div>
              <div>
                <p className="text-md font-black text-white">Test Status</p>
                <p className="text-md text-white/50">No active tests at the moment</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Quick Actions ── */}
      <div className="space-y-5">
        <h2 className="text-lg font-bold text-white flex items-center gap-3">
          <div className="w-1.5 h-6 bg-[var(--color-accent-blue)] rounded-full" />
          Quick Actions
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Upload Document', icon: FileText, color: 'blue', tab: 'library' },
            { label: 'Create Custom Test', icon: Edit2, color: 'indigo', tab: 'custom-test' },
            { label: 'View Scores', icon: BarChart3, color: 'emerald', tab: 'results' },
            { label: 'Manage Modules', icon: FolderOpen, color: 'amber', tab: 'modules' },
          ].map(({ label, icon: Icon, color, tab }) => (
            <button
              key={tab}
              onClick={() => onNavigate?.(tab)}
              className={`group flex flex-col justify-between p-4 sm:p-6 rounded-3xl border bg-white/[0.02] hover:bg-white/[0.05] transition-all text-left h-32 sm:h-36 relative overflow-hidden
                ${color === 'blue' ? 'border-[var(--color-accent-blue)]/20 hover:border-[var(--color-accent-blue)]/40' : ''}
                ${color === 'indigo' ? 'border-indigo-500/20 hover:border-indigo-500/40' : ''}
                ${color === 'emerald' ? 'border-emerald-500/20 hover:border-emerald-500/40' : ''}
                ${color === 'amber' ? 'border-amber-500/20 hover:border-amber-500/40' : ''}
              `}
            >
              <div className={`absolute -right-6 -top-6 w-24 h-24 rounded-full opacity-20 blur-2xl transition-all group-hover:scale-150
                ${color === 'blue' ? 'bg-[var(--color-accent-blue)]' : ''}
                ${color === 'indigo' ? 'bg-indigo-500' : ''}
                ${color === 'emerald' ? 'bg-emerald-500' : ''}
                ${color === 'amber' ? 'bg-amber-500' : ''}
              `} />
              <div className={`shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center border transition-all z-10
                ${color === 'blue' ? 'bg-[var(--color-accent-blue)]/10 text-[var(--color-accent-blue)] border-[var(--color-accent-blue)]/20 group-hover:bg-[var(--color-accent-blue)]/20' : ''}
                ${color === 'indigo' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20 group-hover:bg-indigo-500/20' : ''}
                ${color === 'emerald' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 group-hover:bg-emerald-500/20' : ''}
                ${color === 'amber' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20 group-hover:bg-amber-500/20' : ''}
              `}>
                <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="flex items-end justify-between w-full mt-2 sm:mt-4 z-10">
                <span className="text-sm sm:text-base font-bold text-white group-hover:text-white transition-colors pr-2 leading-tight">{label}</span>
                <div className="w-6 h-6 sm:w-8 sm:h-8 shrink-0 rounded-full flex items-center justify-center bg-white/10 opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0">
                  <ArrowRight className="w-4 h-4 text-white" />
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        <StatCard label="Total Submissions" value={stats.totalSubmissions} sub={`${stats.todaySubmissions} today`} icon={TrendingUp} color="blue" loading={loading} />
        <StatCard label="Average Score" value={`${Math.round(stats.avgScore)}%`} sub="all tests" icon={Trophy} color="emerald" loading={loading} />
        <StatCard label="Total Quizzes" value={stats.totalDocs} sub="available in library" icon={FileText} color="indigo" loading={loading} />
        <StatCard label="Active Students" value={stats.activeStudents} sub={`of ${activeStudentCount} registered`} icon={Users} color="amber" loading={loading} />
      </div>

      {/* ── Main Content Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

        {/* Recent Submissions */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white flex items-center gap-3">
              <div className="w-1.5 h-6 bg-[var(--color-accent-blue)] rounded-full" />
              Recent Submissions
            </h2>
            <Badge>{recentActivity.length}</Badge>
          </div>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => <div key={i} className="h-20 rounded-2xl bg-white/[0.02] animate-pulse" />)}
            </div>
          ) : recentActivity.length === 0 ? (
            <div className="py-16 text-center border border-dashed border-white/5 rounded-2xl">
              <p className="text-white/30 font-bold text-sm">No submissions yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentActivity.map((item) => (
                <Card key={item.id} className="p-4 border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-all group">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <UserCircle2 className="w-5 h-5 text-white/40" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-white truncate">{item.student?.full_name || '—'}</p>
                        <p className="text-[10px] sm:text-xs text-[var(--color-text-secondary)] truncate">{item.quiz?.title || '—'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <p className="text-[10px] text-white/30 font-semibold hidden md:block">
                        {new Date(item.completed_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                      <div className={`px-3 py-1.5 rounded-lg border font-black text-sm
                        ${item.score >= 80 ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                          : item.score >= 60 ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                          : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
                        {Math.round(item.score)}%
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Right Column */}
        <div className="lg:col-span-5 space-y-6">

          {/* Top & Bottom Performers */}
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-3">
              <div className="w-1.5 h-6 bg-emerald-500 rounded-full" />
              Student Performance
            </h2>

            {loading ? (
              <div className="h-48 rounded-2xl bg-white/[0.02] animate-pulse" />
            ) : (
              <Card className="p-0 border-white/5 overflow-hidden divide-y divide-white/5">
                {/* Top 3 */}
                <div className="p-5 bg-emerald-500/5">
                  <div className="flex items-center gap-2 mb-4">
                    <Trophy className="w-4 h-4 text-emerald-400" />
                    <p className="text-[12px] text-emerald-400 font-black ">Top Performers</p>
                  </div>
                  {topPerformers.length === 0 ? (
                    <p className="text-sm font-semibold text-white/30">No data available</p>
                  ) : topPerformers.map((s, i) => (
                    <div key={s.id} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0 last:pb-0">
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-black text-white/20 w-4">{i + 1}</span>
                        <p className="text-sm font-bold text-white/90">{s.full_name}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[10px] font-bold text-white/30">{s.submissions}x</span>
                        <span className="text-sm font-black text-emerald-400">{Math.round(s.avgScore)}%</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Bottom 3 */}
                <div className="p-5 bg-red-500/5 border-t border-red-500/10">
                  <div className="flex items-center gap-2 mb-4">
                    <TrendingDown className="w-4 h-4 text-red-400" />
                    <p className="text-[12px] font-black text-red-400 ">Needs Attention</p>
                  </div>
                  {bottomPerformers.length === 0 ? (
                    <p className="text-sm font-semibold text-white/30">No data available</p>
                  ) : bottomPerformers.map((s, i) => (
                    <div key={s.id} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0 last:pb-0">
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-black text-white/20 w-4">{i + 1}</span>
                        <p className="text-sm font-bold text-white/90">{s.full_name}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[10px] font-bold text-white/30">{s.submissions}x</span>
                        <span className="text-sm font-black text-red-400">{Math.round(s.avgScore)}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>

          {/* Never Submitted */}
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-3">
              <div className="w-1.5 h-6 bg-amber-500 rounded-full" />
              Never Submitted
              {stats.studentsNeverSubmitted > 0 && (
                <Badge>{stats.studentsNeverSubmitted}</Badge>
              )}
            </h2>
            {loading ? (
              <div className="h-32 rounded-2xl bg-white/[0.02] animate-pulse" />
            ) : neverSubmitted.length === 0 ? (
              <Card className="p-5 border-emerald-500/20 bg-emerald-500/5 flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <p className="text-sm font-semibold text-emerald-400">All students have submitted!</p>
              </Card>
            ) : (
              <Card className="p-0 border-white/5 overflow-hidden divide-y divide-white/5">
                {neverSubmitted.map((s) => (
                  <div key={s.id} className="flex items-center gap-3 p-3.5">
                    <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                      <AlertCircle className="w-4 h-4 text-amber-400" />
                    </div>
                    <p className="text-sm font-semibold text-white/80">{s.full_name}</p>
                    <span className="ml-auto text-[10px] font-bold text-amber-500/60 uppercase tracking-wider">0 submission</span>
                  </div>
                ))}
                {stats.studentsNeverSubmitted > 5 && (
                  <div className="p-3 text-center">
                    <p className="text-xs text-white/30">+{stats.studentsNeverSubmitted - 5} other students</p>
                  </div>
                )}
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Stat Card Sub-component ───────────────────────────────
function StatCard({ label, value, sub, icon: Icon, color, loading }: any) {
  const colors: any = {
    blue: 'text-[var(--color-accent-blue)] bg-[var(--color-accent-blue)]/10 border-[var(--color-accent-blue)]/20',
    emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    indigo: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    amber: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  };

  return (
    <Card className="p-5 border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-all">
      {loading ? (
        <div className="space-y-3 animate-pulse">
          <div className="w-10 h-10 rounded-xl bg-white/5" />
          <div className="h-8 w-16 bg-white/5 rounded-lg" />
          <div className="h-3 w-24 bg-white/5 rounded" />
        </div>
      ) : (
        <>
          <div className={`w-10 h-10 rounded-xl border flex items-center justify-center mb-4 ${colors[color]}`}>
            <Icon className="w-5 h-5" />
          </div>
          <p className="text-3xl font-extrabold text-white tracking-tight leading-none mb-1">{value}</p>
          <p className="text-xs font-semibold text-white/70">{label}</p>
          <p className="text-[10px] text-[var(--color-text-dim)] mt-1">{sub}</p>
        </>
      )}
    </Card>
  );
}
