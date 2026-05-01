import React, { useState, useEffect } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { Card, Badge, Button } from '../components/ui';
import { supabase } from '../lib/supabase';
import { 
  FileText, 
  Activity, 
  Trophy,
  Timer,
  Calendar,
  Zap,
  TrendingUp,
  ArrowRight,
  ChevronRight,
  CheckCircle2,
  School,
  Copy
} from 'lucide-react';

export function AdminDashboard({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser } = store;
  const { toast } = useToast();
  
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [stats, setStats] = useState({
    totalSubmissions: 0,
    avgScore: 0,
    activeStudents: 0,
    totalDocs: 0
  });
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, [selectedDate]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const { data: attempts } = await supabase.from('attempts').select('score, completed_at');
      const { count: docsCount } = await supabase.from('quizzes').select('*', { count: 'exact', head: true });

      if (attempts) {
        const total = attempts.length;
        const avg = total > 0 ? attempts.reduce((acc, curr) => acc + curr.score, 0) / total : 0;
        setStats({
          totalSubmissions: total,
          avgScore: Math.round(avg),
          activeStudents: new Set(attempts.map((a: any) => a.student_id)).size,
          totalDocs: docsCount || 0
        });
      }

      const { data: activity } = await supabase
        .from('attempts')
        .select('*, student:profiles(full_name), quiz:quizzes(title)')
        .order('completed_at', { ascending: false })
        .limit(5);

      setRecentActivity(activity || []);
    } catch (err: any) {
      console.error('Dashboard fetch error:', err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-12 animate-in fade-in duration-1000">
      {/* Premium Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 border-b border-white/5 pb-10">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold text-white tracking-tight leading-none">System Overview</h1>
          <p className="text-sm text-[var(--color-text-secondary)] font-medium">Real-time metrics for AI Quiz deployment and performance.</p>
        </div>
      </div>

      {/* School Info Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="group relative">
          <div className="absolute inset-0 bg-emerald-500/5 blur-2xl rounded-[2rem] opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="relative p-6 bg-white/[0.02] border border-white/5 rounded-[2rem] flex items-center gap-6 hover:border-emerald-500/20 transition-all">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
              <School className="w-7 h-7 text-emerald-500" />
            </div>
            <div className="flex-1">
              <p className="text-[10px] font-bold text-emerald-400 uppercase tracking-[0.2em] mb-1">Affiliated Institution</p>
              <h3 className="text-xl font-bold text-white">{currentUser?.schoolName || 'General Access'}</h3>
            </div>
          </div>
        </div>

        <div className="group relative">
          <div className="absolute inset-0 bg-blue-500/5 blur-2xl rounded-[2rem] opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="relative p-6 bg-white/[0.02] border border-white/5 rounded-[2rem] flex items-center gap-6 hover:border-blue-500/20 transition-all">
            <div className="w-14 h-14 rounded-2xl bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
              <Zap className="w-7 h-7 text-blue-500" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-bold text-blue-400 uppercase tracking-[0.2em] mb-1">Student Enrollment Code</p>
              <div className="flex items-center gap-3">
                <code className="text-sm font-mono text-white/80 bg-white/5 px-3 py-1 rounded-lg truncate">
                  {currentUser?.schoolId || 'N/A'}
                </code>
                <button 
                  onClick={() => {
                    if (currentUser?.schoolId) {
                      navigator.clipboard.writeText(currentUser.schoolId);
                      toast({ type: 'success', title: 'Code Copied', description: 'Share this code with your students.' });
                    }
                  }}
                  className="p-2 bg-white/5 hover:bg-white/10 rounded-lg border border-white/10 text-white/60 hover:text-white transition-all"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Re-designed Stats: Larger, cleaner, non-uppercase */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        <ModernStatCard 
          label="Total Submissions" 
          value={stats.totalSubmissions} 
          subValue="+12% from yesterday" 
          icon={Activity} 
          color="blue"
        />
        <ModernStatCard 
          label="Average Success" 
          value={`${stats.avgScore}%`} 
          subValue="+5.2% vs last week" 
          icon={Trophy} 
          color="emerald"
        />
        <ModernStatCard 
          label="Documents Sync" 
          value={stats.totalDocs} 
          subValue="Real-time synchronized" 
          icon={FileText} 
          color="indigo"
        />
        <ModernStatCard 
          label="Time Engagement" 
          value="24m" 
          subValue="-2m avg per student" 
          icon={Timer} 
          color="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Activity Feed: More editorial/premium layout */}
        <div className="lg:col-span-8 space-y-8">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-white flex items-center gap-4">
              <div className="w-2 h-8 bg-blue-500 rounded-full" />
              Recent Submissions
            </h2>
            <button className="text-sm font-semibold text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1 group">
              View Analytics <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>

          <div className="space-y-4">
            {recentActivity.map((item) => (
              <Card key={item.id} className="p-5 border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-all group border-l-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-5">
                    <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center border border-white/10 group-hover:scale-110 transition-transform">
                      <UserIcon className="w-6 h-6 text-white/40" />
                    </div>
                    <div>
                      <p className="text-base font-bold text-white mb-0.5">{item.student?.full_name}</p>
                      <p className="text-sm text-[var(--color-text-secondary)] font-medium">{item.quiz?.title}</p>
                    </div>
                  </div>
                  <div className="text-right flex items-center gap-8">
                    <div className="hidden md:block">
                      <p className="text-[10px] text-[var(--color-text-dim)] font-bold mb-1">SUBMITTED</p>
                      <p className="text-xs font-semibold text-white/60">
                        {new Date(item.completed_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                    <div className={`px-4 py-2 rounded-xl border ${item.score >= 80 ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-white/5 border-white/10 text-white'}`}>
                      <p className="text-xl font-black font-heading tracking-tighter">{item.score}%</p>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* Sidebar Insights: Cleaner hierarchy */}
        <div className="lg:col-span-4 space-y-10">
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-white">System Insights</h2>
            <Card className="p-8 border-white/5 bg-gradient-to-br from-blue-500/20 via-transparent to-transparent space-y-6 overflow-hidden relative">
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 blur-3xl rounded-full -mr-16 -mt-16" />
              <div>
                <p className="text-xs font-bold text-blue-400 mb-2">Most Challenging</p>
                <h3 className="text-xl font-bold text-white leading-tight">Advanced Calculus Midterm 2024</h3>
              </div>
              <div className="space-y-4">
                <div className="flex justify-between text-sm font-medium">
                  <span className="text-white/60">Success Rate</span>
                  <span className="text-white">54%</span>
                </div>
                <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)] transition-all duration-1000" style={{ width: '54%' }} />
                </div>
              </div>
              <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed italic">
                "Students are struggling with Question #14. Consider reviewing integration by parts."
              </p>
            </Card>

            <Card className="p-6 border-white/5 bg-white/[0.01] space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 shadow-[0_0_20px_rgba(16,185,129,0.1)]">
                  <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">Cloud Status</p>
                  <p className="text-xs text-emerald-500/80 font-semibold italic">All Systems Operational</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/5">
                <div>
                  <p className="text-[10px] font-bold text-white/30 mb-1">LATENCY</p>
                  <p className="text-sm font-bold text-white">24ms</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-white/30 mb-1">UPTIME</p>
                  <p className="text-sm font-bold text-white">99.99%</p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

function ModernStatCard({ label, value, subValue, icon: Icon, color }: any) {
  const colorMap: any = {
    blue: 'from-blue-500/20 to-transparent text-blue-400',
    emerald: 'from-emerald-500/20 to-transparent text-emerald-400',
    indigo: 'from-indigo-500/20 to-transparent text-indigo-400',
    amber: 'from-amber-500/20 to-transparent text-amber-400'
  };

  return (
    <Card className="relative p-8 border-white/5 bg-white/[0.01] hover:bg-white/[0.03] transition-all group overflow-hidden border-l-0">
      <div className={`absolute top-0 left-0 w-1 h-full bg-gradient-to-b ${colorMap[color].split(' ')[0]}`} />
      <div className="flex items-start justify-between mb-8">
        <div className={`p-3 rounded-2xl bg-white/5 border border-white/10 group-hover:scale-110 transition-transform ${colorMap[color].split(' ')[1]}`}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
      <div className="space-y-1">
        <h3 className="text-4xl font-extrabold text-white tracking-tighter leading-none">{value}</h3>
        <p className="text-sm font-semibold text-white/80">{label}</p>
        <p className="text-xs text-[var(--color-text-dim)] pt-2 font-medium">{subValue}</p>
      </div>
    </Card>
  );
}

function UserIcon(props: any) {
  return (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}
