import React, { useMemo, useState } from 'react';
import { Button, Card, Badge } from '../ui';
import {
  BarChart3,
  Building2,
  Users,
  CheckCircle2,
  ArrowRight,
  TrendingUp,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import {
  BKN_SUMMARY_2024,
  KEMENTAN_SUMMARY_2024,
  BPS_SUMMARY_2024,
  KEMENTAN_ROSTER_2024,
  BPS_REKAP_2024,
  type RosterInstansiId,
} from '../../assets/file_cpns_2024';

export type RosterInitialTarget =
  | { view: 'roster'; instansi: 'all' | RosterInstansiId }
  | { view: 'bps' };

interface Data2024SectionProps {
  onOpenRoster?: (target: RosterInitialTarget) => void;
}

const OFFICIAL_STATS_2024 = {
  totalRegistered: '3.872.844',
  totalFormations: '250.407',
  averageRatio: '1 : 15',
  passingGradeTotal: '311',
};

const TOP_AGENCIES_2024 = [
  { name: 'Kementerian Hukum & HAM', applicants: 441008, formations: 9070, ratio: 48.6 },
  { name: 'Kementerian Agama', applicants: 298903, formations: 20772, ratio: 14.4 },
  { name: 'Kejaksaan Agung', applicants: 121842, formations: 11030, ratio: 11.0 },
  { name: 'Kementerian Kesehatan', applicants: 104181, formations: 8607, ratio: 12.1 },
  { name: 'Kementerian Pendidikan & Kebudayaan', applicants: 92451, formations: 25070, ratio: 3.7 },
];

export function Data2024Section({ onOpenRoster }: Data2024SectionProps) {
  const [benchmarkTab, setBenchmarkTab] = useState<'bps' | 'kementan'>('bps');

  // Aggregate BPS 2024 passing grades & SKD/SKB breakdowns by jabatan
  const bpsJabatanBenchmarks = useMemo(() => {
    const map = new Map<
      string,
      {
        jabatan: string;
        units: number;
        kuota: number;
        skb: number;
        lulus: number;
        kosong: number;
        passingVals: number[];
        highestVals: number[];
        skdWeightedSum: number;
        skdLulusWeight: number;
        skdMins: number[];
        skdMaxs: number[];
        skbPassingVals: number[];
      }
    >();

    for (const row of BPS_REKAP_2024) {
      const existing = map.get(row.jabatan) ?? {
        jabatan: row.jabatan,
        units: 0,
        kuota: 0,
        skb: 0,
        lulus: 0,
        kosong: 0,
        passingVals: [],
        highestVals: [],
        skdWeightedSum: 0,
        skdLulusWeight: 0,
        skdMins: [],
        skdMaxs: [],
        skbPassingVals: [],
      };
      existing.units += 1;
      existing.kuota += row.jumlah_formasi;
      existing.skb += row.jumlah_peserta_skb;
      existing.lulus += row.lulus_akhir;
      existing.kosong += row.formasi_kosong;
      if (row.passing_nilai_akhir_terendah !== null) {
        existing.passingVals.push(row.passing_nilai_akhir_terendah);
      }
      if (row.nilai_akhir_tertinggi !== null) {
        existing.highestVals.push(row.nilai_akhir_tertinggi);
      }
      if (row.total_skd_lulus_rata2 !== null && row.lulus_akhir > 0) {
        existing.skdWeightedSum += row.total_skd_lulus_rata2 * row.lulus_akhir;
        existing.skdLulusWeight += row.lulus_akhir;
      }
      if (row.total_skd_lulus_min !== null) {
        existing.skdMins.push(row.total_skd_lulus_min);
      }
      if (row.total_skd_lulus_max !== null) {
        existing.skdMaxs.push(row.total_skd_lulus_max);
      }
      if (row.nilai_skb_passing_terendah !== null) {
        existing.skbPassingVals.push(row.nilai_skb_passing_terendah);
      }
      map.set(row.jabatan, existing);
    }

    return Array.from(map.values())
      .map((item) => ({
        jabatan: item.jabatan,
        units: item.units,
        kuota: item.kuota,
        skb: item.skb,
        lulus: item.lulus,
        kosong: item.kosong,
        minPassing:
          item.passingVals.length > 0 ? Math.min(...item.passingVals) : null,
        avgPassing:
          item.passingVals.length > 0
            ? item.passingVals.reduce((s, v) => s + v, 0) / item.passingVals.length
            : null,
        maxHighest:
          item.highestVals.length > 0 ? Math.max(...item.highestVals) : null,
        avgSkdLulus:
          item.skdLulusWeight > 0
            ? Math.round((item.skdWeightedSum / item.skdLulusWeight) * 10) / 10
            : null,
        minSkdLulus: item.skdMins.length > 0 ? Math.min(...item.skdMins) : null,
        maxSkdLulus: item.skdMaxs.length > 0 ? Math.max(...item.skdMaxs) : null,
        avgSkbPassing:
          item.skbPassingVals.length > 0
            ? item.skbPassingVals.reduce((s, v) => s + v, 0) /
              item.skbPassingVals.length
            : null,
      }))
      .sort((a, b) => b.kuota - a.kuota);
  }, []);

  // Aggregate Kementan 2024 passing scores by jabatan (top 12 by participants)
  const kementanJabatanBenchmarks = useMemo(() => {
    const map = new Map<
      string,
      {
        jabatan: string;
        total: number;
        passed: number;
        opt: number;
        skdPassedSum: number;
        passingVals: number[];
        maxScore: number;
      }
    >();

    for (const row of KEMENTAN_ROSTER_2024) {
      const existing = map.get(row.jabatan) ?? {
        jabatan: row.jabatan,
        total: 0,
        passed: 0,
        opt: 0,
        skdPassedSum: 0,
        passingVals: [],
        maxScore: 0,
      };
      existing.total += 1;
      if (row.nilai_akhir > existing.maxScore) {
        existing.maxScore = row.nilai_akhir;
      }
      if (row.isPassed) {
        existing.passed += 1;
        if (row.isOptimization) existing.opt += 1;
        existing.skdPassedSum += row.total_skd;
        existing.passingVals.push(row.nilai_akhir);
      }
      map.set(row.jabatan, existing);
    }

    return Array.from(map.values())
      .map((item) => ({
        jabatan: item.jabatan,
        total: item.total,
        passed: item.passed,
        opt: item.opt,
        passRate: item.total > 0 ? Math.round((item.passed / item.total) * 100) : 0,
        avgSkdPassed:
          item.passed > 0 ? Math.round(item.skdPassedSum / item.passed) : null,
        minPassing:
          item.passingVals.length > 0 ? Math.min(...item.passingVals) : null,
        maxScore: item.maxScore,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 12);
  }, []);

  const kementanEselonStats = useMemo(() => {
    const map = new Map<string, { name: string; total: number; passed: number }>();
    for (const r of KEMENTAN_ROSTER_2024) {
      const key = r.unit_eselon_1 || 'Lainnya';
      const cur = map.get(key) ?? { name: key, total: 0, passed: 0 };
      cur.total += 1;
      if (r.isPassed) cur.passed += 1;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, []);

  const totalLoadedCandidates = BKN_SUMMARY_2024.total + KEMENTAN_SUMMARY_2024.total;

  return (
    <div className="space-y-8">
      {/* National Overview */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[var(--color-text-muted)]" />
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              Infografis Nasional CPNS 2024 (Data BKN)
            </h2>
          </div>
          <Badge variant="muted" className="self-start sm:self-auto text-[11px]">
            Arsip Terdata: {totalLoadedCandidates.toLocaleString('id-ID')} peserta + {BPS_SUMMARY_2024.totalUnit} rekap formasi BPS
          </Badge>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[var(--color-border)] border border-[var(--color-border)] rounded-lg overflow-hidden">
          <div className="bg-[var(--color-surface-1)] p-5">
            <p className="text-xs text-[var(--color-text-muted)] mb-1.5">Total Pendaftar</p>
            <p className="text-2xl font-bold text-[var(--color-text)] tracking-tight tabular-nums leading-none">
              {OFFICIAL_STATS_2024.totalRegistered}
            </p>
            <p className="text-[11px] text-[var(--color-text-dim)] mt-2">Menyelesaikan pendaftaran</p>
          </div>
          <div className="bg-[var(--color-surface-1)] p-5">
            <p className="text-xs text-[var(--color-text-muted)] mb-1.5">Total Formasi Dibuka</p>
            <p className="text-2xl font-bold text-[var(--color-text)] tracking-tight tabular-nums leading-none">
              {OFFICIAL_STATS_2024.totalFormations}
            </p>
            <p className="text-[11px] text-[var(--color-text-dim)] mt-2">Instansi pusat &amp; daerah</p>
          </div>
          <div className="bg-[var(--color-surface-1)] p-5">
            <p className="text-xs text-[var(--color-text-muted)] mb-1.5">Rasio Keketatan</p>
            <p className="text-2xl font-bold text-[var(--color-text)] tracking-tight tabular-nums leading-none">
              {OFFICIAL_STATS_2024.averageRatio}
            </p>
            <p className="text-[11px] text-[var(--color-text-dim)] mt-2">Rata-rata nasional</p>
          </div>
          <div className="bg-[var(--color-surface-1)] p-5">
            <p className="text-xs text-[var(--color-text-muted)] mb-1.5">Target Minimal SKD</p>
            <p className="text-2xl font-bold text-[var(--color-success)] tracking-tight tabular-nums leading-none">
              {OFFICIAL_STATS_2024.passingGradeTotal}
            </p>
            <p className="text-[11px] text-[var(--color-text-dim)] mt-2">Ambang batas kumulatif umum</p>
          </div>
        </div>
      </section>

      {/* Actual Instansi 2024 Real Data Breakdown */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[var(--color-text-muted)]" />
            <div>
              <h2 className="text-base font-semibold text-[var(--color-text)]">
                Ringkasan Data Aktual Hasil Integrasi 2024
              </h2>
              <p className="text-xs text-[var(--color-text-dim)]">
                Diekstrak dari pengumuman resmi hasil integrasi SKD–SKB T.A. 2024 pada 3 instansi pusat
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Card 1: Kementan 2024 */}
          <Card className="flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--color-text)]">
                    Kementerian Pertanian
                  </h3>
                  <p className="text-[11px] text-[var(--color-text-dim)] mt-0.5">
                    Roster Peserta Lengkap · {KEMENTAN_SUMMARY_2024.uniqueJabatan} jabatan
                  </p>
                </div>
                <Badge variant="info" className="text-[10px] shrink-0">
                  Baru
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)]">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Peserta Integrasi</p>
                  <p className="text-lg font-bold text-[var(--color-text)] tabular-nums mt-0.5">
                    {KEMENTAN_SUMMARY_2024.total.toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="p-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)]">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Lulus Akhir</p>
                  <p className="text-lg font-bold text-[var(--color-success)] tabular-nums mt-0.5">
                    {KEMENTAN_SUMMARY_2024.passed.toLocaleString('id-ID')}{' '}
                    <span className="text-[11px] font-normal text-[var(--color-text-dim)]">
                      ({KEMENTAN_SUMMARY_2024.passRate}%)
                    </span>
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 text-xs pt-1">
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-dim)]">Lulus Murni / Optimalisasi</span>
                  <span className="font-mono text-[var(--color-text)]">
                    {KEMENTAN_SUMMARY_2024.passedMurni.toLocaleString('id-ID')} /{' '}
                    <span className="text-[var(--color-accent-blue)]">
                      {KEMENTAN_SUMMARY_2024.passedOpt}
                    </span>
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-dim)]">Rerata SKD (Lulus)</span>
                  <span className="font-mono text-[var(--color-text)]">
                    {KEMENTAN_SUMMARY_2024.avgSkdPassed} / 550
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-dim)]">Rentang Skor Akhir Lulus</span>
                  <span className="font-mono text-[var(--color-text)]">
                    {KEMENTAN_SUMMARY_2024.minPassingScore.toFixed(2)} – {KEMENTAN_SUMMARY_2024.maxNilaiAkhir.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {onOpenRoster && (
              <Button
                size="sm"
                variant="secondary"
                className="w-full justify-between"
                onClick={() => onOpenRoster({ view: 'roster', instansi: 'kementan' })}
              >
                <span>Buka Roster Kementan 2024</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            )}
          </Card>

          {/* Card 2: BPS 2024 */}
          <Card className="flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--color-text)]">
                    Badan Pusat Statistik (BPS)
                  </h3>
                  <p className="text-[11px] text-[var(--color-text-dim)] mt-0.5">
                    Rekap per Formasi · {BPS_SUMMARY_2024.totalUnit} unit ({BPS_SUMMARY_2024.uniqueWilayah} wilayah)
                  </p>
                </div>
                <Badge variant="info" className="text-[10px] shrink-0">
                  Baru
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)]">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Total Kursi / SKB</p>
                  <p className="text-lg font-bold text-[var(--color-text)] tabular-nums mt-0.5">
                    {BPS_SUMMARY_2024.totalFormasi}{' '}
                    <span className="text-[11px] font-normal text-[var(--color-text-dim)]">
                      ({BPS_SUMMARY_2024.totalPesertaSkb} SKB)
                    </span>
                  </p>
                </div>
                <div className="p-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)]">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Terisi / Kosong</p>
                  <p className="text-lg font-bold text-[var(--color-success)] tabular-nums mt-0.5">
                    {BPS_SUMMARY_2024.totalLulus}{' '}
                    <span className="text-[11px] font-normal text-[var(--color-warning)]">
                      / {BPS_SUMMARY_2024.totalKosong} kosong
                    </span>
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 text-xs pt-1">
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-dim)]">Tingkat Keterisian Formasi</span>
                  <span className="font-mono text-[var(--color-text)]">
                    {BPS_SUMMARY_2024.fillRate}% ({BPS_SUMMARY_2024.unitTerisiPenuh}/{BPS_SUMMARY_2024.totalUnit} unit penuh)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-dim)]">Rerata SKD Lulus</span>
                  <span className="font-mono text-[var(--color-text)]">
                    {BPS_SUMMARY_2024.avgSkdPassed.toFixed(1)} / 550{' '}
                    <span className="text-[10px] text-[var(--color-text-dim)]">
                      ({Math.round(BPS_SUMMARY_2024.avgTwkPassed)}·{Math.round(BPS_SUMMARY_2024.avgTiuPassed)}·{Math.round(BPS_SUMMARY_2024.avgTkpPassed)})
                    </span>
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-dim)]">Rerata Passing / Rentang</span>
                  <span className="font-mono text-[var(--color-accent-blue)]">
                    {BPS_SUMMARY_2024.avgPassing.toFixed(2)}{' '}
                    <span className="text-[10px] text-[var(--color-text-dim)]">
                      ({BPS_SUMMARY_2024.minPassing.toFixed(1)}–{BPS_SUMMARY_2024.maxHighest.toFixed(1)})
                    </span>
                  </span>
                </div>
              </div>
            </div>

            {onOpenRoster && (
              <Button
                size="sm"
                variant="secondary"
                className="w-full justify-between"
                onClick={() => onOpenRoster({ view: 'bps' })}
              >
                <span>Buka Rekap Passing Grade BPS</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            )}
          </Card>

          {/* Card 3: BKN 2024 */}
          <Card className="flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--color-text)]">
                    Badan Kepegawaian Negara
                  </h3>
                  <p className="text-[11px] text-[var(--color-text-dim)] mt-0.5">
                    Roster Peserta Lengkap · {BKN_SUMMARY_2024.uniqueJabatan} jabatan
                  </p>
                </div>
                <Badge variant="muted" className="text-[10px] shrink-0">
                  Arsip
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)]">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Peserta Integrasi</p>
                  <p className="text-lg font-bold text-[var(--color-text)] tabular-nums mt-0.5">
                    {BKN_SUMMARY_2024.total.toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="p-3 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)]">
                  <p className="text-[11px] text-[var(--color-text-dim)]">Lulus Akhir (P/L)</p>
                  <p className="text-lg font-bold text-[var(--color-success)] tabular-nums mt-0.5">
                    {BKN_SUMMARY_2024.passed}{' '}
                    <span className="text-[11px] font-normal text-[var(--color-text-dim)]">
                      ({BKN_SUMMARY_2024.passRate}%)
                    </span>
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 text-xs pt-1">
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-dim)]">Tidak Lulus / Tidak Hadir</span>
                  <span className="font-mono text-[var(--color-text)]">
                    {BKN_SUMMARY_2024.tl} TL · {BKN_SUMMARY_2024.th} TH
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-dim)]">Rerata SKD (Lulus)</span>
                  <span className="font-mono text-[var(--color-text)]">
                    {BKN_SUMMARY_2024.avgSkdPassed} / 550
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-dim)]">Rentang Skor Akhir Lulus</span>
                  <span className="font-mono text-[var(--color-text)]">
                    {BKN_SUMMARY_2024.minPassingScore.toFixed(2)} – {BKN_SUMMARY_2024.maxNilaiAkhir.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {onOpenRoster && (
              <Button
                size="sm"
                variant="secondary"
                className="w-full justify-between"
                onClick={() => onOpenRoster({ view: 'roster', instansi: 'bkn' })}
              >
                <span>Buka Roster BKN 2024</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            )}
          </Card>
        </div>
      </section>

      {/* Benchmark Passing Grade per Jabatan (BPS & Kementan) */}
      <Card>
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[var(--color-accent-blue)]" />
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  Benchmark Passing Nilai Akhir per Jabatan (CPNS 2024)
                </h3>
              </div>
              <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
                Referensi skor akhir integrasi (40% SKD + 60% SKB) dan keterisian formasi untuk memetakan target 2026
              </p>
            </div>
            <div className="inline-flex items-center p-1 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] self-start">
              <button
                type="button"
                onClick={() => setBenchmarkTab('bps')}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                  benchmarkTab === 'bps'
                    ? 'bg-[var(--color-surface-3)] text-[var(--color-text)]'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                BPS ({bpsJabatanBenchmarks.length} jabatan)
              </button>
              <button
                type="button"
                onClick={() => setBenchmarkTab('kementan')}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                  benchmarkTab === 'kementan'
                    ? 'bg-[var(--color-surface-3)] text-[var(--color-text)]'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                Kementan (Top 12 jabatan)
              </button>
            </div>
          </div>

          {benchmarkTab === 'bps' ? (
            <div className="border border-[var(--color-border)] rounded-md overflow-hidden bg-[var(--color-surface-2)]">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-3)]">
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)]">Jabatan (BPS 2024)</th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center">Unit / Kuota</th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center">Lulus / Kosong</th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center">Rerata SKD Lulus</th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-right">Rerata SKB Pass</th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-right">Passing Terendah</th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-right">Rerata Passing</th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-right">Skor Tertinggi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bpsJabatanBenchmarks.map((row) => (
                      <tr
                        key={row.jabatan}
                        className="border-b border-[var(--color-border)] hover:bg-[var(--color-surface-1)]"
                      >
                        <td className="p-2.5 font-medium text-[var(--color-text)]">{row.jabatan}</td>
                        <td className="p-2.5 text-center font-mono text-[var(--color-text-muted)] whitespace-nowrap">
                          {row.units} <span className="text-[var(--color-text-dim)]">/ {row.kuota}</span>
                        </td>
                        <td className="p-2.5 text-center font-mono whitespace-nowrap">
                          <span className="text-[var(--color-success)] font-semibold">{row.lulus}</span>
                          {row.kosong > 0 && (
                            <span className="text-[var(--color-warning)]"> / {row.kosong} kosong</span>
                          )}
                        </td>
                        <td className="p-2.5 text-center font-mono whitespace-nowrap">
                          {row.avgSkdLulus !== null ? (
                            <div>
                              <span className="text-[var(--color-text)] font-medium">
                                {row.avgSkdLulus.toFixed(1)}
                              </span>
                              {row.minSkdLulus !== null &&
                                row.maxSkdLulus !== null &&
                                row.minSkdLulus !== row.maxSkdLulus && (
                                  <p className="text-[10px] text-[var(--color-text-dim)]">
                                    {row.minSkdLulus}–{row.maxSkdLulus}
                                  </p>
                                )}
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="p-2.5 text-right font-mono text-[var(--color-text-muted)] whitespace-nowrap">
                          {row.avgSkbPassing !== null ? row.avgSkbPassing.toFixed(2) : '—'}
                        </td>
                        <td className="p-2.5 text-right font-mono text-[var(--color-text)] whitespace-nowrap">
                          {row.minPassing !== null ? row.minPassing.toFixed(3) : '—'}
                        </td>
                        <td className="p-2.5 text-right font-mono text-[var(--color-accent-blue)] font-semibold whitespace-nowrap">
                          {row.avgPassing !== null ? row.avgPassing.toFixed(3) : '—'}
                        </td>
                        <td className="p-2.5 text-right font-mono text-[var(--color-text)] whitespace-nowrap">
                          {row.maxHighest !== null ? row.maxHighest.toFixed(3) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="border border-[var(--color-border)] rounded-md overflow-hidden bg-[var(--color-surface-2)]">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-3)]">
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)]">Jabatan (Kementan 2024)</th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center">Peserta</th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center">Lulus (Opt.)</th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center">Rasio Lulus</th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-center">Rerata SKD Lulus</th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-right">Passing Terendah</th>
                      <th className="p-2.5 font-medium text-[var(--color-text-muted)] text-right">Skor Tertinggi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kementanJabatanBenchmarks.map((row) => (
                      <tr
                        key={row.jabatan}
                        className="border-b border-[var(--color-border)] hover:bg-[var(--color-surface-1)]"
                      >
                        <td className="p-2.5 font-medium text-[var(--color-text)]">{row.jabatan}</td>
                        <td className="p-2.5 text-center font-mono text-[var(--color-text-muted)]">{row.total}</td>
                        <td className="p-2.5 text-center font-mono whitespace-nowrap">
                          <span className="text-[var(--color-success)] font-semibold">{row.passed}</span>
                          {row.opt > 0 && (
                            <span className="text-[var(--color-accent-blue)]"> ({row.opt} opt)</span>
                          )}
                        </td>
                        <td className="p-2.5 text-center font-mono text-[var(--color-text)]">{row.passRate}%</td>
                        <td className="p-2.5 text-center font-mono text-[var(--color-text)]">
                          {row.avgSkdPassed !== null ? `${row.avgSkdPassed} / 550` : '—'}
                        </td>
                        <td className="p-2.5 text-right font-mono text-[var(--color-accent-blue)] font-semibold">
                          {row.minPassing !== null ? row.minPassing.toFixed(3) : '—'}
                        </td>
                        <td className="p-2.5 text-right font-mono text-[var(--color-text)]">
                          {row.maxScore.toFixed(3)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Kementan Unit Eselon I & Optimalisasi Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="flex flex-col">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">
              Sebaran Peserta per Unit Eselon I (Kementan 2024)
            </h3>
            <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
              Jumlah peserta tahap integrasi dan kelulusan akhir per unit utama
            </p>
          </div>
          <div className="space-y-3 flex-1">
            {kementanEselonStats.map((unit) => {
              const passPct = Math.round((unit.passed / unit.total) * 100);
              const barWidth = Math.max(
                4,
                Math.round((unit.total / (kementanEselonStats[0]?.total || 1)) * 100)
              );
              return (
                <div key={unit.name} className="space-y-1">
                  <div className="flex justify-between gap-2 text-xs">
                    <span
                      className="font-medium text-[var(--color-text-muted)] truncate"
                      title={unit.name}
                    >
                      {unit.name}
                    </span>
                    <span className="text-[var(--color-text)] tabular-nums shrink-0">
                      {unit.passed}/{unit.total} lulus ({passPct}%)
                    </span>
                  </div>
                  <div className="w-full bg-[var(--color-surface-2)] h-2 rounded-full overflow-hidden border border-[var(--color-border)]">
                    <div
                      className="bg-[var(--color-accent-blue)] h-full rounded-full"
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Insight Optimalisasi &amp; Formasi Kosong 2024
              </h3>
              <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
                Pelajaran strategis dari pola kelulusan Kementan dan BPS T.A. 2024
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="p-3.5 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] flex gap-3">
                <Sparkles className="w-4 h-4 text-[var(--color-accent-blue)] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[var(--color-text)]">
                    Optimalisasi Menyumbang {KEMENTAN_SUMMARY_2024.passedOpt} Kelulusan di Kementan
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                    Sekitar{' '}
                    <strong>
                      {Math.round(
                        (KEMENTAN_SUMMARY_2024.passedOpt / KEMENTAN_SUMMARY_2024.passed) * 100
                      )}
                      %
                    </strong>{' '}
                    peserta lulus di Kementan berasal dari mekanisme optimalisasi lintas lokasi/kebutuhan:{' '}
                    {Object.entries(KEMENTAN_SUMMARY_2024.optBreakdown)
                      .sort((a, b) => b[1] - a[1])
                      .map(([code, count]) => `${code} (${count})`)
                      .join(', ')}
                    .
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] flex gap-3">
                <AlertCircle className="w-4 h-4 text-[var(--color-warning)] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[var(--color-text)]">
                    {BPS_SUMMARY_2024.totalKosong} Kursi Kosong di BPS ({BPS_SUMMARY_2024.unitKosongSebagianAtauPenuh} Unit)
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                    Dari {BPS_SUMMARY_2024.totalFormasi} kursi BPS yang direkap, masih ada{' '}
                    <strong>{BPS_SUMMARY_2024.totalKosong} kursi</strong> tidak terisi—mayoritas pada wilayah luar Jawa dan kebutuhan khusus—serta{' '}
                    <strong>{BPS_SUMMARY_2024.totalTidakHadir} peserta</strong> gugur karena tidak hadir SKB.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] flex gap-3">
                <CheckCircle2 className="w-4 h-4 text-[var(--color-success)] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[var(--color-text)]">
                    Standar Skor Aman SKD di Instansi Pusat
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                    Rerata SKD peserta yang lulus akhir mencapai{' '}
                    <strong>{BKN_SUMMARY_2024.avgSkdPassed}</strong> di BKN,{' '}
                    <strong>{KEMENTAN_SUMMARY_2024.avgSkdPassed}</strong> di Kementan, dan{' '}
                    <strong>{BPS_SUMMARY_2024.avgSkdPassed.toFixed(1)}</strong> di BPS (TWK{' '}
                    {BPS_SUMMARY_2024.avgTwkPassed.toFixed(0)} · TIU{' '}
                    {BPS_SUMMARY_2024.avgTiuPassed.toFixed(0)} · TKP{' '}
                    {BPS_SUMMARY_2024.avgTkpPassed.toFixed(0)})—jauh di atas ambang batas umum 311.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {onOpenRoster && (
            <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--color-border)]">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onOpenRoster({ view: 'roster', instansi: 'all' })}
              >
                <Users className="w-3.5 h-3.5" />
                Jelajahi Semua Roster 2024
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onOpenRoster({ view: 'bps' })}
              >
                Cek Formasi Kosong BPS
              </Button>
            </div>
          )}
        </Card>
      </div>

      {/* National Popular Agencies & 2024 Selection Roadmap */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="flex flex-col">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">
              Keketatan Instansi Terpopuler (CPNS 2024)
            </h3>
            <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
              Rasio jumlah pelamar per formasi yang tersedia secara nasional
            </p>
          </div>
          <div className="space-y-4 flex-1 justify-center flex flex-col">
            {TOP_AGENCIES_2024.map((agency, i) => (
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

        <Card>
          <div className="mb-5">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">
              Alur Seleksi Penerimaan CPNS 2024
            </h3>
            <p className="text-xs text-[var(--color-text-dim)] mt-0.5">
              Tahapan utama kelulusan dan pembobotan integrasi
            </p>
          </div>
          <div className="relative pl-6 border-l border-[var(--color-border-strong)] space-y-6">
            <div className="relative">
              <span className="absolute -left-[31px] top-0.5 w-4.5 h-4.5 rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border-strong)] flex items-center justify-center text-[10px] font-bold text-[var(--color-text-muted)]">
                1
              </span>
              <h4 className="text-xs font-semibold text-[var(--color-text)]">Seleksi Administrasi</h4>
              <p className="text-xs text-[var(--color-text-muted)] mt-1">
                Pencocokan berkas kualifikasi. Sekitar 15–20% pendaftar gugur (Tidak Memenuhi Syarat/TMS) pada tahap awal ini.
              </p>
            </div>
            <div className="relative">
              <span className="absolute -left-[31px] top-0.5 w-4.5 h-4.5 rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border-strong)] flex items-center justify-center text-[10px] font-bold text-[var(--color-text-muted)]">
                2
              </span>
              <h4 className="text-xs font-semibold text-[var(--color-text)]">
                Seleksi Kompetensi Dasar (SKD)
              </h4>
              <p className="text-xs text-[var(--color-text-muted)] mt-1">
                Ujian CAT nasional meliputi TWK, TIU, dan TKP. Harus melampaui Ambang Batas (KepmenPANRB 321/2024) dan masuk kuota 3× formasi jabatan.
              </p>
            </div>
            <div className="relative">
              <span className="absolute -left-[31px] top-0.5 w-4.5 h-4.5 rounded-full bg-[var(--color-accent-blue)] border border-[var(--color-accent-blue)]/50 flex items-center justify-center text-[10px] font-bold text-white">
                3
              </span>
              <h4 className="text-xs font-semibold text-[var(--color-text)]">
                Seleksi Kompetensi Bidang (SKB) &amp; Optimalisasi
              </h4>
              <p className="text-xs text-[var(--color-text-muted)] mt-1">
                Integrasi nilai SKD (40%) &amp; SKB (60%). Formasi yang belum terisi dioptimalkan lintas jenis kebutuhan dan lokasi (kode U-1/U-3/E-1/E-2/E-3).
              </p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
