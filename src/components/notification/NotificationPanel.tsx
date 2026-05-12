import React, { useRef, useEffect } from 'react';
import { Bell, CheckCheck, BellOff, BookOpen, PlayCircle, Trophy } from 'lucide-react';
import { Notification } from '../../hooks/useNotifications';

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  const h = Math.floor(diff / 3600000);
  const d = Math.floor(diff / 86400000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m}m ago`;
  if (h < 24) return `${h}h ago`;
  return `${d}d ago`;
}

const typeConfig: Record<Notification['type'], { icon: React.ElementType; color: string; bg: string }> = {
  test_active:    { icon: PlayCircle, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' },
  test_inactive:  { icon: BellOff,    color: 'text-amber-400',   bg: 'bg-amber-500/10 border-amber-500/20'   },
  graded:         { icon: Trophy,     color: 'text-[var(--color-accent-blue)]', bg: 'bg-[var(--color-accent-blue)]/10 border-[var(--color-accent-blue)]/20' },
  new_submission: { icon: BookOpen,   color: 'text-indigo-400',  bg: 'bg-indigo-500/10 border-indigo-500/20' },
};

// ─── Notification Panel ──────────────────────────────────────
interface NotificationPanelProps {
  notifications: Notification[];
  unreadCount: number;
  isOpen: boolean;
  onClose: () => void;
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
}

export function NotificationPanel({ notifications, unreadCount, isOpen, onClose, onMarkAllRead, onMarkRead }: NotificationPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      ref={panelRef}
      className="absolute right-0 top-full mt-3 w-[300px] sm:w-96 bg-[var(--color-bg-deep)] border border-white/10 rounded-2xl shadow-2xl shadow-black/50 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-200 origin-top-right"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 sm:px-5 py-3 sm:py-4 border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-[var(--color-accent-blue)]/10 border border-[var(--color-accent-blue)]/20 rounded-xl flex items-center justify-center">
            <Bell className="w-4 h-4 text-[var(--color-accent-blue)]" />
          </div>
          <div>
            <p className="text-sm font-bold text-white">Notifications</p>
            {unreadCount > 0 && (
              <p className="text-[10px] text-[var(--color-text-dim)]">{unreadCount} unread</p>
            )}
          </div>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={onMarkAllRead}
            className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-[var(--color-accent-blue)] hover:text-white transition-colors px-2 py-1 rounded-lg hover:bg-white/5"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark all read
          </button>
        )}
      </div>

      {/* List */}
      <div className="max-h-[50vh] sm:max-h-[420px] overflow-y-auto divide-y divide-white/5">
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center border border-white/5">
              <Bell className="w-6 h-6 text-white/20" />
            </div>
            <p className="text-sm font-bold text-white/30">No notifications yet</p>
          </div>
        ) : (
          notifications.map((notif) => {
            const cfg = typeConfig[notif.type] ?? typeConfig.graded;
            const Icon = cfg.icon;
            return (
              <button
                key={notif.id}
                onClick={() => onMarkRead(notif.id)}
                className={`w-full flex items-start gap-4 px-5 py-4 text-left hover:bg-white/[0.03] transition-all ${!notif.is_read ? 'bg-white/[0.02]' : ''}`}
              >
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${cfg.bg}`}>
                  <Icon className={`w-4 h-4 ${cfg.color}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-bold leading-snug ${notif.is_read ? 'text-white/60' : 'text-white'}`}>
                    {notif.title}
                  </p>
                  <p className="text-xs text-[var(--color-text-secondary)] mt-0.5 leading-relaxed">
                    {notif.message}
                  </p>
                  <p className="text-[10px] text-white/25 mt-1.5 font-medium">{timeAgo(notif.created_at)}</p>
                </div>
                {!notif.is_read && (
                  <div className="w-2 h-2 rounded-full bg-[var(--color-accent-blue)] shrink-0 mt-2" />
                )}
              </button>
            );
          })
        )}
      </div>

      {notifications.length > 0 && (
        <div className="px-5 py-3 border-t border-white/5 bg-white/[0.01]">
          <p className="text-center text-[10px] text-white/25 font-medium">
            Showing last {notifications.length} notifications
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Notification Bell ───────────────────────────────────────
interface NotificationBellProps {
  unreadCount: number;
  onClick: () => void;
  isOpen: boolean;
}

export function NotificationBell({ unreadCount, onClick, isOpen }: NotificationBellProps) {
  return (
    <div className="relative group/tooltip flex">
      <button
        onClick={onClick}
        className={`relative p-2 transition-colors rounded-xl ${isOpen ? 'text-white bg-white/10' : 'text-[var(--color-text-dim)] hover:text-white hover:bg-white/5'}`}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[var(--color-accent-blue)] rounded-full text-[9px] font-black text-white flex items-center justify-center shadow-lg shadow-[var(--color-accent-blue)]/40 animate-in zoom-in duration-200">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
      <div className="absolute top-full right-1/2 translate-x-1/2 mt-2 px-2 py-1 bg-slate-800 text-[10px] text-white rounded opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity whitespace-nowrap border border-white/10 shadow-xl z-50">
        Notifications
      </div>
    </div>
  );
}
