-- Restore correct memberships-aware handle_new_user trigger function
-- (Since update_trigger_multi_tenancy.sql alphabetically ran later and broke the schema mapping)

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
