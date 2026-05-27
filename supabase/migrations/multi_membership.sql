-- ============================================================================
--  MULTI-MEMBERSHIP
--  ----------------------------------------------------------------------------
--  Allows one user to belong to multiple organizations with different roles
--  in each. Use cases:
--    - The Snaptest founder is admin in "CPNS Tryout", admin in "SMA X",
--      and student in "BUMN Tryout" — all from one account.
--    - A teacher who's also prepping for civil service exams uses one login
--      to manage their classroom AND consume the public catalog.
--
--  Model:
--    profiles.organization_id  →  REMOVED
--    profiles.role             →  REMOVED
--    NEW: memberships(user_id, organization_id, role, is_default)
--
--  RLS now keys off the user's *active* membership, which is exposed via the
--  helper get_my_organization_id(). The client decides which membership is
--  active by setting a header (`app.active_membership_id`) on each request.
--
--  Idempotent.
-- ============================================================================


-- ─── 1. memberships table ─────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS memberships (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  role            TEXT NOT NULL DEFAULT 'student'
                  CHECK (role IN ('admin', 'student')),
  is_default      BOOLEAN NOT NULL DEFAULT false,
  joined_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, organization_id)
);

CREATE INDEX IF NOT EXISTS idx_memberships_user ON memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_org  ON memberships(organization_id);

COMMENT ON TABLE memberships IS
  'Joins users to organizations. One user can have many memberships, each with its own role. is_default marks the membership chosen on first login.';


-- ─── 2. Backfill from profiles.{organization_id, role} ────────────────────────
-- For every existing profile that has an org assigned, ensure a corresponding
-- membership row exists. Marked default so legacy users keep the same landing
-- experience.

INSERT INTO memberships (user_id, organization_id, role, is_default)
SELECT
  p.id,
  p.organization_id,
  COALESCE(p.role, 'student'),
  true
FROM profiles p
WHERE p.organization_id IS NOT NULL
ON CONFLICT (user_id, organization_id) DO NOTHING;


-- ─── 3. Active-membership session helper ──────────────────────────────────────
-- The client tells the server which membership context to use by setting a
-- request-local config: SET LOCAL request.active_membership_id = '<uuid>'.
-- We expose this via app_active_membership_id() and fall back to the user's
-- default membership when the client hasn't set one (e.g. first request).

CREATE OR REPLACE FUNCTION app_active_membership_id()
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  -- The "active" membership is whichever one the user has flagged as default.
  -- The client switches workspace by toggling is_default on memberships.
  -- This avoids needing per-request JWT or session config.
  SELECT id FROM memberships
   WHERE user_id = auth.uid() AND is_default = true
   LIMIT 1;
$$;


-- ─── 4. Update get_my_* helpers to read active membership ─────────────────────
-- These now resolve from memberships, not profiles. Other policies don't need
-- to change since they call these helpers.

CREATE OR REPLACE FUNCTION get_my_organization_id()
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT organization_id FROM memberships WHERE id = app_active_membership_id();
$$;

CREATE OR REPLACE FUNCTION get_my_organization_type()
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT o.type
  FROM memberships m
  JOIN organizations o ON o.id = m.organization_id
  WHERE m.id = app_active_membership_id();
$$;

CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT role = 'admin' FROM memberships WHERE id = app_active_membership_id();
$$;


-- ─── 5. RLS for memberships table itself ──────────────────────────────────────

ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own memberships" ON memberships;
CREATE POLICY "Users can view own memberships" ON memberships FOR SELECT
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can insert own memberships" ON memberships;
CREATE POLICY "Users can insert own memberships" ON memberships FOR INSERT
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update own memberships" ON memberships;
CREATE POLICY "Users can update own memberships" ON memberships FOR UPDATE
  USING (user_id = auth.uid());

-- Org admins should be able to grant memberships and see who's in their org.
DROP POLICY IF EXISTS "Admins see memberships in their org" ON memberships;
CREATE POLICY "Admins see memberships in their org" ON memberships FOR SELECT
  USING (organization_id = get_my_organization_id() AND is_admin());


-- ─── 6. Loosen profiles policy so members of the same org can see each other ──
-- Profile's own organization_id is gone, so we infer membership via the
-- memberships table.

