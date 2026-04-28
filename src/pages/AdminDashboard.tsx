import React, { useState } from 'react';
import { useStore } from '../hooks/useStore';
import { useToast } from '../hooks/useToast';
import { Modal } from '../components/modal/Modal';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';
import { Button, Input, Label, Textarea } from '../components/ui';
import { 
  FileText, 
  Plus, 
  Users, 
  Clock, 
  Loader2, 
  CheckCircle2, 
  ArrowRight,
  TrendingUp,
  MoreVertical,
  Calendar,
  Zap,
  Beaker,
  History,
  Upload,
  Rocket
} from 'lucide-react';

export function AdminDashboard({ store }: { store: ReturnType<typeof useStore> }) {
  const [loading, setLoading] = useState(false);
  const [isDeployModalOpen, setIsDeployModalOpen] = useState(false);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const { toast } = useToast();

  const handleDeploy = () => {
    setLoading(true);
    // Simulate deployment
    setTimeout(() => {
      setLoading(false);
      setIsDeployModalOpen(false);
      toast({
        type: 'success',
        title: 'Deployment Successful',
        description: 'Advanced Calculus Midterm is now live for all students.'
      });
    }, 1500);
  };

  const stats = [
    { 
      label: 'Total Documents Processed', 
      value: '1,482', 
      change: '+12% vs last month', 
      icon: FileText,
      color: 'text-blue-400'
    },
    { 
      label: 'Active Quizzes', 
      value: '34', 
      change: '+4 Active', 
      icon: Zap,
      color: 'text-purple-400'
    },
    { 
      label: 'Participants Evaluated', 
      value: '8,901', 
      change: '+854 this week', 
      icon: Users,
      color: 'text-emerald-400'
    }
  ];

  const deployments = [
    { 
      name: 'Advanced Calculus Midterm', 
      id: 'QZ-1042', 
      subject: 'Mathematics', 
      status: 'Deploying', 
      rate: 45,
      color: 'bg-blue-500',
      icon: Beaker
    },
    { 
      name: 'Organic Chemistry Basics', 
      id: 'QZ-0988', 
      subject: 'Science', 
      status: 'Active', 
      rate: 92,
      color: 'bg-emerald-500',
      icon: Beaker
    },
    { 
      name: 'European History Essay', 
      id: 'QZ-0851', 
      subject: 'Humanities', 
      status: 'Draft', 
      rate: 0,
      color: 'bg-slate-500',
      icon: History
    }
  ];

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* System Overview Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">System Overview</h1>
          <p className="text-[var(--color-text-secondary)] text-sm">Real-time metrics for AI Quiz deployment and evaluation.</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="btn-secondary px-4 py-2 text-xs flex items-center gap-2">
            <Calendar className="w-4 h-4" />
            Last 30 Days
          </button>
          <button 
            onClick={() => setIsDeployModalOpen(true)}
            className="btn-primary px-4 py-2 text-xs flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            New Deployment
          </button>
        </div>
      </div>

      {/* New Deployment Modal */}
      <Modal 
        isOpen={isDeployModalOpen} 
        onClose={() => setIsDeployModalOpen(false)} 
        title="New Deployment"
        maxWidth="lg"
      >
        <div className="space-y-6">
          <div className="space-y-2">
            <Label>Quiz Title</Label>
            <Input placeholder="e.g., Final Exam - Fall 2024" />
          </div>

          <div className="space-y-2">
            <Label>Assessment Material</Label>
            <div className="border-2 border-dashed border-white/5 rounded-xl p-10 flex flex-col items-center justify-center gap-4 bg-white/[0.01] hover:bg-white/[0.03] hover:border-[var(--color-accent-blue)]/30 transition-all cursor-pointer group">
              <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                <Upload className="w-6 h-6 text-[var(--color-text-dim)] group-hover:text-[var(--color-accent-blue)]" />
              </div>
              <div className="text-center">
                <p className="text-sm font-bold text-white">Click to upload or drag and drop</p>
                <p className="text-xs text-[var(--color-text-dim)] mt-1">PDF, DOCX, or ZIP (Max 50MB)</p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Target Audience</Label>
            <div className="relative">
              <select className="w-full input-field appearance-none cursor-pointer">
                <option>All Enrolled Students</option>
                <option>Advanced Tier Only</option>
                <option>Trial Participants</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-white/5">
            <Button variant="secondary" onClick={() => setIsDeployModalOpen(false)}>Cancel</Button>
            <Button onClick={handleDeploy} disabled={loading} className="min-w-[180px]">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : (
                <>
                  Deploy Assessment
                  <Rocket className="w-4 h-4" />
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirmation Modal Example (can be triggered from anywhere) */}
      <ConfirmationModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={() => toast({ type: 'info', title: 'Action Confirmed', description: 'Your request has been processed.' })}
        title="Submit Answers?"
        description="You are about to submit your final answers for this module. This action cannot be undone."
        confirmText="Confirm Submission"
        cancelText="Return to Quiz"
      />

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="stat-card group cursor-default">
            <div className="flex items-start justify-between mb-4">
              <div className={`p-3 rounded-xl bg-white/5 border border-white/5 group-hover:border-white/10 transition-colors ${stat.color}`}>
                <stat.icon className="w-5 h-5" />
              </div>
              <span className="text-[10px] font-bold bg-white/5 px-2 py-1 rounded-full text-[var(--color-text-secondary)] border border-white/5">
                {stat.change}
              </span>
            </div>
            <div>
              <p className="text-xs font-medium text-[var(--color-text-dim)] uppercase tracking-wider mb-1">{stat.label}</p>
              <h3 className="text-3xl font-bold text-white tracking-tight">{stat.value}</h3>
            </div>
          </div>
        ))}
      </div>

      {/* Live Deployments Table */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Live Deployments</h2>
          <button className="text-[var(--color-accent-blue)] text-xs font-semibold hover:underline flex items-center gap-1 group">
            View All <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>

        <div className="glass-card overflow-hidden border-white/5">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/5 bg-white/[0.01]">
                  <th className="px-6 py-4 text-[10px] font-bold text-[var(--color-text-dim)] uppercase tracking-[0.15em]">Quiz Name</th>
                  <th className="px-6 py-4 text-[10px] font-bold text-[var(--color-text-dim)] uppercase tracking-[0.15em]">Subject</th>
                  <th className="px-6 py-4 text-[10px] font-bold text-[var(--color-text-dim)] uppercase tracking-[0.15em]">Status</th>
                  <th className="px-6 py-4 text-[10px] font-bold text-[var(--color-text-dim)] uppercase tracking-[0.15em]">Completion Rate</th>
                  <th className="px-6 py-4 text-[10px] font-bold text-[var(--color-text-dim)] uppercase tracking-[0.15em] text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {deployments.map((quiz, i) => (
                  <tr key={i} className="group hover:bg-white/[0.02] transition-colors">
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/5 flex items-center justify-center">
                          <quiz.icon className="w-4 h-4 text-[var(--color-text-secondary)]" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-white group-hover:text-[var(--color-accent-blue)] transition-colors">{quiz.name}</p>
                          <p className="text-[10px] text-[var(--color-text-dim)] font-mono mt-0.5">ID: {quiz.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <span className="px-3 py-1 rounded-full bg-white/5 border border-white/5 text-[10px] font-medium text-[var(--color-text-secondary)]">
                        {quiz.subject}
                      </span>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${quiz.status === 'Active' ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : quiz.status === 'Deploying' ? 'bg-blue-500 animate-pulse shadow-[0_0_8px_rgba(59,130,246,0.5)]' : 'bg-slate-500'}`} />
                        <span className="text-xs font-medium text-white">{quiz.status}</span>
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden min-w-[100px]">
                          <div 
                            className={`h-full ${quiz.color} transition-all duration-1000 ease-out`} 
                            style={{ width: `${quiz.rate}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono font-medium text-[var(--color-text-secondary)] min-w-[3ch]">{quiz.rate}%</span>
                      </div>
                    </td>
                    <td className="px-6 py-5 text-right">
                      <button 
                        onClick={() => setIsConfirmModalOpen(true)}
                        className="p-2 text-[var(--color-text-dim)] hover:text-white transition-colors"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* System Health / Tiles Section */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'AI Core', status: 'Operational', color: 'border-emerald-500/30 text-emerald-400 bg-emerald-500/5', id: '01' },
          { label: 'RBAC Net', status: '3 Secure Nodes', color: 'border-blue-500/30 text-blue-400 bg-blue-500/5', id: '02' },
          { label: 'Vault', status: '82% Volume', color: 'border-amber-500/30 text-amber-400 bg-amber-500/5', id: '03' },
          { label: 'Protocols', status: 'v4.2.0 Final', color: 'border-slate-500/30 text-slate-400 bg-slate-500/5', id: '04' }
        ].map((item, i) => (
          <div key={i} className={`p-4 border rounded-xl transition-all hover:-translate-y-1 hover:shadow-lg ${item.color}`}>
            <span className="text-[10px] font-mono opacity-50 block mb-1">{item.id}</span>
            <p className="text-xs font-bold uppercase tracking-tighter mb-0.5">{item.label}</p>
            <p className="text-[10px] opacity-70">{item.status}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
