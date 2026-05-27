-- ============================================================================
--  CATALOG MODE — always-on tests for public organizations (CPNS, BUMN, etc.)
--  ----------------------------------------------------------------------------
--  School orgs operate in "live mode" (admin activates 1 test, students take
--  it together). Public orgs operate in "catalog mode" (many tests are
--  permanently available; users browse and start them on demand).
--
--  This migration:
--    1. Adds is_published flag for catalog visibility
--    2. Lets students see/insert attempts for any published quiz in their org
--    3. Allows public orgs to be browsed by anonymous users (so the explore
--       page works before signup)
--    4. Adds an index that the catalog query relies on
-- ============================================================================


-- ─── 1. is_published flag ─────────────────────────────────────────────────────
-- For school orgs this column is unused (we keep using is_active as before).
-- For public orgs, only is_published=true quizzes show up in the catalog.

ALTER TABLE quizzes
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN quizzes.is_published IS
  'Catalog mode: when true, the quiz is permanently available to org members. Used by public/catalog organizations.';

-- Existing quizzes were created under live-mode flow → leave is_published=false.


-- ─── 2. Catalog index ─────────────────────────────────────────────────────────
-- The catalog page does: where org_id = X AND is_published = true ORDER BY ...
CREATE INDEX IF NOT EXISTS idx_quizzes_org_published
  ON quizzes(organization_id, created_at DESC)
  WHERE is_published = true;


-- ─── 3. Allow anonymous reads of public organizations ─────────────────────────
-- Needed so the Login "Explore" tab can render the catalog list before the
-- user has signed in. Profiles, quizzes, etc. remain locked down.

DROP POLICY IF EXISTS "Public organizations are discoverable" ON organizations;
CREATE POLICY "Public organizations are discoverable" ON organizations FOR SELECT
  TO anon, authenticated
  USING (visibility = 'public');


-- ─── 4. Catalog-mode attempts ─────────────────────────────────────────────────
-- The existing student-attempts policy assumes `quiz_id` was activated by an
-- admin. In catalog mode the user picks any published quiz themselves, so we
-- need an INSERT policy that allows them to attempt any published quiz that
-- belongs to their organization.

DROP POLICY IF EXISTS "Students can create attempts" ON attempts;
DROP POLICY IF EXISTS "Members can create attempts in their org" ON attempts;
CREATE POLICY "Members can create attempts in their org" ON attempts FOR INSERT
  TO authenticated
  WITH CHECK (
    student_id = auth.uid()
    AND organization_id = get_my_organization_id()
    AND EXISTS (
      SELECT 1 FROM quizzes q
      WHERE q.id = attempts.quiz_id
        AND q.organization_id = get_my_organization_id()
        -- live-mode quizzes are gated on is_active; catalog-mode on is_published
        AND (q.is_active = true OR q.is_published = true)
    )
  );


-- ─── 5. Convenience: pre-publish the seeded CPNS org's future quizzes ─────────
-- Nothing to do data-wise yet (no CPNS quizzes exist), but this comment is
-- here so the next person knows: when an admin creates a quiz inside a public
-- org, the UI should default is_published=true for them.
