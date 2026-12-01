import React, { useState, useMemo } from 'react';
import { Button, Card, Badge, Input, Select } from '../components/ui';
import {
  Award,
  CheckCircle2,
  XCircle,
  BarChart3,
  Search,
  Briefcase,
  User,
} from 'lucide-react';
import { useStore } from '../hooks/useStore';
import { Formasi2026Section } from '../components/cpns/Formasi2026Section';
import { HalamanSayaSection } from '../components/cpns/HalamanSayaSection';
import bknCpnsDataRaw from '../assets/file_cpns_2024/bkn_cpns_2024.json';

export type CpnsSubSection =
  | 'halaman-saya'
  | 'formasi-2026'
  | 'simulator'
  | 'infografis-2024'
  | 'roster-2024';

export const CPNS_SUBSECTIONS: Array<{
  id: CpnsSubSection;
  label: string;
  badge?: string;
}> = [
  { id: 'halaman-saya', label: 'Halaman Saya' },
  { id: 'formasi-2026', label: 'Formasi 2026', badge: '2026' },
  { id: 'simulator', label: 'Simulator SKD' },
  { id: 'infografis-2024', label: 'Data 2024' },
  { id: 'roster-2024', label: 'Roster BKN 2024' },
];

const bknCpnsData = bknCpnsDataRaw as Array<{
  no_peserta: string;
  nama: string;
  jabatan: string;
  lokasi: string;
  pendidikan: string;
  twk: number;
  tiu: number;
  tkp: number;
  total_skd: number;
  skor_skd_40: number;
  nilai_skb: number;
  skor_skb_60: number;
  nilai_akhir: number;
  status: string;
}>;

