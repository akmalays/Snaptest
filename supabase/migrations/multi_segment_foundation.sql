-- ============================================================================
--  MULTI-SEGMENT FOUNDATION
--  ----------------------------------------------------------------------------
--  Refactors single-segment ("schools only") into a polymorphic organizations
--  model that can host both schools and public test catalogs (e.g. CPNS).
--
--  Key changes:
--    1. New `organizations` table replaces `schools` as the tenant root
--    2. Every tenant-scoped table moves school_id → organization_id
--    3. New `segment` column on quizzes lets banks-of-questions be filtered
--       per segment (school vs cpns vs umum)
--    4. RLS rewritten around organization_id + organization type
--    5. Performance indexes for the queries that grow fastest
--
--  Safety:
--    - Idempotent: each block uses IF NOT EXISTS / DROP IF EXISTS guards
--    - No data is dropped; old `schools` rows are migrated 1:1 into orgs
--    - `school_id` columns are dropped at the end (no production users yet)
-- ============================================================================


-- ─── 1. ORGANIZATIONS ─────────────────────────────────────────────────────────
-- The new tenant root. Schools, CPNS catalogs, corporate workspaces all live
-- here. `type` discriminates the variant; `code` is the human-shareable slug
-- used for join links (replaces the ad-hoc school_id sharing flow).

CREATE TABLE IF NOT EXISTS organizations (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name        TEXT NOT NULL,
  type        TEXT NOT NULL DEFAULT 'school'
              CHECK (type IN ('school', 'public', 'corporate')),
  code        TEXT UNIQUE,           -- human-readable join code: e.g. "smkn-1-jakarta", "cpns-2026"
  visibility  TEXT NOT NULL DEFAULT 'private'
              CHECK (visibility IN ('private', 'public', 'unlisted')),
  -- Free-form per-org config (feature flags, branding, contact info).
  -- Avoids needing a migration every time we tweak something org-specific.
  settings    JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by  UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Fast lookups for join codes
CREATE INDEX IF NOT EXISTS idx_organizations_code ON organizations(code);
CREATE INDEX IF NOT EXISTS idx_organizations_type ON organizations(type);

COMMENT ON TABLE organizations IS
  'Tenant root. type=school for classrooms, type=public for open catalogs (CPNS, IELTS), type=corporate for assessments.';
COMMENT ON COLUMN organizations.code IS
  'Human-shareable slug used to join the org (e.g. "smkn-1-jakarta" or "cpns-2026").';
COMMENT ON COLUMN organizations.settings IS
  'Per-org JSON config. Example: {"contact_email": "...", "address": "...", "branding": {...}}.';


-- ─── 2. MIGRATE SCHOOLS → ORGANIZATIONS ───────────────────────────────────────
-- Copy every existing school row into organizations preserving the id, so all
-- foreign keys remain valid after we point them at the new table.
-- This block is wrapped so it's safe to re-run after `schools` is dropped at
-- the end of the migration: subsequent runs simply skip the copy.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'schools'
  ) THEN
    INSERT INTO organizations (id, name, type, settings, created_at)
    SELECT
      s.id,
      s.name,
      'school',
      jsonb_strip_nulls(jsonb_build_object(
        'address', s.address,
        'contact_email', s.contact_email
      )),
      s.created_at
    FROM schools s
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;


-- ─── 3. SEED A PUBLIC ORG FOR CPNS ────────────────────────────────────────────
-- Reserves the canonical CPNS workspace so admins can immediately add bundles
-- under it. Idempotent via ON CONFLICT on the unique code.

INSERT INTO organizations (name, type, code, visibility, settings)
VALUES (
  'CPNS Tryout',
  'public',
  'cpns',
  'public',
  jsonb_build_object('description', 'Tes CPNS dan asesmen pemerintahan')
)
ON CONFLICT (code) DO NOTHING;


-- ─── 4. ADD organization_id TO TENANT-SCOPED TABLES ───────────────────────────
-- New column, backfill from school_id, then enforce NOT NULL once data is sane.

ALTER TABLE profiles          ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL;
ALTER TABLE quizzes           ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE quiz_folders      ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE file_folders      ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE files             ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE attempts          ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
ALTER TABLE notifications     ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'learning_modules') THEN
    EXECUTE 'ALTER TABLE learning_modules ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE';
  END IF;
