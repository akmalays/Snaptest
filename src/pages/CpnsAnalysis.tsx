import React, { useState } from 'react';
import { Button, Card, Badge } from '../components/ui';
import {
  Award,
  CheckCircle2,
  XCircle,
  BarChart3,
  Search,
  Briefcase,
  User,
  BookOpen,
  BellRing,
  Info,
} from 'lucide-react';
import { useStore } from '../hooks/useStore';
import { useCpnsStudyReminderTicker } from '../hooks/useCpnsStudyReminderTicker';
import { Formasi2026Section } from '../components/cpns/Formasi2026Section';
import { HalamanSayaSection } from '../components/cpns/HalamanSayaSection';
import { KisiKisiAturanSection } from '../components/cpns/KisiKisiAturanSection';
import { PengingatBelajarSection } from '../components/cpns/PengingatBelajarSection';
import {
  Data2024Section,
  type RosterInitialTarget,
} from '../components/cpns/Data2024Section';
import { Roster2024Section } from '../components/cpns/Roster2024Section';
import {
  KEPMEN_2026_META,
  SKD_THRESHOLDS_2026,
  type SkdCategoryId,
} from '../data/cpns2026Rules';

export type CpnsSubSection =
  | 'halaman-saya'
  | 'pengingat-belajar'
  | 'formasi-2026'
  | 'kisi-kisi-2026'
  | 'simulator'
  | 'infografis-2024'
  | 'roster-2024';

export const CPNS_SUBSECTIONS: Array<{
  id: CpnsSubSection;
  label: string;
  badge?: string;
}> = [
  { id: 'halaman-saya', label: 'Halaman Saya' },
  { id: 'pengingat-belajar', label: 'Pengingat & Progress', badge: 'Telegram' },
  { id: 'formasi-2026', label: 'Formasi 2026', badge: '2026' },
  { id: 'kisi-kisi-2026', label: 'Kisi-Kisi & Aturan', badge: '674/2026' },
  { id: 'simulator', label: 'Simulator SKD' },
  { id: 'infografis-2024', label: 'Data 2024' },
  { id: 'roster-2024', label: 'Roster & Rekap 2024' },
];

