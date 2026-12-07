import { supabase } from './supabase';
import type {
  CpnsPersonalPrepSnapshot,
  CpnsStudyCategory,
  StudyReminderSchedule,
  StudyReminderState,
  StudySessionLog,
  TelegramSendMode,
} from './cpnsStorage';

export interface ComputedStudyProgress {
  overallReadiness: number; // 0..100
  topicDone: number;
  topicTotal: number;
  topicPercent: number;
  docDone: number;
  docTotal: number;
  docPercent: number;
  byCategory: Array<{
    category: CpnsStudyCategory;
    done: number;
    total: number;
    percent: number;
    minutesTotal: number;
  }>;
  weakestCategory: CpnsStudyCategory;
  recommendedTopics: Array<{ category: CpnsStudyCategory; label: string }>;
  streakDays: number;
  todayMinutes: number;
  weekMinutes: number;
  weekActiveDays: number;
  totalMinutes: number;
  tryoutCount: number;
  avgTwk: number | null;
  avgTiu: number | null;
  avgTkp: number | null;
  avgTotal: number | null;
  bestTotal: number | null;
  targetTotal: number;
  daysUntilExam: number | null;
}

const PASSING_TWK = 65;
const PASSING_TIU = 80;
const PASSING_TKP = 166;

export function formatLocalDateISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLastNDates(n: number): string[] {
  const out: string[] = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  for (let i = n - 1; i >= 0; i--) {
    const dt = new Date(base);
    dt.setDate(base.getDate() - i);
    out.push(formatLocalDateISO(dt));
  }
  return out;
}