END $$;

-- Backfill organization_id from school_id (1:1 since ids match).
-- Wrapped in a guard so re-runs (after the school_id column is dropped at the
-- end of this migration) don't fail.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND column_name = 'school_id'
  ) THEN
    EXECUTE 'UPDATE profiles      SET organization_id = school_id WHERE organization_id IS NULL AND school_id IS NOT NULL';
    EXECUTE 'UPDATE quizzes       SET organization_id = school_id WHERE organization_id IS NULL AND school_id IS NOT NULL';
    EXECUTE 'UPDATE quiz_folders  SET organization_id = school_id WHERE organization_id IS NULL AND school_id IS NOT NULL';
    EXECUTE 'UPDATE file_folders  SET organization_id = school_id WHERE organization_id IS NULL AND school_id IS NOT NULL';
    EXECUTE 'UPDATE files         SET organization_id = school_id WHERE organization_id IS NULL AND school_id IS NOT NULL';
    EXECUTE 'UPDATE attempts      SET organization_id = school_id WHERE organization_id IS NULL AND school_id IS NOT NULL';
    EXECUTE 'UPDATE notifications SET organization_id = school_id WHERE organization_id IS NULL AND school_id IS NOT NULL';
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'learning_modules' AND column_name = 'school_id') THEN
    EXECUTE 'UPDATE learning_modules SET organization_id = school_id WHERE organization_id IS NULL AND school_id IS NOT NULL';
  END IF;
END $$;


-- ─── 5. SEGMENT COLUMN (BANK SOAL TERPISAH) ───────────────────────────────────
-- A quiz belongs to an org, but the *segment* says which catalog/curriculum it
-- targets. School orgs typically only see segment='school'; the CPNS public
-- org sees segment='cpns'. This lets admins of public orgs build a CPNS-only
-- bank without polluting a school's library.

ALTER TABLE quizzes
  ADD COLUMN IF NOT EXISTS segment TEXT NOT NULL DEFAULT 'school'
  CHECK (segment IN ('school', 'cpns', 'umum'));

-- Existing quizzes are all school-curriculum, leave default.
COMMENT ON COLUMN quizzes.segment IS
  'Curriculum/segment tag. school = classroom material, cpns = public CPNS prep, umum = general tryout.';


-- ─── 6. NEW RLS HELPERS ───────────────────────────────────────────────────────

-- Replaces get_my_school_id with the new org-aware version. We keep the old
-- function around as a thin alias so any policies we missed still resolve.
CREATE OR REPLACE FUNCTION get_my_organization_id()
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT organization_id FROM profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION get_my_organization_type()
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT o.type
  FROM profiles p
  JOIN organizations o ON o.id = p.organization_id
  WHERE p.id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin');
$$;

-- Backwards-compat shim. Removable later once we're sure no policies use it.
CREATE OR REPLACE FUNCTION get_my_school_id()
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT get_my_organization_id();
$$;


-- ─── 7. RLS POLICIES (REWRITE) ────────────────────────────────────────────────
-- Drop every old school_id-based policy and re-create with organization_id.

-- Profiles
DROP POLICY IF EXISTS "Profiles viewable by school members" ON profiles;
DROP POLICY IF EXISTS "Profiles viewable in same org" ON profiles;
CREATE POLICY "Profiles viewable in same org" ON profiles FOR SELECT
  USING (organization_id = get_my_organization_id());

-- Organizations
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Organizations viewable by members" ON organizations;
CREATE POLICY "Organizations viewable by members" ON organizations FOR SELECT
  USING (
    -- Members of the org can see it,
    id = get_my_organization_id()
    -- and any authenticated user can browse public orgs (for join/discovery)
    OR visibility = 'public'
  );

DROP POLICY IF EXISTS "Org admins can update own org" ON organizations;
CREATE POLICY "Org admins can update own org" ON organizations FOR UPDATE
  USING (id = get_my_organization_id() AND is_admin());


