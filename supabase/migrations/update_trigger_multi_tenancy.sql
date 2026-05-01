-- Update handle_new_user function to handle multi-tenancy
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
  v_school_id UUID;
  v_role TEXT;
  v_school_name TEXT;
BEGIN
  v_role := COALESCE(new.raw_user_meta_data->>'role', 'student');
  v_school_name := new.raw_user_meta_data->>'school_name';
  
  IF v_role = 'admin' AND v_school_name IS NOT NULL THEN
    -- Create new school
    INSERT INTO public.schools (name)
    VALUES (v_school_name)
    RETURNING id INTO v_school_id;
  ELSIF v_role = 'student' THEN
    -- Join existing school
    v_school_id := (new.raw_user_meta_data->>'school_id')::UUID;
  END IF;

  INSERT INTO public.profiles (id, full_name, role, school_id)
  VALUES (
    new.id, 
    new.raw_user_meta_data->>'full_name', 
    v_role,
    v_school_id
  );
  
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
