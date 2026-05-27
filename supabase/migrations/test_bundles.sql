-- ============================================================================
--  TEST BUNDLES (Career Prep multi-section assessments)
--  ----------------------------------------------------------------------------
--  Mirrors the CPNS SKD model: a single "exam" composed of multiple sections,
--  each a pre-existing quiz with its own timer. Section attempts are locked
--  once submitted (no going back), section scores are aggregated into a final
--  weighted score.
--
--  Tables:
--    - test_bundles        : the bundle itself
--    - bundle_sections     : ordered sections inside a bundle, each a quiz
--    - bundle_attempts     : a user's run through a bundle
--    - bundle_section_attempts : per-section progress + score within a bundle attempt
-- ============================================================================


-- ─── 1. Bundles ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS test_bundles (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  track_id        UUID REFERENCES tracks(id) ON DELETE SET NULL,
  title           TEXT NOT NULL,
  description     TEXT,
  rules           TEXT,
  proctor_mode    BOOLEAN NOT NULL DEFAULT false,
  -- Catalog: bundle visible to non-admin members of public org
  is_published    BOOLEAN NOT NULL DEFAULT false,
  -- Whether users can retake after finishing once
  allow_retake    BOOLEAN NOT NULL DEFAULT true,
  created_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_test_bundles_org_published
  ON test_bundles(organization_id, created_at DESC)
  WHERE is_published = true;

CREATE INDEX IF NOT EXISTS idx_test_bundles_track
  ON test_bundles(track_id)
  WHERE track_id IS NOT NULL;

COMMENT ON TABLE test_bundles IS
  'A multi-section assessment (e.g. CPNS Try Out 1). Sections reuse existing quizzes.';


-- ─── 2. Sections (junction with quizzes) ──────────────────────────────────────

CREATE TABLE IF NOT EXISTS bundle_sections (
  id               UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  bundle_id        UUID NOT NULL REFERENCES test_bundles(id) ON DELETE CASCADE,
  quiz_id          UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  position         INTEGER NOT NULL DEFAULT 0,
  -- Override the quiz's title when shown inside the bundle (e.g. "TWK")
  label            TEXT,
  -- Per-section timer in seconds. Falls back to quizzes.duration_seconds
  -- (handled in the client) when this is NULL.
  duration_seconds INTEGER,
  -- Weight in the final aggregate score (0-100). If all weights are equal,
  -- score is the simple average. Default is equal-weight via NULL.
  weight           INTEGER,
  -- Optional pass mark per section; informational only for now.
  passing_grade    INTEGER,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (bundle_id, position)
);

CREATE INDEX IF NOT EXISTS idx_bundle_sections_bundle
  ON bundle_sections(bundle_id, position);


-- ─── 3. Bundle attempts ───────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS bundle_attempts (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  bundle_id       UUID NOT NULL REFERENCES test_bundles(id) ON DELETE CASCADE,
  student_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  started_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at    TIMESTAMPTZ,
  -- Final aggregate (weighted) score, 0-100. Filled when all sections are done.
  total_score     NUMERIC(5,2),
  status          TEXT NOT NULL DEFAULT 'in_progress'
                  CHECK (status IN ('in_progress', 'completed', 'abandoned')),
  proctor_log     JSONB DEFAULT '[]'::jsonb,
  proctor_violations INTEGER DEFAULT 0,
  proctor_terminated BOOLEAN DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_bundle_attempts_user
  ON bundle_attempts(student_id, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_bundle_attempts_bundle
  ON bundle_attempts(bundle_id, started_at DESC);


-- ─── 4. Per-section progress within a bundle attempt ──────────────────────────
-- Each row is one section's run during one bundle attempt. Once completed_at
-- is set, the client treats it as locked (no edit, no resume).

CREATE TABLE IF NOT EXISTS bundle_section_attempts (
  id                UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  bundle_attempt_id UUID NOT NULL REFERENCES bundle_attempts(id) ON DELETE CASCADE,
  section_id        UUID NOT NULL REFERENCES bundle_sections(id) ON DELETE CASCADE,
  -- Optional link to the standalone attempt row (for grading consistency)
  attempt_id        UUID REFERENCES attempts(id) ON DELETE SET NULL,
  answers           JSONB NOT NULL DEFAULT '{}'::jsonb,
  section_score     NUMERIC(5,2),
  correct_answers   INTEGER,
  total_questions   INTEGER,
  started_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at      TIMESTAMPTZ,
  time_spent_seconds INTEGER,
  UNIQUE (bundle_attempt_id, section_id)
);

CREATE INDEX IF NOT EXISTS idx_bundle_section_attempts_parent
  ON bundle_section_attempts(bundle_attempt_id);


-- ─── 5. RLS — bundles ─────────────────────────────────────────────────────────

ALTER TABLE test_bundles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Bundles viewable in org" ON test_bundles;
CREATE POLICY "Bundles viewable in org" ON test_bundles FOR SELECT
  USING (
    organization_id = get_my_organization_id()
    -- Members see only published bundles unless they're admins of the org
    AND (is_published = true OR is_admin())
  );

DROP POLICY IF EXISTS "Admins manage org bundles" ON test_bundles;
CREATE POLICY "Admins manage org bundles" ON test_bundles FOR ALL
  TO authenticated
  USING (organization_id = get_my_organization_id() AND is_admin())
  WITH CHECK (organization_id = get_my_organization_id() AND is_admin());


-- ─── 6. RLS — bundle sections (inherit bundle visibility) ────────────────────

ALTER TABLE bundle_sections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Bundle sections viewable via bundle" ON bundle_sections;
CREATE POLICY "Bundle sections viewable via bundle" ON bundle_sections FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM test_bundles b
    WHERE b.id = bundle_sections.bundle_id
      AND b.organization_id = get_my_organization_id()
      AND (b.is_published = true OR is_admin())
  ));

DROP POLICY IF EXISTS "Admins manage bundle sections" ON bundle_sections;
CREATE POLICY "Admins manage bundle sections" ON bundle_sections FOR ALL
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM test_bundles b
    WHERE b.id = bundle_sections.bundle_id
      AND b.organization_id = get_my_organization_id()
      AND is_admin()
  ));


