import React, { useState, useMemo, useEffect } from 'react';
import { Button, Card, Badge, Input, Select, Textarea } from '../ui';
import { useToast } from '../../hooks/useToast';
import { useStore } from '../../hooks/useStore';
import {
  User,
  Target,
  Bookmark,
  Star,
  Trash2,
  Plus,
  CheckCircle2,
  Circle,
  FileCheck2,
  BookOpen,
  TrendingUp,
  Calendar,
  ArrowRight,
  Download,
  StickyNote,
  MapPin,
  GraduationCap,
} from 'lucide-react';
import { allFormasi2026, type Formasi2026Item } from '../../assets/file_cpns_2026';
import {
  loadSavedFormasiStorage,
  persistSavedFormasiStorage,
} from '../../lib/cpnsStorage';

type StudyCategory = 'TWK' | 'TIU' | 'TKP' | 'SKB';

interface DocItem {
  id: string;
  label: string;
  checked: boolean;
  custom?: boolean;
}

interface StudyTopic {
  id: string;
  category: StudyCategory;
  label: string;
  checked: boolean;
  custom?: boolean;
}

interface TryoutLog {
  id: string;
  date: string;
  title: string;
  twk: number;
  tiu: number;
  tkp: number;
}

interface PersonalPrepState {
  myProdi: string;
  examDate: string;
  targetTwk: number;
  targetTiu: number;
  targetTkp: number;
  docs: DocItem[];
  topics: StudyTopic[];
  tryouts: TryoutLog[];
  personalMemo: string;
}

const PREP_STORAGE_KEY = 'snaptest_cpns_2026_personal_prep';

const DEFAULT_DOCS: DocItem[] = [
  { id: 'doc-ktp', label: 'KTP Elektronik / Surat Keterangan Dukcapil', checked: false },
  { id: 'doc-kk', label: 'Kartu Keluarga (KK) terbaru', checked: false },
  { id: 'doc-foto', label: 'Pas foto formal latar belakang merah', checked: false },
  { id: 'doc-swafoto', label: 'Swafoto (selfie) sesuai ketentuan SSCASN', checked: false },
  { id: 'doc-ijazah', label: 'Scan Ijazah asli & Transkrip Nilai asli', checked: false },
  { id: 'doc-akreditasi', label: 'Bukti akreditasi PT & Prodi saat kelulusan (BAN-PT/LAM)', checked: false },
  { id: 'doc-lamaran', label: 'Surat Lamaran & Surat Pernyataan Instansi (e-meterai)', checked: false },
  { id: 'doc-sertifikat', label: 'Sertifikat pendukung / TOEFL / STR (bila disyaratkan)', checked: false },
];

const DEFAULT_TOPICS: StudyTopic[] = [
  // TWK (KepmenPANRB No. 674/2026)
  { id: 'twk-1', category: 'TWK', label: 'Nasionalisme & Wawasan Kebangsaan', checked: false },
  { id: 'twk-2', category: 'TWK', label: 'Integritas & Etika ASN', checked: false },
  { id: 'twk-3', category: 'TWK', label: 'Bela Negara & Sistem Pertahanan', checked: false },
  { id: 'twk-4', category: 'TWK', label: 'Empat Konsensus Kebangsaan (Pancasila, UUD 1945, NKRI, Bhinneka)', checked: false },
  { id: 'twk-5', category: 'TWK', label: 'Bahasa Indonesia (kebahasaan, berbahasa, evaluasi & refleksi informasi)', checked: false },
  // TIU (KepmenPANRB No. 674/2026)
  { id: 'tiu-1', category: 'TIU', label: 'Verbal: Silogisme, Penalaran Induktif, & Analitis', checked: false },
  { id: 'tiu-2', category: 'TIU', label: 'Numerik: Berhitung Cepat & Deret Angka', checked: false },
  { id: 'tiu-3', category: 'TIU', label: 'Numerik: Perbandingan Kuantitatif & Soal Cerita', checked: false },
  { id: 'tiu-4', category: 'TIU', label: 'Figural: Serial, Analogi, & Penalaran Matriks', checked: false },
  // TKP (KepmenPANRB No. 674/2026)
  { id: 'tkp-1', category: 'TKP', label: 'Pelayanan Publik & Jejaring Kerja', checked: false },
  { id: 'tkp-2', category: 'TKP', label: 'Sosial Budaya & Adaptasi Perkembangan TIK', checked: false },
  { id: 'tkp-3', category: 'TKP', label: 'Profesionalisme & Anti Radikalisme', checked: false },
  // SKB
  { id: 'skb-1', category: 'SKB', label: 'Kisi-kisi kompetensi teknis sesuai jabatan incaran', checked: false },
  { id: 'skb-2', category: 'SKB', label: 'Regulasi, tugas pokok, & fungsi instansi tujuan', checked: false },
  { id: 'skb-3', category: 'SKB', label: 'Latihan soal & studi kasus CAT SKB (80/100 soal)', checked: false },
];

