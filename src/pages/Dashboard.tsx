import React, { useState } from 'react';
import { useStore } from '../hooks/useStore';
import { AdminDashboard } from './AdminDashboard';
import { UserDashboard } from './UserDashboard';
import { FileManager } from './FileManager';
import { StudentTest } from './StudentTest';
import { SettingsPage } from './SettingsPage';
import { ScoresPage } from './ScoresPage';
import { Catalog } from './Catalog';
import { CpnsAnalysis, type CpnsSubSection } from './CpnsAnalysis';
import {
  LayoutDashboard,
  FolderOpen,
  BarChart3,
  Settings,
  LogOut,
  Search,
  Presentation,
  PlayCircle,
  Library,
  Menu,
  X,
  BellRing,
  Sparkles,
  Layers,
  PackageOpen,
  Library as LibraryIcon,
  Landmark,
  Briefcase,
  Award,
  BookOpen,
  ChevronDown,
  User as UserIcon,
} from 'lucide-react';
import { CustomTestBuilder } from './CustomTestBuilder';
import { ModulesPage } from './ModulesPage';
import { ConfirmationModal } from '../components/modal/ConfirmationModal';
import {
  NotificationBell,
  NotificationPanel,
} from '../components/notification/NotificationPanel';
import { useNotifications } from '../hooks/useNotifications';
import { PushNotificationToggle } from '../components/PushNotificationToggle';
import { PushAdmin } from './PushAdmin';
import { WorkspaceSwitcher } from '../components/WorkspaceSwitcher';
import { SubmissionsPublic } from './SubmissionsPublic';
import { Tracks } from './Tracks';
import { BundleBuilder } from './BundleBuilder';
import { QuestionBank } from './QuestionBank';
import { Logo } from '../components/Logo';

