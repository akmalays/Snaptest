import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Card, Badge, Button, Input, Select } from '../ui';
import { useToast } from '../../hooks/useToast';
import { useStore } from '../../hooks/useStore';
import { supabase } from '../../lib/supabase';
import { allFormasi2026 } from '../../assets/file_cpns_2026';
import {
  Bell,
  BellRing,
  Send,
  Flame,
  Clock,
  Target,
  CheckCircle2,
  XCircle,
  Plus,
  Trash2,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Eye,
  EyeOff,
  Loader2,
  Copy,
  CloudUpload,
  BookOpen,
  CalendarDays,
  AlertCircle,
  Search,
} from 'lucide-react';
import {
  loadPersonalPrepSnapshot,
  loadSavedFormasiStorage,
  loadStudyReminderState,
  persistStudyReminderState,
  type CpnsStudyCategory,
  type StudyReminderSchedule,
  type StudyReminderState,
} from '../../lib/cpnsStorage';
import {
  buildProgressTelegramMessage,
  buildReminderTelegramMessage,
  computeStudyProgress,
  detectTelegramChatId,
  formatLocalDateISO,
  getLastNDates,
  sendTelegramNotification,
} from '../../lib/telegramReminder';

const DAY_LABELS: Array<{ day: number; short: string }> = [
  { day: 1, short: 'Sen' },
  { day: 2, short: 'Sel' },
  { day: 3, short: 'Rab' },
  { day: 4, short: 'Kam' },
  { day: 5, short: 'Jum' },
  { day: 6, short: 'Sab' },
  { day: 0, short: 'Min' },
];

const TIMER_PRESETS = [25, 45, 60];

