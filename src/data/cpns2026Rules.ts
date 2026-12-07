/**
 * Data resmi Mekanisme Seleksi Pengadaan PNS & Nilai Ambang Batas SKD T.A. 2026
 * Sumber: Keputusan Menteri PANRB Nomor 674 Tahun 2026 (ditetapkan 20 November 2026)
 *         jo. PermenPANRB Nomor 18 Tahun 2026 tentang Pengadaan Pegawai ASN
 */

export type SkdCategoryId = 'umum' | 'cumlaude_diaspora' | 'disabilitas_papua' | 'olahragawan';

export interface SkdThresholdRule {
  id: SkdCategoryId;
  label: string;
  shortLabel: string;
  description: string;
  minTwk: number | null;
  minTiu: number | null;
  minTkp: number | null;
  minTotal: number | null;
  note: string;
}

export interface KisiSubItem {
  name: string;
  detail: string;
  isNew2026?: boolean;
  changeNote?: string;
}

export interface KisiGroup {
  id: 'TWK' | 'TIU' | 'TKP';
  code: 'TWK' | 'TIU' | 'TKP';
  title: string;
  questionCount: number;
  maxScore: number;
  minUmum: number;
  scoringRule: string;
  summary: string;
  sections: Array<{
    heading?: string;
    items: KisiSubItem[];
  }>;
}

export const KEPMEN_2026_META = {
  nomor: 'Keputusan Menteri PANRB Nomor 674 Tahun 2026',
  shortNomor: 'KepmenPANRB No. 674/2026',
  tentang:
    'Mekanisme Seleksi Pengadaan Pegawai Negeri Sipil dan Nilai Ambang Batas Seleksi Kompetensi Dasar Tahun Anggaran 2026',
  tanggalPenetapan: '20 November 2026',
  rujukanPermen: 'PermenPANRB Nomor 18 Tahun 2026',
};

export const SKD_STRUCTURE_2026 = {
  totalQuestions: 110,
  durationMinutes: 100,
  durationNetraMinutes: 130,
  maxTotalScore: 550,
  topSkbMultiplier: 3,
  subtests: [
    { code: 'TWK', name: 'Tes Wawasan Kebangsaan', questions: 30, maxScore: 150, minUmum: 65, scoring: 'Benar +5, Salah/Kosong 0' },
    { code: 'TIU', name: 'Tes Intelegensia Umum', questions: 35, maxScore: 175, minUmum: 80, scoring: 'Benar +5, Salah/Kosong 0' },
    { code: 'TKP', name: 'Tes Karakteristik Pribadi', questions: 45, maxScore: 225, minUmum: 166, scoring: 'Skala 1–5, Tidak Menjawab 0' },
  ],
};

export const SKB_STRUCTURE_2026 = {
  durationMinutes: 90,
  durationNetraMinutes: 120,
  questionsNumericDominant: 80,
  questionsStandard: 100,
  scoring: 'Benar +5, Salah/Kosong 0',
  afirmasiNote:
    'Peserta seleksi pengadaan SDM Koperasi Desa/Kelurahan Merah Putih (KDKMP) dan Kampung Nelayan Merah Putih (KNMP) dengan nilai Tes Potensi Kognitif (TPK) ≥ 120 mendapat penambahan nilai sebesar 10% dari nilai maksimal SKB (nilai akhir tetap maksimal sebesar nilai maksimal SKB).',
};