export function Dashboard({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser, logout } = store;
  if (!currentUser) return null;

  const isAdmin = currentUser.role === 'admin';
  const isPublicOrg = currentUser.organizationType === 'public';

  // Default landing tab depends on context:
  //  - admin → dashboard
  //  - school student → active test (live mode)
  //  - public catalog member → catalog (always-on)
  const defaultTab = isAdmin
    ? 'dashboard'
    : isPublicOrg
    ? 'catalog'
    : 'test';

  const [activeTab, setActiveTab] = useState(defaultTab);
  const [cpnsMenuOpen, setCpnsMenuOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);

  const cpnsSubItems: Array<{
    id: string;
    section: CpnsSubSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'cpns-halaman-saya', section: 'halaman-saya', label: 'Halaman Saya', icon: UserIcon },
    { id: 'cpns-pengingat-belajar', section: 'pengingat-belajar', label: 'Pengingat & Progress', icon: BellRing },
    { id: 'cpns-formasi-2026', section: 'formasi-2026', label: 'Formasi 2026', icon: Briefcase },
    { id: 'cpns-kisi-kisi-2026', section: 'kisi-kisi-2026', label: 'Kisi-Kisi & Aturan', icon: BookOpen },
    { id: 'cpns-simulator', section: 'simulator', label: 'Simulator SKD', icon: Award },
    { id: 'cpns-infografis-2024', section: 'infografis-2024', label: 'Data 2024', icon: BarChart3 },
    { id: 'cpns-roster-2024', section: 'roster-2024', label: 'Roster & Rekap 2024', icon: Search },
  ];

  const isCpnsTab = (tabId: string) =>
    tabId === 'cpns' ||
    tabId === 'cpns-analysis' ||
    cpnsSubItems.some((sub) => sub.id === tabId);

  const activeCpnsSection: CpnsSubSection =
    cpnsSubItems.find((sub) => sub.id === activeTab)?.section ?? 'halaman-saya';

  // Auto-open CPNS submenu whenever a CPNS subpage becomes active
  React.useEffect(() => {
    if (isCpnsTab(activeTab)) {
      setCpnsMenuOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // When the user switches workspace, reset to that workspace's natural tab
  // so they don't land on a tab that doesn't exist in the new context
  // (e.g. a school admin's "Active test" tab when they switch to CPNS).
  React.useEffect(() => {
    setActiveTab(defaultTab);
    // We intentionally watch the active membership only — reset on workspace
    // switch, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.activeMembershipId]);

  const { notifications, unreadCount, markAllAsRead, markAsRead } = useNotifications(
    currentUser.id,
  );

  // Sidebar navigation differs by role × org type. Public org members see the
  // catalog; school admins see the legacy management menu; etc.
  const menuItems = isAdmin
    ? isPublicOrg
      ? [
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'tracks', label: 'Tracks', icon: Layers },
          { id: 'library', label: 'Files', icon: FolderOpen },
          { id: 'bank', label: 'Question Bank', icon: LibraryIcon },
          { id: 'custom-test', label: 'Builder', icon: Presentation },
          { id: 'bundles', label: 'Bundles', icon: PackageOpen },
          { id: 'modules', label: 'Modules', icon: Library },
          { id: 'catalog', label: 'Catalog', icon: Sparkles },
          { id: 'results', label: 'Submissions', icon: BarChart3 },
          { id: 'cpns', label: 'CPNS', icon: Landmark },
          { id: 'push-admin', label: 'Broadcast', icon: BellRing },
          { id: 'settings', label: 'Settings', icon: Settings },
        ]
      : [
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'library', label: 'Files', icon: FolderOpen },
          { id: 'bank', label: 'Question Bank', icon: LibraryIcon },
          { id: 'custom-test', label: 'Builder', icon: Presentation },
          { id: 'modules', label: 'Modules', icon: Library },
          { id: 'cpns', label: 'CPNS', icon: Landmark },
          { id: 'test', label: 'Active test', icon: PlayCircle },
          { id: 'results', label: 'Scores', icon: BarChart3 },
          { id: 'push-admin', label: 'Broadcast', icon: BellRing },
          { id: 'settings', label: 'Settings', icon: Settings },
        ]
    : isPublicOrg
    ? [
        { id: 'catalog', label: 'Catalog', icon: Sparkles },
        { id: 'cpns', label: 'CPNS', icon: Landmark },
        { id: 'modules', label: 'Modules', icon: Library },
        { id: 'dashboard', label: 'My results', icon: LayoutDashboard },
        { id: 'settings', label: 'Settings', icon: Settings },
      ]
    : [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'test', label: 'Active test', icon: PlayCircle },
        { id: 'cpns', label: 'CPNS', icon: Landmark },
        { id: 'modules', label: 'Modules', icon: Library },
        { id: 'settings', label: 'Settings', icon: Settings },
      ];

  const mobileMenu = isAdmin
    ? isPublicOrg
      ? [
          { id: 'dashboard', label: 'Dash', icon: LayoutDashboard },
          { id: 'catalog', label: 'Catalog', icon: Sparkles },
          { id: 'cpns', label: 'CPNS', icon: Landmark },
          { id: 'settings', label: 'Settings', icon: Settings },
        ]
      : [
          { id: 'dashboard', label: 'Dash', icon: LayoutDashboard },
          { id: 'library', label: 'Files', icon: FolderOpen },
          { id: 'push-admin', label: 'Send', icon: BellRing },
          { id: 'settings', label: 'Settings', icon: Settings },
        ]
    : isPublicOrg
    ? [
        { id: 'catalog', label: 'Catalog', icon: Sparkles },
        { id: 'cpns', label: 'CPNS', icon: Landmark },
        { id: 'dashboard', label: 'Results', icon: LayoutDashboard },
      ]
    : [
        { id: 'dashboard', label: 'Dash', icon: LayoutDashboard },
        { id: 'test', label: 'Test', icon: PlayCircle },
        { id: 'cpns', label: 'CPNS', icon: Landmark },
        { id: 'settings', label: 'Settings', icon: Settings },
      ];

  return (
    <div className="min-h-screen bg-[var(--color-bg)] flex font-sans text-[var(--color-text)]">
      {/* Mobile menu overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`w-60 border-r border-[var(--color-border)] flex flex-col fixed inset-y-0 z-50 bg-[var(--color-bg)] transition-transform duration-200 md:translate-x-0 ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="h-14 px-5 flex items-center justify-between border-b border-[var(--color-border)]">
          <Logo />
          <button
            className="md:hidden p-1 text-[var(--color-text-dim)] hover:text-[var(--color-text)]"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Workspace switcher */}
        <div className="px-3 py-3 border-b border-[var(--color-border)]">
          <WorkspaceSwitcher
            memberships={store.memberships}
            activeMembershipId={currentUser.activeMembershipId}
            onSwitch={store.switchMembership}
            onJoin={store.joinOrganization}
          />
          {currentUser.organizationType &&
            currentUser.organizationType !== 'school' && (
              <p className="text-[10px] text-[var(--color-text-dim)] mt-2 capitalize">
                {currentUser.organizationType} workspace · role {currentUser.role}
              </p>
            )}
        </div>

        <nav className="flex-1 px-3 py-3 overflow-y-auto">
          <p className="text-[11px] font-medium text-[var(--color-text-dim)] px-3 mb-1.5">
            Navigation
          </p>
          <div className="space-y-0.5">
            {menuItems.map((item) => {
              if (item.id === 'cpns') {
                const cpnsActive = isCpnsTab(activeTab);
                return (
                  <div key={item.id} className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (!cpnsActive) {
                          setActiveTab('cpns-halaman-saya');
                          setCpnsMenuOpen(true);
                        } else {
                          setCpnsMenuOpen((v) => !v);
                        }
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-md text-sm transition-colors ${
                        cpnsActive
                          ? 'bg-[var(--color-surface-2)] text-[var(--color-text)]'
                          : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-1)]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <item.icon className="w-4 h-4 shrink-0" />
                        <span className="font-medium truncate">{item.label}</span>
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[var(--color-text-dim)] transition-transform duration-150 shrink-0 ${
                          cpnsMenuOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {cpnsMenuOpen && (
                      <div className="ml-4 pl-2.5 border-l border-[var(--color-border)] space-y-0.5 py-0.5">
                        {cpnsSubItems.map((sub) => {
                          const subActive =
                            activeTab === sub.id ||
                            ((activeTab === 'cpns' || activeTab === 'cpns-analysis') &&
                              sub.section === 'halaman-saya');
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => {
                                setActiveTab(sub.id);
                                setIsMobileMenuOpen(false);
                              }}
                              className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors ${
                                subActive
                                  ? 'bg-[var(--color-surface-2)] text-[var(--color-text)] font-medium'
                                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-1)]'
                              }`}
                            >
                              <sub.icon className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{sub.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-md text-sm transition-colors ${
                    isActive
                      ? 'bg-[var(--color-surface-2)] text-[var(--color-text)]'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-1)]'
                  }`}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span className="font-medium">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* User card */}
        <div className="border-t border-[var(--color-border)] px-3 py-3">
          <div className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-[var(--color-surface-1)] transition-colors">
            <div className="w-7 h-7 rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border)] flex items-center justify-center text-[11px] font-medium text-[var(--color-text)]">
              {currentUser.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-[var(--color-text)] truncate">
                {currentUser.name}
              </p>
              <p className="text-[11px] text-[var(--color-text-dim)] truncate">
                {currentUser.email || currentUser.role}
              </p>
            </div>
            <button
              onClick={() => setIsLogoutModalOpen(true)}
              className="p-1.5 rounded-md text-[var(--color-text-dim)] hover:text-[var(--color-danger)] hover:bg-[var(--color-surface-2)] transition-colors"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      <ConfirmationModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        onConfirm={logout}
        title="Sign out?"
        description="You'll need to sign in again to access your workspace."
        confirmText="Sign out"
        cancelText="Cancel"
        type="danger"
      />

      {/* Main */}
      <main className="flex-1 md:ml-60 flex flex-col min-h-screen w-full">
        {/* Header */}
        <header className="h-14 border-b border-[var(--color-border)] flex items-center justify-between px-4 md:px-6 sticky top-0 bg-[var(--color-bg)]/95 backdrop-blur z-40">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              className="md:hidden p-1.5 -ml-1 text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="md:hidden flex items-center gap-2">
              <Logo />
            </div>

            <div className="hidden md:block relative w-80 max-w-full">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--color-text-dim)]" />
              <input
                type="text"
                placeholder="Search..."
                className="w-full h-8 bg-transparent border border-transparent focus:border-[var(--color-border)] focus:bg-[var(--color-surface-1)] rounded-md py-1 pl-8 pr-3 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-dim)] outline-none transition-colors"
              />
            </div>
          </div>

          <div className="flex items-center gap-1">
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

        {/* Content */}
        <div className="flex-1 px-4 md:px-6 py-6 md:py-8 max-w-6xl pb-24 md:pb-12 w-full">
          {activeTab === 'dashboard' ? (
            currentUser.role === 'admin' ? (
              <AdminDashboard store={store} onNavigate={setActiveTab} />
            ) : (
              <UserDashboard store={store} />
            )
          ) : activeTab === 'catalog' ? (
            <Catalog store={store} onStartTest={() => setActiveTab('test')} />
          ) : activeTab === 'tracks' ? (
            <Tracks store={store} />
          ) : activeTab === 'bundles' ? (
            <BundleBuilder store={store} />
          ) : activeTab === 'bank' ? (
            <QuestionBank store={store} />
          ) : activeTab === 'library' ? (
            <FileManager store={store} />
          ) : activeTab === 'custom-test' ? (
            <CustomTestBuilder store={store} />
          ) : activeTab === 'results' ? (
            isPublicOrg ? (
              <SubmissionsPublic store={store} />
            ) : (
              <ScoresPage store={store} />
            )
          ) : activeTab === 'modules' ? (
            <ModulesPage store={store} />
          ) : activeTab === 'test' ? (
            <StudentTest store={store} onBackToCatalog={
              isPublicOrg ? () => setActiveTab('catalog') : undefined
            } />
          ) : activeTab === 'push-admin' ? (
            <PushAdmin store={store} />
          ) : isCpnsTab(activeTab) ? (
            <CpnsAnalysis
              store={store}
              activeSection={activeCpnsSection}
              onSectionChange={(section) => {
                const target = cpnsSubItems.find((sub) => sub.section === section);
                if (target) setActiveTab(target.id);
              }}
            />
          ) : activeTab === 'settings' ? (
            <SettingsPage store={store} />
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <h2 className="text-base font-semibold text-[var(--color-text)] mb-1">
                Coming soon
              </h2>
              <p className="text-sm text-[var(--color-text-muted)] max-w-sm">
                This section is being refined.
              </p>
              <button
                onClick={() => setActiveTab('dashboard')}
                className="btn-secondary mt-6"
              >
                Back to dashboard
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-[var(--color-bg)] border-t border-[var(--color-border)] z-40 pb-safe">
        <div className="flex items-center justify-around py-1.5">
          {mobileMenu.map((item) => {
            const isActive =
              item.id === 'cpns' ? isCpnsTab(activeTab) : activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  if (item.id === 'cpns') {
                    if (!isCpnsTab(activeTab)) setActiveTab('cpns-halaman-saya');
                  } else {
                    setActiveTab(item.id);
                  }
                }}
                className={`flex flex-col items-center justify-center gap-0.5 w-16 py-1.5 rounded-md transition-colors ${
                  isActive
                    ? 'text-[var(--color-text)]'
                    : 'text-[var(--color-text-dim)] hover:text-[var(--color-text-muted)]'
                }`}
              >
                <item.icon className="w-4 h-4" />
                <span className="text-[10px] font-medium">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
