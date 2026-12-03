import bpsFormasiRaw from './bps_formasi_2026.json';
import bgnFormasiRaw from './bgn_formasi_2026.json';
import kemenhutFormasiRaw from './kemenhut_formasi_2026.json';
import kementanFormasiRaw from './kementan_formasi_2026.json';

export interface Formasi2026RawItem {
  no: number;
  instansi?: string;
  kategori_instansi?: 'Pusat' | 'Daerah';
  rincian_kebutuhan_tersedia?: boolean;
  jabatan: string;
  lokasi_formasi: string;
  unit_eselon_1: string;
  unit_kerja: string;
  unit_penempatan_lengkap: string;
  kebutuhan_umum: number;
  kebutuhan_disabilitas: number;
  kebutuhan_khusus_papua: number;
  kebutuhan_cumlaude?: number;
  total_formasi: number;
  jumlah_prodi_diterima: number;
  kualifikasi_key?: string;
  kualifikasi_pendidikan?: string[];
}

export interface Formasi2026Dataset {
  metadata: {
    id: string;
    tahun: number;
    instansi: string;
    kategori_instansi?: 'Pusat' | 'Daerah';
    rincian_kebutuhan_tersedia?: boolean;
    total_unit: number;
    total_formasi: number;
    total_umum: number;
    total_disabilitas: number;
    total_khusus_papua: number;
    total_cumlaude?: number;
  };
  kualifikasi_groups?: Record<string, string[]>;
  formasi: Formasi2026RawItem[];
}

export interface Formasi2026Item {
  id: string;
  datasetId: string;
  no: number;
  instansi: string;
  kategori_instansi: 'Pusat' | 'Daerah';
  rincian_kebutuhan_tersedia: boolean;
  jabatan: string;
  lokasi_formasi: string;
  unit_eselon_1: string;
  unit_kerja: string;
  unit_penempatan_lengkap: string;
  kebutuhan_umum: number;
  kebutuhan_disabilitas: number;
  kebutuhan_khusus_papua: number;
  kebutuhan_cumlaude: number;
  total_formasi: number;
  jumlah_prodi_diterima: number;
  kualifikasi_pendidikan: string[];
}

/**
 * Daftar sumber dataset Formasi CPNS 2026.
 * Untuk menambahkan formasi instansi/daerah lain, impor file JSON-nya lalu
 * tambahkan ke array di bawah ini.
 */
export const FORMASI_2026_DATASETS: Formasi2026Dataset[] = [
  bpsFormasiRaw as Formasi2026Dataset,
  bgnFormasiRaw as Formasi2026Dataset,
  kemenhutFormasiRaw as Formasi2026Dataset,
  kementanFormasiRaw as Formasi2026Dataset,
];

export const allFormasi2026: Formasi2026Item[] = FORMASI_2026_DATASETS.flatMap(
  (dataset) => {
    const groups = dataset.kualifikasi_groups ?? {};
    const defaultInstansi = dataset.metadata.instansi;
    const defaultKategori = dataset.metadata.kategori_instansi ?? 'Pusat';
    const defaultRincian = dataset.metadata.rincian_kebutuhan_tersedia ?? true;

    return dataset.formasi.map((raw) => {
      const kualifikasi =
        raw.kualifikasi_pendidikan ??
        (raw.kualifikasi_key ? groups[raw.kualifikasi_key] ?? [] : []);

      return {
        id: `${dataset.metadata.id}-${raw.no}`,
        datasetId: dataset.metadata.id,
        no: raw.no,
        instansi: raw.instansi ?? defaultInstansi,
        kategori_instansi: raw.kategori_instansi ?? defaultKategori,
        rincian_kebutuhan_tersedia:
          raw.rincian_kebutuhan_tersedia ?? defaultRincian,
        jabatan: raw.jabatan,
        lokasi_formasi: raw.lokasi_formasi,
        unit_eselon_1: raw.unit_eselon_1,
        unit_kerja: raw.unit_kerja,
        unit_penempatan_lengkap: raw.unit_penempatan_lengkap,
        kebutuhan_umum: raw.kebutuhan_umum,
        kebutuhan_disabilitas: raw.kebutuhan_disabilitas,
        kebutuhan_khusus_papua: raw.kebutuhan_khusus_papua,
        kebutuhan_cumlaude: raw.kebutuhan_cumlaude ?? 0,
        total_formasi: raw.total_formasi,
        jumlah_prodi_diterima: raw.jumlah_prodi_diterima || kualifikasi.length,
        kualifikasi_pendidikan: kualifikasi,
      };
    });
  }
);

export const formasi2026Meta = {
  totalUnit: allFormasi2026.length,
  totalFormasi: allFormasi2026.reduce((sum, item) => sum + item.total_formasi, 0),
  totalInstansi: new Set(allFormasi2026.map((item) => item.instansi)).size,
  totalLokasi: new Set(allFormasi2026.map((item) => item.lokasi_formasi)).size,
};
