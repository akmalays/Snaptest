import { Megaphone, MegaphoneOff, Loader2 } from 'lucide-react';
import { usePushNotifications } from '../hooks/usePushNotifications';

interface Props {
  userId: string | undefined;
}

export function PushNotificationToggle({ userId }: Props) {
  const { isSupported, permission, isSubscribed, isLoading, subscribe, unsubscribe } =
    usePushNotifications(userId);

  if (!isSupported) return null;
  if (permission === 'denied') return null;

  return (
    <button
      onClick={isSubscribed ? unsubscribe : subscribe}
      disabled={isLoading}
      aria-label={isSubscribed ? 'Disable push notifications' : 'Enable push notifications'}
      title={isSubscribed ? 'Disable push notifications' : 'Enable push notifications'}
      className={`h-9 w-9 inline-flex items-center justify-center rounded-md transition-colors ${
        isSubscribed
          ? 'bg-[var(--color-surface-2)] text-[var(--color-text)]'
          : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-1)]'
      } disabled:opacity-50 disabled:cursor-not-allowed`}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : isSubscribed ? (
        <Megaphone className="w-4 h-4" />
      ) : (
        <MegaphoneOff className="w-4 h-4" />
      )}
    </button>
  );
}
