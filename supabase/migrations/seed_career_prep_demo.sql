-- ============================================================================
--  CAREER PREP — DEMO SEED
--  ----------------------------------------------------------------------------
--  Creates a realistic CPNS Try Out bundle so you can exercise the end-to-end
--  flow without manually building each quiz.
--
--  Seeds:
--    - 3 quizzes tagged to the CPNS track (TWK, TIU, TKP) with sample questions
--    - 1 Test Bundle "Try Out CPNS #1" composed of those three sections
--
--  Idempotent: re-running won't duplicate. We key off quiz titles for the
--  CPNS track in the Career Prep org.
-- ============================================================================

DO $$
DECLARE
  v_org_id           UUID;
  v_track_cpns       UUID;
  v_creator          UUID;
  v_twk_quiz_id      UUID;
  v_tiu_quiz_id      UUID;
  v_tkp_quiz_id      UUID;
  v_bundle_id        UUID;
BEGIN
  -- ── 0. Locate Career Prep org and CPNS track ──────────────────────────────
  SELECT id INTO v_org_id FROM organizations WHERE code = 'cpns';
  IF v_org_id IS NULL THEN
    RAISE NOTICE 'Career Prep org (code=cpns) not found. Skipping seed.';
    RETURN;
  END IF;

  SELECT id INTO v_track_cpns
    FROM tracks
   WHERE organization_id = v_org_id AND slug = 'cpns';

  -- Use the first admin in this org as the quiz creator. Falls back to
  -- whoever created the org if no admin is found.
  SELECT m.user_id INTO v_creator
    FROM memberships m
   WHERE m.organization_id = v_org_id AND m.role = 'admin'
   ORDER BY m.joined_at
   LIMIT 1;

  IF v_creator IS NULL THEN
    SELECT created_by INTO v_creator FROM organizations WHERE id = v_org_id;
  END IF;

  -- ── 1. TWK quiz (Tes Wawasan Kebangsaan) ─────────────────────────────────
  SELECT id INTO v_twk_quiz_id
    FROM quizzes
   WHERE organization_id = v_org_id
     AND title = 'TWK — Wawasan Kebangsaan (Demo)'
   LIMIT 1;

  IF v_twk_quiz_id IS NULL THEN
    INSERT INTO quizzes (
      organization_id, track_id, created_by, title, description,
      duration_seconds, rules, is_published, proctor_mode
    ) VALUES (
      v_org_id, v_track_cpns, v_creator,
      'TWK — Wawasan Kebangsaan (Demo)',
      'Latihan singkat 5 soal TWK seputar Pancasila, UUD 1945, dan NKRI.',
      300,  -- 5 minutes for quick testing
      '1. Tidak ada keluar dari halaman ujian.\n2. Sistem akan auto-submit jika waktu habis.\n3. Pilih jawaban yang paling tepat.',
      true,
      false
    )
    RETURNING id INTO v_twk_quiz_id;

    INSERT INTO questions (quiz_id, type, text, options, correct_answer_index) VALUES
    (v_twk_quiz_id, 'multiple-choice',
     'Sila kedua Pancasila berbunyi…',
     '["Ketuhanan Yang Maha Esa","Kemanusiaan yang adil dan beradab","Persatuan Indonesia","Keadilan sosial bagi seluruh rakyat Indonesia"]'::jsonb,
     1),
    (v_twk_quiz_id, 'multiple-choice',
     'Lembaga negara yang berwenang menguji undang-undang terhadap UUD 1945 adalah…',
     '["Mahkamah Agung","Mahkamah Konstitusi","Komisi Yudisial","Dewan Perwakilan Daerah"]'::jsonb,
     1),
    (v_twk_quiz_id, 'multiple-choice',
     'Bentuk negara Indonesia menurut UUD 1945 adalah…',
     '["Negara federasi","Negara serikat","Negara kesatuan berbentuk republik","Negara kerajaan konstitusional"]'::jsonb,
     2),
    (v_twk_quiz_id, 'multiple-choice',
     'Salah satu wujud bela negara dalam kehidupan sehari-hari adalah…',
     '["Mengikuti tren global tanpa filter","Menggunakan produk dalam negeri","Mengabaikan tradisi lokal","Selalu mengkritik pemerintah"]'::jsonb,
     1),
    (v_twk_quiz_id, 'multiple-choice',
     'Hak warga negara Indonesia yang dilindungi UUD 1945 antara lain…',
     '["Bekerja tanpa kontrak","Memperoleh pendidikan","Memilih nasionalitas ganda","Menolak membayar pajak"]'::jsonb,
     1);
  END IF;

  -- ── 2. TIU quiz (Tes Intelegensi Umum) ───────────────────────────────────
  SELECT id INTO v_tiu_quiz_id
    FROM quizzes
   WHERE organization_id = v_org_id
     AND title = 'TIU — Intelegensi Umum (Demo)'
   LIMIT 1;

  IF v_tiu_quiz_id IS NULL THEN
    INSERT INTO quizzes (
      organization_id, track_id, created_by, title, description,
      duration_seconds, rules, is_published, proctor_mode
    ) VALUES (
      v_org_id, v_track_cpns, v_creator,
      'TIU — Intelegensi Umum (Demo)',
      'Latihan singkat 5 soal TIU: verbal, numerik, dan logika.',
      300,
      '1. Hitung dengan cermat sebelum menjawab.\n2. Waktu terbatas, prioritaskan soal yang kamu yakin.',
      true,
      false
    )
    RETURNING id INTO v_tiu_quiz_id;

    INSERT INTO questions (quiz_id, type, text, options, correct_answer_index) VALUES
    (v_tiu_quiz_id, 'multiple-choice',
     'Sinonim dari kata "kontroversi" adalah…',
     '["Sepakat","Pertentangan","Kerukunan","Persatuan"]'::jsonb,
     1),
    (v_tiu_quiz_id, 'multiple-choice',
     'Jika 3x + 5 = 20, maka nilai x adalah…',
     '["3","4","5","6"]'::jsonb,
     2),
    (v_tiu_quiz_id, 'multiple-choice',
     'Lanjutan deret: 2, 4, 8, 16, …',
     '["20","24","30","32"]'::jsonb,
     3),
    (v_tiu_quiz_id, 'multiple-choice',
     'Semua mahasiswa rajin belajar. Budi adalah mahasiswa. Maka…',
     '["Budi tidak rajin","Budi mungkin rajin","Budi rajin belajar","Tidak dapat disimpulkan"]'::jsonb,
     2),
    (v_tiu_quiz_id, 'multiple-choice',
     'Jarak A ke B 240 km. Mobil melaju 60 km/jam. Berapa lama waktu tempuh?',
     '["3 jam","4 jam","5 jam","6 jam"]'::jsonb,
     1);
  END IF;

  -- ── 3. TKP quiz (Tes Karakteristik Pribadi) ──────────────────────────────
  -- Note: TKP options are usually scored 1-5, but for the demo we use simple
  -- "best answer" format with correct_answer_index pointing to the highest-
  -- scoring option.
  SELECT id INTO v_tkp_quiz_id
    FROM quizzes
   WHERE organization_id = v_org_id
     AND title = 'TKP — Karakteristik Pribadi (Demo)'
   LIMIT 1;

  IF v_tkp_quiz_id IS NULL THEN
    INSERT INTO quizzes (
      organization_id, track_id, created_by, title, description,
      duration_seconds, rules, is_published, proctor_mode
    ) VALUES (
      v_org_id, v_track_cpns, v_creator,
      'TKP — Karakteristik Pribadi (Demo)',
      'Latihan singkat 5 soal TKP situasional. Pilih respons yang paling tepat.',
      300,
      'Pilih opsi yang paling mencerminkan respons profesional dalam situasi tersebut.',
      true,
      false
    )
    RETURNING id INTO v_tkp_quiz_id;

    INSERT INTO questions (quiz_id, type, text, options, correct_answer_index) VALUES
    (v_tkp_quiz_id, 'multiple-choice',
     'Atasan memberi tugas mendadak menjelang akhir jam kerja. Anda…',
     '["Menolak karena sudah lelah","Mengerjakan setengah hati","Menyelesaikan dengan baik dan tepat waktu","Menunda hingga besok"]'::jsonb,
     2),
    (v_tkp_quiz_id, 'multiple-choice',
     'Rekan kerja meminta bantuan saat Anda sedang sibuk. Sikap terbaik…',
     '["Mengabaikan permintaannya","Membantu sambil mengabaikan tugas sendiri","Memberi waktu setelah tugas utama selesai","Mencatat tapi tidak pernah membantu"]'::jsonb,
     2),
    (v_tkp_quiz_id, 'multiple-choice',
     'Dalam rapat, ide Anda ditolak tim. Reaksi yang paling baik…',
     '["Tersinggung dan diam","Mendengarkan masukan dan memperbaiki ide","Memaksakan kehendak","Pura-pura setuju lalu mengeluh di belakang"]'::jsonb,
     1),
    (v_tkp_quiz_id, 'multiple-choice',
     'Anda menemukan kesalahan dalam laporan rekan kerja. Tindakan terbaik…',
     '["Membiarkan saja agar tidak konflik","Mengoreksi langsung tanpa diskusi","Memberitahu rekan secara baik dan membantu memperbaiki","Melaporkan ke atasan untuk menjatuhkannya"]'::jsonb,
     2),
    (v_tkp_quiz_id, 'multiple-choice',
     'Diberi tugas yang Anda belum kuasai. Sikap profesional…',
     '["Menolak karena belum bisa","Mengerjakan asal jadi","Belajar terlebih dahulu lalu mengerjakan dengan sungguh-sungguh","Meminta orang lain mengerjakan"]'::jsonb,
     2);
  END IF;

  -- ── 4. Test Bundle: Try Out CPNS #1 ──────────────────────────────────────
  SELECT id INTO v_bundle_id
    FROM test_bundles
   WHERE organization_id = v_org_id
     AND title = 'Try Out CPNS #1 (Demo)'
   LIMIT 1;

  IF v_bundle_id IS NULL THEN
    INSERT INTO test_bundles (
      organization_id, track_id, title, description, rules,
      proctor_mode, is_published, allow_retake, created_by
    ) VALUES (
      v_org_id, v_track_cpns,
      'Try Out CPNS #1 (Demo)',
      'Try out lengkap CPNS dengan tiga section: TWK, TIU, dan TKP. Total 15 soal, 15 menit.',
      'Setiap section punya timer sendiri. Section yang sudah disubmit akan terkunci dan tidak bisa diulang.',
      false,  -- proctor off so you can switch tabs while testing
      true,   -- published so it shows up in catalog
      true,
      v_creator
    )
    RETURNING id INTO v_bundle_id;

    -- Sections: TWK → TIU → TKP, each 5 minutes, equal weight (no override)
    INSERT INTO bundle_sections (bundle_id, quiz_id, position, label, duration_seconds, weight) VALUES
    (v_bundle_id, v_twk_quiz_id, 0, 'TWK', 300, NULL),
    (v_bundle_id, v_tiu_quiz_id, 1, 'TIU', 300, NULL),
    (v_bundle_id, v_tkp_quiz_id, 2, 'TKP', 300, NULL);
  END IF;

  RAISE NOTICE 'Career Prep demo seed complete. Bundle ID: %', v_bundle_id;
END $$;
