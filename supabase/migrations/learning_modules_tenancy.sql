-- Add school_id to learning_modules table
ALTER TABLE IF EXISTS learning_modules ADD COLUMN IF NOT EXISTS school_id UUID REFERENCES schools(id);

-- Assign existing learning modules to the default school
DO $$
DECLARE 
  default_school_id UUID;
BEGIN
  SELECT id INTO default_school_id FROM schools WHERE name = 'Default School' LIMIT 1;
  UPDATE learning_modules SET school_id = default_school_id WHERE school_id IS NULL;
END $$;

-- Update RLS for learning_modules
DROP POLICY IF EXISTS "Learning modules are viewable by everyone" ON learning_modules;
CREATE POLICY "Modules viewable by school members" ON learning_modules FOR SELECT 
  USING (school_id = get_my_school_id());

DROP POLICY IF EXISTS "Admins can manage learning modules" ON learning_modules;
CREATE POLICY "Admins manage school modules" ON learning_modules FOR ALL 
  USING (
    school_id = get_my_school_id() AND 
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );
