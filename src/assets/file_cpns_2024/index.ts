import bknRaw from './bkn_cpns_2024.json';
import kementanRaw from './kementan_cpns_2024.json';
import bpsRekapRaw from './bps_rekap_2024.json';

export type RosterInstansiId = 'bkn' | 'kementan';

export interface RawBknCandidate2024 {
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
}

export interface RawKementanCandidate2024 {
  no_peserta: string;
  nama: string;
  jabatan: string;
  lokasi: string;
  unit_eselon_1: string;
  pendidikan: string;
  jenis_formasi: string;
  ipk: number;
  twk: number;
  tiu: number;
  tkp: number;
  total_skd: number;
  skor_skd_40: number;
  nilai_skb: number;
  skor_skb_60: number;
  nilai_akhir: number;
  status: string;
}

export interface RosterCandidate2024 {
  instansiId: RosterInstansiId;
  instansi: string;
  instansiShort: string;
  no_peserta: string;
  nama: string;
  jabatan: string;
  lokasi: string;
  unit_eselon_1?: string;
  pendidikan: string;
  jenis_formasi: string;
  ipk?: number;
  twk: number;
  tiu: number;
  tkp: number;
  total_skd: number;
  skor_skd_40: number;
  nilai_skb: number;
  skor_skb_60: number;
  nilai_akhir: number;
  status: string;
  isPassed: boolean;
  isOptimization: boolean;
}

export interface BpsFormasiRekap2024 {
  formasi_id: number;
  jabatan: string;
  wilayah: string;
  unit_kerja: string;
  lokasi: string;
  jenis_formasi: string;
  pendidikan: string;
  jumlah_formasi: number;
  jumlah_peserta_skb: number;
  jumlah_metode_skb: number;
  peserta_hadir: number;
  peserta_tidak_hadir: number;
  lulus_akhir: number;
  formasi_kosong: number;
  peserta_tl: number;
  tms: number;
  aps: number;
  nilai_akhir_tertinggi: number | null;
  passing_nilai_akhir_terendah: number | null;
  twk_lulus_rata2: number | null;
  tiu_lulus_rata2: number | null;
  tkp_lulus_rata2: number | null;
  total_skd_lulus_rata2: number | null;
  total_skd_lulus_min: number | null;
  total_skd_lulus_max: number | null;
  twk_passing_terendah: number | null;
  tiu_passing_terendah: number | null;
  tkp_passing_terendah: number | null;
  total_skd_passing_terendah: number | null;
  nilai_skb_passing_terendah: number | null;
}

export const ROSTER_INSTANSI_META: Record<
  RosterInstansiId,
  { id: RosterInstansiId; name: string; shortName: string }
> = {
  bkn: {
    id: 'bkn',
    name: 'Badan Kepegawaian Negara',
    shortName: 'BKN',
  },
  kementan: {
    id: 'kementan',
    name: 'Kementerian Pertanian',
    shortName: 'Kementan',
  },
};

const UPPER_TOKENS = new Set([
  'S-1', 'S-2', 'S-3', 'D-I', 'D-II', 'D-III', 'D-IV',
  'SMK', 'SMA', 'SLTA', 'APBN', 'ASN', 'BKN', 'BPS', 'SDM', 'SDMA', 'TIK', 'IT',
  'DKI', 'DI', 'DIY', 'NTB', 'NTT', 'RI', 'IKN', 'UPT', 'SKB', 'SKD', 'CAT', 'PP', 'K3',
  'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
]);

const LOWER_WORDS = new Set([
  'dan', 'di', 'ke', 'dari', 'pada', 'untuk', 'atau', 'yang', 'serta', 'dalam', 'dengan', 'tentang', 'atas',
]);

