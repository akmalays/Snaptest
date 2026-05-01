-- 1. Create Schools Table
CREATE TABLE IF NOT EXISTS schools (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT,
  contact_email TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- 2. Add school_id to all major tables
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS school_id UUID REFERENCES schools(id);
ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS school_id UUID REFERENCES schools(id);
ALTER TABLE quiz_folders ADD COLUMN IF NOT EXISTS school_id UUID REFERENCES schools(id);
ALTER TABLE file_folders ADD COLUMN IF NOT EXISTS school_id UUID REFERENCES schools(id);
ALTER TABLE files ADD COLUMN IF NOT EXISTS school_id UUID REFERENCES schools(id);
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS school_id UUID REFERENCES schools(id);

-- 3. Create a Default School for existing data
INSERT INTO schools (name) VALUES ('Default School') ON CONFLICT DO NOTHING;

-- 4. Update existing data to use the Default School
-- We'll use a subquery to get the ID of the first school
DO $$
DECLARE 
  default_school_id UUID;
BEGIN
  SELECT id INTO default_school_id FROM schools WHERE name = 'Default School' LIMIT 1;
  
  UPDATE profiles SET school_id = default_school_id WHERE school_id IS NULL;
  UPDATE quizzes SET school_id = default_school_id WHERE school_id IS NULL;
  UPDATE quiz_folders SET school_id = default_school_id WHERE school_id IS NULL;
  UPDATE file_folders SET school_id = default_school_id WHERE school_id IS NULL;
  UPDATE files SET school_id = default_school_id WHERE school_id IS NULL;
  UPDATE attempts SET school_id = default_school_id WHERE school_id IS NULL;
END $$;

-- 5. Update RLS Policies to enforce Multi-Tenancy
-- We need to drop old policies and create new ones that check for school_id

-- Helper function to get current user's school_id
CREATE OR REPLACE FUNCTION get_my_school_id() 
RETURNS UUID AS $$
  SELECT school_id FROM profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Profiles: Users can only see profiles from their own school
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON profiles;
CREATE POLICY "Profiles viewable by school members" ON profiles FOR SELECT 
  USING (school_id = get_my_school_id());

-- Quizzes: Isolation by school
DROP POLICY IF EXISTS "Quizzes are viewable by everyone" ON quizzes;
CREATE POLICY "Quizzes viewable by school members" ON quizzes FOR SELECT 
  USING (school_id = get_my_school_id());

DROP POLICY IF EXISTS "Admins can manage quizzes" ON quizzes;
CREATE POLICY "Admins manage own school quizzes" ON quizzes FOR ALL 
  USING (
    school_id = get_my_school_id() AND 
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- Attempts: Isolation by school
DROP POLICY IF EXISTS "Students can view own attempts" ON attempts;
CREATE POLICY "Students view own attempts within school" ON attempts FOR SELECT 
  USING (student_id = auth.uid() AND school_id = get_my_school_id());

DROP POLICY IF EXISTS "Admins can view all attempts" ON attempts;
CREATE POLICY "Admins view school attempts" ON attempts FOR SELECT 
  USING (
    school_id = get_my_school_id() AND 
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- Apply similar patterns to files and folders...
-- Enable RLS for new tables if any
ALTER TABLE schools ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Schools viewable by members" ON schools FOR SELECT 
  USING (id = get_my_school_id());