const LEGACY_TOPIC_MIGRATIONS: Record<string, { oldLabel: string; newLabel: string }> = {
  'twk-4': {
    oldLabel: 'Pilar Negara (Pancasila, UUD 1945, NKRI, Bhinneka)',
    newLabel: 'Empat Konsensus Kebangsaan (Pancasila, UUD 1945, NKRI, Bhinneka)',
  },
  'twk-5': {
    oldLabel: 'Bahasa Negara (EYD, kalimat efektif, penalaran bacaan)',
    newLabel: 'Bahasa Indonesia (kebahasaan, berbahasa, evaluasi & refleksi informasi)',
  },
  'tiu-1': {
    oldLabel: 'Verbal: Analogi, Silogisme, & Penalaran Analitis',
    newLabel: 'Verbal: Silogisme, Penalaran Induktif, & Analitis',
  },
  'tiu-4': {
    oldLabel: 'Figural: Analogi, Ketidaksamaan, & Serial Gambar',
    newLabel: 'Figural: Serial, Analogi, & Penalaran Matriks',
  },
  'tkp-2': {
    oldLabel: 'Sosial Budaya & Teknologi Informasi (TIK)',
    newLabel: 'Sosial Budaya & Adaptasi Perkembangan TIK',
  },
};

function migrateLegacyTopics(savedTopics: StudyTopic[]): StudyTopic[] {
  return savedTopics.map((topic) => {
    const migration = LEGACY_TOPIC_MIGRATIONS[topic.id];
    if (migration && topic.label === migration.oldLabel) {
      return { ...topic, label: migration.newLabel };
    }
    return topic;
  });
}

function loadPrepState(): PersonalPrepState {
  const fallback: PersonalPrepState = {
    myProdi: '',
    examDate: '',
    targetTwk: 105,
    targetTiu: 135,
    targetTkp: 195,
    docs: DEFAULT_DOCS,
    topics: DEFAULT_TOPICS,
    tryouts: [],
    personalMemo: '',
  };

  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(PREP_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      myProdi: typeof parsed?.myProdi === 'string' ? parsed.myProdi : '',
      examDate: typeof parsed?.examDate === 'string' ? parsed.examDate : '',
      targetTwk: typeof parsed?.targetTwk === 'number' ? parsed.targetTwk : 105,
      targetTiu: typeof parsed?.targetTiu === 'number' ? parsed.targetTiu : 135,
      targetTkp: typeof parsed?.targetTkp === 'number' ? parsed.targetTkp : 195,
      docs: Array.isArray(parsed?.docs) && parsed.docs.length > 0 ? parsed.docs : DEFAULT_DOCS,
      topics:
        Array.isArray(parsed?.topics) && parsed.topics.length > 0
          ? migrateLegacyTopics(parsed.topics)
          : DEFAULT_TOPICS,
      tryouts: Array.isArray(parsed?.tryouts) ? parsed.tryouts : [],
      personalMemo: typeof parsed?.personalMemo === 'string' ? parsed.personalMemo : '',
    };
  } catch {
    return fallback;
  }
}

const PASSING_TWK = 65;
const PASSING_TIU = 80;
const PASSING_TKP = 166;

