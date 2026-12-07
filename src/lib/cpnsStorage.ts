export interface SavedFormasiStorage {
  savedIds: string[];
  notes: Record<string, string>;
  primaryId?: string | null;
}

export type CpnsStudyCategory = 'TWK' | 'TIU' | 'TKP' | 'SKB';

export interface CpnsDocItem {
  id: string;
  label: string;
  checked: boolean;
  custom?: boolean;
}

export interface CpnsStudyTopic {
  id: string;
  category: CpnsStudyCategory;
  label: string;
  checked: boolean;
  custom?: boolean;
}

export interface CpnsTryoutLog {
  id: string;
  date: string;
  title: string;
  twk: number;
  tiu: number;
  tkp: number;
}

export interface CpnsPersonalPrepSnapshot {
  myProdi: string;
  examDate: string;
  targetTwk: number;
  targetTiu: number;
  targetTkp: number;
  docs: CpnsDocItem[];
  topics: CpnsStudyTopic[];
  tryouts: CpnsTryoutLog[];
  personalMemo: string;
}

export interface StudySessionLog {
  id: string;
  date: string; // YYYY-MM-DD
  category: CpnsStudyCategory;
  minutes: number;
  topic: string;
  note?: string;
}

export interface StudyReminderSchedule {
  id: string;
  label: string;
  time: string; // HH:MM (24h)
  days: number[]; // 0=Min .. 6=Sab
  category: CpnsStudyCategory | 'Campuran';
  enabled: boolean;
  includeProgressSummary: boolean;
}

export type TelegramSendMode = 'direct' | 'supabase';

export interface TelegramNotificationLog {
  id: string;
  sentAt: string;
  kind: 'test' | 'progress' | 'reminder';
  status: 'ok' | 'error';
  detail: string;
}

export interface StudyReminderState {
  dailyTargetMinutes: number;
  weeklyTargetDays: number;
  sessions: StudySessionLog[];
  reminders: StudyReminderSchedule[];
  telegram: {
    enabled: boolean;
    mode: TelegramSendMode;
    botToken: string;
    chatId: string;
    botUsername?: string;
    autoBrowserTrigger: boolean;
    browserNotificationEnabled: boolean;
    timezone: string;
    lastSentAt: string | null;
    lastSentKeys: Record<string, string>; // scheduleId -> YYYY-MM-DD
  };
  logs: TelegramNotificationLog[];
}

export const SAVED_FORMASI_STORAGE_KEY = 'snaptest_cpns_2026_saved_formasi';
export const PERSONAL_PREP_STORAGE_KEY = 'snaptest_cpns_2026_personal_prep';
export const STUDY_REMINDER_STORAGE_KEY = 'snaptest_cpns_2026_study_reminder';

export const DEFAULT_STUDY_REMINDERS: StudyReminderSchedule[] = [
  {
    id: 'rem-evening-tiu',
    label: 'Latihan rutin TIU (Penalaran Induktif, Silogisme & Matriks)',
    time: '19:30',
    days: [1, 2, 3, 4, 5],
    category: 'TIU',
    enabled: true,
    includeProgressSummary: true,
  },
  {
    id: 'rem-morning-twk-tkp',
    label: 'Review TWK (Empat Konsensus) & Latihan TKP',
    time: '07:00',
    days: [6, 0],
    category: 'Campuran',
    enabled: true,
    includeProgressSummary: true,
  },
];

export const DEFAULT_STUDY_REMINDER_STATE: StudyReminderState = {
  dailyTargetMinutes: 60,
  weeklyTargetDays: 5,
  sessions: [],
  reminders: DEFAULT_STUDY_REMINDERS,
  telegram: {
    enabled: false,
    mode: 'direct',
    botToken: '',
    chatId: '',
    botUsername: '',
    autoBrowserTrigger: true,
    browserNotificationEnabled: false,
    timezone: 'Asia/Jakarta',
    lastSentAt: null,
    lastSentKeys: {},
  },
  logs: [],
};

function normalizeLegacyId(rawId: unknown): string | null {
  if (typeof rawId === 'string' && rawId.trim()) return rawId.trim();
  if (typeof rawId === 'number' && Number.isFinite(rawId)) return `bps-${rawId}`;
  return null;
}