export function computeStudyStreak(sessions: StudySessionLog[]): number {
  const activeDates = new Set(sessions.filter((s) => s.minutes > 0).map((s) => s.date));
  if (activeDates.size === 0) return 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let cursor = new Date(today);
  // Allow streak to continue from yesterday if user hasn't studied yet today
  if (!activeDates.has(formatLocalDateISO(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!activeDates.has(formatLocalDateISO(cursor))) {
      return 0;
    }
  }

  let streak = 0;
  while (activeDates.has(formatLocalDateISO(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function computeStudyProgress(
  prep: CpnsPersonalPrepSnapshot | null,
  reminderState: StudyReminderState
): ComputedStudyProgress {
  const topics = prep?.topics ?? [];
  const docs = prep?.docs ?? [];
  const tryouts = prep?.tryouts ?? [];
  const sessions = reminderState.sessions;

  const topicDone = topics.filter((t) => t.checked).length;
  const topicTotal = topics.length;
  const topicPercent = topicTotal > 0 ? Math.round((topicDone / topicTotal) * 100) : 0;

  const docDone = docs.filter((d) => d.checked).length;
  const docTotal = docs.length;
  const docPercent = docTotal > 0 ? Math.round((docDone / docTotal) * 100) : 0;

  const categories: CpnsStudyCategory[] = ['TWK', 'TIU', 'TKP', 'SKB'];
  const byCategory = categories.map((cat) => {
    const list = topics.filter((t) => t.category === cat);
    const done = list.filter((t) => t.checked).length;
    const total = list.length;
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    const minutesTotal = sessions
      .filter((s) => s.category === cat)
      .reduce((acc, s) => acc + s.minutes, 0);
    return { category: cat, done, total, percent, minutesTotal };
  });

  const weakestCategory = [...byCategory].sort(
    (a, b) => a.percent - b.percent || a.minutesTotal - b.minutesTotal
  )[0]?.category ?? 'TIU';

  // Prioritize unchecked topics from weakest category first
  const unchecked = topics.filter((t) => !t.checked);
  const recommendedTopics = [
    ...unchecked.filter((t) => t.category === weakestCategory),
    ...unchecked.filter((t) => t.category !== weakestCategory),
  ]
    .slice(0, 3)
    .map((t) => ({ category: t.category, label: t.label }));

  const todayStr = formatLocalDateISO();
  const last7 = new Set(getLastNDates(7));
  const todayMinutes = sessions
    .filter((s) => s.date === todayStr)
    .reduce((acc, s) => acc + s.minutes, 0);
  const weekSessions = sessions.filter((s) => last7.has(s.date));
  const weekMinutes = weekSessions.reduce((acc, s) => acc + s.minutes, 0);
  const weekActiveDays = new Set(weekSessions.filter((s) => s.minutes > 0).map((s) => s.date)).size;
  const totalMinutes = sessions.reduce((acc, s) => acc + s.minutes, 0);
  const streakDays = computeStudyStreak(sessions);

  const targetTotal = (prep?.targetTwk ?? 105) + (prep?.targetTiu ?? 135) + (prep?.targetTkp ?? 195);

  let avgTwk: number | null = null;
  let avgTiu: number | null = null;
  let avgTkp: number | null = null;
  let avgTotal: number | null = null;
  let bestTotal: number | null = null;

  if (tryouts.length > 0) {
    avgTwk = Math.round(tryouts.reduce((s, t) => s + t.twk, 0) / tryouts.length);
    avgTiu = Math.round(tryouts.reduce((s, t) => s + t.tiu, 0) / tryouts.length);
    avgTkp = Math.round(tryouts.reduce((s, t) => s + t.tkp, 0) / tryouts.length);
    avgTotal = avgTwk + avgTiu + avgTkp;
    bestTotal = Math.max(...tryouts.map((t) => t.twk + t.tiu + t.tkp));
  }

  let daysUntilExam: number | null = null;
  if (prep?.examDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(`${prep.examDate}T00:00:00`);
    if (!Number.isNaN(target.getTime())) {
      daysUntilExam = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    }
  }

  // Weighted readiness score: 45% Kisi-kisi, 25% Konsistensi Mingguan, 20% Tryout vs Target, 10% Berkas
  const consistencyPercent = Math.min(
    100,
    Math.round((weekActiveDays / Math.max(1, reminderState.weeklyTargetDays)) * 100)
  );
  const tryoutPercent =
    avgTotal !== null ? Math.min(100, Math.round((avgTotal / Math.max(1, targetTotal)) * 100)) : 0;

  const overallReadiness = Math.round(
    topicPercent * 0.45 + consistencyPercent * 0.25 + tryoutPercent * 0.2 + docPercent * 0.1
  );

  return {
    overallReadiness,
    topicDone,
    topicTotal,
    topicPercent,
    docDone,
    docTotal,
    docPercent,
    byCategory,
    weakestCategory,
    recommendedTopics,
    streakDays,
    todayMinutes,
    weekMinutes,
    weekActiveDays,
    totalMinutes,
    tryoutCount: tryouts.length,
    avgTwk,
    avgTiu,
    avgTkp,
    avgTotal,
    bestTotal,
    targetTotal,
    daysUntilExam,
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function makeBar(percent: number): string {
  const filled = Math.round(Math.max(0, Math.min(100, percent)) / 10);
  return '█'.repeat(filled) + '░'.repeat(10 - filled);
}

export function buildProgressTelegramMessage(
  progress: ComputedStudyProgress,
  reminderState: StudyReminderState,
  primaryFormasiLabel?: string | null
): string {
  const dateLabel = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const lines: string[] = [
    `<b>📊 Laporan Progress Belajar CPNS 2026</b>`,
    `<i>${escapeHtml(dateLabel)}</i>`,
  ];

  if (progress.daysUntilExam !== null) {
    const countdownText =
      progress.daysUntilExam > 0
        ? `⏳ Hitung Mundur Ujian: <b>H-${progress.daysUntilExam}</b>`
        : progress.daysUntilExam === 0
        ? `🎯 <b>Hari Ujian CPNS Tiba!</b>`
        : `📅 Jadwal ujian terlewat (${Math.abs(progress.daysUntilExam)} hari lalu)`;
    lines.push(countdownText);
  }

  if (primaryFormasiLabel) {
    lines.push(`🏛 Target Utama: <b>${escapeHtml(primaryFormasiLabel)}</b>`);
  }

  lines.push('');
  lines.push(
    `<b>Kesiapan Keseluruhan: ${progress.overallReadiness}%</b>\n<code>${makeBar(progress.overallReadiness)}</code>`
  );

  lines.push('');
  lines.push(`<b>📚 Penguasaan Kisi-Kisi 674/2026 (${progress.topicDone}/${progress.topicTotal} · ${progress.topicPercent}%)</b>`);
  for (const cat of progress.byCategory) {
    lines.push(
      `• <b>${cat.category}</b>: ${cat.done}/${cat.total} (${cat.percent}%) · ${cat.minutesTotal} mnt`
    );
  }

  lines.push('');
  lines.push(`<b>🔥 Konsistensi Belajar</b>`);
  lines.push(`• Streak: <b>${progress.streakDays} hari</b> berturut-turut`);
  lines.push(
    `• Hari ini: <b>${progress.todayMinutes} / ${reminderState.dailyTargetMinutes} menit</b>`
  );
  lines.push(
    `• 7 hari terakhir: <b>${progress.weekMinutes} menit</b> (${progress.weekActiveDays}/${reminderState.weeklyTargetDays} hari aktif)`
  );

  lines.push('');
  lines.push(`<b>🎯 Performa Tryout SKD</b>`);
  if (progress.tryoutCount > 0 && progress.avgTotal !== null) {
    const passStatus =
      (progress.avgTwk ?? 0) >= PASSING_TWK &&
      (progress.avgTiu ?? 0) >= PASSING_TIU &&
      (progress.avgTkp ?? 0) >= PASSING_TKP
        ? '✅ Di atas Ambang Batas Umum'
        : '⚠️ Masih di bawah Ambang Batas Umum';
    lines.push(
      `• Rerata (${progress.tryoutCount}× TO): <b>${progress.avgTotal}</b> (TWK ${progress.avgTwk} · TIU ${progress.avgTiu} · TKP ${progress.avgTkp})`
    );
    lines.push(
      `• Skor Terbaik: <b>${progress.bestTotal}</b> / Target Pribadi: <b>${progress.targetTotal}</b>`
    );
    lines.push(`• Status: ${passStatus}`);
  } else {
    lines.push(`• Belum ada catatan tryout SKD. Yuk coba 1 paket tryout minggu ini!`);
  }

  if (progress.docTotal > 0) {
    lines.push(`• Berkas Administrasi: <b>${progress.docDone}/${progress.docTotal}</b> (${progress.docPercent}%)`);
  }

  if (progress.recommendedTopics.length > 0) {
    lines.push('');
    lines.push(`<b>💡 Rekomendasi Fokus Berikutnya (Prioritas ${progress.weakestCategory})</b>`);
    for (const rec of progress.recommendedTopics) {
      lines.push(`- [${rec.category}] ${escapeHtml(rec.label)}`);
    }
  }

  lines.push('');
  lines.push(`<i>Dikirim dari Snaptest CPNS 2026</i>`);
  return lines.join('\n');
}

export function buildReminderTelegramMessage(
  schedule: StudyReminderSchedule,
  progress: ComputedStudyProgress,
  reminderState: StudyReminderState
): string {
  const lines: string[] = [
    `<b>⏰ Pengingat Belajar CPNS 2026 (${schedule.time})</b>`,
    `📌 Agenda: <b>${escapeHtml(schedule.label)}</b>`,
    `🏷 Fokus Materi: <b>${schedule.category}</b>`,
    `🎯 Target Harian: ${progress.todayMinutes}/${reminderState.dailyTargetMinutes} menit`,
  ];

  if (schedule.includeProgressSummary) {
    lines.push('');
    lines.push(
      `📈 Progress Kisi-Kisi: <b>${progress.topicDone}/${progress.topicTotal} (${progress.topicPercent}%)</b> · Streak <b>${progress.streakDays} hari</b>`
    );
    if (progress.recommendedTopics.length > 0) {
      const top = progress.recommendedTopics[0];
      lines.push(`💡 Saran topik: [${top.category}] ${escapeHtml(top.label)}`);
    }
  }

  lines.push('');
  lines.push(`<i>Semangat! Sedikit demi sedikit tapi konsisten menuju NIP 2026.</i>`);
  return lines.join('\n');
}

export async function detectTelegramChatId(botToken: string): Promise<{
  chatId: string;
  username?: string;
  firstName?: string;
}> {
  const token = botToken.trim();
  if (!token) {
    throw new Error('Masukkan Bot Token dari @BotFather terlebih dahulu.');
  }

  const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/getUpdates?limit=20`);
  const data = await res.json();
  if (!data?.ok) {
    throw new Error(data?.description || 'Token bot Telegram tidak valid.');
  }

  const updates: any[] = Array.isArray(data.result) ? data.result : [];
  for (let i = updates.length - 1; i >= 0; i--) {
    const chat =
      updates[i]?.message?.chat ??
      updates[i]?.my_chat_member?.chat ??
      updates[i]?.channel_post?.chat;
    if (chat?.id) {
      return {
        chatId: String(chat.id),
        username: chat.username,
        firstName: chat.first_name || chat.title,
      };
    }
  }

  throw new Error(
    'Belum ada pesan masuk ke bot. Buka bot Anda di Telegram lalu kirim pesan "/start", kemudian klik Deteksi lagi.'
  );
}

export async function sendTelegramNotification(params: {
  mode: TelegramSendMode;
  botToken: string;
  chatId: string;
  text: string;
}): Promise<{ ok: true; messageId?: number }> {
  const chatId = params.chatId.trim();
  if (!chatId) {
    throw new Error('Chat ID Telegram wajib diisi.');
  }

  if (params.mode === 'supabase') {
    const { data, error } = await supabase.functions.invoke('send-telegram-reminder', {
      body: {
        chat_id: chatId,
        text: params.text,
        parse_mode: 'HTML',
      },
    });
    if (error) {
      throw new Error(error.message || 'Gagal memanggil Edge Function send-telegram-reminder.');
    }
    if (data?.error) {
      throw new Error(data.error);
    }
    return { ok: true, messageId: data?.message_id };
  }

  const token = params.botToken.trim();
  if (!token) {
    throw new Error('Bot Token Telegram wajib diisi untuk mode kirim langsung.');
  }

  const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: params.text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    }),
  });

  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.description || `Telegram API error (${res.status}).`);
  }

  return { ok: true, messageId: data?.result?.message_id };
}