export const SKD_THRESHOLDS_2026: SkdThresholdRule[] = [
  {
    id: 'umum',
    label: 'Kebutuhan Umum',
    shortLabel: 'Umum',
    description: 'Berlaku untuk seluruh pelamar formasi umum instansi pusat maupun daerah.',
    minTwk: 65,
    minTiu: 80,
    minTkp: 166,
    minTotal: null,
    note: 'Wajib memenuhi ambang batas pada ketiga subtes (TWK ≥ 65, TIU ≥ 80, TKP ≥ 166; kumulatif minimal terimplikasi 311).',
  },
  {
    id: 'cumlaude_diaspora',
    label: 'Khusus Cum Laude & Diaspora',
    shortLabel: 'Cum Laude / Diaspora',
    description: 'Putra/putri lulusan terbaik berpredikat "dengan pujian" (cum laude) dan kebutuhan khusus diaspora.',
    minTwk: null,
    minTiu: 85,
    minTkp: null,
    minTotal: 311,
    note: 'Nilai kumulatif SKD paling rendah 311 dan nilai TIU paling rendah 85 (tanpa batas minimal terpisah pada TWK & TKP).',
  },
  {
    id: 'disabilitas_papua',
    label: 'Khusus Disabilitas & Putra/Putri Papua',
    shortLabel: 'Disabilitas / Papua',
    description: 'Kebutuhan khusus penyandang disabilitas dan kebutuhan khusus putra/putri Papua.',
    minTwk: null,
    minTiu: 60,
    minTkp: null,
    minTotal: 286,
    note: 'Nilai kumulatif SKD paling rendah 286 dan nilai TIU paling rendah 60 (tanpa batas minimal terpisah pada TWK & TKP).',
  },
  {
    id: 'olahragawan',
    label: 'Khusus Olahragawan Berprestasi',
    shortLabel: 'Olahragawan Berprestasi',
    description: 'Dialokasikan khusus pada Kementerian Pemuda dan Olahraga (Permenpora No. 17/2023).',
    minTwk: null,
    minTiu: null,
    minTkp: null,
    minTotal: null,
    note: 'Nilai Ambang Batas diberlakukan berdasarkan nilai terendah dari pelamar pada kebutuhan khusus olahragawan berprestasi.',
  },
];