export function CpnsAnalysis({
  store,
  activeSection,
  onSectionChange,
  showSubTabs,
}: {
  store?: ReturnType<typeof useStore>;
  activeSection?: CpnsSubSection;
  onSectionChange?: (section: CpnsSubSection) => void;
  showSubTabs?: boolean;
}) {
  const [internalSection, setInternalSection] =
    useState<CpnsSubSection>('halaman-saya');
  const [prefillFormasiProdi, setPrefillFormasiProdi] = useState<string | undefined>(
    undefined
  );
  const [rosterInitialTarget, setRosterInitialTarget] =
    useState<RosterInitialTarget | null>(null);

  // Run lightweight client-side study reminder ticker across all CPNS sub-tabs
  useCpnsStudyReminderTicker();

  const currentSection = activeSection ?? internalSection;
  const shouldShowSubTabs = showSubTabs ?? activeSection === undefined;
  const handleSelectSection = (section: CpnsSubSection) => {
    setInternalSection(section);
    onSectionChange?.(section);
  };

  const handleOpenFormasiFromProfile = (prodi?: string) => {
    setPrefillFormasiProdi(prodi);
    handleSelectSection('formasi-2026');
  };

  const handleOpenRosterFromData = (target: RosterInitialTarget) => {
    setRosterInitialTarget({ ...target });
    handleSelectSection('roster-2024');
  };

  // --- States ---
  // Ambang Batas calculator scores & selected category (KepmenPANRB 674/2026)
  const [skdCategory, setSkdCategory] = useState<SkdCategoryId>('umum');
  const [twkScore, setTwkScore] = useState<number>(85);
  const [tiuScore, setTiuScore] = useState<number>(95);
  const [tkpScore, setTkpScore] = useState<number>(175);

  const handleOpenSimulatorWithCategory = (category?: SkdCategoryId) => {
    if (category) setSkdCategory(category);
    handleSelectSection('simulator');
  };

  // --- Calculator Logic (KepmenPANRB No. 674 Tahun 2026) ---
  const activeThreshold =
    SKD_THRESHOLDS_2026.find((t) => t.id === skdCategory) ?? SKD_THRESHOLDS_2026[0];
  const thresholdTWK = activeThreshold.minTwk;
  const thresholdTIU = activeThreshold.minTiu;
  const thresholdTKP = activeThreshold.minTkp;
  const thresholdTotal = activeThreshold.minTotal;
  const totalScore = twkScore + tiuScore + tkpScore;

  const twkPassed = thresholdTWK === null ? true : twkScore >= thresholdTWK;
  const tiuPassed = thresholdTIU === null ? true : tiuScore >= thresholdTIU;
  const tkpPassed = thresholdTKP === null ? true : tkpScore >= thresholdTKP;
  const totalPassed = thresholdTotal === null ? true : totalScore >= thresholdTotal;
  const isDynamicThreshold = activeThreshold.id === 'olahragawan';
  const overallPassed = isDynamicThreshold
    ? true
    : twkPassed && tiuPassed && tkpPassed && totalPassed;

  const sectionHeaderMeta: Record<
    CpnsSubSection,
    { title: string; subtitle: string; badge: string; badgeVariant: 'info' | 'muted' }
  > = {
    'halaman-saya': {
      title: 'CPNS — Halaman Saya',
      subtitle:
        'Pusat persiapan CPNS 2026 pribadi: target skor & jadwal, formasi incaran, log tryout SKD, checklist berkas administrasi, dan tracker materi belajar.',
      badge: 'Persiapan 2026',
      badgeVariant: 'info',
    },
    'pengingat-belajar': {
      title: 'CPNS — Pengingat Belajar & Progress',
      subtitle:
        'Pantau kesiapan belajar menyeluruh, catat sesi fokus & streak harian, atur jadwal pengingat, dan kirim notifikasi progress langsung ke Telegram.',
      badge: 'Notif Telegram',
      badgeVariant: 'info',
    },
    'formasi-2026': {
      title: 'CPNS — Formasi 2026',
      subtitle:
        'Pemetaan formasi CPNS Tahun Anggaran 2026 lintas instansi pusat dan daerah lengkap dengan pencarian, filter prodi, dan penyimpanan pilihan.',
      badge: 'Tahun Anggaran 2026',
      badgeVariant: 'info',
    },
    'kisi-kisi-2026': {
      title: 'CPNS — Kisi-Kisi & Aturan 2026',
      subtitle:
        'Kisi-kisi resmi materi SKD (TWK, TIU, TKP), struktur soal CAT BKN (SKD & SKB), nilai ambang batas, serta ketentuan seleksi berdasarkan KepmenPANRB No. 674 Tahun 2026.',
      badge: KEPMEN_2026_META.shortNomor,
      badgeVariant: 'info',
    },
    simulator: {
      title: 'CPNS — Simulator Ambang Batas SKD 2026',
      subtitle:
        'Simulasikan skor TWK, TIU, dan TKP Anda terhadap Nilai Ambang Batas SKD 2026 (Kebutuhan Umum & Khusus) berdasarkan KepmenPANRB No. 674 Tahun 2026.',
      badge: KEPMEN_2026_META.shortNomor,
      badgeVariant: 'info',
    },
    'infografis-2024': {
      title: 'CPNS — Data & Infografis 2024',
      subtitle:
        'Statistik nasional serta analisis hasil aktual integrasi SKD–SKB 2024 pada BKN, Kementerian Pertanian, dan rekap passing grade formasi BPS.',
      badge: '3 Instansi · Arsip 2024',
      badgeVariant: 'muted',
    },
    'roster-2024': {
      title: 'CPNS — Roster & Rekap Passing Grade 2024',
      subtitle:
        'Pencarian roster integrasi peserta BKN & Kementerian Pertanian (3.018 peserta) serta rekap nilai akhir & passing grade per formasi BPS (196 formasi) T.A. 2024.',
      badge: 'BKN · Kementan · BPS',
      badgeVariant: 'muted',
    },
  };

  const activeMeta = sectionHeaderMeta[currentSection];

  const getTabIcon = (id: CpnsSubSection) => {
    switch (id) {
      case 'halaman-saya':
        return <User className="w-3.5 h-3.5 shrink-0" />;
      case 'pengingat-belajar':
        return <BellRing className="w-3.5 h-3.5 shrink-0" />;
      case 'formasi-2026':
        return <Briefcase className="w-3.5 h-3.5 shrink-0" />;
      case 'kisi-kisi-2026':
        return <BookOpen className="w-3.5 h-3.5 shrink-0" />;
      case 'simulator':
        return <Award className="w-3.5 h-3.5 shrink-0" />;
      case 'infografis-2024':
        return <BarChart3 className="w-3.5 h-3.5 shrink-0" />;
      case 'roster-2024':
        return <Search className="w-3.5 h-3.5 shrink-0" />;
    }
  };

  return (
    <div className="space-y-8 fade-in">
      {/* Page Header */}
      <div className="space-y-4 border-b border-[var(--color-border)] pb-5">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[var(--color-text)] tracking-tight">
              {activeMeta.title}
            </h1>
            <p className="text-sm text-[var(--color-text-muted)] mt-1">
              {activeMeta.subtitle}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Badge variant={activeMeta.badgeVariant} className="px-3 py-1 text-xs">
              {activeMeta.badge}
            </Badge>
          </div>
        </div>

        {/* Standalone sub-tabs only when rendered outside the Dashboard sidebar (e.g. public Login preview) */}
        {shouldShowSubTabs && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {CPNS_SUBSECTIONS.map((tab) => {
              const isActive = currentSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectSection(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors border ${
                    isActive
                      ? 'bg-[var(--color-surface-2)] text-[var(--color-text)] border-[var(--color-border-strong)]'
                      : 'bg-transparent text-[var(--color-text-muted)] border-transparent hover:bg-[var(--color-surface-1)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {getTabIcon(tab.id)}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Submenu 0: Halaman Saya */}
      {currentSection === 'halaman-saya' && (
        <HalamanSayaSection
          store={store}
          onOpenFormasi={handleOpenFormasiFromProfile}
        />
      )}

      {/* Submenu 1: Pengingat Belajar, Progress & Notifikasi Telegram */}
      {currentSection === 'pengingat-belajar' && (
        <PengingatBelajarSection
          store={store}
          onOpenHalamanSaya={() => handleSelectSection('halaman-saya')}
        />
      )}

      {/* Submenu 1: Formasi CPNS 2026 */}
      {currentSection === 'formasi-2026' && (
        <Formasi2026Section initialProdi={prefillFormasiProdi} />
      )}

      {/* Submenu 2: Kisi-Kisi & Aturan CPNS 2026 (KepmenPANRB 674/2026) */}
      {currentSection === 'kisi-kisi-2026' && (
        <KisiKisiAturanSection onOpenSimulator={handleOpenSimulatorWithCategory} />
      )}

      {/* Submenu 3: Simulator Ambang Batas SKD 2026 */}
      {currentSection === 'simulator' && (
        <div className="space-y-8">
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-[var(--color-text-muted)]" />
                <h2 className="text-base font-semibold text-[var(--color-text)]">
                  Simulator Ambang Batas Kelulusan SKD 2026
                </h2>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleSelectSection('kisi-kisi-2026')}
                className="self-start sm:self-auto"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Lihat Kisi-Kisi & Aturan 674/2026
              </Button>
            </div>

            <Card>
              <div className="space-y-6">
                {/* Jenis Kebutuhan Selector */}
                <div className="space-y-2 pb-5 border-b border-[var(--color-border)]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <p className="text-xs font-semibold text-[var(--color-text)]">
                      Pilih Jenis Penetapan Kebutuhan
                    </p>
                    <span className="text-[11px] text-[var(--color-text-dim)]">
                      Rujukan: {KEPMEN_2026_META.nomor} (Lampiran II)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {SKD_THRESHOLDS_2026.map((cat) => {
                      const active = skdCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setSkdCategory(cat.id)}
                          className={`p-2.5 rounded-md border text-left transition-colors ${
                            active
                              ? 'bg-[var(--color-surface-3)] border-[var(--color-accent-blue)] text-[var(--color-text)]'
                              : 'bg-[var(--color-surface-2)] border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text)]'
                          }`}
                        >
                          <p className="text-xs font-semibold">{cat.shortLabel}</p>
                          <p className="text-[11px] text-[var(--color-text-dim)] mt-0.5 tabular-nums">
                            {cat.id === 'umum'
                              ? 'TWK ≥65 · TIU ≥80 · TKP ≥166'
                              : cat.id === 'olahragawan'
                              ? 'Batas nilai terendah pelamar'
                              : `Total ≥${cat.minTotal} · TIU ≥${cat.minTiu}`}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-[var(--color-text-muted)] leading-relaxed pt-1">
                    {activeThreshold.note}
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  {/* Input Sliders */}
                  <div className="lg:col-span-7 space-y-6">
                    {/* TWK Slider */}
                    <div className="space-y-2">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-semibold text-[var(--color-text)]">TWK (Tes Wawasan Kebangsaan)</span>
                        <span className="tabular-nums font-mono text-[var(--color-text-muted)]">
                          {twkScore} / 150{' '}
                          <span className="text-[var(--color-text-dim)]">
                            ({thresholdTWK !== null ? `Min: ${thresholdTWK}` : 'Tanpa batas terpisah'})
                          </span>
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="150"
                        step="5"
                        value={twkScore}
                        onChange={(e) => setTwkScore(parseInt(e.target.value, 10))}
                        className="w-full accent-[var(--color-text)] cursor-pointer bg-[var(--color-surface-2)] h-1 rounded-full"
                      />
                      <div className="w-full bg-[var(--color-surface-2)] h-3.5 rounded border border-[var(--color-border)] relative overflow-hidden">
                        <div
                          className={`h-full ${twkPassed ? 'bg-[var(--color-success)]/80' : 'bg-[var(--color-danger)]/80'}`}
                          style={{ width: `${(twkScore / 150) * 100}%` }}
                        />
                        {thresholdTWK !== null && (
                          <div
                            className="absolute top-0 bottom-0 w-0.5 bg-[var(--color-text)] z-10"
                            style={{ left: `${(thresholdTWK / 150) * 100}%` }}
                            title={`Ambang Batas (${thresholdTWK})`}
                          />
                        )}
                      </div>
                    </div>

                    {/* TIU Slider */}
                    <div className="space-y-2">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-semibold text-[var(--color-text)]">TIU (Tes Intelegensia Umum)</span>
                        <span className="tabular-nums font-mono text-[var(--color-text-muted)]">
                          {tiuScore} / 175{' '}
                          <span className="text-[var(--color-text-dim)]">
                            ({thresholdTIU !== null ? `Min: ${thresholdTIU}` : 'Dinamis'})
                          </span>
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="175"
                        step="5"
                        value={tiuScore}
                        onChange={(e) => setTiuScore(parseInt(e.target.value, 10))}
                        className="w-full accent-[var(--color-text)] cursor-pointer bg-[var(--color-surface-2)] h-1 rounded-full"
                      />
                      <div className="w-full bg-[var(--color-surface-2)] h-3.5 rounded border border-[var(--color-border)] relative overflow-hidden">
                        <div
                          className={`h-full ${tiuPassed ? 'bg-[var(--color-success)]/80' : 'bg-[var(--color-danger)]/80'}`}
                          style={{ width: `${(tiuScore / 175) * 100}%` }}
                        />
                        {thresholdTIU !== null && (
                          <div
                            className="absolute top-0 bottom-0 w-0.5 bg-[var(--color-text)] z-10"
                            style={{ left: `${(thresholdTIU / 175) * 100}%` }}
                            title={`Ambang Batas (${thresholdTIU})`}
                          />
                        )}
                      </div>
                    </div>

                    {/* TKP Slider */}
                    <div className="space-y-2">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-semibold text-[var(--color-text)]">TKP (Tes Karakteristik Pribadi)</span>
                        <span className="tabular-nums font-mono text-[var(--color-text-muted)]">
                          {tkpScore} / 225{' '}
                          <span className="text-[var(--color-text-dim)]">
                            ({thresholdTKP !== null ? `Min: ${thresholdTKP}` : 'Tanpa batas terpisah'})
                          </span>
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="225"
                        step="1"
                        value={tkpScore}
                        onChange={(e) => setTkpScore(parseInt(e.target.value, 10))}
                        className="w-full accent-[var(--color-text)] cursor-pointer bg-[var(--color-surface-2)] h-1 rounded-full"
                      />
                      <div className="w-full bg-[var(--color-surface-2)] h-3.5 rounded border border-[var(--color-border)] relative overflow-hidden">
                        <div
                          className={`h-full ${tkpPassed ? 'bg-[var(--color-success)]/80' : 'bg-[var(--color-danger)]/80'}`}
                          style={{ width: `${(tkpScore / 225) * 100}%` }}
                        />
                        {thresholdTKP !== null && (
                          <div
                            className="absolute top-0 bottom-0 w-0.5 bg-[var(--color-text)] z-10"
                            style={{ left: `${(thresholdTKP / 225) * 100}%` }}
                            title={`Ambang Batas (${thresholdTKP})`}
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Results Summary */}
                  <div className="lg:col-span-5 bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-lg p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-semibold text-[var(--color-text-muted)]">
                          Status Kelulusan SKD
                        </h4>
                        <Badge variant="muted" className="text-[10px]">
                          {activeThreshold.shortLabel}
                        </Badge>
                      </div>
                      <div className="mt-4 flex items-center gap-3">
                        {isDynamicThreshold ? (
                          <Info className="w-8 h-8 text-[var(--color-accent-blue)] shrink-0" />
                        ) : overallPassed ? (
                          <CheckCircle2 className="w-8 h-8 text-[var(--color-success)] shrink-0" />
                        ) : (
                          <XCircle className="w-8 h-8 text-[var(--color-danger)] shrink-0" />
                        )}
                        <div>
                          <p
                            className={`text-base font-bold ${
                              isDynamicThreshold
                                ? 'text-[var(--color-accent-blue)]'
                                : overallPassed
                                ? 'text-[var(--color-success)]'
                                : 'text-[var(--color-danger)]'
                            }`}
                          >
                            {isDynamicThreshold
                              ? 'Ambang Batas Dinamis'
                              : overallPassed
                              ? 'Memenuhi Syarat (MS)'
                              : 'Tidak Memenuhi Syarat (TMS)'}
                          </p>
                          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                            {isDynamicThreshold
                              ? 'Mengikuti nilai terendah pelamar pada kebutuhan khusus olahragawan berprestasi.'
                              : overallPassed
                              ? `Lolos seluruh standar nilai ambang batas ${activeThreshold.shortLabel}.`
                              : 'Ada komponen nilai yang masih di bawah ambang batas minimum.'}
                          </p>
                        </div>
                      </div>

                      <div className="mt-6 space-y-2.5">
                        {thresholdTWK !== null && (
                          <div className="flex items-center justify-between text-xs border-b border-[var(--color-border)] pb-2">
                            <span className="text-[var(--color-text-dim)]">Status TWK:</span>
                            <span className={`font-semibold ${twkPassed ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
                              {twkPassed ? `Lolos (≥${thresholdTWK})` : `Kurang ${thresholdTWK - twkScore} Poin`}
                            </span>
                          </div>
                        )}
                        {thresholdTIU !== null && (
                          <div className="flex items-center justify-between text-xs border-b border-[var(--color-border)] pb-2">
                            <span className="text-[var(--color-text-dim)]">Status TIU:</span>
                            <span className={`font-semibold ${tiuPassed ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
                              {tiuPassed ? `Lolos (≥${thresholdTIU})` : `Kurang ${thresholdTIU - tiuScore} Poin`}
                            </span>
                          </div>
                        )}
                        {thresholdTKP !== null && (
                          <div className="flex items-center justify-between text-xs border-b border-[var(--color-border)] pb-2">
                            <span className="text-[var(--color-text-dim)]">Status TKP:</span>
                            <span className={`font-semibold ${tkpPassed ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
                              {tkpPassed ? `Lolos (≥${thresholdTKP})` : `Kurang ${thresholdTKP - tkpScore} Poin`}
                            </span>
                          </div>
                        )}
                        {thresholdTotal !== null && (
                          <div className="flex items-center justify-between text-xs border-b border-[var(--color-border)] pb-2">
                            <span className="text-[var(--color-text-dim)]">Kumulatif SKD:</span>
                            <span className={`font-semibold ${totalPassed ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
                              {totalPassed ? `Lolos (≥${thresholdTotal})` : `Kurang ${thresholdTotal - totalScore} Poin`}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-[var(--color-border)]">
                      <div className="flex justify-between items-baseline">
                        <span className="text-xs text-[var(--color-text-muted)]">Skor Kumulatif:</span>
                        <span className="text-2xl font-bold text-[var(--color-text)] tabular-nums">
                          {totalScore} <span className="text-xs text-[var(--color-text-dim)] font-normal">/ 550</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </section>

          {/* Selection Process Roadmap */}
          <Card>
            <div className="mb-5">
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Alur Seleksi Penerimaan CPNS 2026
              </h3>
              <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
                Tahapan utama kelulusan sesuai {KEPMEN_2026_META.shortNomor}
              </p>
            </div>
            <div className="relative pl-6 border-l border-[var(--color-border-strong)] space-y-6">
              <div className="relative">
                <span className="absolute -left-[31px] top-0.5 w-4.5 h-4.5 rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border-strong)] flex items-center justify-center text-[10px] font-bold text-[var(--color-text-muted)]">1</span>
                <h4 className="text-xs font-semibold text-[var(--color-text)]">Seleksi Administrasi</h4>
                <p className="text-xs text-[var(--color-text-muted)] mt-1">
                  Verifikasi kesesuaian kualifikasi pendidikan, akreditasi PT/Prodi saat kelulusan, batas usia (18–35 thn, maks 40 thn untuk jabatan tertentu), serta opsi konfirmasi penggunaan nilai SKD T.A. 2024 di SSCASN.
                </p>
              </div>
              <div className="relative">
                <span className="absolute -left-[31px] top-0.5 w-4.5 h-4.5 rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border-strong)] flex items-center justify-center text-[10px] font-bold text-[var(--color-text-muted)]">2</span>
                <h4 className="text-xs font-semibold text-[var(--color-text)]">Seleksi Kompetensi Dasar (SKD)</h4>
                <p className="text-xs text-[var(--color-text-muted)] mt-1">
                  Ujian CAT BKN terdiri dari 110 soal (TWK 30, TIU 35, TKP 45) berdurasi 100 menit (130 menit bagi disabilitas sensorik netra). Peserta harus memenuhi Nilai Ambang Batas 2026 sesuai jenis kebutuhan dan berperingkat terbaik maksimal 3× jumlah kebutuhan jabatan.
                </p>
              </div>
              <div className="relative">
                <span className="absolute -left-[31px] top-0.5 w-4.5 h-4.5 rounded-full bg-[var(--color-accent-blue)] border border-[var(--color-accent-blue)]/50 flex items-center justify-center text-[10px] font-bold text-white">3</span>
                <h4 className="text-xs font-semibold text-[var(--color-text)]">Seleksi Kompetensi Bidang (SKB)</h4>
                <p className="text-xs text-[var(--color-text-muted)] mt-1">
                  Ujian CAT BKN berdurasi 90 menit (120 menit bagi disabilitas sensorik netra) dengan 80 soal (dominan perhitungan) atau 100 soal (non-dominan perhitungan), bobot benar +5. Integrasi nilai akhir mengikuti ketentuan PermenPANRB No. 18 Tahun 2026.
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Submenu 4: Infografis & Data CPNS 2024 */}
      {currentSection === 'infografis-2024' && (
        <Data2024Section onOpenRoster={handleOpenRosterFromData} />
      )}

      {/* Submenu 5: Roster & Rekap Passing Grade CPNS 2024 */}
      {currentSection === 'roster-2024' && (
        <Roster2024Section initialTarget={rosterInitialTarget} />
      )}
    </div>
  );
}
