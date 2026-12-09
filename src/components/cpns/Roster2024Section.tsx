import React, { useEffect, useMemo, useState } from 'react';
import { Button, Card, Badge, Input, Select } from '../ui';
import { Search, Users, ClipboardList, RotateCcw } from 'lucide-react';
import {
  ALL_ROSTER_2024,
  BKN_ROSTER_2024,
  KEMENTAN_ROSTER_2024,
  BPS_REKAP_2024,
  type RosterInstansiId,
} from '../../assets/file_cpns_2024';
import type { RosterInitialTarget } from './Data2024Section';

interface Roster2024SectionProps {
  initialTarget?: RosterInitialTarget | null;
}

const getStatusBadge = (status: string) => {
  const s = status.trim().toUpperCase();
  if (s === 'P/L') return <Badge variant="success">Lulus (P/L)</Badge>;
  if (s === 'L') return <Badge variant="success">Lulus (L)</Badge>;
  if (s === 'P') return <Badge variant="success">Lolos SKD (P)</Badge>;
  if (s.startsWith('P/L-')) {
    const code = s.slice(4);
    return <Badge variant="success">Lulus Opt. ({code})</Badge>;
  }
  if (s === 'U-1' || s === 'U-3' || s === 'E-1' || s === 'E-2' || s === 'E-3') {
    return <Badge variant="success">Lulus Opt. ({s})</Badge>;
  }
  if (s === 'TL') return <Badge variant="danger">Tidak Lulus (TL)</Badge>;
  if (s === 'TH') return <Badge variant="outline">Tidak Hadir (TH)</Badge>;
  if (s === 'TMS' || s === 'TMS-1') return <Badge variant="danger">Gugur ({s})</Badge>;
  if (s === 'APS') return <Badge variant="muted">Mundur (APS)</Badge>;
  return <Badge variant="default">{status}</Badge>;
};