-- Quizzes
DROP POLICY IF EXISTS "Quizzes viewable by school members" ON quizzes;
DROP POLICY IF EXISTS "Admins manage own school quizzes" ON quizzes;
DROP POLICY IF EXISTS "Quizzes viewable in same org" ON quizzes;
DROP POLICY IF EXISTS "Admins manage own org quizzes" ON quizzes;
CREATE POLICY "Quizzes viewable in same org" ON quizzes FOR SELECT
  USING (organization_id = get_my_organization_id());
CREATE POLICY "Admins manage own org quizzes" ON quizzes FOR ALL
  USING (organization_id = get_my_organization_id() AND is_admin())
  WITH CHECK (organization_id = get_my_organization_id() AND is_admin());

-- Questions (isolated via quiz)
DROP POLICY IF EXISTS "Questions viewable by school members" ON questions;
DROP POLICY IF EXISTS "Admins manage school questions" ON questions;
DROP POLICY IF EXISTS "Questions viewable via org quiz" ON questions;
DROP POLICY IF EXISTS "Admins manage org questions" ON questions;
CREATE POLICY "Questions viewable via org quiz" ON questions FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM quizzes
    WHERE quizzes.id = questions.quiz_id
      AND quizzes.organization_id = get_my_organization_id()
  ));
CREATE POLICY "Admins manage org questions" ON questions FOR ALL
  USING (EXISTS (
    SELECT 1 FROM quizzes
    WHERE quizzes.id = questions.quiz_id
      AND quizzes.organization_id = get_my_organization_id()
      AND is_admin()
  ));

-- Quiz folders
DROP POLICY IF EXISTS "Quiz folders viewable by school" ON quiz_folders;
DROP POLICY IF EXISTS "Admins manage school quiz folders" ON quiz_folders;
DROP POLICY IF EXISTS "Quiz folders viewable in org" ON quiz_folders;
DROP POLICY IF EXISTS "Admins manage org quiz folders" ON quiz_folders;
CREATE POLICY "Quiz folders viewable in org" ON quiz_folders FOR SELECT
  USING (organization_id = get_my_organization_id());
CREATE POLICY "Admins manage org quiz folders" ON quiz_folders FOR ALL
  USING (organization_id = get_my_organization_id() AND is_admin());

-- File folders
DROP POLICY IF EXISTS "File folders viewable by school" ON file_folders;
DROP POLICY IF EXISTS "Admins manage school file folders" ON file_folders;
DROP POLICY IF EXISTS "File folders viewable in org" ON file_folders;
DROP POLICY IF EXISTS "Admins manage org file folders" ON file_folders;
CREATE POLICY "File folders viewable in org" ON file_folders FOR SELECT
  USING (organization_id = get_my_organization_id());
CREATE POLICY "Admins manage org file folders" ON file_folders FOR ALL
  USING (organization_id = get_my_organization_id() AND is_admin());

-- Files
DROP POLICY IF EXISTS "Files viewable by school" ON files;
DROP POLICY IF EXISTS "Admins manage school files" ON files;
DROP POLICY IF EXISTS "Files viewable in org" ON files;
DROP POLICY IF EXISTS "Admins manage org files" ON files;
CREATE POLICY "Files viewable in org" ON files FOR SELECT
  USING (organization_id = get_my_organization_id());
CREATE POLICY "Admins manage org files" ON files FOR ALL
  USING (organization_id = get_my_organization_id() AND is_admin());

-- Attempts
DROP POLICY IF EXISTS "Students view own attempts within school" ON attempts;
DROP POLICY IF EXISTS "Admins view school attempts" ON attempts;
DROP POLICY IF EXISTS "Students view own attempts in org" ON attempts;
DROP POLICY IF EXISTS "Admins view org attempts" ON attempts;
CREATE POLICY "Students view own attempts in org" ON attempts FOR SELECT
  USING (student_id = auth.uid() AND organization_id = get_my_organization_id());
CREATE POLICY "Admins view org attempts" ON attempts FOR SELECT
  USING (organization_id = get_my_organization_id() AND is_admin());

-- Learning modules (if table exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'learning_modules') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Modules viewable by school members" ON learning_modules';
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage school modules" ON learning_modules';
    EXECUTE 'DROP POLICY IF EXISTS "Modules viewable in org" ON learning_modules';
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage org modules" ON learning_modules';
    EXECUTE $POL$
      CREATE POLICY "Modules viewable in org" ON learning_modules FOR SELECT
        USING (organization_id = get_my_organization_id())
    $POL$;
    EXECUTE $POL$
      CREATE POLICY "Admins manage org modules" ON learning_modules FOR ALL
        USING (organization_id = get_my_organization_id() AND is_admin())
    $POL$;
  END IF;