-- ─── 7. RLS — bundle attempts (per-user) ─────────────────────────────────────

ALTER TABLE bundle_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users see own bundle attempts" ON bundle_attempts;
CREATE POLICY "Users see own bundle attempts" ON bundle_attempts FOR SELECT
  USING (
    student_id = auth.uid()
    OR (organization_id = get_my_organization_id() AND is_admin())
  );

DROP POLICY IF EXISTS "Users insert own bundle attempts" ON bundle_attempts;
CREATE POLICY "Users insert own bundle attempts" ON bundle_attempts FOR INSERT
  TO authenticated
  WITH CHECK (
    student_id = auth.uid()
    AND organization_id = get_my_organization_id()
    AND EXISTS (
      SELECT 1 FROM test_bundles b
      WHERE b.id = bundle_attempts.bundle_id
        AND b.organization_id = get_my_organization_id()
        AND b.is_published = true
    )
  );

DROP POLICY IF EXISTS "Users update own bundle attempts" ON bundle_attempts;
CREATE POLICY "Users update own bundle attempts" ON bundle_attempts FOR UPDATE
  TO authenticated
  USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

-- Admins can clean up
DROP POLICY IF EXISTS "Admins delete bundle attempts" ON bundle_attempts;
CREATE POLICY "Admins delete bundle attempts" ON bundle_attempts FOR DELETE
  TO authenticated
  USING (organization_id = get_my_organization_id() AND is_admin());


-- ─── 8. RLS — bundle section attempts (inherit from bundle attempt) ──────────

ALTER TABLE bundle_section_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Section attempts visible to owner or org admin"
  ON bundle_section_attempts;
CREATE POLICY "Section attempts visible to owner or org admin"
  ON bundle_section_attempts FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM bundle_attempts ba
    WHERE ba.id = bundle_section_attempts.bundle_attempt_id
      AND (ba.student_id = auth.uid()
           OR (ba.organization_id = get_my_organization_id() AND is_admin()))
  ));

DROP POLICY IF EXISTS "Owner inserts own section attempts"
  ON bundle_section_attempts;
CREATE POLICY "Owner inserts own section attempts"
  ON bundle_section_attempts FOR INSERT
  TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM bundle_attempts ba
    WHERE ba.id = bundle_section_attempts.bundle_attempt_id
      AND ba.student_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Owner updates own section attempts"
  ON bundle_section_attempts;
CREATE POLICY "Owner updates own section attempts"
  ON bundle_section_attempts FOR UPDATE
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM bundle_attempts ba
    WHERE ba.id = bundle_section_attempts.bundle_attempt_id
      AND ba.student_id = auth.uid()
  ));