export function Roster2024Section({ initialTarget }: Roster2024SectionProps) {
  const [activeView, setActiveView] = useState<'roster' | 'bps'>(
    initialTarget?.view ?? 'roster'
  );

  // --- Roster Peserta (BKN + Kementan) states ---
  const [selectedInstansi, setSelectedInstansi] = useState<'all' | RosterInstansiId>(
    initialTarget?.view === 'roster' ? initialTarget.instansi : 'all'
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedJabatan, setSelectedJabatan] = useState('');
  const [selectedLokasi, setSelectedLokasi] = useState('');
  const [selectedPendidikan, setSelectedPendidikan] = useState('');
  const [selectedJenisFormasi, setSelectedJenisFormasi] = useState('');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState<'nilai-desc' | 'skd-desc' | 'skb-desc' | 'nama-asc'>(
    'nilai-desc'
  );
  const [visibleCount, setVisibleCount] = useState(20);

  // --- BPS Rekap Formasi states ---
  const [bpsSearch, setBpsSearch] = useState('');
  const [bpsJabatan, setBpsJabatan] = useState('');
  const [bpsWilayah, setBpsWilayah] = useState('');
  const [bpsJenis, setBpsJenis] = useState('');
  const [bpsFillFilter, setBpsFillFilter] = useState<
    '' | 'terisi-penuh' | 'ada-kosong' | 'tanpa-skb'
  >('');
  const [bpsSort, setBpsSort] = useState<
    | 'passing-desc'
    | 'passing-asc'
    | 'skd-desc'
    | 'skb-desc'
    | 'highest-desc'
    | 'kuota-desc'
    | 'kosong-desc'
  >('passing-desc');
  const [bpsVisibleCount, setBpsVisibleCount] = useState(20);

  // Sync deep-link from Data2024Section
  useEffect(() => {
    if (!initialTarget) return;
    if (initialTarget.view === 'bps') {
      setActiveView('bps');
    } else {
      setActiveView('roster');
      setSelectedInstansi(initialTarget.instansi);
      setSelectedJabatan('');
      setSelectedLokasi('');
      setSelectedPendidikan('');
      setSelectedJenisFormasi('');
      setVisibleCount(20);
    }
  }, [initialTarget]);

  // Base pool by selected instansi
  const instansiRoster = useMemo(() => {
    if (selectedInstansi === 'bkn') return BKN_ROSTER_2024;
    if (selectedInstansi === 'kementan') return KEMENTAN_ROSTER_2024;
    return ALL_ROSTER_2024;
  }, [selectedInstansi]);

  const jabatanOptions = useMemo(() => {
    const unique = Array.from(new Set(instansiRoster.map((c) => c.jabatan))).sort();
    return [{ value: '', label: 'Semua Jabatan' }, ...unique.map((j) => ({ value: j, label: j }))];
  }, [instansiRoster]);

  const lokasiOptions = useMemo(() => {
    const unique = Array.from(new Set(instansiRoster.map((c) => c.lokasi))).sort();
    return [{ value: '', label: 'Semua Lokasi' }, ...unique.map((l) => ({ value: l, label: l }))];
  }, [instansiRoster]);

  const pendidikanOptions = useMemo(() => {
    const unique = Array.from(new Set(instansiRoster.map((c) => c.pendidikan))).sort();
    return [
      { value: '', label: 'Semua Pendidikan' },
      ...unique.map((p) => ({ value: p, label: p })),
    ];
  }, [instansiRoster]);

  const jenisFormasiOptions = useMemo(() => {
    const unique = Array.from(new Set(instansiRoster.map((c) => c.jenis_formasi))).sort();
    return [
      { value: '', label: 'Semua Jenis Formasi' },
      ...unique.map((j) => ({ value: j, label: j })),
    ];
  }, [instansiRoster]);

  const statusFilterOptions = [
    { value: '', label: 'Semua Status' },
    { value: 'passed', label: 'Semua Lulus (P/L & Opt.)' },
    { value: 'passed-murni', label: 'Lulus Murni (P/L)' },
    { value: 'passed-opt', label: 'Lulus Optimalisasi (U3/E1/E2/E3)' },
    { value: 'TL', label: 'Tidak Lulus (TL)' },
    { value: 'TH', label: 'Tidak Hadir (TH)' },
  ];

  const sortOptions = [
    { value: 'nilai-desc', label: 'Nilai Akhir Tertinggi' },
    { value: 'skd-desc', label: 'Skor SKD Tertinggi' },
    { value: 'skb-desc', label: 'Skor SKB Tertinggi' },
    { value: 'nama-asc', label: 'Nama Peserta (A–Z)' },
  ];

  const filteredCandidates = useMemo(() => {
    const query = searchTerm.toLowerCase().trim();
    const list = instansiRoster.filter((c) => {
      if (query) {
        const hit =
          c.nama.toLowerCase().includes(query) ||
          c.no_peserta.includes(query) ||
          c.jabatan.toLowerCase().includes(query) ||
          c.lokasi.toLowerCase().includes(query) ||
          c.pendidikan.toLowerCase().includes(query) ||
          (c.unit_eselon_1?.toLowerCase().includes(query) ?? false);
        if (!hit) return false;
      }
      if (selectedJabatan && c.jabatan !== selectedJabatan) return false;
      if (selectedLokasi && c.lokasi !== selectedLokasi) return false;
      if (selectedPendidikan && c.pendidikan !== selectedPendidikan) return false;
      if (selectedJenisFormasi && c.jenis_formasi !== selectedJenisFormasi) return false;
      if (selectedStatusFilter) {
        if (selectedStatusFilter === 'passed' && !c.isPassed) return false;
        if (selectedStatusFilter === 'passed-murni' && !(c.isPassed && !c.isOptimization))
          return false;
        if (selectedStatusFilter === 'passed-opt' && !c.isOptimization) return false;
        if (selectedStatusFilter === 'TL' && c.status !== 'TL') return false;
        if (selectedStatusFilter === 'TH' && c.status !== 'TH') return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'nilai-desc') {
      sorted.sort((a, b) => b.nilai_akhir - a.nilai_akhir);
    } else if (sortBy === 'skd-desc') {
      sorted.sort((a, b) => b.total_skd - a.total_skd);
    } else if (sortBy === 'skb-desc') {
      sorted.sort((a, b) => b.nilai_skb - a.nilai_skb);
    } else {
      sorted.sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    }
    return sorted;
  }, [
    instansiRoster,
    searchTerm,
    selectedJabatan,
    selectedLokasi,
    selectedPendidikan,
    selectedJenisFormasi,
    selectedStatusFilter,
    sortBy,
  ]);

  const rosterStats = useMemo(() => {
    const total = filteredCandidates.length;
    if (total === 0) {
      return {
        total: 0,
        passed: 0,
        passedOpt: 0,
        rate: 0,
        avgSkd: 0,
        maxNilaiAkhir: 0,
        minPassing: null as number | null,
      };
    }
    const passedList = filteredCandidates.filter((c) => c.isPassed);
    const passed = passedList.length;
    const passedOpt = passedList.filter((c) => c.isOptimization).length;
    const rate = Math.round((passed / total) * 1000) / 10;
    const avgSkd = Math.round(
      filteredCandidates.reduce((sum, c) => sum + c.total_skd, 0) / total
    );
    const maxNilaiAkhir = Math.max(...filteredCandidates.map((c) => c.nilai_akhir));
    const minPassing =
      passed > 0 ? Math.min(...passedList.map((c) => c.nilai_akhir)) : null;

    return { total, passed, passedOpt, rate, avgSkd, maxNilaiAkhir, minPassing };
  }, [filteredCandidates]);

  const hasActiveRosterFilters = Boolean(
    searchTerm ||
      selectedJabatan ||
      selectedLokasi ||
      selectedPendidikan ||
      selectedJenisFormasi ||
      selectedStatusFilter
  );

  const resetRosterFilters = () => {
    setSearchTerm('');
    setSelectedJabatan('');
    setSelectedLokasi('');
    setSelectedPendidikan('');
    setSelectedJenisFormasi('');
    setSelectedStatusFilter('');
    setVisibleCount(20);
  };

  // --- BPS Rekap Formasi Memoized Options & Filter ---
  const bpsJabatanOptions = useMemo(() => {
    const unique = Array.from(new Set(BPS_REKAP_2024.map((r) => r.jabatan))).sort();
    return [{ value: '', label: 'Semua Jabatan BPS' }, ...unique.map((j) => ({ value: j, label: j }))];
  }, []);

  const bpsWilayahOptions = useMemo(() => {
    const unique = Array.from(new Set(BPS_REKAP_2024.map((r) => r.wilayah))).sort();
    return [{ value: '', label: 'Semua Wilayah BPS' }, ...unique.map((w) => ({ value: w, label: w }))];
  }, []);

  const bpsJenisOptions = useMemo(() => {
    const unique = Array.from(new Set(BPS_REKAP_2024.map((r) => r.jenis_formasi))).sort();
    return [
      { value: '', label: 'Semua Jenis Formasi' },
      ...unique.map((j) => ({ value: j, label: j })),
    ];
  }, []);

  const bpsFillOptions = [
    { value: '', label: 'Semua Status Keterisian' },
    { value: 'terisi-penuh', label: 'Terisi Penuh (0 kosong)' },
    { value: 'ada-kosong', label: 'Ada Formasi Kosong' },
    { value: 'tanpa-skb', label: 'Tanpa Peserta SKB (0 pelamar)' },
  ];

  const bpsSortOptions = [
    { value: 'passing-desc', label: 'Passing Akhir (Tertinggi → Terendah)' },
    { value: 'passing-asc', label: 'Passing Akhir (Terendah → Tertinggi)' },
    { value: 'skd-desc', label: 'Rerata SKD Lulus Tertinggi' },
    { value: 'skb-desc', label: 'SKB Passing Tertinggi' },
    { value: 'highest-desc', label: 'Nilai Akhir Tertinggi' },
    { value: 'kuota-desc', label: 'Kuota Terbanyak' },
    { value: 'kosong-desc', label: 'Formasi Kosong Terbanyak' },
  ];

  const filteredBps = useMemo(() => {
    const query = bpsSearch.toLowerCase().trim();
    const list = BPS_REKAP_2024.filter((r) => {
      if (query) {
        const hit =
          r.jabatan.toLowerCase().includes(query) ||
          r.wilayah.toLowerCase().includes(query) ||
          r.unit_kerja.toLowerCase().includes(query) ||
          r.pendidikan.toLowerCase().includes(query) ||
          r.jenis_formasi.toLowerCase().includes(query);
        if (!hit) return false;
      }
      if (bpsJabatan && r.jabatan !== bpsJabatan) return false;
      if (bpsWilayah && r.wilayah !== bpsWilayah) return false;
      if (bpsJenis && r.jenis_formasi !== bpsJenis) return false;
      if (bpsFillFilter === 'terisi-penuh' && r.formasi_kosong !== 0) return false;
      if (bpsFillFilter === 'ada-kosong' && r.formasi_kosong === 0) return false;
      if (bpsFillFilter === 'tanpa-skb' && r.jumlah_peserta_skb !== 0) return false;
      return true;
    });

    const sorted = [...list];
    if (bpsSort === 'passing-desc') {
      sorted.sort(
        (a, b) =>
          (b.passing_nilai_akhir_terendah ?? -1) - (a.passing_nilai_akhir_terendah ?? -1)
      );
    } else if (bpsSort === 'passing-asc') {
      sorted.sort(
        (a, b) =>
          (a.passing_nilai_akhir_terendah ?? 999) - (b.passing_nilai_akhir_terendah ?? 999)
      );
    } else if (bpsSort === 'skd-desc') {
      sorted.sort(
        (a, b) => (b.total_skd_lulus_rata2 ?? -1) - (a.total_skd_lulus_rata2 ?? -1)
      );
    } else if (bpsSort === 'skb-desc') {
      sorted.sort(
        (a, b) =>
          (b.nilai_skb_passing_terendah ?? -1) - (a.nilai_skb_passing_terendah ?? -1)
      );
    } else if (bpsSort === 'highest-desc') {
      sorted.sort(
        (a, b) => (b.nilai_akhir_tertinggi ?? -1) - (a.nilai_akhir_tertinggi ?? -1)
      );
    } else if (bpsSort === 'kuota-desc') {
      sorted.sort((a, b) => b.jumlah_formasi - a.jumlah_formasi);
    } else {
      sorted.sort((a, b) => b.formasi_kosong - a.formasi_kosong);
    }
    return sorted;
  }, [bpsSearch, bpsJabatan, bpsWilayah, bpsJenis, bpsFillFilter, bpsSort]);

  const bpsFilteredStats = useMemo(() => {
    const units = filteredBps.length;
    const kuota = filteredBps.reduce((s, r) => s + r.jumlah_formasi, 0);
    const skb = filteredBps.reduce((s, r) => s + r.jumlah_peserta_skb, 0);
    const lulus = filteredBps.reduce((s, r) => s + r.lulus_akhir, 0);
    const kosong = filteredBps.reduce((s, r) => s + r.formasi_kosong, 0);
    const passings = filteredBps
      .map((r) => r.passing_nilai_akhir_terendah)
      .filter((v): v is number => v !== null);
    const minPassing = passings.length > 0 ? Math.min(...passings) : null;
    const maxPassing = passings.length > 0 ? Math.max(...passings) : null;

    const skdRows = filteredBps.filter(
      (r) => r.lulus_akhir > 0 && r.total_skd_lulus_rata2 !== null
    );
    const skdWeight = skdRows.reduce((s, r) => s + r.lulus_akhir, 0);
    const avgSkd =
      skdWeight > 0
        ? Math.round(
            (skdRows.reduce(
              (s, r) => s + (r.total_skd_lulus_rata2 ?? 0) * r.lulus_akhir,
              0
            ) /
              skdWeight) *
              10
          ) / 10
        : null;
    const avgTwk =
      skdWeight > 0
        ? Math.round(
            skdRows.reduce((s, r) => s + (r.twk_lulus_rata2 ?? 0) * r.lulus_akhir, 0) /
              skdWeight
          )
        : null;
    const avgTiu =
      skdWeight > 0
        ? Math.round(
            skdRows.reduce((s, r) => s + (r.tiu_lulus_rata2 ?? 0) * r.lulus_akhir, 0) /
              skdWeight
          )
        : null;
    const avgTkp =
      skdWeight > 0
        ? Math.round(
            skdRows.reduce((s, r) => s + (r.tkp_lulus_rata2 ?? 0) * r.lulus_akhir, 0) /
              skdWeight
          )
        : null;

    return {
      units,
      kuota,
      skb,
      lulus,
      kosong,
      minPassing,
      maxPassing,
      avgSkd,
      avgTwk,
      avgTiu,
      avgTkp,
    };
  }, [filteredBps]);

  const hasActiveBpsFilters = Boolean(
    bpsSearch || bpsJabatan || bpsWilayah || bpsJenis || bpsFillFilter
  );

  const resetBpsFilters = () => {
    setBpsSearch('');
    setBpsJabatan('');
    setBpsWilayah('');
    setBpsJenis('');
    setBpsFillFilter('');
    setBpsVisibleCount(20);
  };

  return (
    <div className="space-y-8">
      {/* Primary View Switcher: Roster Peserta vs Rekap Formasi BPS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-lg bg-[var(--color-surface-1)] border border-[var(--color-border)] self-start">
          <button
            type="button"
            onClick={() => setActiveView('roster')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium transition-colors ${
              activeView === 'roster'
                ? 'bg-[var(--color-surface-3)] text-[var(--color-text)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Roster Peserta (BKN &amp; Kementan)</span>
            <Badge variant="muted" className="text-[10px]">
              {ALL_ROSTER_2024.length.toLocaleString('id-ID')}
            </Badge>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('bps')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium transition-colors ${
              activeView === 'bps'
                ? 'bg-[var(--color-surface-3)] text-[var(--color-text)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Rekap Passing Grade BPS</span>
            <Badge variant="info" className="text-[10px]">
              {BPS_REKAP_2024.length} formasi
            </Badge>
          </button>
        </div>
      </div>

      {/* VIEW 1: ROSTER PESERTA (BKN & KEMENTAN) */}
      {activeView === 'roster' && (
        <section className="space-y-4">
          <Card>
            <div className="space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed max-w-2xl">
                  Database hasil integrasi nilai SKD (40%) dan SKB (60%) CPNS T.A. 2024 dari{' '}
                  <strong>Badan Kepegawaian Negara (BKN)</strong> dan{' '}
                  <strong>Kementerian Pertanian (Kementan)</strong>. Pilih instansi atau gunakan filter untuk menelusuri nilai peserta dan ambang lulus tiap jabatan.
                </p>

                {/* Instansi quick selector */}
                <div className="inline-flex items-center gap-1.5 flex-wrap shrink-0">
                  {(
                    [
                      { id: 'all', label: `Semua (${ALL_ROSTER_2024.length.toLocaleString('id-ID')})` },
                      {
                        id: 'kementan',
                        label: `Kementan (${KEMENTAN_ROSTER_2024.length.toLocaleString('id-ID')})`,
                      },
                      { id: 'bkn', label: `BKN (${BKN_ROSTER_2024.length.toLocaleString('id-ID')})` },
                    ] as const
                  ).map((pill) => {
                    const active = selectedInstansi === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => {
                          setSelectedInstansi(pill.id);
                          setSelectedJabatan('');
                          setSelectedLokasi('');
                          setSelectedPendidikan('');
                          setSelectedJenisFormasi('');
                          setVisibleCount(20);
                        }}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                          active
                            ? 'bg-[var(--color-surface-3)] border-[var(--color-accent-blue)] text-[var(--color-text)]'
                            : 'bg-[var(--color-surface-2)] border-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                        }`}
                      >
                        {pill.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic Stats Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Peserta Ditampilkan</p>
                  <p className="text-lg font-bold text-[var(--color-text)] mt-1 tabular-nums">
                    {rosterStats.total.toLocaleString('id-ID')}{' '}
                    <span className="text-xs text-[var(--color-text-dim)] font-normal">orang</span>
                  </p>
                </div>
                <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Lulus Seleksi Akhir</p>
                  <p className="text-lg font-bold text-[var(--color-success)] mt-1 tabular-nums">
                    {rosterStats.passed.toLocaleString('id-ID')}{' '}
                    <span className="text-xs text-[var(--color-success)]/80 font-normal">
                      ({rosterStats.rate}%)
                    </span>
                  </p>
                  {rosterStats.passedOpt > 0 && (
                    <p className="text-[10px] text-[var(--color-text-dim)] mt-0.5">
                      Termasuk {rosterStats.passedOpt} optimalisasi
                    </p>
                  )}
                </div>
                <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Rerata SKD</p>
                  <p className="text-lg font-bold text-[var(--color-text)] mt-1 tabular-nums">
                    {rosterStats.avgSkd}{' '}
                    <span className="text-xs text-[var(--color-text-dim)] font-normal">/ 550</span>
                  </p>
                </div>
                <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]">
                  <p className="text-[11px] text-[var(--color-text-dim)]">
                    Passing Terendah / Tertinggi
                  </p>
                  <p className="text-lg font-bold text-[var(--color-accent-blue)] mt-1 tabular-nums">
                    {rosterStats.minPassing !== null
                      ? rosterStats.minPassing.toFixed(2)
                      : '—'}{' '}
                    <span className="text-xs text-[var(--color-text-dim)] font-normal">
                      / {rosterStats.maxNilaiAkhir.toFixed(2)}
                    </span>
                  </p>
                </div>
              </div>

              {/* Search and Filters */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-dim)]" />
                  <Input
                    type="text"
                    placeholder="Cari nama, no. peserta, jabatan, lokasi..."
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setVisibleCount(20);
                    }}
                    className="pl-9 w-full"
                  />
                </div>

                <Select
                  value={selectedJabatan}
                  onChange={(val) => {
                    setSelectedJabatan(val);
                    setVisibleCount(20);
                  }}
                  options={jabatanOptions}
                  placeholder="Semua Jabatan"
                  searchable
                  searchPlaceholder="Cari jabatan..."
                  size="md"
                />

                <Select
                  value={selectedLokasi}
                  onChange={(val) => {
                    setSelectedLokasi(val);
                    setVisibleCount(20);
                  }}
                  options={lokasiOptions}
                  placeholder="Semua Lokasi"
                  searchable
                  searchPlaceholder="Cari lokasi / unit kerja..."
                  size="md"
                />

                <Select
                  value={selectedPendidikan}
                  onChange={(val) => {
                    setSelectedPendidikan(val);
                    setVisibleCount(20);
                  }}
                  options={pendidikanOptions}
                  placeholder="Semua Pendidikan"
                  searchable
                  searchPlaceholder="Cari prodi / pendidikan..."
                  size="md"
                />

                <Select
                  value={selectedJenisFormasi}
                  onChange={(val) => {
                    setSelectedJenisFormasi(val);
                    setVisibleCount(20);
                  }}
                  options={jenisFormasiOptions}
                  placeholder="Semua Jenis Formasi"
                  size="md"
                />

                <div className="grid grid-cols-2 gap-2">
                  <Select
                    value={selectedStatusFilter}
                    onChange={(val) => {
                      setSelectedStatusFilter(val);
                      setVisibleCount(20);
                    }}
                    options={statusFilterOptions}
                    placeholder="Semua Status"
                    size="md"
                  />
                  <Select
                    value={sortBy}
                    onChange={(val) =>
                      setSortBy(val as 'nilai-desc' | 'skd-desc' | 'skb-desc' | 'nama-asc')
                    }
                    options={sortOptions}
                    placeholder="Urutkan"
                    size="md"
                  />
                </div>
              </div>

              {/* Active Filters bar */}
              {hasActiveRosterFilters && (
                <div className="flex items-center justify-between text-xs text-[var(--color-text-dim)] pt-1">
                  <span>
                    Ditemukan <strong>{filteredCandidates.length.toLocaleString('id-ID')}</strong>{' '}
                    peserta sesuai filter
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={resetRosterFilters}
                    className="h-7 px-2 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Bersihkan Filter
                  </Button>
                </div>
              )}

              {/* Candidate Table */}
              <div className="border border-[var(--color-border)] rounded-md overflow-hidden bg-[var(--color-surface-2)]">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-3)]">
                        <th className="p-2.5 font-medium text-[var(--color-text-muted)]">
                          Nama / Instansi
                        </th>
                        <th className="p-2.5 font-medium text-[var(--color-text-muted)]">
                          Jabatan / Lokasi / Pendidikan
                        </th>
                        <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center whitespace-nowrap min-w-[125px]">
                          TWK · TIU · TKP
                        </th>
                        <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center whitespace-nowrap">
                          SKD (40%)
                        </th>
                        <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center whitespace-nowrap">
                          SKB (60%)
                        </th>
                        <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center whitespace-nowrap">
                          Nilai Akhir
                        </th>
                        <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-right whitespace-nowrap min-w-[140px]">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredCandidates.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="p-6 text-center text-[var(--color-text-dim)] italic"
                          >
                            Tidak ditemukan peserta yang cocok dengan filter saat ini.
                          </td>
                        </tr>
                      ) : (
                        filteredCandidates.slice(0, visibleCount).map((c) => (
                          <tr
                            key={`${c.instansiId}-${c.no_peserta}-${c.lokasi}`}
                            className="border-b border-[var(--color-border)] hover:bg-[var(--color-surface-1)]"
                          >
                            <td className="p-2.5 align-top">
                              <p className="font-semibold text-[var(--color-text)]">{c.nama}</p>
                              <p className="text-[10px] text-[var(--color-text-dim)] font-mono">
                                {c.no_peserta}
                              </p>
                              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                <Badge
                                  variant={c.instansiId === 'kementan' ? 'info' : 'muted'}
                                  className="text-[10px] px-1.5 py-0"
                                >
                                  {c.instansiShort}
                                </Badge>
                                {c.jenis_formasi !== 'Umum' &&
                                  c.jenis_formasi !== 'Umum / Tidak Dirinci' && (
                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                      {c.jenis_formasi}
                                    </Badge>
                                  )}
                              </div>
                            </td>
                            <td className="p-2.5 align-top max-w-[280px]">
                              <p
                                className="text-[var(--color-text)] font-medium truncate"
                                title={c.jabatan}
                              >
                                {c.jabatan}
                              </p>
                              <p
                                className="text-[10px] text-[var(--color-accent-blue)] truncate mt-0.5"
                                title={c.lokasi}
                              >
                                {c.lokasi}
                              </p>
                              <p
                                className="text-[10px] text-[var(--color-text-dim)] truncate mt-0.5"
                                title={c.pendidikan}
                              >
                                {c.pendidikan}
                                {typeof c.ipk === 'number' ? ` · IPK ${c.ipk.toFixed(2)}` : ''}
                              </p>
                            </td>
                            <td className="p-2.5 text-center font-mono whitespace-nowrap">
                              <p className="text-[var(--color-text-muted)]">
                                {c.twk} · {c.tiu} · {c.tkp}
                              </p>
                              <p className="text-[10px] text-[var(--color-text-dim)]">
                                Total: {c.total_skd}
                              </p>
                            </td>
                            <td className="p-2.5 text-center font-mono text-[var(--color-text)] whitespace-nowrap">
                              {c.skor_skd_40.toFixed(3)}
                            </td>
                            <td className="p-2.5 text-center font-mono text-[var(--color-text)] whitespace-nowrap">
                              <p>{c.skor_skb_60.toFixed(3)}</p>
                              <p className="text-[10px] text-[var(--color-text-dim)]">
                                Murni: {c.nilai_skb}
                              </p>
                            </td>
                            <td className="p-2.5 text-center font-mono text-[var(--color-text)] font-semibold text-sm whitespace-nowrap">
                              {c.nilai_akhir.toFixed(3)}
                            </td>
                            <td className="p-2.5 text-right whitespace-nowrap">
                              {getStatusBadge(c.status)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {filteredCandidates.length > visibleCount && (
                  <div className="p-2.5 flex items-center justify-center gap-2 border-t border-[var(--color-border)] bg-[var(--color-surface-3)]/30">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setVisibleCount((prev) => prev + 25)}
                      className="text-xs"
                    >
                      Tampilkan 25 Lagi (
                      {(filteredCandidates.length - visibleCount).toLocaleString('id-ID')} tersisa)
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </Card>
        </section>
      )}

      {/* VIEW 2: REKAP PASSING GRADE FORMASI BPS 2024 */}
      {activeView === 'bps' && (
        <section className="space-y-4">
          <Card>
            <div className="space-y-5">
              <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                Rekapitulasi hasil integrasi SKD–SKB per formasi{' '}
                <strong>Badan Pusat Statistik (BPS)</strong> T.A. 2024 (196 unit formasi, 408
                kursi). Data ini memuat jumlah peserta SKB, keterisian kursi,{' '}
                <strong>rerata SKD peserta lulus (TWK · TIU · TKP)</strong>, serta rincian{' '}
                <strong>SKD &amp; SKB dari peserta passing terendah</strong> sebagai patokan
                target nilai per jabatan dan wilayah.
              </p>

              {/* BPS Stats Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Unit / Kuota Formasi</p>
                  <p className="text-lg font-bold text-[var(--color-text)] mt-1 tabular-nums">
                    {bpsFilteredStats.units}{' '}
                    <span className="text-xs text-[var(--color-text-dim)] font-normal">
                      unit ({bpsFilteredStats.kuota} kursi)
                    </span>
                  </p>
                  <p className="text-[10px] text-[var(--color-text-dim)] mt-0.5">
                    {bpsFilteredStats.lulus} terisi ·{' '}
                    <span className="text-[var(--color-warning)]">
                      {bpsFilteredStats.kosong} kosong
                    </span>
                  </p>
                </div>
                <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Lulus / Peserta SKB</p>
                  <p className="text-lg font-bold text-[var(--color-success)] mt-1 tabular-nums">
                    {bpsFilteredStats.lulus}{' '}
                    <span className="text-xs text-[var(--color-text-dim)] font-normal">
                      / {bpsFilteredStats.skb} SKB
                    </span>
                  </p>
                </div>
                <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Rerata SKD Lulus</p>
                  <p className="text-lg font-bold text-[var(--color-text)] mt-1 tabular-nums">
                    {bpsFilteredStats.avgSkd !== null
                      ? bpsFilteredStats.avgSkd.toFixed(1)
                      : '—'}{' '}
                    <span className="text-xs text-[var(--color-text-dim)] font-normal">/ 550</span>
                  </p>
                  {bpsFilteredStats.avgTwk !== null && (
                    <p className="text-[10px] text-[var(--color-text-dim)] font-mono mt-0.5">
                      TWK {bpsFilteredStats.avgTwk} · TIU {bpsFilteredStats.avgTiu} · TKP{' '}
                      {bpsFilteredStats.avgTkp}
                    </p>
                  )}
                </div>
                <div className="p-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-2)]">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Rentang Passing Akhir</p>
                  <p className="text-lg font-bold text-[var(--color-accent-blue)] mt-1 tabular-nums">
                    {bpsFilteredStats.minPassing !== null && bpsFilteredStats.maxPassing !== null
                      ? `${bpsFilteredStats.minPassing.toFixed(2)} – ${bpsFilteredStats.maxPassing.toFixed(2)}`
                      : '—'}
                  </p>
                </div>
              </div>

              {/* BPS Filters */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-dim)]" />
                  <Input
                    type="text"
                    placeholder="Cari jabatan, provinsi, unit, pendidikan..."
                    value={bpsSearch}
                    onChange={(e) => {
                      setBpsSearch(e.target.value);
                      setBpsVisibleCount(20);
                    }}
                    className="pl-9 w-full"
                  />
                </div>

                <Select
                  value={bpsJabatan}
                  onChange={(val) => {
                    setBpsJabatan(val);
                    setBpsVisibleCount(20);
                  }}
                  options={bpsJabatanOptions}
                  placeholder="Semua Jabatan BPS"
                  searchable
                  searchPlaceholder="Cari jabatan BPS..."
                  size="md"
                />

                <Select
                  value={bpsWilayah}
                  onChange={(val) => {
                    setBpsWilayah(val);
                    setBpsVisibleCount(20);
                  }}
                  options={bpsWilayahOptions}
                  placeholder="Semua Wilayah BPS"
                  searchable
                  searchPlaceholder="Cari provinsi / wilayah..."
                  size="md"
                />

                <Select
                  value={bpsJenis}
                  onChange={(val) => {
                    setBpsJenis(val);
                    setBpsVisibleCount(20);
                  }}
                  options={bpsJenisOptions}
                  placeholder="Semua Jenis Formasi"
                  size="md"
                />

                <Select
                  value={bpsFillFilter}
                  onChange={(val) => {
                    setBpsFillFilter(
                      val as '' | 'terisi-penuh' | 'ada-kosong' | 'tanpa-skb'
                    );
                    setBpsVisibleCount(20);
                  }}
                  options={bpsFillOptions}
                  placeholder="Semua Status Keterisian"
                  size="md"
                />

                <Select
                  value={bpsSort}
                  onChange={(val) =>
                    setBpsSort(
                      val as
                        | 'passing-desc'
                        | 'passing-asc'
                        | 'skd-desc'
                        | 'skb-desc'
                        | 'highest-desc'
                        | 'kuota-desc'
                        | 'kosong-desc'
                    )
                  }
                  options={bpsSortOptions}
                  placeholder="Urutkan"
                  size="md"
                />
              </div>

              {hasActiveBpsFilters && (
                <div className="flex items-center justify-between text-xs text-[var(--color-text-dim)] pt-1">
                  <span>
                    Menampilkan <strong>{filteredBps.length}</strong> dari {BPS_REKAP_2024.length}{' '}
                    formasi BPS
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={resetBpsFilters}
                    className="h-7 px-2 text-[var(--color-danger)] hover:bg-[var(--color-danger)]/5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Bersihkan Filter
                  </Button>
                </div>
              )}

              {/* BPS Table */}
              <div className="border border-[var(--color-border)] rounded-md overflow-hidden bg-[var(--color-surface-2)]">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-3)]">
                        <th className="p-2.5 font-medium text-[var(--color-text-muted)]">
                          Jabatan &amp; Wilayah BPS
                        </th>
                        <th className="p-2.5 font-medium text-[var(--color-text-muted)]">
                          Pendidikan &amp; Jenis
                        </th>
                        <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center whitespace-nowrap">
                          Keterisian / SKB
                        </th>
                        <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center whitespace-nowrap min-w-[140px]">
                          Rerata SKD Lulus
                        </th>
                        <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center whitespace-nowrap min-w-[145px]">
                          Komponen Passing
                        </th>
                        <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-right whitespace-nowrap">
                          Tertinggi
                        </th>
                        <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-right whitespace-nowrap">
                          Passing Akhir
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBps.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="p-6 text-center text-[var(--color-text-dim)] italic"
                          >
                            Tidak ada formasi BPS yang sesuai dengan filter.
                          </td>
                        </tr>
                      ) : (
                        filteredBps.slice(0, bpsVisibleCount).map((row) => (
                          <tr
                            key={row.formasi_id}
                            className="border-b border-[var(--color-border)] hover:bg-[var(--color-surface-1)]"
                          >
                            <td className="p-2.5 align-top max-w-[240px]">
                              <p
                                className="font-semibold text-[var(--color-text)] truncate"
                                title={row.jabatan}
                              >
                                {row.jabatan}
                              </p>
                              <p
                                className="text-[11px] text-[var(--color-accent-blue)] truncate mt-0.5"
                                title={row.lokasi}
                              >
                                {row.wilayah}
                              </p>
                              {row.unit_kerja && (
                                <p
                                  className="text-[10px] text-[var(--color-text-dim)] truncate"
                                  title={row.unit_kerja}
                                >
                                  {row.unit_kerja}
                                </p>
                              )}
                            </td>
                            <td className="p-2.5 align-top max-w-[220px]">
                              <p
                                className="text-[var(--color-text-muted)] line-clamp-2"
                                title={row.pendidikan}
                              >
                                {row.pendidikan}
                              </p>
                              <div className="mt-1">
                                <Badge
                                  variant={row.jenis_formasi === 'Umum' ? 'muted' : 'info'}
                                  className="text-[10px] px-1.5 py-0"
                                >
                                  {row.jenis_formasi}
                                </Badge>
                              </div>
                            </td>
                            <td className="p-2.5 text-center whitespace-nowrap align-top">
                              <Badge
                                variant={
                                  row.formasi_kosong === 0
                                    ? 'success'
                                    : row.lulus_akhir === 0
                                    ? 'danger'
                                    : 'warning'
                                }
                              >
                                {row.lulus_akhir}/{row.jumlah_formasi} terisi
                              </Badge>
                              <p className="text-[10px] text-[var(--color-text-dim)] font-mono mt-1">
                                SKB: {row.jumlah_peserta_skb} ({row.peserta_hadir} hadir
                                {row.peserta_tidak_hadir > 0
                                  ? ` · ${row.peserta_tidak_hadir} TH`
                                  : ''}
                                )
                              </p>
                            </td>
                            <td className="p-2.5 text-center font-mono whitespace-nowrap align-top">
                              {row.total_skd_lulus_rata2 !== null ? (
                                <>
                                  <p className="text-[var(--color-text)] font-semibold">
                                    {row.total_skd_lulus_rata2.toFixed(1)}
                                    {row.total_skd_lulus_min !== null &&
                                      row.total_skd_lulus_max !== null &&
                                      row.total_skd_lulus_min !== row.total_skd_lulus_max && (
                                        <span className="text-[10px] text-[var(--color-text-dim)] font-normal">
                                          {' '}
                                          ({row.total_skd_lulus_min}–{row.total_skd_lulus_max})
                                        </span>
                                      )}
                                  </p>
                                  <p className="text-[10px] text-[var(--color-text-dim)] mt-0.5">
                                    {row.twk_lulus_rata2?.toFixed(0)} ·{' '}
                                    {row.tiu_lulus_rata2?.toFixed(0)} ·{' '}
                                    {row.tkp_lulus_rata2?.toFixed(0)}
                                  </p>
                                </>
                              ) : (
                                <span className="text-[var(--color-text-dim)]">—</span>
                              )}
                            </td>
                            <td className="p-2.5 text-center font-mono whitespace-nowrap align-top">
                              {row.total_skd_passing_terendah !== null ? (
                                <>
                                  <p className="text-[var(--color-text-muted)]">
                                    SKD <strong className="text-[var(--color-text)]">{row.total_skd_passing_terendah}</strong>{' '}
                                    <span className="text-[10px] text-[var(--color-text-dim)]">
                                      ({row.twk_passing_terendah}·{row.tiu_passing_terendah}·
                                      {row.tkp_passing_terendah})
                                    </span>
                                  </p>
                                  <p className="text-[10px] text-[var(--color-text-dim)] mt-0.5">
                                    SKB Murni:{' '}
                                    <span className="text-[var(--color-text)]">
                                      {row.nilai_skb_passing_terendah !== null
                                        ? row.nilai_skb_passing_terendah.toFixed(2)
                                        : '—'}
                                    </span>
                                  </p>
                                </>
                              ) : (
                                <span className="text-[var(--color-text-dim)]">—</span>
                              )}
                            </td>
                            <td className="p-2.5 text-right font-mono text-[var(--color-text)] whitespace-nowrap align-top">
                              {row.nilai_akhir_tertinggi !== null
                                ? row.nilai_akhir_tertinggi.toFixed(3)
                                : '—'}
                            </td>
                            <td className="p-2.5 text-right font-mono font-semibold text-sm text-[var(--color-accent-blue)] whitespace-nowrap align-top">
                              {row.passing_nilai_akhir_terendah !== null
                                ? row.passing_nilai_akhir_terendah.toFixed(3)
                                : 'Kosong'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {filteredBps.length > bpsVisibleCount && (
                  <div className="p-2.5 text-center border-t border-[var(--color-border)] bg-[var(--color-surface-3)]/30">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setBpsVisibleCount((prev) => prev + 25)}
                      className="text-xs"
                    >
                      Tampilkan 25 Lagi ({filteredBps.length - bpsVisibleCount} tersisa)
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </Card>
        </section>
      )}

      {/* Legend / Keterangan Status Kelulusan */}
      <div className="p-5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)]">
        <h3 className="text-xs font-semibold text-[var(--color-text)] mb-3">
          Keterangan Kode Status Kelulusan Integrasi SKD &amp; SKB CPNS 2024
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3.5 text-[11px] leading-relaxed">
          <div className="flex gap-2.5">
            <span className="font-mono font-bold text-[var(--color-success)] w-16 shrink-0 text-right">
              P/L :
            </span>
            <span className="text-[var(--color-text-muted)]">
              Lulus seleksi CPNS akhir (memenuhi ambang batas SKD &amp; lolos peringkat integrasi)
            </span>
          </div>
          <div className="flex gap-2.5">
            <span className="font-mono font-bold text-[var(--color-success)] w-16 shrink-0 text-right">
              P/L-U1 :
            </span>
            <span className="text-[var(--color-text-muted)]">
              Lulus optimalisasi formasi umum dari kebutuhan khusus pada lokasi yang sama
            </span>
          </div>
          <div className="flex gap-2.5">
            <span className="font-mono font-bold text-[var(--color-success)] w-16 shrink-0 text-right">
              P/L-U3 :
            </span>
            <span className="text-[var(--color-text-muted)]">
              Lulus optimalisasi formasi umum dari kebutuhan umum atau khusus pada lokasi berbeda
            </span>
          </div>
          <div className="flex gap-2.5">
            <span className="font-mono font-bold text-[var(--color-success)] w-16 shrink-0 text-right">
              P/L-E1 :
            </span>
            <span className="text-[var(--color-text-muted)]">
              Lulus optimalisasi formasi khusus dari kebutuhan khusus yang sama pada lokasi berbeda
            </span>
          </div>
          <div className="flex gap-2.5">
            <span className="font-mono font-bold text-[var(--color-success)] w-16 shrink-0 text-right">
              P/L-E2 :
            </span>
            <span className="text-[var(--color-text-muted)]">
              Lulus optimalisasi formasi khusus dari kebutuhan umum/khusus lain pada lokasi sama
            </span>
          </div>
          <div className="flex gap-2.5">
            <span className="font-mono font-bold text-[var(--color-success)] w-16 shrink-0 text-right">
              P/L-E3 :
            </span>
            <span className="text-[var(--color-text-muted)]">
              Lulus optimalisasi formasi khusus dari kebutuhan umum/khusus pada lokasi berbeda
            </span>
          </div>
          <div className="flex gap-2.5">
            <span className="font-mono font-bold text-[var(--color-danger)] w-16 shrink-0 text-right">
              TL :
            </span>
            <span className="text-[var(--color-text-muted)]">
              Tidak lulus karena tidak masuk peringkat dalam formasi
            </span>
          </div>
          <div className="flex gap-2.5">
            <span className="font-mono font-bold text-[var(--color-text-dim)] w-16 shrink-0 text-right">
              TH :
            </span>
            <span className="text-[var(--color-text-muted)]">
              Tidak hadir pada salah satu, beberapa, atau semua tahapan SKB instansi
            </span>
          </div>
          <div className="flex gap-2.5">
            <span className="font-mono font-bold text-[var(--color-danger)] w-16 shrink-0 text-right">
              TMS / APS :
            </span>
            <span className="text-[var(--color-text-muted)]">
              Gugur tidak memenuhi syarat (TMS/TMS-1) atau mengajukan pengunduran diri (APS)
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