export const SKD_KISI_KISI_2026: KisiGroup[] = [
  {
    id: 'TWK',
    code: 'TWK',
    title: 'Tes Wawasan Kebangsaan',
    questionCount: 30,
    maxScore: 150,
    minUmum: 65,
    scoringRule: 'Benar +5 · Salah/Kosong 0',
    summary:
      'Menilai penguasaan pengetahuan dan kemampuan mengimplementasikan nilai kebangsaan, integritas, bela negara, empat konsensus kebangsaan, serta Bahasa Indonesia.',
    sections: [
      {
        items: [
          {
            name: 'Nasionalisme',
            detail:
              'Mengukur kemampuan memahami, menghayati, dan mengaktualisasikan nilai nasionalisme melalui sikap cinta tanah air, kesadaran berbangsa dan bernegara, penghargaan terhadap keberagaman, serta komitmen menjaga persatuan dan kesatuan bangsa dengan tetap mempertahankan identitas nasional.',
          },
          {
            name: 'Integritas',
            detail:
              'Mengukur kemampuan memahami dan menerapkan nilai integritas yang tercermin dalam keselarasan antara pikiran, perkataan, sikap, dan tindakan berdasarkan kejujuran, tanggung jawab, konsistensi, keteguhan moral, serta komitmen terhadap kepentingan bangsa dan negara.',
          },
          {
            name: 'Bela Negara',
            detail:
              'Mengukur kemampuan memahami dan mengaktualisasikan nilai dasar bela negara melalui kecintaan tanah air, kesadaran berbangsa dan bernegara, kesetiaan kepada Pancasila, kerelaan berkorban, serta kemampuan awal bela negara sesuai peran, tanggung jawab, dan peraturan perundang-undangan.',
          },
          {
            name: 'Empat Konsensus Kebangsaan',
            detail:
              'Mengukur kemampuan memahami, menganalisis, dan menerapkan nilai dalam Pancasila (dasar & ideologi negara), UUD NRI Tahun 1945 (hukum dasar tertulis), NKRI (bentuk negara), dan Bhinneka Tunggal Ika (semboyan persatuan dalam keberagaman).',
            changeNote: 'Pembaruan istilah dari "Pilar Negara"',
          },
          {
            name: 'Bahasa Indonesia',
            detail:
              'Menilai pengetahuan tentang bahasa (kebahasaan) dan kemampuan menggunakan bahasa (berbahasa) Indonesia sebagai bahasa nasional dan bahasa negara secara baik dan/atau benar untuk memahami, menggunakan, mengevaluasi, dan merefleksi informasi.',
            changeNote: 'Pembaruan istilah dari "Bahasa Negara"',
          },
        ],
      },
    ],
  },
  {
    id: 'TIU',
    code: 'TIU',
    title: 'Tes Intelegensia Umum',
    questionCount: 35,
    maxScore: 175,
    minUmum: 80,
    scoringRule: 'Benar +5 · Salah/Kosong 0',
    summary:
      'Menilai penguasaan pengetahuan dan kemampuan mengimplementasikan kemampuan verbal, numerik, dan figural. Pada 2026 terdapat pembaruan sub-materi Penalaran Induktif (Verbal) dan Penalaran Matriks (Figural).',
    sections: [
      {
        heading: '1. Kemampuan Verbal',
        items: [
          {
            name: 'Silogisme',
            detail:
              'Mengukur kemampuan bernalar secara deduktif dengan menghubungkan premis-premis yang diberikan untuk menarik satu kesimpulan logis yang pasti benar tanpa menambahkan asumsi di luar batas informasi.',
          },
          {
            name: 'Penalaran Induktif',
            detail:
              'Mengukur kemampuan mengidentifikasi pola hubungan, tren, atau prinsip umum dari serangkaian informasi terpisah untuk merumuskan generalisasi, penjelasan, atau perkiraan yang paling berpeluang benar.',
            isNew2026: true,
            changeNote: 'Baru 2026 (menggantikan Analogi Verbal)',
          },
          {
            name: 'Analitis',
            detail:
              'Mengukur kemampuan mengurai informasi kompleks, memetakan struktur hubungan antar variabel, serta menyusun atau mengevaluasi kombinasi keputusan yang valid berdasarkan syarat dan batasan.',
          },
        ],
      },
      {
        heading: '2. Kemampuan Numerik',
        items: [
          {
            name: 'Berhitung',
            detail: 'Mengukur kemampuan hitung sederhana.',
          },
          {
            name: 'Deret Angka',
            detail: 'Mengukur kemampuan melihat pola hubungan angka.',
          },
          {
            name: 'Perbandingan Kuantitatif',
            detail: 'Mengukur kemampuan menarik kesimpulan berdasarkan dua atau tiga data kuantitatif.',
          },
          {
            name: 'Soal Cerita',
            detail: 'Mengukur kemampuan melakukan analisis kuantitatif dari informasi yang diberikan.',
          },
        ],
      },
      {
        heading: '3. Kemampuan Figural',
        items: [
          {
            name: 'Serial',
            detail: 'Mengukur kemampuan melihat pola hubungan dalam bentuk gambar.',
          },
          {
            name: 'Analogi',
            detail:
              'Mengukur kemampuan bernalar melalui perbandingan dua gambar yang memiliki hubungan tertentu lalu menggunakan konsep hubungan tersebut pada situasi lain.',
          },
          {
            name: 'Penalaran Matriks',
            detail:
              'Mengukur kemampuan memahami pola melalui berbagai macam perspektif dan menentukan perspektif mana yang dapat menyelesaikan permasalahan yang dihadapi.',
            isNew2026: true,
            changeNote: 'Baru 2026 (menggantikan Ketidaksamaan)',
          },
        ],
      },
    ],
  },
  {
    id: 'TKP',
    code: 'TKP',
    title: 'Tes Karakteristik Pribadi',
    questionCount: 45,
    maxScore: 225,
    minUmum: 166,
    scoringRule: 'Skala 1–5 · Tidak Menjawab 0',
    summary:
      'Menilai penguasaan pengetahuan dan kemampuan mengimplementasikan perilaku kerja ASN pada 6 aspek karakter utama.',
    sections: [
      {
        items: [
          {
            name: 'Pelayanan Publik',
            detail:
              'Menampilkan kemampuan memberikan pelayanan terbaik kepada publik sesuai tugas melalui sikap ramah, respons cekatan, pelayanan tanpa pamrih, serta perbaikan kualitas secara berkesinambungan.',
          },
          {
            name: 'Jejaring Kerja',
            detail:
              'Membangun dan memelihara kolaborasi internal dan eksternal yang mendorong peran aktif berbagai pihak dalam rangka mencapai tujuan organisasi.',
          },
          {
            name: 'Sosial Budaya',
            detail:
              'Membangun hubungan sosial yang positif dengan orang lain didasari penghargaan terhadap keragaman latar belakang sosial budaya untuk mewujudkan komunitas sosial yang harmonis dan terintegrasi.',
          },
          {
            name: 'Adaptasi terhadap Perkembangan TIK',
            detail:
              'Menyesuaikan diri terhadap perkembangan dan perubahan teknologi informasi dan komunikasi melalui penerimaan serta pemanfaatan TIK secara bijak untuk mempermudah penyelesaian tugas sesuai prinsip etis.',
            changeNote: 'Pembaruan penekanan adaptasi & etika TIK',
          },
          {
            name: 'Profesionalisme',
            detail:
              'Menampilkan keahlian dalam bidangnya, mengedepankan akuntabilitas dan integritas, serta menunjukkan komitmen dalam bekerja dan berkontribusi dalam organisasi.',
          },
          {
            name: 'Anti Radikalisme',
            detail:
              'Berpikir dan bertindak bijak, menolak segala bentuk perilaku kekerasan dan/atau pemaksaan kehendak atas keyakinan pribadi (agama, politik, aliran), serta menerima perbedaan ideologi yang tidak bertentangan dengan ideologi bangsa.',
          },
        ],
      },
    ],
  },
];