function normalizeTitleCase(input: string): string {
  if (!input) return '';
  const cleaned = input.trim().replace(/\s+/g, ' ');
  const tokens = cleaned.split(' ');

  const convertPart = (part: string, isFirst: boolean): string => {
    if (!part) return part;
    const match = part.match(/^([^A-Za-z0-9]*)([A-Za-z0-9\-']+)([^A-Za-z0-9]*)$/);
    if (!match) return part;
    const [, prefix, core, suffix] = match;
    const upper = core.toUpperCase();
    if (UPPER_TOKENS.has(upper)) return `${prefix}${upper}${suffix}`;
    if (core.includes('-')) {
      const sub = core.split('-');
      return `${prefix}${sub.map((sp, i) => convertPart(sp, i === 0 && isFirst)).join('-')}${suffix}`;
    }
    const lower = core.toLowerCase();
    if (!isFirst && LOWER_WORDS.has(lower)) return `${prefix}${lower}${suffix}`;
    if (lower.includes("'")) {
      return `${prefix}${lower
        .split("'")
        .map((p) => (p ? p.charAt(0).toUpperCase() + p.slice(1) : ''))
        .join("'")}${suffix}`;
    }
    return `${prefix}${lower.charAt(0).toUpperCase() + lower.slice(1)}${suffix}`;
  };

  return tokens
    .map((tok, idx) => {
      if (tok.includes('/') && !UPPER_TOKENS.has(tok.toUpperCase())) {
        return tok
          .split('/')
          .map((s, si) => convertPart(s, idx === 0 && si === 0))
          .join('/');
      }
      return convertPart(tok, idx === 0);
    })
    .join(' ');
}

export function isOptimizationStatus(status: string): boolean {
  const s = status.trim().toUpperCase();
  return (
    s.startsWith('P/L-') ||
    s === 'U-1' ||
    s === 'U-3' ||
    s === 'E-1' ||
    s === 'E-2' ||
    s === 'E-3'
  );
}

export function isPassedStatus(status: string): boolean {
  const s = status.trim().toUpperCase();
  return s === 'P/L' || s === 'L' || isOptimizationStatus(s);
}

const bknCandidates: RosterCandidate2024[] = (bknRaw as RawBknCandidate2024[]).map((c) => {
  const status = c.status.trim();
  return {
    instansiId: 'bkn',
    instansi: ROSTER_INSTANSI_META.bkn.name,
    instansiShort: ROSTER_INSTANSI_META.bkn.shortName,
    no_peserta: c.no_peserta,
    nama: normalizeTitleCase(c.nama),
    jabatan: normalizeTitleCase(c.jabatan),
    lokasi: c.lokasi.trim(),
    pendidikan: normalizeTitleCase(c.pendidikan),
    jenis_formasi: 'Umum / Tidak Dirinci',
    twk: c.twk,
    tiu: c.tiu,
    tkp: c.tkp,
    total_skd: c.total_skd,
    skor_skd_40: c.skor_skd_40,
    nilai_skb: c.nilai_skb,
    skor_skb_60: c.skor_skb_60,
    nilai_akhir: c.nilai_akhir,
    status,
    isPassed: isPassedStatus(status),
    isOptimization: isOptimizationStatus(status),
  };
});

const kementanCandidates: RosterCandidate2024[] = (
  kementanRaw as RawKementanCandidate2024[]
).map((c) => {
  const status = c.status.trim();
  return {
    instansiId: 'kementan',
    instansi: ROSTER_INSTANSI_META.kementan.name,
    instansiShort: ROSTER_INSTANSI_META.kementan.shortName,
    no_peserta: c.no_peserta,
    nama: c.nama,
    jabatan: c.jabatan,
    lokasi: c.lokasi,
    unit_eselon_1: c.unit_eselon_1,
    pendidikan: c.pendidikan,
    jenis_formasi: c.jenis_formasi,
    ipk: c.ipk,
    twk: c.twk,
    tiu: c.tiu,
    tkp: c.tkp,
    total_skd: c.total_skd,
    skor_skd_40: c.skor_skd_40,
    nilai_skb: c.nilai_skb,
    skor_skb_60: c.skor_skb_60,
    nilai_akhir: c.nilai_akhir,
    status,
    isPassed: isPassedStatus(status),
    isOptimization: isOptimizationStatus(status),
  };
});

export const BKN_ROSTER_2024: RosterCandidate2024[] = bknCandidates;
export const KEMENTAN_ROSTER_2024: RosterCandidate2024[] = kementanCandidates;
export const ALL_ROSTER_2024: RosterCandidate2024[] = [
  ...bknCandidates,
  ...kementanCandidates,
];

export const BPS_REKAP_2024: BpsFormasiRekap2024[] =
  bpsRekapRaw as BpsFormasiRekap2024[];

export interface RosterSummary2024 {
  instansiId: RosterInstansiId;
  name: string;
  shortName: string;
  total: number;
  passed: number;
  passedMurni: number;
  passedOpt: number;
  tl: number;
  th: number;
  passRate: number;
  avgSkd: number;
  avgSkdPassed: number;
  avgNilaiAkhirPassed: number;
  minPassingScore: number;
  maxNilaiAkhir: number;
  uniqueJabatan: number;
  optBreakdown: Record<string, number>;
}

export function computeRosterSummary(
  instansiId: RosterInstansiId,
  rows: RosterCandidate2024[]
): RosterSummary2024 {
  const total = rows.length;
  const passedRows = rows.filter((r) => r.isPassed);
  const passed = passedRows.length;
  const passedOpt = passedRows.filter((r) => r.isOptimization).length;
  const passedMurni = passed - passedOpt;
  const tl = rows.filter((r) => r.status === 'TL').length;
  const th = rows.filter((r) => r.status === 'TH').length;
  const passRate = total > 0 ? Math.round((passed / total) * 1000) / 10 : 0;
  const avgSkd =
    total > 0 ? Math.round(rows.reduce((s, r) => s + r.total_skd, 0) / total) : 0;
  const avgSkdPassed =
    passed > 0
      ? Math.round(passedRows.reduce((s, r) => s + r.total_skd, 0) / passed)
      : 0;
  const avgNilaiAkhirPassed =
    passed > 0
      ? Math.round(
          (passedRows.reduce((s, r) => s + r.nilai_akhir, 0) / passed) * 1000
        ) / 1000
      : 0;
  const minPassingScore =
    passed > 0 ? Math.min(...passedRows.map((r) => r.nilai_akhir)) : 0;
  const maxNilaiAkhir =
    total > 0 ? Math.max(...rows.map((r) => r.nilai_akhir)) : 0;
  const uniqueJabatan = new Set(rows.map((r) => r.jabatan)).size;

  const optBreakdown: Record<string, number> = {};
  for (const r of passedRows) {
    if (r.isOptimization) {
      optBreakdown[r.status] = (optBreakdown[r.status] ?? 0) + 1;
    }
  }

  return {
    instansiId,
    name: ROSTER_INSTANSI_META[instansiId].name,
    shortName: ROSTER_INSTANSI_META[instansiId].shortName,
    total,
    passed,
    passedMurni,
    passedOpt,
    tl,
    th,
    passRate,
    avgSkd,
    avgSkdPassed,
    avgNilaiAkhirPassed,
    minPassingScore,
    maxNilaiAkhir,
    uniqueJabatan,
    optBreakdown,
  };
}

export const BKN_SUMMARY_2024 = computeRosterSummary('bkn', BKN_ROSTER_2024);
export const KEMENTAN_SUMMARY_2024 = computeRosterSummary(
  'kementan',
  KEMENTAN_ROSTER_2024
);

export const BPS_SUMMARY_2024 = (() => {
  const totalUnit = BPS_REKAP_2024.length;
  const totalFormasi = BPS_REKAP_2024.reduce((s, r) => s + r.jumlah_formasi, 0);
  const totalPesertaSkb = BPS_REKAP_2024.reduce(
    (s, r) => s + r.jumlah_peserta_skb,
    0
  );
  const totalHadir = BPS_REKAP_2024.reduce((s, r) => s + r.peserta_hadir, 0);
  const totalTidakHadir = BPS_REKAP_2024.reduce(
    (s, r) => s + r.peserta_tidak_hadir,
    0
  );
  const totalLulus = BPS_REKAP_2024.reduce((s, r) => s + r.lulus_akhir, 0);
  const totalKosong = BPS_REKAP_2024.reduce((s, r) => s + r.formasi_kosong, 0);
  const fillRate =
    totalFormasi > 0 ? Math.round((totalLulus / totalFormasi) * 1000) / 10 : 0;

  const passingValues = BPS_REKAP_2024.map((r) => r.passing_nilai_akhir_terendah).filter(
    (v): v is number => v !== null
  );
  const highestValues = BPS_REKAP_2024.map((r) => r.nilai_akhir_tertinggi).filter(
    (v): v is number => v !== null
  );

  const avgPassing =
    passingValues.length > 0
      ? Math.round(
          (passingValues.reduce((s, v) => s + v, 0) / passingValues.length) * 1000
        ) / 1000
      : 0;
  const minPassing = passingValues.length > 0 ? Math.min(...passingValues) : 0;
  const maxHighest = highestValues.length > 0 ? Math.max(...highestValues) : 0;
  const uniqueJabatan = new Set(BPS_REKAP_2024.map((r) => r.jabatan)).size;
  const uniqueWilayah = new Set(BPS_REKAP_2024.map((r) => r.wilayah)).size;

  // Weighted SKD averages across all passed candidates in BPS 2024
  const filledRows = BPS_REKAP_2024.filter(
    (r) => r.lulus_akhir > 0 && r.total_skd_lulus_rata2 !== null
  );
  const totalLulusWithSkd = filledRows.reduce((s, r) => s + r.lulus_akhir, 0);
  const avgSkdPassed =
    totalLulusWithSkd > 0
      ? Math.round(
          (filledRows.reduce(
            (s, r) => s + (r.total_skd_lulus_rata2 ?? 0) * r.lulus_akhir,
            0
          ) /
            totalLulusWithSkd) *
            10
        ) / 10
      : 0;
  const avgTwkPassed =
    totalLulusWithSkd > 0
      ? Math.round(
          (filledRows.reduce(
            (s, r) => s + (r.twk_lulus_rata2 ?? 0) * r.lulus_akhir,
            0
          ) /
            totalLulusWithSkd) *
            10
        ) / 10
      : 0;
  const avgTiuPassed =
    totalLulusWithSkd > 0
      ? Math.round(
          (filledRows.reduce(
            (s, r) => s + (r.tiu_lulus_rata2 ?? 0) * r.lulus_akhir,
            0
          ) /
            totalLulusWithSkd) *
            10
        ) / 10
      : 0;
  const avgTkpPassed =
    totalLulusWithSkd > 0
      ? Math.round(
          (filledRows.reduce(
            (s, r) => s + (r.tkp_lulus_rata2 ?? 0) * r.lulus_akhir,
            0
          ) /
            totalLulusWithSkd) *
            10
        ) / 10
      : 0;
  const skdMins = filledRows
    .map((r) => r.total_skd_lulus_min)
    .filter((v): v is number => v !== null);
  const skdMaxs = filledRows
    .map((r) => r.total_skd_lulus_max)
    .filter((v): v is number => v !== null);
  const skbPassings = filledRows
    .map((r) => r.nilai_skb_passing_terendah)
    .filter((v): v is number => v !== null);
  const minSkdPassed = skdMins.length > 0 ? Math.min(...skdMins) : 0;
  const maxSkdPassed = skdMaxs.length > 0 ? Math.max(...skdMaxs) : 0;
  const avgSkbPassing =
    skbPassings.length > 0
      ? Math.round(
          (skbPassings.reduce((s, v) => s + v, 0) / skbPassings.length) * 100
        ) / 100
      : 0;

  return {
    name: 'Badan Pusat Statistik',
    shortName: 'BPS',
    totalUnit,
    totalFormasi,
    totalPesertaSkb,
    totalHadir,
    totalTidakHadir,
    totalLulus,
    totalKosong,
    fillRate,
    avgPassing,
    minPassing,
    maxHighest,
    avgSkdPassed,
    avgTwkPassed,
    avgTiuPassed,
    avgTkpPassed,
    minSkdPassed,
    maxSkdPassed,
    avgSkbPassing,
    uniqueJabatan,
    uniqueWilayah,
    unitTerisiPenuh: BPS_REKAP_2024.filter((r) => r.formasi_kosong === 0).length,
    unitKosongSebagianAtauPenuh: BPS_REKAP_2024.filter((r) => r.formasi_kosong > 0)
      .length,
  };
})();