export function PengingatBelajarSection({
  store,
  onOpenHalamanSaya,
}: {
  store?: ReturnType<typeof useStore>;
  onOpenHalamanSaya?: () => void;
}) {
  const { toast } = useToast();

  // Read live personal prep & saved formasi from localStorage
  const [prepSnapshot, setPrepSnapshot] = useState(() => loadPersonalPrepSnapshot());
  const [savedFormasi] = useState(() => loadSavedFormasiStorage());
  const [state, setState] = useState<StudyReminderState>(() => loadStudyReminderState());

  // Refresh prep snapshot on window focus (in case user checked topics in Halaman Saya)
  useEffect(() => {
    const syncPrep = () => setPrepSnapshot(loadPersonalPrepSnapshot());
    window.addEventListener('focus', syncPrep);
    return () => window.removeEventListener('focus', syncPrep);
  }, []);

  // Persist reminder state whenever changed
  useEffect(() => {
    persistStudyReminderState(state);
  }, [state]);

  // Computed study progress across Kisi-Kisi, Tryout, Sessions, Berkas
  const progress = useMemo(
    () => computeStudyProgress(prepSnapshot, state),
    [prepSnapshot, state]
  );

  // Primary target formasi label (if pinned)
  const primaryFormasiLabel = useMemo(() => {
    const targetId = savedFormasi.primaryId || savedFormasi.savedIds[0];
    if (!targetId) return null;
    const item = allFormasi2026.find((f) => f.id === targetId);
    if (!item) return null;
    return `${item.jabatan} — ${item.instansi} (${item.lokasi_formasi})`;
  }, [savedFormasi]);

  // --- Study Timer (Pomodoro / Focus) ---
  const [timerPresetMin, setTimerPresetMin] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [timerCategory, setTimerCategory] = useState<CpnsStudyCategory>('TIU');
  const [timerTopic, setTimerTopic] = useState<string>('');
  const startedMinutesRef = useRef<number>(25);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setTimerRunning(false);
          // Auto-record finished study session
          const mins = startedMinutesRef.current;
          setState((s) => ({
            ...s,
            sessions: [
              {
                id: `ses-${Date.now()}`,
                date: formatLocalDateISO(),
                category: timerCategory,
                minutes: mins,
                topic: timerTopic.trim() || `Sesi fokus ${timerCategory} (${mins} mnt)`,
              },
              ...s.sessions,
            ],
          }));
          toast({
            type: 'success',
            title: 'Sesi belajar selesai & tercatat!',
            description: `+${mins} menit pada kategori ${timerCategory} ditambahkan ke progress Anda.`,
          });
          return startedMinutesRef.current * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerCategory, timerTopic, toast]);

  const handleSelectTimerPreset = (mins: number) => {
    setTimerRunning(false);
    setTimerPresetMin(mins);
    startedMinutesRef.current = mins;
    setSecondsLeft(mins * 60);
  };

  const handleFinishTimerEarly = () => {
    const elapsedSec = startedMinutesRef.current * 60 - secondsLeft;
    const elapsedMin = Math.max(1, Math.round(elapsedSec / 60));
    setTimerRunning(false);
    setSecondsLeft(startedMinutesRef.current * 60);
    setState((s) => ({
      ...s,
      sessions: [
        {
          id: `ses-${Date.now()}`,
          date: formatLocalDateISO(),
          category: timerCategory,
          minutes: elapsedMin,
          topic: timerTopic.trim() || `Sesi belajar ${timerCategory}`,
        },
        ...s.sessions,
      ],
    }));
    setTimerTopic('');
    toast({
      type: 'success',
      title: 'Sesi dicatat',
      description: `+${elapsedMin} menit (${timerCategory}) berhasil disimpan.`,
    });
  };

  // --- Manual Session Form ---
  const [sesDate, setSesDate] = useState(() => formatLocalDateISO());
  const [sesCategory, setSesCategory] = useState<CpnsStudyCategory>('TIU');
  const [sesMinutes, setSesMinutes] = useState('45');
  const [sesTopic, setSesTopic] = useState('');

  const handleAddSession = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(5, Math.min(600, parseInt(sesMinutes, 10) || 0));
    if (!mins) return;
    const label = sesTopic.trim() || `Latihan materi ${sesCategory}`;
    setState((prev) => ({
      ...prev,
      sessions: [
        {
          id: `ses-${Date.now()}`,
          date: sesDate || formatLocalDateISO(),
          category: sesCategory,
          minutes: mins,
          topic: label,
        },
        ...prev.sessions,
      ],
    }));
    setSesTopic('');
    toast({
      type: 'success',
      title: 'Sesi belajar dicatat',
      description: `${mins} menit (${sesCategory}) — ${label}`,
    });
  };

  const handleDeleteSession = (id: string) => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => s.id !== id),
    }));
  };

  // --- Add New Reminder Schedule ---
  const [remLabel, setRemLabel] = useState('');
  const [remTime, setRemTime] = useState('20:00');
  const [remCategory, setRemCategory] = useState<CpnsStudyCategory | 'Campuran'>('TIU');
  const [remDays, setRemDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [remIncludeProgress, setRemIncludeProgress] = useState(true);

  const toggleFormDay = (day: number) => {
    setRemDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleAddReminder = (e: React.FormEvent) => {
    e.preventDefault();
    const label = remLabel.trim();
    if (!label) {
      toast({ type: 'error', title: 'Nama pengingat wajib diisi' });
      return;
    }
    if (remDays.length === 0) {
      toast({ type: 'error', title: 'Pilih minimal 1 hari pengingat' });
      return;
    }
    const nextItem: StudyReminderSchedule = {
      id: `rem-${Date.now()}`,
      label,
      time: remTime || '20:00',
      days: [...remDays],
      category: remCategory,
      enabled: true,
      includeProgressSummary: remIncludeProgress,
    };
    setState((prev) => ({
      ...prev,
      reminders: [...prev.reminders, nextItem],
    }));
    setRemLabel('');
    toast({
      type: 'success',
      title: 'Jadwal pengingat ditambahkan',
      description: `${nextItem.label} pada pukul ${nextItem.time}`,
    });
  };

  const handleToggleReminder = (id: string) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        r.id === id ? { ...r, enabled: !r.enabled } : r
      ),
    }));
  };

  const handleDeleteReminder = (id: string) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.filter((r) => r.id !== id),
    }));
  };

  // --- Telegram Actions ---
  const [showBotToken, setShowBotToken] = useState(false);
  const [isDetectingChatId, setIsDetectingChatId] = useState(false);
  const [isSendingTelegram, setIsSendingTelegram] = useState(false);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);

  const progressPreviewHtml = useMemo(
    () => buildProgressTelegramMessage(progress, state, primaryFormasiLabel),
    [progress, state, primaryFormasiLabel]
  );

  const progressPreviewPlain = useMemo(
    () => progressPreviewHtml.replace(/<[^>]+>/g, ''),
    [progressPreviewHtml]
  );

  const appendLog = (
    kind: 'test' | 'progress' | 'reminder',
    status: 'ok' | 'error',
    detail: string
  ) => {
    setState((prev) => ({
      ...prev,
      telegram: {
        ...prev.telegram,
        lastSentAt: status === 'ok' ? new Date().toISOString() : prev.telegram.lastSentAt,
      },
      logs: [
        {
          id: `log-${Date.now()}`,
          sentAt: new Date().toISOString(),
          kind,
          status,
          detail,
        },
        ...prev.logs,
      ].slice(0, 20),
    }));
  };

  const handleDetectChatId = async () => {
    setIsDetectingChatId(true);
    try {
      const detected = await detectTelegramChatId(state.telegram.botToken);
      setState((prev) => ({
        ...prev,
        telegram: {
          ...prev.telegram,
          chatId: detected.chatId,
          botUsername: detected.username || prev.telegram.botUsername,
          enabled: true,
        },
      }));
      toast({
        type: 'success',
        title: 'Chat ID Telegram ditemukan!',
        description: `Terhubung ke ${detected.firstName || 'Akun Telegram'} (ID: ${detected.chatId}).`,
      });
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Gagal mendeteksi Chat ID',
        description: err?.message || 'Pastikan token valid dan Anda sudah mengirim /start ke bot.',
      });
    } finally {
      setIsDetectingChatId(false);
    }
  };

  const handleSendTestTelegram = async () => {
    setIsSendingTelegram(true);
    const text =
      `<b>✅ Koneksi Telegram Snaptest CPNS 2026 Berhasil!</b>\n\n` +
      `Pengingat belajar dan laporan progress SKD/SKB Anda siap dikirim ke chat ini.\n` +
      `📊 Progress kisi-kisi saat ini: <b>${progress.topicDone}/${progress.topicTotal} (${progress.topicPercent}%)</b>\n` +
      `🔥 Streak belajar: <b>${progress.streakDays} hari</b>`;
    try {
      await sendTelegramNotification({
        mode: state.telegram.mode,
        botToken: state.telegram.botToken,
        chatId: state.telegram.chatId,
        text,
      });
      setState((prev) => ({
        ...prev,
        telegram: { ...prev.telegram, enabled: true },
      }));
      appendLog('test', 'ok', `Tes koneksi berhasil ke Chat ID ${state.telegram.chatId}`);
      toast({
        type: 'success',
        title: 'Pesan tes terkirim ke Telegram!',
        description: 'Cek aplikasi Telegram Anda sekarang.',
      });
    } catch (err: any) {
      appendLog('test', 'error', err?.message || 'Gagal mengirim pesan tes');
      toast({
        type: 'error',
        title: 'Gagal mengirim ke Telegram',
        description: err?.message || 'Periksa Bot Token dan Chat ID Anda.',
      });
    } finally {
      setIsSendingTelegram(false);
    }
  };

  const handleSendProgressReport = async () => {
    setIsSendingTelegram(true);
    try {
      await sendTelegramNotification({
        mode: state.telegram.mode,
        botToken: state.telegram.botToken,
        chatId: state.telegram.chatId,
        text: progressPreviewHtml,
      });
      appendLog(
        'progress',
        'ok',
        `Laporan progress (${progress.overallReadiness}% siap · ${progress.topicPercent}% kisi-kisi)`
      );
      toast({
        type: 'success',
        title: 'Laporan progress terkirim ke Telegram!',
        description: 'Ringkasan kisi-kisi, streak, dan skor tryout telah dikirim.',
      });
    } catch (err: any) {
      appendLog('progress', 'error', err?.message || 'Gagal mengirim laporan progress');
      toast({
        type: 'error',
        title: 'Gagal mengirim laporan',
        description: err?.message || 'Periksa pengaturan Telegram Anda.',
      });
    } finally {
      setIsSendingTelegram(false);
    }
  };

  const handleSendScheduleNow = async (sched: StudyReminderSchedule) => {
    setIsSendingTelegram(true);
    try {
      const text = buildReminderTelegramMessage(sched, progress, state);
      await sendTelegramNotification({
        mode: state.telegram.mode,
        botToken: state.telegram.botToken,
        chatId: state.telegram.chatId,
        text,
      });
      appendLog('reminder', 'ok', `Pengingat "${sched.label}" (${sched.time}) terkirim`);
      toast({
        type: 'success',
        title: 'Pengingat terkirim ke Telegram!',
        description: sched.label,
      });
    } catch (err: any) {
      appendLog('reminder', 'error', err?.message || 'Gagal mengirim pengingat');
      toast({
        type: 'error',
        title: 'Gagal mengirim pengingat',
        description: err?.message || 'Periksa pengaturan Telegram Anda.',
      });
    } finally {
      setIsSendingTelegram(false);
    }
  };

  const handleToggleBrowserNotification = async () => {
    if (state.telegram.browserNotificationEnabled) {
      setState((prev) => ({
        ...prev,
        telegram: { ...prev.telegram, browserNotificationEnabled: false },
      }));
      return;
    }

    if (typeof window === 'undefined' || !('Notification' in window)) {
      toast({
        type: 'error',
        title: 'Browser tidak mendukung notifikasi desktop',
      });
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      setState((prev) => ({
        ...prev,
        telegram: { ...prev.telegram, browserNotificationEnabled: true },
      }));
      toast({
        type: 'success',
        title: 'Notifikasi browser diaktifkan',
        description: 'Anda akan mendapat popup pengingat saat jam belajar tiba.',
      });
    } else {
      toast({
        type: 'error',
        title: 'Izin notifikasi ditolak',
        description: 'Aktifkan izin notifikasi pada pengaturan browser Anda.',
      });
    }
  };

  const handleSyncToSupabaseCloud = async () => {
    const userId = store?.currentUser?.id;
    if (!userId) {
      toast({
        type: 'info',
        title: 'Login diperlukan untuk sinkronisasi cloud',
        description: 'Mode kirim langsung (Direct Bot) tetap dapat digunakan tanpa login.',
      });
      return;
    }
    if (!state.telegram.chatId.trim()) {
      toast({ type: 'error', title: 'Isi Chat ID Telegram terlebih dahulu' });
      return;
    }

    setIsSyncingCloud(true);
    try {
      const { error } = await supabase.from('cpns_study_reminders').upsert(
        {
          user_id: userId,
          telegram_chat_id: state.telegram.chatId.trim(),
          enabled: state.telegram.enabled,
          timezone: state.telegram.timezone || 'Asia/Jakarta',
          schedules: state.reminders,
          progress_snapshot: {
            overallReadiness: progress.overallReadiness,
            topicDone: progress.topicDone,
            topicTotal: progress.topicTotal,
            topicPercent: progress.topicPercent,
            streakDays: progress.streakDays,
            weekMinutes: progress.weekMinutes,
            avgTotal: progress.avgTotal,
          },
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
      if (error) throw error;

      toast({
        type: 'success',
        title: 'Jadwal tersinkron ke Supabase Cloud',
        description: 'Pengingat Telegram otomatis siap dijalankan oleh cron server.',
      });
    } catch (err: any) {
      toast({
        type: 'error',
        title: 'Sinkronisasi cloud gagal',
        description:
          err?.message ||
          'Pastikan migrasi add_cpns_telegram_reminders.sql sudah dijalankan di Supabase.',
      });
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(progressPreviewPlain);
      toast({
        type: 'success',
        title: 'Ringkasan progress disalin',
        description: 'Siap ditempel ke Telegram, WhatsApp, atau catatan Anda.',
      });
    } catch {
      toast({ type: 'error', title: 'Gagal menyalin ke clipboard' });
    }
  };

  // 7-day study bar chart data
  const last7Activity = useMemo(() => {
    const dates = getLastNDates(7);
    const map = new Map<string, number>();
    for (const s of state.sessions) {
      map.set(s.date, (map.get(s.date) ?? 0) + s.minutes);
    }
    const maxMin = Math.max(state.dailyTargetMinutes, ...dates.map((d) => map.get(d) ?? 0), 30);
    return dates.map((d) => {
      const dt = new Date(`${d}T00:00:00`);
      const mins = map.get(d) ?? 0;
      return {
        date: d,
        shortDay: dt.toLocaleDateString('id-ID', { weekday: 'short' }),
        dayNum: dt.getDate(),
        minutes: mins,
        hitTarget: mins >= state.dailyTargetMinutes,
        heightPercent: Math.round((mins / maxMin) * 100),
      };
    });
  }, [state.sessions, state.dailyTargetMinutes]);

  const formattedTimer = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(
    secondsLeft % 60
  ).padStart(2, '0')}`;

  const canSendTelegram =
    state.telegram.chatId.trim().length > 0 &&
    (state.telegram.mode === 'supabase' || state.telegram.botToken.trim().length > 0);

  return (
    <div className="space-y-8">
      {/* Bagian 1: Ringkasan Progress Belajar Menyeluruh */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-[var(--color-accent-blue)]" />
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              Progress Belajar CPNS 2026
            </h2>
            <Badge variant={progress.overallReadiness >= 70 ? 'success' : 'info'}>
              {progress.overallReadiness}% Siap
            </Badge>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button size="sm" variant="secondary" onClick={handleCopySummary}>
              <Copy className="w-3.5 h-3.5" />
              Salin Laporan
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={!canSendTelegram || isSendingTelegram}
              onClick={handleSendProgressReport}
              title={
                canSendTelegram
                  ? 'Kirim laporan progress belajar saat ini ke Telegram'
                  : 'Lengkapi konfigurasi Bot Telegram di bawah terlebih dahulu'
              }
            >
              {isSendingTelegram ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              Kirim Progress ke Telegram
            </Button>
          </div>
        </div>

        {/* 4 KPI Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)]">
            <p className="text-xs text-[var(--color-text-dim)]">Kesiapan Keseluruhan</p>
            <p className="text-2xl font-bold text-[var(--color-accent-blue)] mt-1 tabular-nums">
              {progress.overallReadiness}%
            </p>
            <div className="w-full h-1.5 rounded-full bg-[var(--color-surface-2)] mt-2 overflow-hidden">
              <div
                className="h-full bg-[var(--color-accent-blue)] rounded-full transition-all"
                style={{ width: `${progress.overallReadiness}%` }}
              />
            </div>
            <p className="text-[11px] text-[var(--color-text-dim)] mt-1.5">
              {progress.daysUntilExam !== null && progress.daysUntilExam >= 0
                ? `H-${progress.daysUntilExam} menuju target ujian`
                : 'Gabungan kisi-kisi, rutin & TO'}
            </p>
          </div>

          <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)]">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[var(--color-text-dim)]">Streak & Waktu Belajar</p>
              <Flame className="w-4 h-4 text-[var(--color-warning)] shrink-0" />
            </div>
            <p className="text-2xl font-bold text-[var(--color-text)] mt-1 tabular-nums">
              {progress.streakDays}{' '}
              <span className="text-xs font-normal text-[var(--color-text-dim)]">hari</span>
            </p>
            <p className="text-[11px] text-[var(--color-text-muted)] mt-1.5 tabular-nums">
              Hari ini {progress.todayMinutes}/{state.dailyTargetMinutes} mnt · 7 hr: {progress.weekMinutes} mnt
            </p>
          </div>

          <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)]">
            <p className="text-xs text-[var(--color-text-dim)]">Kisi-Kisi 674/2026</p>
            <p className="text-2xl font-bold text-[var(--color-success)] mt-1 tabular-nums">
              {progress.topicDone}
              <span className="text-sm font-normal text-[var(--color-text-dim)]">
                /{progress.topicTotal || 15}
              </span>
            </p>
            <p className="text-[11px] text-[var(--color-text-muted)] mt-1.5 tabular-nums">
              {progress.topicPercent}% dikuasai · Prioritas: {progress.weakestCategory}
            </p>
          </div>

          <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-1)]">
            <p className="text-xs text-[var(--color-text-dim)]">Rerata Tryout SKD</p>
            <p className="text-2xl font-bold text-[var(--color-text)] mt-1 tabular-nums">
              {progress.avgTotal !== null ? progress.avgTotal : '—'}
              <span className="text-xs font-normal text-[var(--color-text-dim)]"> / 550</span>
            </p>
            <p className="text-[11px] text-[var(--color-text-muted)] mt-1.5 tabular-nums">
              {progress.tryoutCount > 0
                ? `Terbaik ${progress.bestTotal} · Target ${progress.targetTotal}`
                : 'Belum ada log tryout'}
            </p>
          </div>
        </div>

        {/* Breakdown Pilar & Aktivitas 7 Hari + Rekomendasi */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  Progress per Pilar (TWK, TIU, TKP & SKB)
                </h3>
                <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
                  Tersinkron otomatis dengan checklist kisi-kisi di Halaman Saya
                </p>
              </div>
              {onOpenHalamanSaya && (
                <Button size="sm" variant="ghost" onClick={onOpenHalamanSaya}>
                  <BookOpen className="w-3.5 h-3.5" />
                  Buka Checklist
                </Button>
              )}
            </div>

            <div className="space-y-3">
              {progress.byCategory.map((cat) => (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--color-text)] flex items-center gap-2">
                      {cat.category}
                      {cat.category === progress.weakestCategory && (
                        <Badge variant="muted" className="text-[10px]">
                          Perlu fokus
                        </Badge>
                      )}
                    </span>
                    <span className="text-[var(--color-text-muted)] tabular-nums">
                      {cat.done}/{cat.total} topik ({cat.percent}%) · {cat.minutesTotal} mnt
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        cat.percent >= 80
                          ? 'bg-[var(--color-success)]'
                          : cat.percent >= 40
                          ? 'bg-[var(--color-accent-blue)]'
                          : 'bg-[var(--color-warning)]'
                      }`}
                      style={{ width: `${cat.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {progress.recommendedTopics.length > 0 && (
              <div className="p-3.5 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] space-y-2">
                <p className="text-xs font-semibold text-[var(--color-text)] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--color-accent-blue)]" />
                  Rekomendasi Topik Belajar Selanjutnya
                </p>
                <ul className="space-y-1.5">
                  {progress.recommendedTopics.map((rec, i) => (
                    <li
                      key={i}
                      className="text-xs text-[var(--color-text-muted)] flex items-center gap-2"
                    >
                      <Badge variant="info" className="text-[10px] shrink-0">
                        {rec.category}
                      </Badge>
                      <span>{rec.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          {/* Aktivitas 7 Hari & Target Konsistensi */}
          <Card className="lg:col-span-5 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--color-text)]">
                    Konsistensi 7 Hari Terakhir
                  </h3>
                  <p className="text-xs text-[var(--color-text-dim)] mt-0.5 tabular-nums">
                    Aktif {progress.weekActiveDays}/{state.weeklyTargetDays} hari target mingguan
                  </p>
                </div>
                <CalendarDays className="w-4 h-4 text-[var(--color-text-dim)] shrink-0" />
              </div>

              <div className="grid grid-cols-7 gap-2 items-end h-32 pt-4">
                {last7Activity.map((d) => (
                  <div key={d.date} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[10px] text-[var(--color-text-dim)] tabular-nums">
                      {d.minutes > 0 ? `${d.minutes}m` : ''}
                    </span>
                    <div className="w-full flex-1 flex items-end bg-[var(--color-surface-2)] rounded border border-[var(--color-border)] overflow-hidden p-0.5">
                      <div
                        className={`w-full rounded-sm transition-all ${
                          d.hitTarget
                            ? 'bg-[var(--color-success)]'
                            : d.minutes > 0
                            ? 'bg-[var(--color-accent-blue)]'
                            : 'bg-transparent'
                        }`}
                        style={{ height: `${Math.max(d.minutes > 0 ? 12 : 0, d.heightPercent)}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-[var(--color-text-muted)]">
                      {d.shortDay}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[var(--color-border)]">
              <div>
                <label className="block text-[11px] text-[var(--color-text-dim)] mb-1">
                  Target Menit / Hari
                </label>
                <Input
                  type="number"
                  min={10}
                  max={360}
                  value={state.dailyTargetMinutes}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      dailyTargetMinutes: Math.max(10, parseInt(e.target.value, 10) || 60),
                    }))
                  }
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--color-text-dim)] mb-1">
                  Target Hari / Minggu
                </label>
                <Input
                  type="number"
                  min={1}
                  max={7}
                  value={state.weeklyTargetDays}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      weeklyTargetDays: Math.min(7, Math.max(1, parseInt(e.target.value, 10) || 5)),
                    }))
                  }
                />
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* Bagian 2: Timer Fokus & Catatan Sesi Belajar */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--color-accent-blue)]" />
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Timer Fokus Belajar
              </h3>
            </div>
            <div className="flex items-center gap-1">
              {TIMER_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleSelectTimerPreset(m)}
                  className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors tabular-nums ${
                    timerPresetMin === m
                      ? 'bg-[var(--color-surface-3)] border-[var(--color-border-strong)] text-[var(--color-text)]'
                      : 'bg-[var(--color-surface-2)] border-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-border)] text-center space-y-3">
            <p className="text-4xl font-bold font-mono tabular-nums text-[var(--color-text)]">
              {formattedTimer}
            </p>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <Button
                size="sm"
                variant="primary"
                onClick={() => setTimerRunning((v) => !v)}
              >
                {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {timerRunning ? 'Jeda' : 'Mulai Fokus'}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setTimerRunning(false);
                  setSecondsLeft(startedMinutesRef.current * 60);
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </Button>
              {secondsLeft < startedMinutesRef.current * 60 && (
                <Button size="sm" variant="secondary" onClick={handleFinishTimerEarly}>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-success)]" />
                  Catat Sesi
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <Select
              value={timerCategory}
              onChange={(v) => setTimerCategory(v as CpnsStudyCategory)}
              options={[
                { value: 'TWK', label: 'TWK' },
                { value: 'TIU', label: 'TIU' },
                { value: 'TKP', label: 'TKP' },
                { value: 'SKB', label: 'SKB' },
              ]}
              size="md"
            />
            <div className="sm:col-span-2">
              <Input
                type="text"
                placeholder="Materi fokus (misal: TIU Penalaran Matriks)"
                value={timerTopic}
                onChange={(e) => setTimerTopic(e.target.value)}
              />
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-7 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[var(--color-text)]">
              Log Sesi Belajar Harian
            </h3>
            <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
              Catat sesi belajar manual atau otomatis dari timer untuk membangun streak harian
            </p>
          </div>

          <form onSubmit={handleAddSession} className="grid grid-cols-2 sm:grid-cols-12 gap-2">
            <div className="col-span-1 sm:col-span-3">
              <Input
                type="date"
                value={sesDate}
                onChange={(e) => setSesDate(e.target.value)}
              />
            </div>
            <div className="col-span-1 sm:col-span-2">
              <Select
                value={sesCategory}
                onChange={(v) => setSesCategory(v as CpnsStudyCategory)}
                options={[
                  { value: 'TWK', label: 'TWK' },
                  { value: 'TIU', label: 'TIU' },
                  { value: 'TKP', label: 'TKP' },
                  { value: 'SKB', label: 'SKB' },
                ]}
                size="md"
              />
            </div>
            <div className="col-span-1 sm:col-span-2">
              <Input
                type="number"
                min={5}
                max={600}
                placeholder="Menit"
                value={sesMinutes}
                onChange={(e) => setSesMinutes(e.target.value)}
              />
            </div>
            <div className="col-span-1 sm:col-span-3">
              <Input
                type="text"
                placeholder="Topik dipelajari..."
                value={sesTopic}
                onChange={(e) => setSesTopic(e.target.value)}
              />
            </div>
            <div className="col-span-2 sm:col-span-2">
              <Button type="submit" size="md" variant="secondary" className="w-full">
                <Plus className="w-3.5 h-3.5" />
                Catat
              </Button>
            </div>
          </form>

          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {state.sessions.length === 0 ? (
              <p className="text-xs text-[var(--color-text-dim)] py-6 text-center rounded-md border border-dashed border-[var(--color-border)]">
                Belum ada sesi belajar tercatat. Mulai Timer Fokus atau catat sesi pertama Anda hari ini!
              </p>
            ) : (
              state.sessions.slice(0, 12).map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Badge variant="info" className="text-[10px] shrink-0">
                      {s.category}
                    </Badge>
                    <span className="font-medium text-[var(--color-text)] truncate">
                      {s.topic}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
                      {s.date} · <strong className="text-[var(--color-text-muted)]">{s.minutes} mnt</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteSession(s.id)}
                      className="text-[var(--color-text-dim)] hover:text-[var(--color-danger)] transition-colors"
                      aria-label="Hapus sesi"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </section>

      {/* Bagian 3: Jadwal Pengingat Belajar */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BellRing className="w-5 h-5 text-[var(--color-accent-blue)]" />
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              Jadwal Pengingat Belajar
            </h2>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              size="sm"
              variant={state.telegram.browserNotificationEnabled ? 'secondary' : 'ghost'}
              onClick={handleToggleBrowserNotification}
            >
              <Bell className="w-3.5 h-3.5" />
              {state.telegram.browserNotificationEnabled
                ? 'Notif Browser Aktif'
                : 'Aktifkan Notif Browser'}
            </Button>
          </div>
        </div>

        <Card className="space-y-5">
          {/* Daftar jadwal aktif */}
          <div className="space-y-2.5">
            {state.reminders.map((rem) => (
              <div
                key={rem.id}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-md border transition-colors ${
                  rem.enabled
                    ? 'bg-[var(--color-surface-2)] border-[var(--color-border-strong)]'
                    : 'bg-[var(--color-surface-1)] border-[var(--color-border)] opacity-65'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-bold text-[var(--color-text)] tabular-nums">
                      {rem.time}
                    </span>
                    <Badge variant="info" className="text-[10px]">
                      {rem.category}
                    </Badge>
                    {rem.includeProgressSummary && (
                      <Badge variant="muted" className="text-[10px]">
                        + Ringkasan Progress
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs font-medium text-[var(--color-text)]">{rem.label}</p>
                  <div className="flex items-center gap-1 flex-wrap pt-0.5">
                    {DAY_LABELS.map((d) => {
                      const on = rem.days.includes(d.day);
                      return (
                        <span
                          key={d.day}
                          className={`px-1.5 py-0.5 rounded text-[10px] ${
                            on
                              ? 'bg-[var(--color-accent-blue)]/15 text-[var(--color-accent-blue)] font-medium'
                              : 'bg-[var(--color-surface-1)] text-[var(--color-text-dim)]'
                          }`}
                        >
                          {d.short}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!canSendTelegram || isSendingTelegram}
                    onClick={() => handleSendScheduleNow(rem)}
                    title="Kirim pengingat ini ke Telegram sekarang"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Kirim
                  </Button>
                  <Button
                    size="sm"
                    variant={rem.enabled ? 'secondary' : 'ghost'}
                    onClick={() => handleToggleReminder(rem.id)}
                  >
                    {rem.enabled ? 'Aktif' : 'Nonaktif'}
                  </Button>
                  <button
                    type="button"
                    onClick={() => handleDeleteReminder(rem.id)}
                    className="p-1.5 text-[var(--color-text-dim)] hover:text-[var(--color-danger)] transition-colors"
                    aria-label="Hapus jadwal"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Tambah jadwal baru */}
          <form
            onSubmit={handleAddReminder}
            className="pt-4 border-t border-[var(--color-border)] space-y-3"
          >
            <p className="text-xs font-semibold text-[var(--color-text)]">
              Tambah Jadwal Pengingat Baru
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-5">
                <Input
                  type="text"
                  placeholder="Agenda (contoh: Drill 35 soal TIU + pembahasan)"
                  value={remLabel}
                  onChange={(e) => setRemLabel(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  type="time"
                  value={remTime}
                  onChange={(e) => setRemTime(e.target.value)}
                />
              </div>
              <div className="sm:col-span-3">
                <Select
                  value={remCategory}
                  onChange={(v) => setRemCategory(v as CpnsStudyCategory | 'Campuran')}
                  options={[
                    { value: 'Campuran', label: 'Campuran SKD/SKB' },
                    { value: 'TWK', label: 'TWK' },
                    { value: 'TIU', label: 'TIU' },
                    { value: 'TKP', label: 'TKP' },
                    { value: 'SKB', label: 'SKB' },
                  ]}
                  size="md"
                />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" size="md" variant="primary" className="w-full">
                  <Plus className="w-3.5 h-3.5" />
                  Tambah
                </Button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-[var(--color-text-dim)] mr-1">Hari:</span>
                {DAY_LABELS.map((d) => {
                  const selected = remDays.includes(d.day);
                  return (
                    <button
                      key={d.day}
                      type="button"
                      onClick={() => toggleFormDay(d.day)}
                      className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                        selected
                          ? 'bg-[var(--color-accent-blue)]/15 border-[var(--color-accent-blue)]/50 text-[var(--color-accent-blue)]'
                          : 'bg-[var(--color-surface-2)] border-[var(--color-border)] text-[var(--color-text-muted)]'
                      }`}
                    >
                      {d.short}
                    </button>
                  );
                })}
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[var(--color-text-muted)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={remIncludeProgress}
                  onChange={(e) => setRemIncludeProgress(e.target.checked)}
                  className="rounded border-[var(--color-border-strong)]"
                />
                Sertakan ringkasan progress & saran topik
              </label>
            </div>
          </form>
        </Card>
      </section>

      {/* Bagian 4: Pengaturan Notifikasi Telegram & Live Preview */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Send className="w-5 h-5 text-[var(--color-accent-blue)]" />
          <h2 className="text-base font-semibold text-[var(--color-text)]">
            Integrasi Notifikasi Telegram
          </h2>
          <Badge variant={state.telegram.enabled && canSendTelegram ? 'success' : 'muted'}>
            {state.telegram.enabled && canSendTelegram ? 'Terhubung' : 'Belum Aktif'}
          </Badge>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Form Konfigurasi Bot Telegram */}
          <Card className="lg:col-span-7 space-y-5">
            {/* Panduan ringkas */}
            <div className="p-3.5 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] space-y-1.5">
              <p className="text-xs font-semibold text-[var(--color-text)]">
                Cara Cepat Menghubungkan Bot Telegram (1 Menit)
              </p>
              <ol className="text-xs text-[var(--color-text-muted)] space-y-1 list-decimal list-inside leading-relaxed">
                <li>
                  Buka Telegram, cari <strong>@BotFather</strong>, kirim <code>/newbot</code>, lalu salin <strong>HTTP API Token</strong>.
                </li>
                <li>
                  Buka bot baru Anda di Telegram dan klik tombol <strong>Start</strong> (atau kirim pesan <code>/start</code>).
                </li>
                <li>
                  Tempel token di bawah lalu klik <strong>Deteksi Chat ID</strong> — Chat ID Anda akan terisi otomatis!
                </li>
              </ol>
            </div>

            {/* Mode Pengiriman */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[var(--color-text)]">
                Mode Pengiriman Telegram
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      telegram: { ...prev.telegram, mode: 'direct' },
                    }))
                  }
                  className={`p-3 rounded-md border text-left transition-colors ${
                    state.telegram.mode === 'direct'
                      ? 'bg-[var(--color-surface-3)] border-[var(--color-accent-blue)] text-[var(--color-text)]'
                      : 'bg-[var(--color-surface-2)] border-[var(--color-border)] text-[var(--color-text-muted)]'
                  }`}
                >
                  <p className="text-xs font-semibold">Bot Pribadi (Langsung)</p>
                  <p className="text-[11px] text-[var(--color-text-dim)] mt-0.5">
                    Langsung jalan sekarang dari browser memakai Bot Token Anda sendiri.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      telegram: { ...prev.telegram, mode: 'supabase' },
                    }))
                  }
                  className={`p-3 rounded-md border text-left transition-colors ${
                    state.telegram.mode === 'supabase'
                      ? 'bg-[var(--color-surface-3)] border-[var(--color-accent-blue)] text-[var(--color-text)]'
                      : 'bg-[var(--color-surface-2)] border-[var(--color-border)] text-[var(--color-text-muted)]'
                  }`}
                >
                  <p className="text-xs font-semibold">Server Supabase (Otomatis 24/7)</p>
                  <p className="text-[11px] text-[var(--color-text-dim)] mt-0.5">
                    Kirim lewat Edge Function <code>send-telegram-reminder</code> & cron meski browser tutup.
                  </p>
                </button>
              </div>
            </div>

            {/* Bot Token (mode direct) */}
            {state.telegram.mode === 'direct' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--color-text)]">
                  Telegram Bot Token (dari @BotFather)
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      type={showBotToken ? 'text' : 'password'}
                      placeholder="Contoh: 123456789:ABCdefGHIjklMNOpqrSTUvwxYZ"
                      value={state.telegram.botToken}
                      onChange={(e) =>
                        setState((prev) => ({
                          ...prev,
                          telegram: { ...prev.telegram, botToken: e.target.value },
                        }))
                      }
                      className="pr-9 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowBotToken((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-dim)] hover:text-[var(--color-text)]"
                      aria-label={showBotToken ? 'Sembunyikan token' : 'Tampilkan token'}
                    >
                      {showBotToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <Button
                    type="button"
                    size="md"
                    variant="secondary"
                    disabled={!state.telegram.botToken.trim() || isDetectingChatId}
                    onClick={handleDetectChatId}
                    className="shrink-0"
                  >
                    {isDetectingChatId ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Search className="w-3.5 h-3.5" />
                    )}
                    Deteksi Chat ID
                  </Button>
                </div>
                <p className="text-[11px] text-[var(--color-text-dim)]">
                  Token hanya disimpan secara lokal di browser Anda (`localStorage`).
                </p>
              </div>
            )}

            {/* Chat ID & Zona Waktu */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7 space-y-1.5">
                <label className="block text-xs font-medium text-[var(--color-text)]">
                  Telegram Chat ID
                </label>
                <Input
                  type="text"
                  placeholder="Contoh: 987654321"
                  value={state.telegram.chatId}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      telegram: { ...prev.telegram, chatId: e.target.value },
                    }))
                  }
                  className="font-mono text-xs"
                />
              </div>
              <div className="sm:col-span-5 space-y-1.5">
                <label className="block text-xs font-medium text-[var(--color-text)]">
                  Zona Waktu
                </label>
                <Select
                  value={state.telegram.timezone}
                  onChange={(val) =>
                    setState((prev) => ({
                      ...prev,
                      telegram: { ...prev.telegram, timezone: val },
                    }))
                  }
                  options={[
                    { value: 'Asia/Jakarta', label: 'WIB (Asia/Jakarta)' },
                    { value: 'Asia/Makassar', label: 'WITA (Asia/Makassar)' },
                    { value: 'Asia/Jayapura', label: 'WIT (Asia/Jayapura)' },
                  ]}
                  size="md"
                />
              </div>
            </div>

            {/* Auto-trigger toggle */}
            <div className="space-y-2 pt-1">
              <label className="flex items-start gap-2.5 text-xs text-[var(--color-text-muted)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={state.telegram.enabled}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      telegram: { ...prev.telegram, enabled: e.target.checked },
                    }))
                  }
                  className="mt-0.5 rounded border-[var(--color-border-strong)]"
                />
                <span>
                  <strong className="text-[var(--color-text)]">Aktifkan Pengiriman Pengingat Telegram</strong>
                  <span className="block text-[11px] text-[var(--color-text-dim)] mt-0.5">
                    Saat aktif dan tab Snaptest terbuka, jadwal pengingat otomatis terkirim ke Telegram sesuai jam yang diatur (maksimal 1× per jadwal per hari).
                  </span>
                </span>
              </label>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-[var(--color-border)]">
              <Button
                size="sm"
                variant="secondary"
                disabled={!canSendTelegram || isSendingTelegram}
                onClick={handleSendTestTelegram}
              >
                {isSendingTelegram ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-success)]" />
                )}
                Tes Koneksi Telegram
              </Button>
              <Button
                size="sm"
                variant="primary"
                disabled={!canSendTelegram || isSendingTelegram}
                onClick={handleSendProgressReport}
              >
                <Send className="w-3.5 h-3.5" />
                Kirim Laporan Progress
              </Button>
              {state.telegram.mode === 'supabase' && (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!state.telegram.chatId.trim() || isSyncingCloud}
                  onClick={handleSyncToSupabaseCloud}
                >
                  {isSyncingCloud ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CloudUpload className="w-3.5 h-3.5" />
                  )}
                  Sinkronkan ke Cloud
                </Button>
              )}
            </div>

            {state.telegram.mode === 'supabase' && (
              <div className="p-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-accent-blue)]/25 text-[11px] text-[var(--color-text-muted)] space-y-1 leading-relaxed">
                <p className="font-semibold text-[var(--color-text)] flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-[var(--color-accent-blue)]" />
                  Catatan Setup Server Supabase (Sekali Saja)
                </p>
                <p>
                  Jalankan migrasi <code>supabase/migrations/add_cpns_telegram_reminders.sql</code>, set secret <code>TELEGRAM_BOT_TOKEN</code>, lalu deploy <code>supabase functions deploy send-telegram-reminder</code> dan jadwalkan cron tiap 5 menit ke endpoint <code>{`{ action: "run_scheduled" }`}</code>.
                </p>
              </div>
            )}
          </Card>

          {/* Preview Pesan Telegram + Riwayat Kirim */}
          <div className="lg:col-span-5 space-y-5">
            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  Preview Pesan Telegram
                </h3>
                <Badge variant="muted" className="text-[10px]">
                  Live Data
                </Badge>
              </div>
              <pre className="p-3.5 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] text-[11px] text-[var(--color-text-muted)] whitespace-pre-wrap font-sans leading-relaxed max-h-72 overflow-y-auto">
                {progressPreviewPlain}
              </pre>
            </Card>

            <Card className="space-y-3">
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Riwayat Notifikasi Telegram
              </h3>
              {state.logs.length === 0 ? (
                <p className="text-xs text-[var(--color-text-dim)]">
                  Belum ada riwayat pengiriman notifikasi.
                </p>
              ) : (
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {state.logs.slice(0, 8).map((log) => (
                    <div
                      key={log.id}
                      className="flex items-start gap-2 p-2 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] text-[11px]"
                    >
                      {log.status === 'ok' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-success)] shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-[var(--color-danger)] shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-[var(--color-text)] break-words">{log.detail}</p>
                        <p className="text-[10px] text-[var(--color-text-dim)] mt-0.5 tabular-nums">
                          {new Date(log.sentAt).toLocaleString('id-ID')}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      </section>
    </div>
  );
}