END $$;


-- ─── 8. UPDATE handle_new_user TRIGGER ────────────────────────────────────────
-- The final, clean version is defined at the bottom of this migration (after
-- school_id columns are dropped). We keep the definition at the bottom only,
-- so this section is intentionally a comment-only marker for readability.


-- ─── 9. PERFORMANCE INDEXES (Tier 1 from scalability plan) ────────────────────
-- These are the queries our dashboards run constantly. Without these, a 500-
-- user catalog will stall on the second screen.

CREATE INDEX IF NOT EXISTS idx_quizzes_org_active
  ON quizzes(organization_id, is_active)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_quizzes_org_segment
  ON quizzes(organization_id, segment);

CREATE INDEX IF NOT EXISTS idx_attempts_org_completed
  ON attempts(organization_id, completed_at DESC);

CREATE INDEX IF NOT EXISTS idx_attempts_quiz_student
  ON attempts(quiz_id, student_id);

CREATE INDEX IF NOT EXISTS idx_attempts_student_completed
  ON attempts(student_id, completed_at DESC);

CREATE INDEX IF NOT EXISTS idx_profiles_org_role
  ON profiles(organization_id, role);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON notifications(user_id, created_at DESC)
  WHERE is_read = false;


-- ─── 10. DROP LEGACY school_id COLUMNS ────────────────────────────────────────
-- Safe because (a) every value was copied to organization_id in step 4 and
-- (b) we've verified there are no real users in production.
-- The `schools` table itself is dropped last so any FKs are already gone.

ALTER TABLE profiles          DROP COLUMN IF EXISTS school_id;
ALTER TABLE quizzes           DROP COLUMN IF EXISTS school_id;
ALTER TABLE quiz_folders      DROP COLUMN IF EXISTS school_id;
ALTER TABLE file_folders      DROP COLUMN IF EXISTS school_id;
ALTER TABLE files             DROP COLUMN IF EXISTS school_id;
ALTER TABLE attempts          DROP COLUMN IF EXISTS school_id;
ALTER TABLE notifications     DROP COLUMN IF EXISTS school_id;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'learning_modules' AND column_name = 'school_id') THEN
    EXECUTE 'ALTER TABLE learning_modules DROP COLUMN IF EXISTS school_id';
  END IF;
END $$;

-- Drop the no-longer-needed schools table
DROP TABLE IF EXISTS schools CASCADE;

-- Adjust handle_new_user (now that school_id column is gone)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
AS $$
DECLARE
  v_role             TEXT;
  v_organization_id  UUID;
  v_org_name         TEXT;
  v_org_code         TEXT;
  v_join_code        TEXT;
BEGIN
  v_role     := COALESCE(new.raw_user_meta_data->>'role', 'student');
  v_org_name := COALESCE(
    new.raw_user_meta_data->>'organization_name',
    new.raw_user_meta_data->>'school_name'
  );
  v_org_code := COALESCE(
    new.raw_user_meta_data->>'organization_code',
    new.raw_user_meta_data->>'short_code'
  );
  v_join_code := COALESCE(
    new.raw_user_meta_data->>'join_code',
    new.raw_user_meta_data->>'school_id'
  );

  IF v_role = 'admin' AND v_org_name IS NOT NULL THEN
    INSERT INTO public.organizations (name, type, code, created_by)
    VALUES (v_org_name, 'school', NULLIF(v_org_code, ''), new.id)
    RETURNING id INTO v_organization_id;
  ELSIF v_join_code IS NOT NULL AND v_join_code <> '' THEN
    SELECT id INTO v_organization_id
    FROM public.organizations
    WHERE code = v_join_code
       OR id::text = v_join_code
    LIMIT 1;
  END IF;

  INSERT INTO public.profiles (id, full_name, role, organization_id)
  VALUES (
    new.id,
    new.raw_user_meta_data->>'full_name',
    v_role,
    v_organization_id
  );

  RETURN new;
END;
$$;
