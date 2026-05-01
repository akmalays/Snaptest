import React, { useState } from 'react';
import { useStore } from '../hooks/useStore';
import { AdminDashboard } from './AdminDashboard';
import { UserDashboard } from './UserDashboard';
import { FileManager } from './FileManager';
import { StudentTest } from './StudentTest';
import { SettingsPage } from './SettingsPage';
import { ScoresPage } from './ScoresPage';
import { 
  LayoutGrid, 
  Files, 
  BarChart3, 
  Key, 
  Settings, 
  LogOut,
  Bell,
  Search,
  ChevronRight,
  ClipboardCheck,
  Settings2,
  Play,
  Zap
} from 'lucide-react';
import { CustomTestBuilder } from './CustomTestBuilder';
import { ModulesPage } from './ModulesPage';
import { BookOpen } from 'lucide-react';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';

export function Dashboard({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser, logout } = store;
  if (!currentUser) return null;

  const [activeTab, setActiveTab] = useState(currentUser.role === 'admin' ? 'dashboard' : 'test');
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const NavItem = ({ id, label, icon: Icon }: { id: string, label: string, icon: any }) => {
    const isActive = activeTab === id;
    return (
      <button 
        onClick={() => setActiveTab(id)}
        className={`nav-item w-full ${isActive ? 'nav-item-active' : ''}`}
      >
        <Icon className={`w-5 h-5 ${isActive ? 'text-[var(--color-accent-blue)]' : ''}`} />
        <span className="font-medium">{label}</span>
        {isActive && <ChevronRight className="w-4 h-4 ml-auto text-[var(--color-accent-blue)]/50" />}
      </button>
    );
  };
  const menuItems = currentUser.role === 'admin' 
    ? [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
        { id: 'library', label: 'File Manager', icon: Files },
        { id: 'custom-test', label: 'Custom Test', icon: Settings2 },
        { id: 'modules', label: 'Modules', icon: BookOpen },
        { id: 'test', label: 'Start Test', icon: Play },
        { id: 'results', label: 'Scores', icon: BarChart3 },
        { id: 'settings', label: 'Settings', icon: Settings },
      ]
    : [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
        { id: 'test', label: 'Start Test', icon: Play },
        { id: 'modules', label: 'Modules', icon: BookOpen },
        { id: 'settings', label: 'Settings', icon: Settings },
      ];

  return (
    <div className="min-h-screen bg-[var(--color-bg-deep)] flex font-sans text-[var(--color-text-primary)]">
      {/* Sidebar */}
      <aside className="w-64 border-r border-[var(--color-border)] flex flex-col fixed inset-y-0 z-50 bg-[var(--color-bg-deep)]">
        <div className="p-6">
          <div className="flex items-center gap-3 px-2 mb-10">
            <div className="w-10 h-10 bg-[var(--color-accent-blue)] rounded-2xl flex items-center justify-center shadow-lg shadow-[var(--color-accent-blue)]/20">
              <Zap className="w-6 h-6 text-white fill-current" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-white leading-none font-heading tracking-tight">Snaptest</h1>
              <p className="text-[8px] tracking-[0.2em] text-[var(--color-text-dim)] font-black mt-1">System Oversight</p>
            </div>
          </div>

          <nav className="space-y-1.5">
            {menuItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full nav-item font-medium text-sm ${activeTab === item.id ? 'nav-item-active' : ''}`}
              >
                <item.icon className={`w-5 h-5 transition-transform duration-300 ${activeTab === item.id ? 'scale-110' : 'group-hover:scale-110'}`} />
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-[var(--color-border)] mt-auto">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/5">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-slate-700 to-slate-800 flex items-center justify-center text-xs font-bold text-white border border-white/10">
              {currentUser.name.charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white truncate">{currentUser.name}</p>
              <p className="text-[10px] text-[var(--color-text-dim)] truncate">{currentUser.email || 'No email set'}</p>
            </div>
            <div className="relative group/tooltip">
              <button 
                onClick={() => setIsLogoutModalOpen(true)}
                className="p-2 text-[var(--color-text-dim)] hover:text-red-400 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
              <div className="absolute bottom-full right-0 mb-2 px-2 py-1 bg-slate-800 text-[10px] text-white rounded opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity whitespace-nowrap border border-white/10 shadow-xl z-50">
                Logout Session
              </div>
            </div>
          </div>
        </div>
      </aside>

      <ConfirmationModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        onConfirm={logout}
        title="Sign Out"
        description="Are you sure you want to end your current session? You will need to login again to access your dashboard."
        confirmText="Logout"
        cancelText="Stay Logged In"
        type="danger"
      />

      {/* Main Content */}
      <main className="flex-1 ml-64 flex flex-col min-h-screen">
        {/* Header */}
        <header className="h-16 border-b border-[var(--color-border)] flex items-center justify-between px-8 sticky top-0 bg-[var(--color-bg-deep)]/80 backdrop-blur-md z-40">
          <div className="relative w-96 group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-dim)] group-focus-within:text-[var(--color-accent-blue)] transition-colors" />
            <input 
              type="text" 
              placeholder="Search evaluations, documents, or students..." 
              className="w-full bg-white/5 border border-transparent focus:border-[var(--color-accent-blue)]/30 focus:bg-white/[0.07] rounded-full py-1.5 pl-10 pr-4 text-sm transition-all outline-none"
            />
          </div>

          <div className="flex items-center gap-4">
            <button className="p-2 text-[var(--color-text-dim)] hover:text-white transition-colors relative">
              <Bell className="w-5 h-5" />
              <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-[var(--color-bg-deep)]" />
            </button>
            <div className="h-6 w-[1px] bg-[var(--color-border)] mx-2" />
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-secondary)] bg-white/5 px-3 py-1.5 rounded-full border border-white/5">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              System Online
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 p-8 space-y-8 max-w-7xl">
          {activeTab === 'dashboard' ? (
            currentUser.role === 'admin' ? (
              <AdminDashboard store={store} />
            ) : (
              <UserDashboard store={store} />
            )
          ) : activeTab === 'library' ? (
            <FileManager store={store} />
          ) : activeTab === 'custom-test' ? (
            <CustomTestBuilder store={store} />
          ) : activeTab === 'results' ? (
            <ScoresPage store={store} />
          ) : activeTab === 'modules' ? (
            <ModulesPage store={store} />
          ) : activeTab === 'test' ? (
            <StudentTest store={store} />
          ) : activeTab === 'settings' ? (
            <SettingsPage store={store} />
          ) : (
            <div className="h-full flex flex-col items-center justify-center py-20 text-center">
              <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center mb-6">
                <BarChart3 className="w-8 h-8 text-[var(--color-text-dim)]" />
              </div>
              <h2 className="text-xl font-bold text-white mb-2">Module Under Construction</h2>
              <p className="text-[var(--color-text-secondary)] max-w-md">
                We're currently refining this section to provide a more robust experience. Check back soon for updates.
              </p>
              <button 
                onClick={() => setActiveTab('dashboard')} 
                className="btn-secondary mt-8"
              >
                Return to Dashboard
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