export function HalamanSayaSection({
  store,
  onOpenFormasi,
}: {
  store?: ReturnType<typeof useStore>;
  onOpenFormasi: (prodi?: string) => void;
}) {
  const { toast } = useToast();

  // Personal prep state
  const [prep, setPrep] = useState<PersonalPrepState>(() => loadPrepState());

  // Synced saved formations from Formasi 2026
  const [savedStorage, setSavedStorage] = useState(() => loadSavedFormasiStorage());

  // Quick input states
  const [newDocLabel, setNewDocLabel] = useState('');
  const [newTopicLabel, setNewTopicLabel] = useState('');
  const [newTopicCategory, setNewTopicCategory] = useState<StudyCategory>('SKB');
  const [topicFilter, setTopicFilter] = useState<'ALL' | StudyCategory>('ALL');

  // New tryout log form state
  const [toTitle, setToTitle] = useState('');
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [toTwk, setToTwk] = useState('85');
  const [toTiu, setToTiu] = useState('100');
  const [toTkp, setToTkp] = useState('180');

  // Persist personal prep state
  useEffect(() => {
    try {
      window.localStorage.setItem(PREP_STORAGE_KEY, JSON.stringify(prep));
    } catch {
      // ignore storage quota errors
    }
  }, [prep]);

  // Persist saved formations when modified from Halaman Saya
  const updateSavedFormasi = (
    updater: (prev: ReturnType<typeof loadSavedFormasiStorage>) => ReturnType<typeof loadSavedFormasiStorage>
  ) => {
    setSavedStorage((prev) => {
      const next = updater(prev);
      persistSavedFormasiStorage(next);
      return next;
    });
  };

  // All unique prodi across loaded 2026 datasets
  const prodiOptions = useMemo(() => {
    const set = new Set<string>();
    allFormasi2026.forEach((f) => f.kualifikasi_pendidikan.forEach((p) => set.add(p)));
    const sorted = Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
    return [
      { value: '', label: 'Pilih program studi Anda...' },
      ...sorted.map((p) => ({ value: p, label: p })),
    ];
  }, []);

  // Eligible formations count for user's selected prodi
  const prodiMatchStats = useMemo(() => {
    if (!prep.myProdi) return null;
    let units = 0;
    let seats = 0;
    for (const item of allFormasi2026) {
      if (item.kualifikasi_pendidikan.includes(prep.myProdi)) {
        units += 1;
        seats += item.total_formasi;
      }
    }
    return { units, seats };
  }, [prep.myProdi]);

  // Saved formations resolved & ordered with primary pinned first
  const savedItems = useMemo(() => {
    const resolved = savedStorage.savedIds
      .map((id) => allFormasi2026.find((f) => f.id === id))
      .filter((item): item is Formasi2026Item => Boolean(item));

    if (!savedStorage.primaryId) return resolved;
    return [...resolved].sort((a, b) => {
      if (a.id === savedStorage.primaryId) return -1;
      if (b.id === savedStorage.primaryId) return 1;
      return 0;
    });
  }, [savedStorage.savedIds, savedStorage.primaryId]);

  const savedTotalKuota = useMemo(
    () => savedItems.reduce((sum, item) => sum + item.total_formasi, 0),
    [savedItems]
  );

  // Countdown days to examDate
  const countdownInfo = useMemo(() => {
    if (!prep.examDate) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(`${prep.examDate}T00:00:00`);
    if (Number.isNaN(target.getTime())) return null;
    const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays;
  }, [prep.examDate]);

  // Checklist progress metrics
  const docDone = prep.docs.filter((d) => d.checked).length;
  const docPercent = prep.docs.length > 0 ? Math.round((docDone / prep.docs.length) * 100) : 0;

  const topicDone = prep.topics.filter((t) => t.checked).length;
  const topicPercent = prep.topics.length > 0 ? Math.round((topicDone / prep.topics.length) * 100) : 0;

  const topicCategoryProgress = useMemo(() => {
    const categories: StudyCategory[] = ['TWK', 'TIU', 'TKP', 'SKB'];
    return categories.map((cat) => {
      const list = prep.topics.filter((t) => t.category === cat);
      const done = list.filter((t) => t.checked).length;
      return { category: cat, done, total: list.length };
    });
  }, [prep.topics]);

  // Tryout statistics
  const targetTotal = prep.targetTwk + prep.targetTiu + prep.targetTkp;

  const tryoutStats = useMemo(() => {
    if (prep.tryouts.length === 0) return null;
    const totals = prep.tryouts.map((t) => t.twk + t.tiu + t.tkp);
    const bestTotal = Math.max(...totals);
    const avgTwk = Math.round(prep.tryouts.reduce((s, t) => s + t.twk, 0) / prep.tryouts.length);
    const avgTiu = Math.round(prep.tryouts.reduce((s, t) => s + t.tiu, 0) / prep.tryouts.length);
    const avgTkp = Math.round(prep.tryouts.reduce((s, t) => s + t.tkp, 0) / prep.tryouts.length);
    const avgTotal = avgTwk + avgTiu + avgTkp;
    const passedCount = prep.tryouts.filter(
      (t) => t.twk >= PASSING_TWK && t.tiu >= PASSING_TIU && t.tkp >= PASSING_TKP
    ).length;
    return {
      count: prep.tryouts.length,
      bestTotal,
      avgTwk,
      avgTiu,
      avgTkp,
      avgTotal,
      passedCount,
      latest: prep.tryouts[0],
    };
  }, [prep.tryouts]);

  const snaptestAttemptCount = store?.attempts?.length ?? 0;

  // Handlers
  const handleTogglePinPrimary = (id: string) => {
    updateSavedFormasi((prev) => ({
      ...prev,
      primaryId: prev.primaryId === id ? null : id,
    }));
  };

  const handleRemoveSavedFormasi = (item: Formasi2026Item) => {
    updateSavedFormasi((prev) => ({
      ...prev,
      savedIds: prev.savedIds.filter((x) => x !== item.id),
      primaryId: prev.primaryId === item.id ? null : prev.primaryId,
    }));
    toast({
      type: 'info',
      title: 'Formasi dihapus dari incaran',
      description: `${item.jabatan} — ${item.unit_kerja}`,
      duration: 2400,
    });
  };

  const handleAddDoc = () => {
    const label = newDocLabel.trim();
    if (!label) return;
    setPrep((prev) => ({
      ...prev,
      docs: [
        ...prev.docs,
        { id: `doc-${Date.now()}`, label, checked: false, custom: true },
      ],
    }));
    setNewDocLabel('');
  };

  const handleToggleDoc = (id: string) => {
    setPrep((prev) => ({
      ...prev,
      docs: prev.docs.map((d) => (d.id === id ? { ...d, checked: !d.checked } : d)),
    }));
  };

  const handleDeleteDoc = (id: string) => {
    setPrep((prev) => ({
      ...prev,
      docs: prev.docs.filter((d) => d.id !== id),
    }));
  };

  const handleAddTopic = () => {
    const label = newTopicLabel.trim();
    if (!label) return;
    setPrep((prev) => ({
      ...prev,
      topics: [
        ...prev.topics,
        {
          id: `topic-${Date.now()}`,
          category: newTopicCategory,
          label,
          checked: false,
          custom: true,
        },
      ],
    }));
    setNewTopicLabel('');
  };

  const handleToggleTopic = (id: string) => {
    setPrep((prev) => ({
      ...prev,
      topics: prev.topics.map((t) => (t.id === id ? { ...t, checked: !t.checked } : t)),
    }));
  };

  const handleDeleteTopic = (id: string) => {
    setPrep((prev) => ({
      ...prev,
      topics: prev.topics.filter((t) => t.id !== id),
    }));
  };

  const handleAddTryout = (e: React.FormEvent) => {
    e.preventDefault();
    const twk = Math.max(0, Math.min(150, Number(toTwk) || 0));
    const tiu = Math.max(0, Math.min(175, Number(toTiu) || 0));
    const tkp = Math.max(0, Math.min(225, Number(toTkp) || 0));
    const title = toTitle.trim() || `Tryout SKD #${prep.tryouts.length + 1}`;
    const entry: TryoutLog = {
      id: `to-${Date.now()}`,
      date: toDate || new Date().toISOString().slice(0, 10),
      title,
      twk,
      tiu,
      tkp,
    };
    setPrep((prev) => ({
      ...prev,
      tryouts: [entry, ...prev.tryouts],
    }));
    setToTitle('');
    toast({
      type: 'success',
      title: 'Log tryout ditambahkan',
      description: `${title} — Total SKD ${twk + tiu + tkp}`,
      duration: 2400,
    });
  };

  const handleDeleteTryout = (id: string) => {
    setPrep((prev) => ({
      ...prev,
      tryouts: prev.tryouts.filter((t) => t.id !== id),
    }));
  };

  const handleExportPrepBackup = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      profile: {
        prodi: prep.myProdi,
        examDate: prep.examDate,
        targetSkd: {
          twk: prep.targetTwk,
          tiu: prep.targetTiu,
          tkp: prep.targetTkp,
          total: targetTotal,
        },
      },
      savedFormasi: savedItems.map((item) => ({
        id: item.id,
        isPrioritasUtama: item.id === savedStorage.primaryId,
        instansi: item.instansi,
        jabatan: item.jabatan,
        unit_kerja: item.unit_kerja,
        lokasi_formasi: item.lokasi_formasi,
        total_formasi: item.total_formasi,
        catatan: savedStorage.notes[item.id] || '',
      })),
      tryoutLogs: prep.tryouts,
      berkasChecklist: prep.docs,
      materiChecklist: prep.topics,
      catatanPribadi: prep.personalMemo,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'persiapan-cpns-2026-saya.json';
    a.click();
    URL.revokeObjectURL(url);
    toast({
      type: 'success',
      title: 'Backup persiapan diunduh',
      description: 'Seluruh data persiapan CPNS Anda tersimpan dalam file JSON.',
    });
  };

  const visibleTopics = useMemo(
    () =>
      topicFilter === 'ALL'
        ? prep.topics
        : prep.topics.filter((t) => t.category === topicFilter),
    [prep.topics, topicFilter]
  );

  return (
    <div className="space-y-8">
      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)]">
          <p className="text-xs text-[var(--color-text-dim)]">Formasi Incaran</p>
          <p className="text-2xl font-bold text-[var(--color-warning)] mt-1 tabular-nums leading-none">
            {savedItems.length}
            <span className="text-xs text-[var(--color-text-dim)] font-normal ml-1.5">pilihan</span>
          </p>
          <p className="text-[11px] text-[var(--color-text-dim)] mt-2 tabular-nums">
            {savedItems.length > 0
              ? `Total ${savedTotalKuota.toLocaleString('id-ID')} kuota tersedia`
              : 'Belum ada formasi disimpan'}
          </p>
        </div>

        <div className="p-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)]">
          <p className="text-xs text-[var(--color-text-dim)]">Kesiapan Berkas</p>
          <p className="text-2xl font-bold text-[var(--color-text)] mt-1 tabular-nums leading-none">
            {docPercent}%
            <span className="text-xs text-[var(--color-text-dim)] font-normal ml-1.5">
              ({docDone}/{prep.docs.length})
            </span>
          </p>
          <div className="w-full h-1.5 bg-[var(--color-surface-2)] rounded-full overflow-hidden mt-2.5">
            <div
              className="h-full bg-[var(--color-success)] rounded-full transition-all"
              style={{ width: `${docPercent}%` }}
            />
          </div>
        </div>

        <div className="p-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)]">
          <p className="text-xs text-[var(--color-text-dim)]">Progres Materi</p>
          <p className="text-2xl font-bold text-[var(--color-text)] mt-1 tabular-nums leading-none">
            {topicPercent}%
            <span className="text-xs text-[var(--color-text-dim)] font-normal ml-1.5">
              ({topicDone}/{prep.topics.length})
            </span>
          </p>
          <div className="w-full h-1.5 bg-[var(--color-surface-2)] rounded-full overflow-hidden mt-2.5">
            <div
              className="h-full bg-[var(--color-accent-blue)] rounded-full transition-all"
              style={{ width: `${topicPercent}%` }}
            />
          </div>
        </div>

        <div className="p-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)]">
          <p className="text-xs text-[var(--color-text-dim)]">
            {tryoutStats ? 'Skor SKD Terbaik' : 'Target Skor SKD'}
          </p>
          <p className="text-2xl font-bold text-[var(--color-success)] mt-1 tabular-nums leading-none">
            {tryoutStats ? tryoutStats.bestTotal : targetTotal}
            <span className="text-xs text-[var(--color-text-dim)] font-normal ml-1.5">/ 550</span>
          </p>
          <p className="text-[11px] text-[var(--color-text-dim)] mt-2 tabular-nums">
            {tryoutStats
              ? `Rerata ${tryoutStats.avgTotal} · ${tryoutStats.passedCount}/${tryoutStats.count} lolos PG`
              : countdownInfo !== null
              ? countdownInfo > 0
                ? `H-${countdownInfo} menuju target SKD`
                : countdownInfo === 0
                ? 'Target SKD hari ini'
                : 'Target tanggal sudah terlewati'
              : `Target pribadi: ${targetTotal} poin`}
          </p>
        </div>
      </div>

      {/* Row 1: Profil & Target + Formasi Incaran */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profil & Target Saya */}
        <Card className="lg:col-span-5 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-text)] flex items-center gap-2">
                <Target className="w-4 h-4 text-[var(--color-accent-blue)]" />
                Profil & Target CPNS 2026
              </h2>
              <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
                Sesuaikan kualifikasi prodi, jadwal, dan target skor pribadi Anda.
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={handleExportPrepBackup} title="Unduh backup data persiapan">
              <Download className="w-3.5 h-3.5" />
              Backup
            </Button>
          </div>

          {/* Program Studi Saya */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[var(--color-text-muted)]">
              Program Studi / Kualifikasi Pendidikan Saya
            </label>
            <Select
              value={prep.myProdi}
              onChange={(val) => setPrep((prev) => ({ ...prev, myProdi: val }))}
              options={prodiOptions}
              placeholder="Pilih program studi Anda..."
              size="md"
              searchable
              searchPlaceholder="Cari program studi..."
            />
            {prodiMatchStats && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] text-xs">
                <span className="text-[var(--color-text-muted)] flex items-center gap-1.5 min-w-0">
                  <GraduationCap className="w-3.5 h-3.5 text-[var(--color-accent-blue)] shrink-0" />
                  <span className="truncate">
                    Cocok di <strong className="text-[var(--color-text)]">{prodiMatchStats.units}</strong> unit ({prodiMatchStats.seats.toLocaleString('id-ID')} kuota)
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onOpenFormasi(prep.myProdi)}
                  className="inline-flex items-center gap-1 text-[var(--color-accent-blue)] hover:underline font-medium shrink-0"
                >
                  Lihat
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          {/* Target Tanggal Ujian */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-[var(--color-text-muted)] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Target Tanggal Ujian SKD
              </label>
              {countdownInfo !== null && (
                <Badge variant={countdownInfo > 14 ? 'info' : countdownInfo >= 0 ? 'warning' : 'muted'}>
                  {countdownInfo > 0
                    ? `H-${countdownInfo} hari`
                    : countdownInfo === 0
                    ? 'Hari ini'
                    : `Lewat ${Math.abs(countdownInfo)} hari`}
                </Badge>
              )}
            </div>
            <Input
              type="date"
              value={prep.examDate}
              onChange={(e) => setPrep((prev) => ({ ...prev, examDate: e.target.value }))}
            />
          </div>

          {/* Target Skor SKD */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--color-text-muted)]">Target Skor SKD Pribadi</span>
              <span className="font-mono text-[var(--color-text)] tabular-nums">
                Total: <strong>{targetTotal}</strong> <span className="text-[var(--color-text-dim)]">(PG: 311)</span>
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] text-[var(--color-text-dim)] mb-1">
                  TWK (Min 65)
                </label>
                <Input
                  type="number"
                  min={0}
                  max={150}
                  value={prep.targetTwk}
                  onChange={(e) =>
                    setPrep((prev) => ({
                      ...prev,
                      targetTwk: Math.max(0, Math.min(150, Number(e.target.value) || 0)),
                    }))
                  }
                  className="tabular-nums text-center"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--color-text-dim)] mb-1">
                  TIU (Min 80)
                </label>
                <Input
                  type="number"
                  min={0}
                  max={175}
                  value={prep.targetTiu}
                  onChange={(e) =>
                    setPrep((prev) => ({
                      ...prev,
                      targetTiu: Math.max(0, Math.min(175, Number(e.target.value) || 0)),
                    }))
                  }
                  className="tabular-nums text-center"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--color-text-dim)] mb-1">
                  TKP (Min 166)
                </label>
                <Input
                  type="number"
                  min={0}
                  max={225}
                  value={prep.targetTkp}
                  onChange={(e) =>
                    setPrep((prev) => ({
                      ...prev,
                      targetTkp: Math.max(0, Math.min(225, Number(e.target.value) || 0)),
                    }))
                  }
                  className="tabular-nums text-center"
                />
              </div>
            </div>
            {snaptestAttemptCount > 0 && (
              <p className="text-[11px] text-[var(--color-text-dim)] pt-1">
                Tercatat <strong className="text-[var(--color-text-muted)]">{snaptestAttemptCount}</strong> riwayat pengerjaan tryout di akun Snaptest Anda.
              </p>
            )}
          </div>
        </Card>

        {/* Formasi Incaran Saya */}
        <Card className="lg:col-span-7 flex flex-col">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-text)] flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[var(--color-warning)]" />
                Formasi Incaran Saya
              </h2>
              <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
                Tersinkronisasi otomatis dengan daftar formasi yang Anda simpan di menu Formasi 2026.
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => onOpenFormasi(prep.myProdi || undefined)}>
              Cari Formasi
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>

          {savedItems.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 px-4 rounded-md border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface-2)]/40 text-center">
              <Bookmark className="w-7 h-7 text-[var(--color-text-dim)] mb-2.5" />
              <p className="text-sm font-medium text-[var(--color-text)]">
                Belum ada formasi incaran
              </p>
              <p className="text-xs text-[var(--color-text-muted)] mt-1 max-w-sm leading-relaxed">
                Tandai formasi yang Anda minati di halaman Formasi 2026 agar muncul di sini dan bisa ditentukan prioritas utamanya.
              </p>
              <Button
                size="sm"
                variant="primary"
                className="mt-4"
                onClick={() => onOpenFormasi(prep.myProdi || undefined)}
              >
                Jelajahi Formasi 2026
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
              {savedItems.map((item) => {
                const isPrimary = savedStorage.primaryId === item.id;
                const note = savedStorage.notes[item.id];
                return (
                  <div
                    key={item.id}
                    className={`p-3.5 rounded-md border transition-colors ${
                      isPrimary
                        ? 'bg-[var(--color-warning)]/[0.05] border-[var(--color-warning)]/40'
                        : 'bg-[var(--color-surface-2)] border-[var(--color-border)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap mb-1">
                          {isPrimary && (
                            <Badge variant="warning" className="h-5 px-1.5 text-[10px]">
                              Prioritas #1
                            </Badge>
                          )}
                          <Badge variant="info" className="h-5 px-1.5 text-[10px]">
                            {item.jabatan}
                          </Badge>
                          <Badge variant="muted" className="h-5 px-1.5 text-[10px]">
                            {item.instansi}
                          </Badge>
                        </div>
                        <p className="text-xs font-semibold text-[var(--color-text)]">
                          {item.unit_kerja}
                        </p>
                        <div className="flex items-center gap-3 flex-wrap mt-1 text-[11px] text-[var(--color-text-dim)]">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {item.lokasi_formasi}
                          </span>
                          <span className="tabular-nums">
                            Kuota: <strong className="text-[var(--color-text-muted)]">{item.total_formasi}</strong>
                            {item.rincian_kebutuhan_tersedia
                              ? ` (Umum ${item.kebutuhan_umum}${
                                  item.kebutuhan_disabilitas > 0
                                    ? `, Disab. ${item.kebutuhan_disabilitas}`
                                    : ''
                                }${
                                  item.kebutuhan_khusus_papua > 0
                                    ? `, Papua ${item.kebutuhan_khusus_papua}`
                                    : ''
                                }${
                                  item.kebutuhan_cumlaude > 0
                                    ? `, Cumlaude ${item.kebutuhan_cumlaude}`
                                    : ''
                                })`
                              : ' kursi'}
                          </span>
                        </div>
                        {note && (
                          <p className="inline-flex items-center gap-1 mt-1.5 text-[11px] text-[var(--color-warning)]">
                            <StickyNote className="w-3 h-3 shrink-0" />
                            {note}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleTogglePinPrimary(item.id)}
                          title={isPrimary ? 'Lepas Prioritas Utama' : 'Jadikan Prioritas #1'}
                          className={`p-1.5 rounded-md border transition-colors ${
                            isPrimary
                              ? 'bg-[var(--color-warning)]/15 border-[var(--color-warning)]/40 text-[var(--color-warning)]'
                              : 'bg-[var(--color-surface-1)] border-[var(--color-border)] text-[var(--color-text-dim)] hover:text-[var(--color-text)]'
                          }`}
                        >
                          <Star className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveSavedFormasi(item)}
                          title="Hapus dari incaran"
                          className="p-1.5 rounded-md border bg-[var(--color-surface-1)] border-[var(--color-border)] text-[var(--color-text-dim)] hover:text-[var(--color-danger)] hover:border-[var(--color-danger)]/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Row 2: Log Skor Tryout SKD & Evaluasi Target */}
      <Card className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text)] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[var(--color-success)]" />
              Log Skor Tryout SKD & Evaluasi Target
            </h2>
            <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
              Catat hasil latihan tryout SKD Anda untuk memantau jarak skor TWK, TIU, dan TKP terhadap ambang batas serta target pribadi.
            </p>
          </div>
          {tryoutStats && (
            <Badge variant="muted" className="self-start sm:self-auto">
              {tryoutStats.count} riwayat · Rerata {tryoutStats.avgTotal}
            </Badge>
          )}
        </div>

        {/* Subtest Average vs Target Progress */}
        {tryoutStats && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { label: 'Rerata TWK', avg: tryoutStats.avgTwk, target: prep.targetTwk, min: PASSING_TWK, max: 150 },
              { label: 'Rerata TIU', avg: tryoutStats.avgTiu, target: prep.targetTiu, min: PASSING_TIU, max: 175 },
              { label: 'Rerata TKP', avg: tryoutStats.avgTkp, target: prep.targetTkp, min: PASSING_TKP, max: 225 },
            ].map((sub) => {
              const gap = sub.avg - sub.target;
              const passedMin = sub.avg >= sub.min;
              return (
                <div
                  key={sub.label}
                  className="p-3.5 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--color-text)]">{sub.label}</span>
                    <span className="font-mono tabular-nums text-[var(--color-text)]">
                      <strong>{sub.avg}</strong>{' '}
                      <span className="text-[var(--color-text-dim)]">/ target {sub.target}</span>
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[var(--color-surface-1)] rounded-full overflow-hidden border border-[var(--color-border)] relative">
                    <div
                      className={`h-full rounded-full ${
                        gap >= 0
                          ? 'bg-[var(--color-success)]'
                          : passedMin
                          ? 'bg-[var(--color-accent-blue)]'
                          : 'bg-[var(--color-danger)]'
                      }`}
                      style={{ width: `${Math.min((sub.avg / sub.max) * 100, 100)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
                    {gap >= 0
                      ? `Melampaui target (+${gap} poin)`
                      : `Butuh +${Math.abs(gap)} poin menuju target (${passedMin ? 'lolos PG' : `di bawah PG ${sub.min}`})`}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {/* Quick Add Form */}
        <form
          onSubmit={handleAddTryout}
          className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end p-3.5 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)]"
        >
          <div className="col-span-2 sm:col-span-4">
            <label className="block text-[11px] text-[var(--color-text-dim)] mb-1">
              Nama Tryout
            </label>
            <Input
              type="text"
              placeholder="Contoh: TO SKD Paket 1"
              value={toTitle}
              onChange={(e) => setToTitle(e.target.value)}
            />
          </div>
          <div className="col-span-2 sm:col-span-2">
            <label className="block text-[11px] text-[var(--color-text-dim)] mb-1">
              Tanggal
            </label>
            <Input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
          <div className="col-span-1 sm:col-span-1">
            <label className="block text-[11px] text-[var(--color-text-dim)] mb-1">TWK</label>
            <Input
              type="number"
              min={0}
              max={150}
              value={toTwk}
              onChange={(e) => setToTwk(e.target.value)}
              className="tabular-nums text-center px-2"
            />
          </div>
          <div className="col-span-1 sm:col-span-1">
            <label className="block text-[11px] text-[var(--color-text-dim)] mb-1">TIU</label>
            <Input
              type="number"
              min={0}
              max={175}
              value={toTiu}
              onChange={(e) => setToTiu(e.target.value)}
              className="tabular-nums text-center px-2"
            />
          </div>
          <div className="col-span-1 sm:col-span-2">
            <label className="block text-[11px] text-[var(--color-text-dim)] mb-1">TKP</label>
            <Input
              type="number"
              min={0}
              max={225}
              value={toTkp}
              onChange={(e) => setToTkp(e.target.value)}
              className="tabular-nums text-center px-2"
            />
          </div>
          <div className="col-span-1 sm:col-span-2">
            <Button type="submit" variant="primary" className="w-full">
              <Plus className="w-4 h-4" />
              Catat
            </Button>
          </div>
        </form>

        {/* Tryout Logs Table */}
        {prep.tryouts.length > 0 && (
          <div className="border border-[var(--color-border)] rounded-md overflow-hidden bg-[var(--color-surface-2)]">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-3)]">
                    <th className="p-2.5 font-medium text-[var(--color-text-muted)]">Tryout & Tanggal</th>
                    <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center">TWK</th>
                    <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center">TIU</th>
                    <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center">TKP</th>
                    <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center">Total</th>
                    <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-right">Status PG</th>
                    <th className="p-2.5 w-10" />
                  </tr>
                </thead>
                <tbody>
                  {prep.tryouts.map((t) => {
                    const total = t.twk + t.tiu + t.tkp;
                    const ms =
                      t.twk >= PASSING_TWK &&
                      t.tiu >= PASSING_TIU &&
                      t.tkp >= PASSING_TKP;
                    return (
                      <tr key={t.id} className="border-b border-[var(--color-border)] last:border-b-0 hover:bg-[var(--color-surface-1)]">
                        <td className="p-2.5">
                          <p className="font-medium text-[var(--color-text)]">{t.title}</p>
                          <p className="text-[11px] text-[var(--color-text-dim)] font-mono">{t.date}</p>
                        </td>
                        <td className={`p-2.5 text-center font-mono tabular-nums ${t.twk >= PASSING_TWK ? 'text-[var(--color-text)]' : 'text-[var(--color-danger)]'}`}>
                          {t.twk}
                        </td>
                        <td className={`p-2.5 text-center font-mono tabular-nums ${t.tiu >= PASSING_TIU ? 'text-[var(--color-text)]' : 'text-[var(--color-danger)]'}`}>
                          {t.tiu}
                        </td>
                        <td className={`p-2.5 text-center font-mono tabular-nums ${t.tkp >= PASSING_TKP ? 'text-[var(--color-text)]' : 'text-[var(--color-danger)]'}`}>
                          {t.tkp}
                        </td>
                        <td className="p-2.5 text-center font-mono font-semibold text-[var(--color-text)] tabular-nums">
                          {total}
                        </td>
                        <td className="p-2.5 text-right whitespace-nowrap">
                          {ms ? (
                            <Badge variant="success">Lolos PG</Badge>
                          ) : (
                            <Badge variant="danger">Belum PG</Badge>
                          )}
                        </td>
                        <td className="p-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteTryout(t.id)}
                            className="p-1 text-[var(--color-text-dim)] hover:text-[var(--color-danger)] transition-colors"
                            aria-label="Hapus log tryout"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>

      {/* Row 3: Checklist Berkas & Tracker Materi Belajar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Checklist Berkas Administrasi */}
        <Card className="space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-text)] flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[var(--color-success)]" />
                Checklist Berkas Administrasi
              </h2>
              <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
                Pastikan seluruh dokumen SSCASN siap sebelum pendaftaran dibuka.
              </p>
            </div>
            <Badge variant={docPercent === 100 ? 'success' : 'muted'}>
              {docDone}/{prep.docs.length}
            </Badge>
          </div>

          <div className="space-y-1.5">
            {prep.docs.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => handleToggleDoc(doc.id)}
                  className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                >
                  {doc.checked ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--color-success)] shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-[var(--color-text-dim)] shrink-0" />
                  )}
                  <span
                    className={`text-xs leading-snug ${
                      doc.checked
                        ? 'line-through text-[var(--color-text-dim)]'
                        : 'text-[var(--color-text)]'
                    }`}
                  >
                    {doc.label}
                  </span>
                </button>
                {doc.custom && (
                  <button
                    type="button"
                    onClick={() => handleDeleteDoc(doc.id)}
                    className="p-1 text-[var(--color-text-dim)] hover:text-[var(--color-danger)] shrink-0"
                    aria-label="Hapus berkas"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-1">
            <Input
              type="text"
              placeholder="Tambah berkas khusus instansi (misal: SKCK, Surat Sehat)..."
              value={newDocLabel}
              onChange={(e) => setNewDocLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddDoc();
                }
              }}
            />
            <Button size="md" variant="secondary" onClick={handleAddDoc} className="shrink-0">
              <Plus className="w-4 h-4" />
              Tambah
            </Button>
          </div>
        </Card>

        {/* Tracker Materi Belajar SKD & SKB */}
        <Card className="space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-text)] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[var(--color-accent-blue)]" />
                Tracker Materi Belajar SKD & SKB
              </h2>
              <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
                Tandai topik yang sudah dikuasai berdasarkan kisi-kisi resmi KepmenPANRB No. 674/2026.
              </p>
            </div>
            <Badge variant={topicPercent === 100 ? 'success' : 'info'}>
              {topicDone}/{prep.topics.length}
            </Badge>
          </div>

          {/* Category filter pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setTopicFilter('ALL')}
              className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                topicFilter === 'ALL'
                  ? 'bg-[var(--color-surface-3)] text-[var(--color-text)] border-[var(--color-border-strong)]'
                  : 'bg-[var(--color-surface-2)] text-[var(--color-text-muted)] border-[var(--color-border)] hover:text-[var(--color-text)]'
              }`}
            >
              Semua ({topicDone}/{prep.topics.length})
            </button>
            {topicCategoryProgress.map((item) => (
              <button
                key={item.category}
                type="button"
                onClick={() => setTopicFilter(item.category)}
                className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors tabular-nums ${
                  topicFilter === item.category
                    ? 'bg-[var(--color-surface-3)] text-[var(--color-text)] border-[var(--color-border-strong)]'
                    : 'bg-[var(--color-surface-2)] text-[var(--color-text-muted)] border-[var(--color-border)] hover:text-[var(--color-text)]'
                }`}
              >
                {item.category} ({item.done}/{item.total})
              </button>
            ))}
          </div>

          <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
            {visibleTopics.map((topic) => (
              <div
                key={topic.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => handleToggleTopic(topic.id)}
                  className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                >
                  {topic.checked ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--color-accent-blue)] shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-[var(--color-text-dim)] shrink-0" />
                  )}
                  <Badge variant="outline" className="h-5 px-1.5 text-[10px] shrink-0">
                    {topic.category}
                  </Badge>
                  <span
                    className={`text-xs leading-snug ${
                      topic.checked
                        ? 'line-through text-[var(--color-text-dim)]'
                        : 'text-[var(--color-text)]'
                    }`}
                  >
                    {topic.label}
                  </span>
                </button>
                {topic.custom && (
                  <button
                    type="button"
                    onClick={() => handleDeleteTopic(topic.id)}
                    className="p-1 text-[var(--color-text-dim)] hover:text-[var(--color-danger)] shrink-0"
                    aria-label="Hapus topik"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <div className="w-full sm:w-28 shrink-0">
              <Select
                value={newTopicCategory}
                onChange={(val) => setNewTopicCategory(val as StudyCategory)}
                options={[
                  { value: 'TWK', label: 'TWK' },
                  { value: 'TIU', label: 'TIU' },
                  { value: 'TKP', label: 'TKP' },
                  { value: 'SKB', label: 'SKB' },
                ]}
                size="md"
              />
            </div>
            <Input
              type="text"
              placeholder="Tambah topik materi belajar..."
              value={newTopicLabel}
              onChange={(e) => setNewTopicLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTopic();
                }
              }}
            />
            <Button size="md" variant="secondary" onClick={handleAddTopic} className="shrink-0">
              <Plus className="w-4 h-4" />
              Tambah
            </Button>
          </div>
        </Card>
      </div>

      {/* Row 4: Catatan & Strategi Belajar Pribadi */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text)] flex items-center gap-2">
              <User className="w-4 h-4 text-[var(--color-text-muted)]" />
              Catatan & Strategi Belajar Pribadi
            </h2>
            <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
              Tulis jadwal belajar mingguan, materi lemah yang perlu diulang, atau pengingat penting. Tersimpan otomatis.
            </p>
          </div>
        </div>
        <Textarea
          placeholder="Contoh: Fokus latihan TIU silogisme & soal cerita 30 menit tiap malam, review UU terkait instansi tujuan tiap akhir pekan..."
          value={prep.personalMemo}
          onChange={(e) => setPrep((prev) => ({ ...prev, personalMemo: e.target.value }))}
          className="min-h-[110px]"
        />
      </Card>
    </div>
  );
}
