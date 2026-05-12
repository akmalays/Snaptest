import { Bell, BellOff, Loader2 } from 'lucide-react';
import { usePushNotifications } from '../hooks/usePushNotifications';

interface Props {
  userId: string | undefined;
}

export function PushNotificationToggle({ userId }: Props) {
  const { isSupported, permission, isSubscribed, isLoading, subscribe, unsubscribe } = usePushNotifications(userId);

  if (!isSupported) return null;
  if (permission === 'denied') return null; // silently hide if blocked

  return (
    <button
      onClick={isSubscribed ? unsubscribe : subscribe}
      disabled={isLoading}
      title={isSubscribed ? 'Nonaktifkan push notification' : 'Aktifkan push notification'}
      className={`relative p-2 rounded-xl transition-all ${
        isSubscribed
          ? 'text-[var(--color-accent-blue)] bg-[var(--color-accent-blue)]/10 hover:bg-[var(--color-accent-blue)]/20'
          : 'text-white/30 hover:text-white hover:bg-white/5'
      }`}
    >
      {isLoading ? (
        <Loader2 className="w-5 h-5 animate-spin" />
      ) : isSubscribed ? (
        <Bell className="w-5 h-5" />
      ) : (
        <BellOff className="w-5 h-5" />
      )}
    </button>
  );
}
