import React, { useState } from 'react';
import { useStore } from '../hooks/useStore';
import { AdminDashboard } from './AdminDashboard';
import { UserDashboard } from './UserDashboard';
import { LogOut } from 'lucide-react';
import { Button } from '../components/ui';

export function Dashboard({ store }: { store: ReturnType<typeof useStore> }) {
  const { currentUser, logout } = store;
  const [activeTab, setActiveTab] = useState('dashboard');

  if (!currentUser) return null;

  const NavItem = ({ id, label }: { id: string, label: string }) => {
    const isActive = activeTab === id;
    return (
      <div 
        onClick={() => setActiveTab(id)}
        className={`px-6 py-3 flex items-center gap-3 cursor-pointer border-l-[3px] transition-colors ${
          isActive 
            ? 'text-white bg-white/5 border-blue-600' 
            : 'text-white/70 hover:text-white border-transparent'
        }`}
      >
        {label}
      </div>
    );
  };

  const activeTabTitle = {
    dashboard: 'Dashboard',
    library: 'Library & Upload',
    results: 'Result Reports',
    users: 'User Management',
    settings: 'Settings'
  }[activeTab] || 'Dashboard';

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 font-sans overflow-hidden text-[14px]">
      {/* Sidebar */}
      <aside className="w-[240px] bg-slate-800 text-white flex flex-col h-full shrink-0">
        <div className="p-6 text-[18px] font-bold tracking-tight flex items-center gap-2.5 border-b border-white/10">
          <span>AutoExam AI</span>
        </div>
        <nav className="flex-1 py-5">
          <NavItem id="dashboard" label="Dashboard" />
          <NavItem id="library" label="Library & Upload" />
          <NavItem id="results" label="Result Reports" />
          <NavItem id="users" label="User Management" />
          <NavItem id="settings" label="Settings" />
        </nav>
        <div className="p-6 text-[11px] opacity-50">
          v2.4.0 Professional Edition
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        <header className="h-[64px] bg-white border-b border-slate-200 flex items-center justify-between px-8 shrink-0">
          <div>
            <span className="text-slate-500">{currentUser.role === 'admin' ? 'Admin View' : 'Participant View'} / </span>
            <strong className="font-semibold text-slate-900">{activeTabTitle}</strong>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="text-right flex items-center gap-4">
              <div className="text-right">
                <div className="font-semibold text-slate-900 leading-tight">{currentUser.name}</div>
                <div className={`px-2.5 py-1 rounded text-[11px] font-bold uppercase mt-0.5 inline-block ${currentUser.role === 'admin' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'}`}>
                  RBAC: {currentUser.role === 'admin' ? 'SUPER_ADMIN' : 'USER'}
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={logout} className="ml-2">Logout</Button>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-auto p-8">
          {activeTab === 'dashboard' ? (
            currentUser.role === 'admin' ? (
              <AdminDashboard store={store} />
            ) : (
              <UserDashboard store={store} />
            )
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-500">
              <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                <span className="text-2xl">🚧</span>
              </div>
              <h2 className="text-xl font-bold text-slate-800 tracking-tight mb-2">Coming Soon</h2>
              <p className="max-w-sm">
                The mock "{activeTabTitle}" functionality has not been implemented yet. To interact with the app, please use the <strong>Dashboard</strong> tab.
              </p>
              <Button onClick={() => setActiveTab('dashboard')} className="mt-6" variant="outline">
                Return to Dashboard
              </Button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