export function loadSavedFormasiStorage(): SavedFormasiStorage {
  if (typeof window === 'undefined') {
    return { savedIds: [], notes: {}, primaryId: null };
  }
  try {
    const raw = window.localStorage.getItem(SAVED_FORMASI_STORAGE_KEY);
    if (!raw) return { savedIds: [], notes: {}, primaryId: null };
    const parsed = JSON.parse(raw);

    const savedIds: string[] = Array.isArray(parsed?.savedIds)
      ? Array.from(
          new Set(
            parsed.savedIds
              .map(normalizeLegacyId)
              .filter((id: string | null): id is string => Boolean(id))
          )
        )
      : [];

    const notes: Record<string, string> = {};
    if (parsed?.notes && typeof parsed.notes === 'object') {
      for (const [k, v] of Object.entries(parsed.notes)) {
        if (typeof v !== 'string' || !v.trim()) continue;
        const normalizedKey = /^\d+$/.test(k) ? `bps-${k}` : k;
        notes[normalizedKey] = v;
      }
    }

    const primaryId =
      typeof parsed?.primaryId === 'string' && savedIds.includes(parsed.primaryId)
        ? parsed.primaryId
        : null;

    return { savedIds, notes, primaryId };
  } catch {
    return { savedIds: [], notes: {}, primaryId: null };
  }
}

export function persistSavedFormasiStorage(payload: SavedFormasiStorage) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVED_FORMASI_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function loadPersonalPrepSnapshot(): CpnsPersonalPrepSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PERSONAL_PREP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      myProdi: typeof parsed?.myProdi === 'string' ? parsed.myProdi : '',
      examDate: typeof parsed?.examDate === 'string' ? parsed.examDate : '',
      targetTwk: typeof parsed?.targetTwk === 'number' ? parsed.targetTwk : 105,
      targetTiu: typeof parsed?.targetTiu === 'number' ? parsed.targetTiu : 135,
      targetTkp: typeof parsed?.targetTkp === 'number' ? parsed.targetTkp : 195,
      docs: Array.isArray(parsed?.docs) ? parsed.docs : [],
      topics: Array.isArray(parsed?.topics) ? parsed.topics : [],
      tryouts: Array.isArray(parsed?.tryouts) ? parsed.tryouts : [],
      personalMemo: typeof parsed?.personalMemo === 'string' ? parsed.personalMemo : '',
    };
  } catch {
    return null;
  }
}

export function loadStudyReminderState(): StudyReminderState {
  if (typeof window === 'undefined') return DEFAULT_STUDY_REMINDER_STATE;
  try {
    const raw = window.localStorage.getItem(STUDY_REMINDER_STORAGE_KEY);
    if (!raw) return DEFAULT_STUDY_REMINDER_STATE;
    const parsed = JSON.parse(raw);
    return {
      dailyTargetMinutes:
        typeof parsed?.dailyTargetMinutes === 'number' && parsed.dailyTargetMinutes >= 10
          ? parsed.dailyTargetMinutes
          : 60,
      weeklyTargetDays:
        typeof parsed?.weeklyTargetDays === 'number' &&
        parsed.weeklyTargetDays >= 1 &&
        parsed.weeklyTargetDays <= 7
          ? parsed.weeklyTargetDays
          : 5,
      sessions: Array.isArray(parsed?.sessions) ? parsed.sessions : [],
      reminders:
        Array.isArray(parsed?.reminders) && parsed.reminders.length > 0
          ? parsed.reminders
          : DEFAULT_STUDY_REMINDERS,
      telegram: {
        enabled: Boolean(parsed?.telegram?.enabled),
        mode: parsed?.telegram?.mode === 'supabase' ? 'supabase' : 'direct',
        botToken: typeof parsed?.telegram?.botToken === 'string' ? parsed.telegram.botToken : '',
        chatId: typeof parsed?.telegram?.chatId === 'string' ? parsed.telegram.chatId : '',
        botUsername:
          typeof parsed?.telegram?.botUsername === 'string' ? parsed.telegram.botUsername : '',
        autoBrowserTrigger:
          typeof parsed?.telegram?.autoBrowserTrigger === 'boolean'
            ? parsed.telegram.autoBrowserTrigger
            : true,
        browserNotificationEnabled: Boolean(parsed?.telegram?.browserNotificationEnabled),
        timezone:
          typeof parsed?.telegram?.timezone === 'string' && parsed.telegram.timezone
            ? parsed.telegram.timezone
            : 'Asia/Jakarta',
        lastSentAt:
          typeof parsed?.telegram?.lastSentAt === 'string' ? parsed.telegram.lastSentAt : null,
        lastSentKeys:
          parsed?.telegram?.lastSentKeys && typeof parsed.telegram.lastSentKeys === 'object'
            ? parsed.telegram.lastSentKeys
            : {},
      },
      logs: Array.isArray(parsed?.logs) ? parsed.logs.slice(0, 30) : [],
    };
  } catch {
    return DEFAULT_STUDY_REMINDER_STATE;
  }
}

export function persistStudyReminderState(state: StudyReminderState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STUDY_REMINDER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}
