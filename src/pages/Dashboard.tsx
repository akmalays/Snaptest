import React, { useState } from 'react';
import { useStore } from '../hooks/useStore';
import { AdminDashboard } from './AdminDashboard';
import { UserDashboard } from './UserDashboard';
import { FileManager } from './FileManager';
import { StudentTest } from './StudentTest';
import { SettingsPage } from './SettingsPage';
import { ScoresPage } from './ScoresPage';
import { 
  LayoutDashboard,
  FolderOpen,
  BarChart3,
  Key,
  Settings,
  LogOut,
  Search,
  ChevronRight,
  ClipboardList,
  Presentation,
  PlayCircle,
  Zap,
  Library,
  Building2,
  Menu,
  X,
  BellRing
} from 'lucide-react';
import { CustomTestBuilder } from './CustomTestBuilder';
import { ModulesPage } from './ModulesPage';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';
import { NotificationBell, NotificationPanel } from '../components/notification/NotificationPanel';
import { useNotifications } from '../hooks/useNotifications';
import { PushNotificationToggle } from '../components/PushNotificationToggle';
import { PushAdmin } from './PushAdmin';

export function Dashboard({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser, logout } = store;
  if (!currentUser) return null;

  const [activeTab, setActiveTab] = useState(currentUser.role === 'admin' ? 'dashboard' : 'test');
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);

  const { notifications, unreadCount, markAllAsRead, markAsRead } = useNotifications(currentUser.id);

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
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'library', label: 'File Manager', icon: FolderOpen },
        { id: 'custom-test', label: 'Custom Test', icon: Presentation },
        { id: 'modules', label: 'Modules', icon: Library },
        { id: 'test', label: 'Start Test', icon: PlayCircle },
        { id: 'results', label: 'Scores', icon: BarChart3 },
        { id: 'push-admin', label: 'Broadcast', icon: BellRing },
        { id: 'settings', label: 'Settings', icon: Settings },
      ]
    : [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'test', label: 'Start Test', icon: PlayCircle },
        { id: 'modules', label: 'Modules', icon: Library },
        { id: 'settings', label: 'Settings', icon: Settings },
      ];

  const mobileMenu = currentUser.role === 'admin'
    ? [
        { id: 'dashboard', label: 'Dash', icon: LayoutDashboard },
        { id: 'library', label: 'Files', icon: FolderOpen },
        { id: 'push-admin', label: 'Broadcast', icon: BellRing },
        { id: 'settings', label: 'Settings', icon: Settings },
      ]
    : [
        { id: 'dashboard', label: 'Dash', icon: LayoutDashboard },
        { id: 'test', label: 'Test', icon: PlayCircle },
        { id: 'modules', label: 'Modules', icon: Library },
        { id: 'settings', label: 'Settings', icon: Settings },
      ];

  return (
    <div className="min-h-screen bg-[var(--color-bg-deep)] flex font-sans text-[var(--color-text-primary)]">
      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`w-64 border-r border-[var(--color-border)] flex flex-col fixed inset-y-0 z-50 bg-[var(--color-bg-deep)] transition-transform duration-300 md:translate-x-0 ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-6">
          <div className="flex items-center justify-between px-2 mb-10">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-[var(--color-accent-blue)] rounded-[1rem] flex items-center justify-center shadow-xl shadow-[var(--color-accent-blue)]/30">
                <Zap className="w-6 h-6 text-white fill-current" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-white leading-none font-heading tracking-tight">Snaptest</h1>
                <p className="text-[8px] tracking-[0.2em] text-[var(--color-text-dim)] font-black mt-1">System Oversight</p>
              </div>
            </div>
            <button className="md:hidden p-2 text-[var(--color-text-dim)] hover:text-white" onClick={() => setIsMobileMenuOpen(false)}>
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="space-y-1.5 hidden md:block">
            {menuItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setIsMobileMenuOpen(false);
                }}
                className={`w-full nav-item font-medium text-sm ${activeTab === item.id ? 'nav-item-active' : ''}`}
              >
                <item.icon className={`w-5 h-5 transition-transform duration-300 ${activeTab === item.id ? 'scale-110' : 'group-hover:scale-110'}`} />
                {item.label}
              </button>
            ))}
          </nav>
          
          <div className="md:hidden space-y-1.5 mt-4">
             <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest px-4 mb-2">All Modules</p>
             {menuItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setIsMobileMenuOpen(false);
                }}
                className={`w-full nav-item font-medium text-sm ${activeTab === item.id ? 'nav-item-active' : ''}`}
              >
                <item.icon className={`w-5 h-5 transition-transform duration-300 ${activeTab === item.id ? 'scale-110' : 'group-hover:scale-110'}`} />
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 border-t border-[var(--color-border)] mt-auto hidden md:block">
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
      <main className="flex-1 md:ml-64 flex flex-col min-h-screen w-full relative">
        {/* Header */}
        <header className="h-16 border-b border-[var(--color-border)] flex items-center justify-between px-4 md:px-8 sticky top-0 bg-[var(--color-bg-deep)]/80 backdrop-blur-md z-40">
          <div className="flex items-center gap-3">
            <button 
              className="md:hidden p-2 -ml-2 text-[var(--color-text-dim)] hover:text-white transition-colors" 
              onClick={() => setIsMobileMenuOpen(true)}
            >
              <Menu className="w-6 h-6" />
            </button>
            <div className="md:hidden flex items-center gap-2">
              <div className="w-8 h-8 bg-[var(--color-accent-blue)] rounded-lg flex items-center justify-center shadow-md shadow-[var(--color-accent-blue)]/30">
                <Zap className="w-4 h-4 text-white fill-current" />
              </div>
              <h1 className="text-lg font-extrabold text-white leading-none font-heading tracking-tight">Snaptest</h1>
            </div>
            <div className="hidden md:block relative w-96 group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-dim)] group-focus-within:text-[var(--color-accent-blue)] transition-colors" />
              <input 
                type="text" 
                placeholder="Search evaluations, documents, or students..." 
                className="w-full bg-white/5 border border-transparent focus:border-[var(--color-accent-blue)]/30 focus:bg-white/[0.07] rounded-full py-1.5 pl-10 pr-4 text-sm transition-all outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <PushNotificationToggle userId={currentUser.id} />
            <div className="relative">
              <NotificationBell
                unreadCount={unreadCount}
                onClick={() => setIsNotifOpen((v) => !v)}
                isOpen={isNotifOpen}
              />
              <NotificationPanel
                notifications={notifications}
                unreadCount={unreadCount}
                isOpen={isNotifOpen}
                onClose={() => setIsNotifOpen(false)}
                onMarkAllRead={markAllAsRead}
                onMarkRead={markAsRead}
              />
            </div>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 p-4 md:p-8 space-y-8 max-w-7xl pb-24 md:pb-8 w-full mx-auto">
          {activeTab === 'dashboard' ? (
            currentUser.role === 'admin' ? (
              <AdminDashboard store={store} onNavigate={setActiveTab} />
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
          ) : activeTab === 'push-admin' ? (
            <PushAdmin store={store} />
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

      {/* Mobile Bottom Navbar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-[var(--color-bg-deep)]/90 backdrop-blur-xl border-t border-white/5 z-40 pb-safe pt-2 px-2 shadow-[0_-10px_40px_rgba(0,0,0,0.5)]">
        <div className="flex items-center justify-around pb-2">
          {mobileMenu.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center w-16 py-1 transition-all ${
                  isActive 
                    ? 'text-[var(--color-accent-blue)] scale-110' 
                    : 'text-white/40 hover:text-white/70'
                }`}
              >
                <div className={`relative p-1.5 rounded-xl mb-1 ${isActive ? 'bg-[var(--color-accent-blue)]/10' : ''}`}>
                  <item.icon className="w-5 h-5" />
                </div>
                <span className={`text-[9px] font-bold tracking-wide ${isActive ? 'opacity-100' : 'opacity-70'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