export const SKD_2024_REUSE_RULES: string[] = [
  'Melamar di SSCASN menggunakan NIK yang sama dengan pendaftaran seleksi CPNS T.A. 2024.',
  'Melamar pada jenjang pendidikan yang sama dengan seleksi T.A. 2024 (Jabatan dan/atau instansi boleh sama atau berbeda).',
  'Nilai SKD 2024 memenuhi Nilai Ambang Batas SKD T.A. 2026 sesuai jenis kebutuhan yang dilamar, serta lulus seleksi administrasi 2026.',
  'Jika memilih menggunakan nilai SKD 2024, pelamar tidak dapat mengikuti SKD 2026; sebaliknya jika memilih ikut SKD 2026, maka nilai 2026 yang digunakan.',
  'Peserta yang memakai nilai SKD 2024 maupun yang mengikuti SKD 2026 bersaing untuk masuk kuota SKB maksimal 3× jumlah kebutuhan jabatan.',
];

export const KEY_REQUIREMENTS_2026: Array<{ title: string; points: string[] }> = [
  {
    title: 'Persyaratan Umum & Batas Usia',
    points: [
      'Usia 18–35 tahun pada saat melamar. Batas usia maksimal 40 tahun berlaku untuk Dokter/Dokter Gigi Spesialis, Dokter Pendidik Klinis, serta Dosen, Peneliti, dan Perekayasa berkualifikasi Doktor.',
      'Tidak pernah terlibat pelanggaran seleksi dalam 3 tahun terakhir, tidak sedang mengikuti seleksi ASN lainnya, dan tidak sedang dalam proses penetapan NIP.',
      'Ijazah PT dalam negeri berasal dari PT dan/atau prodi terakreditasi BAN-PT/LAM pada tanggal kelulusan; lulusan luar negeri wajib memiliki dokumen penyetaraan.',
    ],
  },
  {
    title: 'Ketentuan Jenis Kebutuhan Khusus',
    points: [
      'Cum Laude: minimal S-1/D-IV, lulusan PT dalam negeri berpredikat "dengan pujian" dari PT dan prodi sama-sama terakreditasi A/Unggul saat kelulusan (atau penyetaraan setara cum laude untuk luar negeri).',
      'Penyandang Disabilitas: alokasi wajib minimal 2% per instansi; melampirkan surat keterangan dokter RS pemerintah/Puskesmas & video singkat aktivitas harian. Boleh melamar di kebutuhan umum/khusus lain dengan tetap menyatakan status disabilitas.',
      'Diaspora: khusus jabatan dosen/peneliti/perekayasa (min. S-2) atau dokter/dokter pendidik klinis (min. spesialis), menetap di luar negeri & berpengalaman profesional minimal 2 tahun.',
      'Putra/Putri Papua: khusus instansi pusat, melampirkan akta/surat keterangan lahir dan surat keterangan kepala desa/kepala suku.',
    ],
  },
  {
    title: 'Tenaga Guru & Pengisian Kebutuhan Kosong',
    points: [
      'JF Guru: wajib minimal S-1/D-IV dan memiliki sertifikat pendidik linier (Kepdirjen GTK No. 59 Tahun 2026) yang terdaftar di pangkalan data Kemendikdasmen.',
      'Pengisian kebutuhan belum terpenuhi setelah pengolahan akhir dilakukan berjenjang sesuai Lampiran I huruf H; khusus kebutuhan Disabilitas dan Putra/Putri Papua hanya dapat diisi oleh pelamar pada jenis kebutuhan khusus yang sama.',
    ],
  },
];
