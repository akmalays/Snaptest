import { useEffect } from 'react';
import { useToast } from './useToast';
import {
  loadPersonalPrepSnapshot,
  loadStudyReminderState,
  persistStudyReminderState,
} from '../lib/cpnsStorage';
import {
  buildReminderTelegramMessage,
  computeStudyProgress,
  formatLocalDateISO,
  sendTelegramNotification,
} from '../lib/telegramReminder';

/**
 * Lightweight client-side scheduler that checks active CPNS study reminder schedules
 * every 30 seconds while Snaptest is open, firing Browser Notifications, in-app toasts,
 * and automatic Telegram messages (deduplicated once per schedule per day).
 */
export function useCpnsStudyReminderTicker() {
  const { toast } = useToast();

  useEffect(() => {
    const checkReminders = async () => {
      const state = loadStudyReminderState();
      if (!state.telegram.autoBrowserTrigger) return;

      const now = new Date();
      const todayKey = formatLocalDateISO(now);
      const dayOfWeek = now.getDay();
      const minutesNow = now.getHours() * 60 + now.getMinutes();

      const dueSchedules = state.reminders.filter((rem) => {
        if (!rem.enabled) return false;
        if (!rem.days.includes(dayOfWeek)) return false;
        if (state.telegram.lastSentKeys[rem.id] === todayKey) return false;
        const [hh, mm] = rem.time.split(':').map(Number);
        if (Number.isNaN(hh) || Number.isNaN(mm)) return false;
        const schedMin = hh * 60 + mm;
        return minutesNow >= schedMin && minutesNow <= schedMin + 5;
      });

      if (dueSchedules.length === 0) return;

      const prep = loadPersonalPrepSnapshot();
      const progress = computeStudyProgress(prep, state);
      let nextState = {
        ...state,
        telegram: {
          ...state.telegram,
          lastSentKeys: { ...state.telegram.lastSentKeys },
        },
        logs: [...state.logs],
      };

      for (const sched of dueSchedules) {
        nextState.telegram.lastSentKeys[sched.id] = todayKey;

        toast({
          type: 'info',
          title: `Waktunya Belajar (${sched.time})`,
          description: `${sched.label} — Fokus ${sched.category}`,
          duration: 6000,
        });

        if (
          nextState.telegram.browserNotificationEnabled &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(`Pengingat Belajar CPNS (${sched.time})`, {
              body: `${sched.label} · Progress kisi-kisi ${progress.topicPercent}% · Streak ${progress.streakDays} hari`,
            });
          } catch {
            // ignore notification errors
          }
        }

        const canTelegram =
          nextState.telegram.enabled &&
          nextState.telegram.chatId.trim().length > 0 &&
          (nextState.telegram.mode === 'supabase' ||
            nextState.telegram.botToken.trim().length > 0);

        if (canTelegram) {
          try {
            const text = buildReminderTelegramMessage(sched, progress, nextState);
            await sendTelegramNotification({
              mode: nextState.telegram.mode,
              botToken: nextState.telegram.botToken,
              chatId: nextState.telegram.chatId,
              text,
            });
            nextState.telegram.lastSentAt = new Date().toISOString();
            nextState.logs = [
              {
                id: `log-${Date.now()}-${sched.id}`,
                sentAt: new Date().toISOString(),
                kind: 'reminder' as const,
                status: 'ok' as const,
                detail: `Pengingat otomatis "${sched.label}" (${sched.time}) terkirim ke Telegram`,
              },
              ...nextState.logs,
            ].slice(0, 20);
          } catch (err: any) {
            nextState.logs = [
              {
                id: `log-${Date.now()}-${sched.id}`,
                sentAt: new Date().toISOString(),
                kind: 'reminder' as const,
                status: 'error' as const,
                detail: `Gagal kirim otomatis "${sched.label}": ${err?.message || 'Error'}`,
              },
              ...nextState.logs,
            ].slice(0, 20);
          }
        }
      }

      persistStudyReminderState(nextState);
    };

    checkReminders();
    const intervalId = window.setInterval(checkReminders, 30_000);
    return () => window.clearInterval(intervalId);
  }, [toast]);
}
