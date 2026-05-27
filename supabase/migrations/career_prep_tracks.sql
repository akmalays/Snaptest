-- ============================================================================
--  CAREER PREP — TRACKS
--  ----------------------------------------------------------------------------
--  Reframes the public org from a single "CPNS Tryout" silo into "Career Prep"
--  — a hub workspace that hosts multiple tracks: CPNS, BUMN, BPS, PPPK,
--  Wawancara (interview prep), etc.
--
--  Quizzes get tagged to a track so users can browse by track and admins can
--  manage each track independently.
--
--  Idempotent: safe to re-run.
-- ============================================================================


-- ─── 1. Rename the seed organization ──────────────────────────────────────────
-- "CPNS Tryout" → "Career Prep". Slug stays the same so existing join links
-- (and any deep-links) keep working.

UPDATE organizations
   SET name        = 'Career Prep',
       settings    = jsonb_set(
                       COALESCE(settings, '{}'::jsonb),
                       '{description}',
                       '"Persiapan tes CPNS, BUMN, BPS, PPPK, dan wawancara kerja"'::jsonb
                     )
 WHERE code = 'cpns';


-- ─── 2. Tracks table ──────────────────────────────────────────────────────────
-- Tracks live inside an organization. A school org typically has zero tracks
-- (the concept doesn't apply there); a public org like Career Prep has many.

CREATE TABLE IF NOT EXISTS tracks (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  slug            TEXT NOT NULL,
  description     TEXT,
  icon            TEXT,                 -- lucide icon name or emoji
  color           TEXT,                 -- tailwind/css color hint
  sort_order      INTEGER NOT NULL DEFAULT 0,
  is_enabled      BOOLEAN NOT NULL DEFAULT true,
  created_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(organization_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_tracks_org_enabled
  ON tracks(organization_id, sort_order)
  WHERE is_enabled = true;

COMMENT ON TABLE tracks IS
  'Track / category inside an org. Career Prep uses tracks for CPNS, BUMN, etc. School orgs typically have none.';


-- ─── 3. RLS for tracks ────────────────────────────────────────────────────────

ALTER TABLE tracks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Tracks viewable by members" ON tracks;
CREATE POLICY "Tracks viewable by members" ON tracks FOR SELECT
  USING (
    -- Members of the org see all tracks
    organization_id = get_my_organization_id()
    -- Anyone authenticated can see tracks of public orgs (catalog discovery)
    OR EXISTS (
      SELECT 1 FROM organizations o
      WHERE o.id = tracks.organization_id
        AND o.visibility = 'public'
    )
  );

DROP POLICY IF EXISTS "Admins manage org tracks" ON tracks;
CREATE POLICY "Admins manage org tracks" ON tracks FOR ALL
  TO authenticated
  USING (organization_id = get_my_organization_id() AND is_admin())
  WITH CHECK (organization_id = get_my_organization_id() AND is_admin());


-- ─── 4. Tag quizzes to a track ────────────────────────────────────────────────
-- Optional: a quiz may belong to one track, or none (general/uncategorized).

ALTER TABLE quizzes
  ADD COLUMN IF NOT EXISTS track_id UUID REFERENCES tracks(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_quizzes_track
  ON quizzes(track_id)
  WHERE track_id IS NOT NULL;

COMMENT ON COLUMN quizzes.track_id IS
  'Optional track tag. For public orgs (Career Prep), this groups quizzes by exam type (CPNS/BUMN/etc).';


-- ─── 5. Seed default tracks for Career Prep ──────────────────────────────────
-- Inserted only if Career Prep org exists. Uses ON CONFLICT to keep idempotent.

DO $$
DECLARE
  v_org_id UUID;
BEGIN
  SELECT id INTO v_org_id FROM organizations WHERE code = 'cpns';
  IF v_org_id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO tracks (organization_id, name, slug, description, icon, color, sort_order)
  VALUES
    (v_org_id, 'CPNS',          'cpns',     'Tes Calon Pegawai Negeri Sipil — TWK, TIU, TKP', 'Landmark',     '#3b82f6', 10),
    (v_org_id, 'BUMN',          'bumn',     'Tes seleksi Badan Usaha Milik Negara',           'Building2',    '#10b981', 20),
    (v_org_id, 'BPS Statistik', 'bps',      'Sekolah Tinggi Ilmu Statistik / BPS',            'BarChart3',    '#f59e0b', 30),
    (v_org_id, 'PPPK Guru',     'pppk',     'Pegawai Pemerintah dengan Perjanjian Kerja',     'GraduationCap','#8b5cf6', 40),
    (v_org_id, 'Wawancara',     'wawancara','Latihan wawancara dengan AI (segera)',           'MessageSquare','#ec4899', 50)
  ON CONFLICT (organization_id, slug) DO NOTHING;
END $$;


-- ─── 6. Migrate legacy CPNS quizzes onto the CPNS track ───────────────────────
-- Any quiz that was tagged segment='cpns' (or sits in the Career Prep org)
-- gets attached to the CPNS track if it doesn't already have one.

DO $$
DECLARE
  v_org_id UUID;
  v_track_id UUID;
BEGIN
  SELECT id INTO v_org_id FROM organizations WHERE code = 'cpns';
  IF v_org_id IS NULL THEN
    RETURN;
  END IF;

  SELECT id INTO v_track_id
    FROM tracks
   WHERE organization_id = v_org_id AND slug = 'cpns';
  IF v_track_id IS NULL THEN
    RETURN;
  END IF;

  UPDATE quizzes
     SET track_id = v_track_id
   WHERE organization_id = v_org_id
     AND track_id IS NULL;
END $$;
