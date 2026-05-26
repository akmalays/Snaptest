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

const typeConfig: Record<Notification['type'], { icon: React.ElementType; color: string }> = {
  test_active:    { icon: PlayCircle, color: 'text-[var(--color-success)]' },
  test_inactive:  { icon: BellOff,    color: 'text-[var(--color-warning)]' },
  graded:         { icon: Trophy,     color: 'text-[var(--color-text)]' },
  new_submission: { icon: BookOpen,   color: 'text-[var(--color-text-muted)]' },
};

interface NotificationPanelProps {
  notifications: Notification[];
  unreadCount: number;
  isOpen: boolean;
  onClose: () => void;
  onMarkAllRead: () => void;
  onMarkRead: (id: string) => void;
}

export function NotificationPanel({
  notifications,
  unreadCount,
  isOpen,
  onClose,
  onMarkAllRead,
  onMarkRead,
}: NotificationPanelProps) {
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
      className="absolute right-0 top-full mt-2 w-[320px] sm:w-[380px] bg-[var(--color-surface-1)] border border-[var(--color-border)] rounded-lg shadow-2xl z-50 overflow-hidden fade-in origin-top-right"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)]">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">Notifications</p>
          <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
            {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={onMarkAllRead}
            className="flex items-center gap-1 text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors px-2 py-1 rounded hover:bg-[var(--color-surface-2)]"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark all read
          </button>
        )}
      </div>

      <div className="max-h-[60vh] sm:max-h-[440px] overflow-y-auto">
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2 px-6">
            <Bell className="w-5 h-5 text-[var(--color-text-subtle)]" />
            <p className="text-sm text-[var(--color-text-dim)]">No notifications yet</p>
          </div>
        ) : (
          notifications.map((notif) => {
            const cfg = typeConfig[notif.type] ?? typeConfig.graded;
            const Icon = cfg.icon;
            return (
              <button
                key={notif.id}
                onClick={() => onMarkRead(notif.id)}
                className={`w-full flex items-start gap-3 px-4 py-3 text-left border-b border-[var(--color-border)] last:border-b-0 hover:bg-[var(--color-surface-2)] transition-colors ${
                  !notif.is_read ? 'bg-[var(--color-surface-2)]/50' : ''
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${cfg.color}`} />
                <div className="flex-1 min-w-0">
                  <p
                    className={`text-sm font-medium leading-snug ${
                      notif.is_read ? 'text-[var(--color-text-muted)]' : 'text-[var(--color-text)]'
                    }`}
                  >
                    {notif.title}
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5 leading-relaxed">
                    {notif.message}
                  </p>
                  <p className="text-[11px] text-[var(--color-text-subtle)] mt-1.5">
                    {timeAgo(notif.created_at)}
                  </p>
                </div>
                {!notif.is_read && (
                  <div className="w-1.5 h-1.5 rounded-full bg-[var(--color-accent-blue)] shrink-0 mt-2" />
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

interface NotificationBellProps {
  unreadCount: number;
  onClick: () => void;
  isOpen: boolean;
}

export function NotificationBell({ unreadCount, onClick, isOpen }: NotificationBellProps) {
  return (
    <button
      onClick={onClick}
      aria-label="Notifications"
      className={`relative h-9 w-9 inline-flex items-center justify-center rounded-md transition-colors ${
        isOpen
          ? 'bg-[var(--color-surface-2)] text-[var(--color-text)]'
          : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-1)]'
      }`}
    >
      <Bell className="w-4 h-4" />
      {unreadCount > 0 && (
        <span className="absolute top-1.5 right-1.5 min-w-[14px] h-[14px] px-1 bg-[var(--color-accent-blue)] rounded-full text-[9px] font-semibold text-white flex items-center justify-center">
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </button>
  );
}