const getStatusBadge = (status: string) => {
  switch (status) {
    case 'P/L':
      return <Badge variant="success">Lulus (P/L)</Badge>;
    case 'L':
      return <Badge variant="success">Lulus (L)</Badge>;
    case 'P':
      return <Badge variant="success">Lolos SKD (P)</Badge>;
    case 'U-1':
    case 'U-3':
    case 'E-1':
    case 'E-2':
    case 'E-3':
      return <Badge variant="success">Lulus Opt. ({status})</Badge>;
    case 'TL':
      return <Badge variant="danger">Tidak Lulus (TL)</Badge>;
    case 'TH':
      return <Badge variant="outline">Tidak Hadir (TH)</Badge>;
    case 'TMS':
    case 'TMS-1':
      return <Badge variant="danger">Gugur ({status})</Badge>;
    case 'APS':
      return <Badge variant="muted">Mundur (APS)</Badge>;
    default:
      return <Badge variant="default">{status}</Badge>;
  }
};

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

  // --- States ---
  // Ambang Batas calculator scores
  const [twkScore, setTwkScore] = useState<number>(85);
  const [tiuScore, setTiuScore] = useState<number>(95);
  const [tkpScore, setTkpScore] = useState<number>(175);

  // BKN Search States
  const [searchTermBkn, setSearchTermBkn] = useState<string>('');
  const [visibleBknCount, setVisibleBknCount] = useState<number>(10);
  const [selectedJabatan, setSelectedJabatan] = useState<string>('');
  const [selectedLokasi, setSelectedLokasi] = useState<string>('');
  const [selectedPendidikan, setSelectedPendidikan] = useState<string>('');

  // --- Official BKN CPNS 2024 Data Presets ---
  const officialStats = {
    totalRegistered: '3.872.844',
    totalFormations: '250.407',
    averageRatio: '1 : 15',
    passingGradeTotal: '311',
  };

  const topAgencies = [
    { name: 'Kementerian Hukum & HAM', applicants: 441008, formations: 9070, ratio: 48.6 },
    { name: 'Kementerian Agama', applicants: 298903, formations: 20772, ratio: 14.4 },
    { name: 'Kejaksaan Agung', applicants: 121842, formations: 11030, ratio: 11.0 },
    { name: 'Kementerian Kesehatan', applicants: 104181, formations: 8607, ratio: 12.1 },
    { name: 'Kementerian Pendidikan & Kebudayaan', applicants: 92451, formations: 25070, ratio: 3.7 },
  ];

  // --- Calculator Logic ---
  const thresholdTWK = 65;
  const thresholdTIU = 80;
  const thresholdTKP = 166;
  const totalScore = twkScore + tiuScore + tkpScore;

  const twkPassed = twkScore >= thresholdTWK;
  const tiuPassed = tiuScore >= thresholdTIU;
  const tkpPassed = tkpScore >= thresholdTKP;
  const overallPassed = twkPassed && tiuPassed && tkpPassed;

  // --- BKN CPNS 2024 Roster Analytics ---
  const bknStats = useMemo(() => {
    const total = bknCpnsData.length;
    if (total === 0) return null;
    const passed = bknCpnsData.filter(c => c.status === 'P/L').length;
    const rate = Math.round((passed / total) * 100);
    const avgSkd = Math.round(bknCpnsData.reduce((sum, c) => sum + c.total_skd, 0) / total);
    const maxSkd = Math.max(...bknCpnsData.map(c => c.total_skd));
    const maxNilaiAkhir = Math.max(...bknCpnsData.map(c => c.nilai_akhir));

    return { total, passed, rate, avgSkd, maxSkd, maxNilaiAkhir };
  }, []);

  const filteredBknCandidates = useMemo(() => {
    const query = searchTermBkn.toLowerCase().trim();
    return bknCpnsData.filter(c => {
      const matchesSearch = !query ||
        c.nama.toLowerCase().includes(query) ||
        c.no_peserta.includes(query) ||
        c.jabatan.toLowerCase().includes(query) ||
        c.lokasi.toLowerCase().includes(query);

      const matchesJabatan = !selectedJabatan || c.jabatan === selectedJabatan;
      const matchesLokasi = !selectedLokasi || c.lokasi === selectedLokasi;
      const matchesPendidikan = !selectedPendidikan || c.pendidikan === selectedPendidikan;

      return matchesSearch && matchesJabatan && matchesLokasi && matchesPendidikan;
    });
  }, [searchTermBkn, selectedJabatan, selectedLokasi, selectedPendidikan]);

  const jabatanOptions = useMemo(() => {
    const unique = Array.from(new Set(bknCpnsData.map(c => c.jabatan))).sort();
    return [
      { value: '', label: 'Semua Jabatan' },
      ...unique.map(j => ({ value: j, label: j }))
    ];
  }, []);

  const lokasiOptions = useMemo(() => {
    const unique = Array.from(new Set(bknCpnsData.map(c => c.lokasi))).sort();
    return [
      { value: '', label: 'Semua Lokasi' },
      ...unique.map(l => ({ value: l, label: l }))
    ];
  }, []);

  const pendidikanOptions = useMemo(() => {
    const unique = Array.from(new Set(bknCpnsData.map(c => c.pendidikan))).sort();
    return [
      { value: '', label: 'Semua Pendidikan' },
      ...unique.map(p => ({ value: p, label: p }))
    ];
  }, []);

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
    'formasi-2026': {
      title: 'CPNS — Formasi 2026',
      subtitle:
        'Pemetaan formasi CPNS Tahun Anggaran 2026 lintas instansi pusat dan daerah lengkap dengan pencarian, filter prodi, dan penyimpanan pilihan.',
      badge: 'Tahun Anggaran 2026',
      badgeVariant: 'info',
    },
    simulator: {
      title: 'CPNS — Simulator Ambang Batas SKD',
      subtitle:
        'Simulasikan skor TWK, TIU, dan TKP Anda terhadap ambang batas kelulusan serta pelajari tahapan seleksi CPNS.',
      badge: 'Ketentuan SKD',
      badgeVariant: 'info',
    },
    'infografis-2024': {
      title: 'CPNS — Data & Infografis 2024',
      subtitle:
        'Statistik nasional pendaftar, total formasi, rasio keketatan instansi terpopuler, dan alur seleksi CPNS Tahun Anggaran 2024.',
      badge: 'Arsip 2024',
      badgeVariant: 'muted',
    },
    'roster-2024': {
      title: 'CPNS — Roster Kelulusan BKN 2024',
      subtitle:
        'Database hasil integrasi nilai SKD dan SKB CPNS Badan Kepegawaian Negara (BKN) T.A. 2024 beserta keterangan kode kelulusan.',
      badge: 'Arsip 2024',
      badgeVariant: 'muted',
    },
  };

  const activeMeta = sectionHeaderMeta[currentSection];

  const getTabIcon = (id: CpnsSubSection) => {
    switch (id) {
      case 'halaman-saya':
        return <User className="w-3.5 h-3.5 shrink-0" />;
      case 'formasi-2026':
        return <Briefcase className="w-3.5 h-3.5 shrink-0" />;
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

      {/* Submenu 1: Formasi CPNS 2026 */}
      {currentSection === 'formasi-2026' && (
        <Formasi2026Section initialProdi={prefillFormasiProdi} />
      )}

      {/* Submenu 2: Simulator Ambang Batas SKD */}
      {currentSection === 'simulator' && (
        <div className="space-y-8">
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-[var(--color-text-muted)]" />
              <h2 className="text-base font-semibold text-[var(--color-text)]">
                Simulator Ambang Batas Kelulusan SKD
              </h2>
            </div>

            <Card>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Input Sliders */}
                <div className="lg:col-span-7 space-y-6">
                  <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                    Sesuaikan skor simulasi Anda di bawah untuk menguji apakah nilai lolos Ambang Batas Kelulusan SKD CPNS (rujukan ketentuan Keputusan Menpan RB 321/2024).
                  </p>

                  {/* TWK Slider */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-[var(--color-text)]">TWK (Tes Wawasan Kebangsaan)</span>
                      <span className="tabular-nums font-mono text-[var(--color-text-muted)]">
                        {twkScore} / 150 <span className="text-[var(--color-text-dim)]">(Min: {thresholdTWK})</span>
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="150"
                      step="5"
                      value={twkScore}
                      onChange={(e) => setTwkScore(parseInt(e.target.value))}
                      className="w-full accent-[var(--color-text)] cursor-pointer bg-[var(--color-surface-2)] h-1 rounded-full"
                    />
                    <div className="w-full bg-[var(--color-surface-2)] h-3.5 rounded border border-[var(--color-border)] relative overflow-hidden">
                      <div
                        className={`h-full ${twkPassed ? 'bg-[var(--color-success)]/80' : 'bg-[var(--color-danger)]/80'}`}
                        style={{ width: `${(twkScore / 150) * 100}%` }}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-[var(--color-text)] z-10"
                        style={{ left: `${(thresholdTWK / 150) * 100}%` }}
                        title="Ambang Batas (65)"
                      />
                    </div>
                  </div>

                  {/* TIU Slider */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-[var(--color-text)]">TIU (Tes Inteligensia Umum)</span>
                      <span className="tabular-nums font-mono text-[var(--color-text-muted)]">
                        {tiuScore} / 175 <span className="text-[var(--color-text-dim)]">(Min: {thresholdTIU})</span>
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="175"
                      step="5"
                      value={tiuScore}
                      onChange={(e) => setTiuScore(parseInt(e.target.value))}
                      className="w-full accent-[var(--color-text)] cursor-pointer bg-[var(--color-surface-2)] h-1 rounded-full"
                    />
                    <div className="w-full bg-[var(--color-surface-2)] h-3.5 rounded border border-[var(--color-border)] relative overflow-hidden">
                      <div
                        className={`h-full ${tiuPassed ? 'bg-[var(--color-success)]/80' : 'bg-[var(--color-danger)]/80'}`}
                        style={{ width: `${(tiuScore / 175) * 100}%` }}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-[var(--color-text)] z-10"
                        style={{ left: `${(thresholdTIU / 175) * 100}%` }}
                        title="Ambang Batas (80)"
                      />
                    </div>
                  </div>

                  {/* TKP Slider */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-[var(--color-text)]">TKP (Tes Karakteristik Pribadi)</span>
                      <span className="tabular-nums font-mono text-[var(--color-text-muted)]">
                        {tkpScore} / 225 <span className="text-[var(--color-text-dim)]">(Min: {thresholdTKP})</span>
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="225"
                      step="5"
                      value={tkpScore}
                      onChange={(e) => setTkpScore(parseInt(e.target.value))}
                      className="w-full accent-[var(--color-text)] cursor-pointer bg-[var(--color-surface-2)] h-1 rounded-full"
                    />
                    <div className="w-full bg-[var(--color-surface-2)] h-3.5 rounded border border-[var(--color-border)] relative overflow-hidden">
                      <div
                        className={`h-full ${tkpPassed ? 'bg-[var(--color-success)]/80' : 'bg-[var(--color-danger)]/80'}`}
                        style={{ width: `${(tkpScore / 225) * 100}%` }}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-[var(--color-text)] z-10"
                        style={{ left: `${(thresholdTKP / 225) * 100}%` }}
                        title="Ambang Batas (166)"
                      />
                    </div>
                  </div>
                </div>

                {/* Results Summary */}
                <div className="lg:col-span-5 bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-lg p-5 flex flex-col justify-between">
                  <div>
                    <h4 className="text-xs font-semibold text-[var(--color-text-muted)]">
                      Status Kelulusan SKD
                    </h4>
                    <div className="mt-4 flex items-center gap-3">
                      {overallPassed ? (
                        <CheckCircle2 className="w-8 h-8 text-[var(--color-success)] shrink-0" />
                      ) : (
                        <XCircle className="w-8 h-8 text-[var(--color-danger)] shrink-0" />
                      )}
                      <div>
                        <p className={`text-base font-bold ${overallPassed ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
                          {overallPassed ? 'Memenuhi Syarat (MS)' : 'Tidak Memenuhi Syarat (TMS)'}
                        </p>
                        <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                          {overallPassed
                            ? 'Lolos semua standar nilai ambang batas.'
                            : 'Nilai di bawah ambang batas minimum.'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 space-y-2.5">
                      <div className="flex items-center justify-between text-xs border-b border-[var(--color-border)] pb-2">
                        <span className="text-[var(--color-text-dim)]">Status TWK:</span>
                        <span className={`font-semibold ${twkPassed ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
                          {twkPassed ? 'Lolos (≥65)' : `Kurang ${thresholdTWK - twkScore} Poin`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs border-b border-[var(--color-border)] pb-2">
                        <span className="text-[var(--color-text-dim)]">Status TIU:</span>
                        <span className={`font-semibold ${tiuPassed ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
                          {tiuPassed ? 'Lolos (≥80)' : `Kurang ${thresholdTIU - tiuScore} Poin`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs border-b border-[var(--color-border)] pb-2">
                        <span className="text-[var(--color-text-dim)]">Status TKP:</span>
                        <span className={`font-semibold ${tkpPassed ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
                          {tkpPassed ? 'Lolos (≥166)' : `Kurang ${thresholdTKP - tkpScore} Poin`}
                        </span>
                      </div>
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
            </Card>
          </section>

          {/* Selection Process Roadmap */}
          <Card>
            <div className="mb-5">
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Alur Seleksi Penerimaan CPNS
              </h3>
              <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
                Tahapan utama kelulusan seleksi
              </p>
            </div>
            <div className="relative pl-6 border-l border-[var(--color-border-strong)] space-y-6">
              <div className="relative">
                <span className="absolute -left-[31px] top-0.5 w-4.5 h-4.5 rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border-strong)] flex items-center justify-center text-[10px] font-bold text-[var(--color-text-muted)]">1</span>
                <h4 className="text-xs font-semibold text-[var(--color-text)]">Seleksi Administrasi</h4>
                <p className="text-xs text-[var(--color-text-muted)] mt-1">
                  Pencocokan berkas kualifikasi. Sekitar 15-20% pendaftar biasanya gugur (Tidak Memenuhi Syarat/TMS) pada tahap awal ini.
                </p>
              </div>
              <div className="relative">
                <span className="absolute -left-[31px] top-0.5 w-4.5 h-4.5 rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border-strong)] flex items-center justify-center text-[10px] font-bold text-[var(--color-text-muted)]">2</span>
                <h4 className="text-xs font-semibold text-[var(--color-text)]">Seleksi Kompetensi Dasar (SKD)</h4>
                <p className="text-xs text-[var(--color-text-muted)] mt-1">
                  Ujian CAT nasional meliputi TWK, TIU, dan TKP. Harus melampaui Ambang Batas dan masuk ke dalam kuota 3x formasi jabatan.
                </p>
              </div>
              <div className="relative">
                <span className="absolute -left-[31px] top-0.5 w-4.5 h-4.5 rounded-full bg-[var(--color-accent-blue)] border border-[var(--color-accent-blue)]/50 flex items-center justify-center text-[10px] font-bold text-white">3</span>
                <h4 className="text-xs font-semibold text-[var(--color-text)]">Seleksi Kompetensi Bidang (SKB)</h4>
                <p className="text-xs text-[var(--color-text-muted)] mt-1">
                  Tes spesifik sesuai formasi jabatan (praktek kerja, psikotes, wawancara, fisik). Integrasi nilai SKD (40%) & SKB (60%).
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Submenu 3: Infografis & Data CPNS 2024 */}
      {currentSection === 'infografis-2024' && (
        <div className="space-y-8">
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[var(--color-text-muted)]" />
              <h2 className="text-base font-semibold text-[var(--color-text)]">
                Infografis Resmi SKD CPNS 2024 (Data BKN)
              </h2>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[var(--color-border)] border border-[var(--color-border)] rounded-lg overflow-hidden">
              <div className="bg-[var(--color-surface-1)] p-5">
                <p className="text-xs text-[var(--color-text-muted)] mb-1.5">Total Pendaftar</p>
                <p className="text-2xl font-bold text-[var(--color-text)] tracking-tight tabular-nums leading-none">
                  {officialStats.totalRegistered}
                </p>
                <p className="text-[11px] text-[var(--color-text-dim)] mt-2">Menyelesaikan pendaftaran</p>
              </div>
              <div className="bg-[var(--color-surface-1)] p-5">
                <p className="text-xs text-[var(--color-text-muted)] mb-1.5">Total Formasi Dibuka</p>
                <p className="text-2xl font-bold text-[var(--color-text)] tracking-tight tabular-nums leading-none">
                  {officialStats.totalFormations}
                </p>
                <p className="text-[11px] text-[var(--color-text-dim)] mt-2">Instansi pusat & daerah</p>
              </div>
              <div className="bg-[var(--color-surface-1)] p-5">
                <p className="text-xs text-[var(--color-text-muted)] mb-1.5">Rasio Keketatan</p>
                <p className="text-2xl font-bold text-[var(--color-text)] tracking-tight tabular-nums leading-none">
                  {officialStats.averageRatio}
                </p>
                <p className="text-[11px] text-[var(--color-text-dim)] mt-2">Rata-rata nasional</p>
              </div>
              <div className="bg-[var(--color-surface-1)] p-5">
                <p className="text-xs text-[var(--color-text-muted)] mb-1.5">Target Minimal SKD</p>
                <p className="text-2xl font-bold text-[var(--color-success)] tracking-tight tabular-nums leading-none">
                  {officialStats.passingGradeTotal}
                </p>
                <p className="text-[11px] text-[var(--color-text-dim)] mt-2">Ambang batas kumulatif</p>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Popular Agencies Competition Rate */}
            <Card className="flex flex-col">
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  Keketatan Instansi Terpopuler (CPNS 2024)
                </h3>
                <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
                  Rasio jumlah pelamar per formasi yang tersedia
                </p>
              </div>
              <div className="space-y-4 flex-1 justify-center flex flex-col">
                {topAgencies.map((agency, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[var(--color-text-muted)] truncate max-w-[240px]">
                        {agency.name}
                      </span>
                      <span className="text-[var(--color-text)] tabular-nums">
                        1:{Math.round(agency.ratio)} ({(agency.applicants / 1000).toFixed(0)}k pendaftar)
                      </span>
                    </div>
                    <div className="w-full bg-[var(--color-surface-2)] h-2 rounded-full overflow-hidden border border-[var(--color-border)]">
                      <div
                        className="bg-[var(--color-text)] h-full rounded-full"
                        style={{ width: `${Math.min((agency.ratio / 50) * 100, 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Selection Process Roadmap */}
            <Card>
              <div className="mb-5">
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  Alur Seleksi Penerimaan CPNS
                </h3>
                <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
                  Tahapan utama kelulusan
                </p>
              </div>
              <div className="relative pl-6 border-l border-[var(--color-border-strong)] space-y-6">
                <div className="relative">
                  <span className="absolute -left-[31px] top-0.5 w-4.5 h-4.5 rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border-strong)] flex items-center justify-center text-[10px] font-bold text-[var(--color-text-muted)]">1</span>
                  <h4 className="text-xs font-semibold text-[var(--color-text)]">Seleksi Administrasi</h4>
                  <p className="text-xs text-[var(--color-text-muted)] mt-1">
                    Pencocokan berkas kualifikasi. Sekitar 15-20% pendaftar biasanya gugur (Tidak Memenuhi Syarat/TMS) pada tahap awal ini.
                  </p>
                </div>
                <div className="relative">
                  <span className="absolute -left-[31px] top-0.5 w-4.5 h-4.5 rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border-strong)] flex items-center justify-center text-[10px] font-bold text-[var(--color-text-muted)]">2</span>
                  <h4 className="text-xs font-semibold text-[var(--color-text)]">Seleksi Kompetensi Dasar (SKD)</h4>
                  <p className="text-xs text-[var(--color-text-muted)] mt-1">
                    Ujian CAT nasional meliputi TWK, TIU, dan TKP. Harus melampaui Ambang Batas dan masuk ke dalam kuota 3x formasi jabatan.
                  </p>
                </div>
                <div className="relative">
                  <span className="absolute -left-[31px] top-0.5 w-4.5 h-4.5 rounded-full bg-[var(--color-accent-blue)] border border-[var(--color-accent-blue)]/50 flex items-center justify-center text-[10px] font-bold text-white">3</span>
                  <h4 className="text-xs font-semibold text-[var(--color-text)]">Seleksi Kompetensi Bidang (SKB)</h4>
                  <p className="text-xs text-[var(--color-text-muted)] mt-1">
                    Tes spesifik sesuai formasi jabatan (praktek kerja, psikotes, wawancara, fisik). Integrasi nilai SKD (40%) & SKB (60%).
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Submenu 4: Roster Kelulusan BKN 2024 */}
      {currentSection === 'roster-2024' && (
        <div className="space-y-8">
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Search className="w-5 h-5 text-[var(--color-text-muted)]" />
              <h2 className="text-base font-semibold text-[var(--color-text)]">
                Pencarian Roster Kelulusan BKN CPNS 2024
              </h2>
            </div>

            <Card>
              <div className="space-y-5">
                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                  Berikut adalah database hasil integrasi nilai SKD dan SKB CPNS <strong>Badan Kepegawaian Negara (BKN)</strong> T.A. 2024 yang diekstrak langsung dari file PDF Lampiran I pengumuman resmi. Gunakan pencarian untuk menemukan nama peserta atau jabatan tertentu.
                </p>

                {/* BKN Stats cards */}
                {bknStats && (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]">
                      <p className="text-[11px] text-[var(--color-text-dim)]">Peserta Terdata</p>
                      <p className="text-lg font-bold text-[var(--color-text)] mt-1 tabular-nums">
                        {bknStats.total} <span className="text-xs text-[var(--color-text-dim)] font-normal">orang</span>
                      </p>
                    </div>
                    <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]">
                      <p className="text-[11px] text-[var(--color-text-dim)]">Lulus Seleksi Akhir (P/L)</p>
                      <p className="text-lg font-bold text-[var(--color-success)] mt-1 tabular-nums">
                        {bknStats.passed} <span className="text-xs text-[var(--color-success)]/70 font-normal">({bknStats.rate}%)</span>
                      </p>
                    </div>
                    <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]">
                      <p className="text-[11px] text-[var(--color-text-dim)]">Rerata SKD BKN</p>
                      <p className="text-lg font-bold text-[var(--color-text)] mt-1 tabular-nums">
                        {bknStats.avgSkd} <span className="text-xs text-[var(--color-text-dim)] font-normal">/ 550</span>
                      </p>
                    </div>
                    <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]">
                      <p className="text-[11px] text-[var(--color-text-dim)]">Skor Akhir Tertinggi</p>
                      <p className="text-lg font-bold text-[var(--color-accent-blue)] mt-1 tabular-nums">
                        {bknStats.maxNilaiAkhir.toFixed(3)}
                      </p>
                    </div>
                  </div>
                )}

                {/* Search and Filters Controls */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-dim)]" />
                    <Input
                      type="text"
                      placeholder="Cari nama / nomor..."
                      value={searchTermBkn}
                      onChange={(e) => {
                        setSearchTermBkn(e.target.value);
                        setVisibleBknCount(10);
                      }}
                      className="pl-9 w-full"
                    />
                  </div>

                  <div>
                    <Select
                      value={selectedJabatan}
                      onChange={(val) => {
                        setSelectedJabatan(val);
                        setVisibleBknCount(10);
                      }}
                      options={jabatanOptions}
                      placeholder="Semua Jabatan"
                      size="md"
                    />
                  </div>

                  <div>
                    <Select
                      value={selectedLokasi}
                      onChange={(val) => {
                        setSelectedLokasi(val);
                        setVisibleBknCount(10);
                      }}
                      options={lokasiOptions}
                      placeholder="Semua Lokasi"
                      size="md"
                    />
                  </div>

                  <div>
                    <Select
                      value={selectedPendidikan}
                      onChange={(val) => {
                        setSelectedPendidikan(val);
                        setVisibleBknCount(10);
                      }}
                      options={pendidikanOptions}
                      placeholder="Semua Pendidikan"
                      size="md"
                    />
                  </div>
                </div>

                {/* Active Filters / Reset Button */}
                {(searchTermBkn || selectedJabatan || selectedLokasi || selectedPendidikan) && (
                  <div className="flex items-center justify-between text-xs text-[var(--color-text-dim)] pt-1">
                    <span>Ditemukan <strong>{filteredBknCandidates.length}</strong> hasil pencarian</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setSearchTermBkn('');
                        setSelectedJabatan('');
                        setSelectedLokasi('');
                        setSelectedPendidikan('');
                        setVisibleBknCount(10);
                      }}
                      className="h-7 px-2 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/5"
                    >
                      Bersihkan Filter
                    </Button>
                  </div>
                )}

                {/* Candidate search table results */}
                <div className="border border-[var(--color-border)] rounded-md overflow-hidden bg-[var(--color-surface-2)]">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-3)]">
                          <th className="p-2.5 font-medium text-[var(--color-text-muted)]">Nama / No. Peserta</th>
                          <th className="p-2.5 font-medium text-[var(--color-text-muted)]">Jabatan / Lokasi / Pendidikan</th>
                          <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center whitespace-nowrap min-w-[130px]">TWK/TIU/TKP</th>
                          <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center whitespace-nowrap">Skor SKD (40%)</th>
                          <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center whitespace-nowrap">Skor SKB (60%)</th>
                          <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center whitespace-nowrap">Nilai Akhir</th>
                          <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-right whitespace-nowrap min-w-[140px]">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredBknCandidates.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="p-6 text-center text-[var(--color-text-dim)] italic">
                              Tidak ditemukan peserta dengan kata kunci "{searchTermBkn}"
                            </td>
                          </tr>
                        ) : (
                          filteredBknCandidates.slice(0, visibleBknCount).map((c, i) => (
                            <tr key={i} className="border-b border-[var(--color-border)] hover:bg-[var(--color-surface-1)]">
                              <td className="p-2.5">
                                <p className="font-semibold text-[var(--color-text)]">{c.nama}</p>
                                <p className="text-[10px] text-[var(--color-text-dim)] font-mono">{c.no_peserta}</p>
                              </td>
                              <td className="p-2.5">
                                <p className="text-[var(--color-text)] font-medium max-w-[200px] truncate" title={c.jabatan}>{c.jabatan}</p>
                                <p className="text-[10px] text-[var(--color-accent-blue)] truncate" title={c.lokasi}>{c.lokasi}</p>
                                <p className="text-[10px] text-[var(--color-text-dim)] truncate">{c.pendidikan}</p>
                              </td>
                              <td className="p-2.5 text-center font-mono whitespace-nowrap min-w-[130px]">
                                <p className="text-[var(--color-text-muted)]">{c.twk} · {c.tiu} · {c.tkp}</p>
                                <p className="text-[10px] text-[var(--color-text-dim)]">Total: {c.total_skd}</p>
                              </td>
                              <td className="p-2.5 text-center font-mono text-[var(--color-text)] whitespace-nowrap">{c.skor_skd_40.toFixed(3)}</td>
                              <td className="p-2.5 text-center font-mono text-[var(--color-text)] whitespace-nowrap">
                                <p>{c.skor_skb_60.toFixed(3)}</p>
                                <p className="text-[10px] text-[var(--color-text-dim)]">Murni: {c.nilai_skb}</p>
                              </td>
                              <td className="p-2.5 text-center font-mono text-[var(--color-text)] font-semibold text-sm whitespace-nowrap">{c.nilai_akhir.toFixed(3)}</td>
                              <td className="p-2.5 text-right whitespace-nowrap min-w-[140px]">
                                {getStatusBadge(c.status)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {filteredBknCandidates.length > visibleBknCount && (
                    <div className="p-2.5 text-center border-t border-[var(--color-border)] bg-[var(--color-surface-3)]/30">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setVisibleBknCount(prev => prev + 15)}
                        className="text-xs"
                      >
                        Tampilkan Lebih Banyak ({filteredBknCandidates.length - visibleBknCount} tersisa)
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          </section>

          {/* Legend / Keterangan Status Kelulusan */}
          <div className="p-5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)]">
            <h3 className="text-xs font-semibold text-[var(--color-text)] mb-3">
              Keterangan Status Kelulusan Integrasi SKD & SKB CPNS
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3.5 text-[11px] leading-relaxed">
              <div className="flex gap-2.5">
                <span className="font-mono font-bold text-[var(--color-success)] w-12 shrink-0 text-right">P/L :</span>
                <span className="text-[var(--color-text-muted)]">Lulus seleksi CPNS akhir (Memenuhi Syarat & Lolos Integrasi)</span>
              </div>
              <div className="flex gap-2.5">
                <span className="font-mono font-bold text-[var(--color-text-dim)] w-12 shrink-0 text-right">P :</span>
                <span className="text-[var(--color-text-muted)]">Lulus SKD berdasarkan nilai ambang batas sesuai Keputusan Menpan RB No 321 Tahun 2024</span>
              </div>
              <div className="flex gap-2.5">
                <span className="font-mono font-bold text-[var(--color-text-dim)] w-12 shrink-0 text-right">U-1 :</span>
                <span className="text-[var(--color-text-muted)]">Lulus seleksi CPNS setelah optimalisasi formasi umum dari kebutuhan khusus pada lokasi yang sama</span>
              </div>
              <div className="flex gap-2.5">
                <span className="font-mono font-bold text-[var(--color-text-dim)] w-12 shrink-0 text-right">U-3 :</span>
                <span className="text-[var(--color-text-muted)]">Lulus seleksi CPNS setelah optimalisasi formasi umum dari kebutuhan umum atau khusus pada lokasi yang berbeda</span>
              </div>
              <div className="flex gap-2.5">
                <span className="font-mono font-bold text-[var(--color-text-dim)] w-12 shrink-0 text-right">E-1 :</span>
                <span className="text-[var(--color-text-muted)]">Lulus seleksi CPNS setelah optimalisasi formasi khusus dari kebutuhan khusus yang sama pada lokasi yang berbeda</span>
              </div>
              <div className="flex gap-2.5">
                <span className="font-mono font-bold text-[var(--color-text-dim)] w-12 shrink-0 text-right">E-2 :</span>
                <span className="text-[var(--color-text-muted)]">Lulus seleksi CPNS setelah optimalisasi formasi khusus dari kebutuhan umum atau khusus lainnya pada lokasi yang sama</span>
              </div>
              <div className="flex gap-2.5">
                <span className="font-mono font-bold text-[var(--color-text-dim)] w-12 shrink-0 text-right">E-3 :</span>
                <span className="text-[var(--color-text-muted)]">Lulus seleksi CPNS setelah optimalisasi formasi khusus dari kebutuhan umum atau khusus pada lokasi yang berbeda</span>
              </div>
              <div className="flex gap-2.5">
                <span className="font-mono font-bold text-[var(--color-danger)] w-12 shrink-0 text-right">TL :</span>
                <span className="text-[var(--color-text-muted)]">Tidak lulus karena tidak masuk peringkat dalam formasi</span>
              </div>
              <div className="flex gap-2.5">
                <span className="font-mono font-bold text-[var(--color-text-dim)] w-12 shrink-0 text-right">TH :</span>
                <span className="text-[var(--color-text-muted)]">Dinyatakan tidak hadir pada salah satu/beberapa/semua tahapan SKB yang disyaratkan instansi</span>
              </div>
              <div className="flex gap-2.5">
                <span className="font-mono font-bold text-[var(--color-danger)] w-12 shrink-0 text-right">TMS :</span>
                <span className="text-[var(--color-text-muted)]">Gugur dikarenakan tidak memenuhi syarat yang ditentukan oleh instansi</span>
              </div>
              <div className="flex gap-2.5">
                <span className="font-mono font-bold text-[var(--color-danger)] w-12 shrink-0 text-right">TMS-1 :</span>
                <span className="text-[var(--color-text-muted)]">Gugur dikarenakan tidak memenuhi syarat pada salah satu/beberapa/semua tahapan SKB</span>
              </div>
              <div className="flex gap-2.5">
                <span className="font-mono font-bold text-[var(--color-text-dim)] w-12 shrink-0 text-right">APS :</span>
                <span className="text-[var(--color-text-muted)]">Peserta yang mengajukan pengunduran diri</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
