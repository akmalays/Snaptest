-- ============================================================================
--  MIGRATION: Create memberships table + correct triggers with search_path
--  ----------------------------------------------------------------------------
--  Creates the memberships table to support multi-membership and multi-tenancy.
--  Fixes search_path and schema qualification issues on triggers to prevent
--  "relation memberships does not exist" and role errors during auth signup.
-- ============================================================================

-- 1. Create memberships table if not exists
CREATE TABLE IF NOT EXISTS public.memberships (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  role            TEXT NOT NULL DEFAULT 'student'
                  CHECK (role IN ('admin', 'student')),
  is_default      BOOLEAN NOT NULL DEFAULT false,
  joined_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, organization_id)
);

CREATE INDEX IF NOT EXISTS idx_memberships_user ON public.memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_org  ON public.memberships(organization_id);

-- 2. Enable RLS
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;

-- 3. RLS Policies
DROP POLICY IF EXISTS "Users can view own memberships" ON public.memberships;
CREATE POLICY "Users can view own memberships" ON public.memberships FOR SELECT
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can insert own memberships" ON public.memberships;
CREATE POLICY "Users can insert own memberships" ON public.memberships FOR INSERT
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update own memberships" ON public.memberships;
CREATE POLICY "Users can update own memberships" ON public.memberships FOR UPDATE
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Admins see memberships in their org" ON public.memberships;
CREATE POLICY "Admins see memberships in their org" ON public.memberships FOR SELECT
  USING (organization_id = public.get_my_organization_id() AND public.is_admin());

-- 4. Enforce single default membership per user
CREATE OR REPLACE FUNCTION public.enforce_single_default_membership()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.is_default = true THEN
    UPDATE public.memberships
       SET is_default = false
     WHERE user_id = NEW.user_id
       AND id <> NEW.id
       AND is_default = true;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_single_default_membership ON public.memberships;
CREATE TRIGGER trg_single_default_membership
  AFTER INSERT OR UPDATE OF is_default ON public.memberships
  FOR EACH ROW
  WHEN (NEW.is_default = true)
  EXECUTE FUNCTION public.enforce_single_default_membership();

-- 5. Update RLS helpers to use memberships safely
CREATE OR REPLACE FUNCTION public.app_active_membership_id()
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.memberships
   WHERE user_id = auth.uid() AND is_default = true
   LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_my_organization_id()
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT organization_id FROM public.memberships WHERE id = public.app_active_membership_id();
$$;

CREATE OR REPLACE FUNCTION public.get_my_organization_type()
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT o.type
  FROM public.memberships m
  JOIN public.organizations o ON o.id = m.organization_id
  WHERE m.id = public.app_active_membership_id();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role = 'admin' FROM public.memberships WHERE id = public.app_active_membership_id();
$$;

-- 6. Update profiles policy to use memberships
DROP POLICY IF EXISTS "Profiles viewable in same org" ON public.profiles;
DROP POLICY IF EXISTS "Profiles viewable to fellow members" ON public.profiles;
CREATE POLICY "Profiles viewable to fellow members" ON public.profiles FOR SELECT
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.memberships m
      WHERE m.user_id = profiles.id
        AND m.organization_id = public.get_my_organization_id()
    )
  );

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE
  USING (id = auth.uid());

-- 7. Correct handle_new_user trigger function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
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

-- 8. Make sure the trigger exists on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