DROP POLICY IF EXISTS "Profiles viewable in same org" ON profiles;
DROP POLICY IF EXISTS "Profiles viewable to fellow members" ON profiles;
CREATE POLICY "Profiles viewable to fellow members" ON profiles FOR SELECT
  USING (
    -- user can see themselves
    id = auth.uid()
    -- or, the profile shares at least one organization with the caller's
    -- ACTIVE org (so the admin grading attempts can read the student's name)
    OR EXISTS (
      SELECT 1 FROM memberships m
      WHERE m.user_id = profiles.id
        AND m.organization_id = get_my_organization_id()
    )
  );

-- Update policy unchanged but re-create cleanly
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE
  USING (id = auth.uid());


-- ─── 7. handle_new_user: create membership instead of writing to profile ──────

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

  -- 1. Always create a profile row (just personal info now)
  INSERT INTO public.profiles (id, full_name)
  VALUES (new.id, new.raw_user_meta_data->>'full_name')
  ON CONFLICT (id) DO NOTHING;

  -- 2. Resolve target org
  IF v_role = 'admin' AND v_org_name IS NOT NULL THEN
    INSERT INTO public.organizations (name, type, code, created_by)
    VALUES (v_org_name, 'school', NULLIF(v_org_code, ''), new.id)
    RETURNING id INTO v_organization_id;
  ELSIF v_join_code IS NOT NULL AND v_join_code <> '' THEN
    SELECT id INTO v_organization_id
    FROM public.organizations
    WHERE code = v_join_code OR id::text = v_join_code
    LIMIT 1;
  END IF;

  -- 3. Create the first membership (default)
  IF v_organization_id IS NOT NULL THEN
    INSERT INTO public.memberships (user_id, organization_id, role, is_default)
    VALUES (new.id, v_organization_id, v_role, true)
    ON CONFLICT (user_id, organization_id) DO UPDATE
      SET role = EXCLUDED.role,
          is_default = true;
  END IF;

  RETURN new;
END;
$$;


-- ─── 8. Replace legacy policies that still reference profiles.role ────────────
-- Older migrations created policies that subquery profiles.role directly.
-- They block our DROP COLUMN below. Replace each with the new is_admin() +
-- get_my_organization_id() pattern, then we can safely drop the column.
--
-- Each is wrapped in a DO block so missing tables don't abort the migration.

DO $$
BEGIN
  -- attempts: legacy policies
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'attempts') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Admins can view all attempts" ON attempts';
    EXECUTE 'DROP POLICY IF EXISTS "Admins can update attempts" ON attempts';
    EXECUTE 'DROP POLICY IF EXISTS "Admins can delete attempts" ON attempts';

    -- Re-create using the new helper. SELECT/UPDATE/DELETE for admins only.
    EXECUTE $POL$
      CREATE POLICY "Admins can view all attempts" ON attempts FOR SELECT
        TO authenticated
        USING (organization_id = get_my_organization_id() AND is_admin())
    $POL$;
    EXECUTE $POL$
      CREATE POLICY "Admins can update attempts" ON attempts FOR UPDATE
        TO authenticated
        USING (organization_id = get_my_organization_id() AND is_admin())
        WITH CHECK (organization_id = get_my_organization_id() AND is_admin())
    $POL$;
    EXECUTE $POL$
      CREATE POLICY "Admins can delete attempts" ON attempts FOR DELETE
        TO authenticated
        USING (organization_id = get_my_organization_id() AND is_admin())
    $POL$;
  END IF;

  -- learning_modules: legacy "manage" policy
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'learning_modules') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Admins can manage modules" ON learning_modules';
    EXECUTE 'DROP POLICY IF EXISTS "Admins can manage learning modules" ON learning_modules';
    -- "Admins manage org modules" is already created by multi_segment_foundation,
    -- so we don't need to add another one here.
  END IF;

  -- result_folders: not in version-controlled SQL but exists in some installs.
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'result_folders') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Admins manage result folders" ON result_folders';
    -- Best-effort replacement only if the table has organization_id.
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_name = 'result_folders' AND column_name = 'organization_id'
    ) THEN
      EXECUTE $POL$
        CREATE POLICY "Admins manage result folders" ON result_folders FOR ALL
          TO authenticated
          USING (organization_id = get_my_organization_id() AND is_admin())
      $POL$;
    END IF;
  END IF;
END $$;


-- ─── 9. Drop legacy columns from profiles ─────────────────────────────────────
-- Safe: data was backfilled into memberships in step 2.

ALTER TABLE profiles DROP COLUMN IF EXISTS organization_id;
ALTER TABLE profiles DROP COLUMN IF EXISTS role;


-- ─── 10. Helper: enforce a single default per user ────────────────────────────
-- Whenever a row gets is_default=true, clear is_default on every other row
-- belonging to the same user so they have exactly one default.

CREATE OR REPLACE FUNCTION enforce_single_default_membership()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.is_default = true THEN
    UPDATE memberships
       SET is_default = false
     WHERE user_id = NEW.user_id
       AND id <> NEW.id
       AND is_default = true;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_single_default_membership ON memberships;
CREATE TRIGGER trg_single_default_membership
  AFTER INSERT OR UPDATE OF is_default ON memberships
  FOR EACH ROW
  WHEN (NEW.is_default = true)
  EXECUTE FUNCTION enforce_single_default_membership();
