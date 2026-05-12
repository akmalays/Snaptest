import { Megaphone, MegaphoneOff, Loader2 } from 'lucide-react';
import { usePushNotifications } from '../hooks/usePushNotifications';

interface Props {
  userId: string | undefined;
}

export function PushNotificationToggle({ userId }: Props) {
  const { isSupported, permission, isSubscribed, isLoading, subscribe, unsubscribe } = usePushNotifications(userId);

  if (!isSupported) return null;
  if (permission === 'denied') return null; // silently hide if blocked

  return (
    <div className="relative group/tooltip flex">
      <button
        onClick={isSubscribed ? unsubscribe : subscribe}
        disabled={isLoading}
        className={`relative p-2 rounded-xl transition-all ${
          isSubscribed
            ? 'text-[var(--color-accent-blue)] bg-[var(--color-accent-blue)]/10 hover:bg-[var(--color-accent-blue)]/20'
            : 'text-[var(--color-text-dim)] hover:text-white hover:bg-white/5'
        }`}
      >
        {isLoading ? (
          <Loader2 className="w-5 h-5 animate-spin" />
        ) : isSubscribed ? (
          <Megaphone className="w-5 h-5" />
        ) : (
          <MegaphoneOff className="w-5 h-5" />
        )}
      </button>
      <div className="absolute top-full right-1/2 translate-x-1/2 mt-2 px-2 py-1 bg-slate-800 text-[10px] text-white rounded opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity whitespace-nowrap border border-white/10 shadow-xl z-50">
        {isSubscribed ? 'Disable Push Notifications' : 'Enable Push Notifications'}
      </div>
    </div>
  );
}
