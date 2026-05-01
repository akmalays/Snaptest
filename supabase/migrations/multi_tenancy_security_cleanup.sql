-- Final Security Cleanup for Multi-Tenancy
-- This ensures ALL tables are correctly isolated by school_id

-- 1. Questions (Isolated via Quiz)
DROP POLICY IF EXISTS "Questions are viewable by everyone" ON questions;
CREATE POLICY "Questions viewable by school members" ON questions FOR SELECT 
  USING (
    EXISTS (
      SELECT 1 FROM quizzes 
      WHERE quizzes.id = questions.quiz_id 
      AND quizzes.school_id = get_my_school_id()
    )
  );

DROP POLICY IF EXISTS "Admins can manage questions" ON questions;
CREATE POLICY "Admins manage school questions" ON questions FOR ALL 
  USING (
    EXISTS (
      SELECT 1 FROM quizzes 
      WHERE quizzes.id = questions.quiz_id 
      AND quizzes.school_id = get_my_school_id()
    )
  );

-- 2. Quiz Folders
DROP POLICY IF EXISTS "Quiz folders isolation" ON quiz_folders; -- Assume old policy name
CREATE POLICY "Quiz folders viewable by school" ON quiz_folders FOR SELECT 
  USING (school_id = get_my_school_id());
CREATE POLICY "Admins manage school quiz folders" ON quiz_folders FOR ALL 
  USING (school_id = get_my_school_id() AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

-- 3. File Folders
CREATE POLICY "File folders viewable by school" ON file_folders FOR SELECT 
  USING (school_id = get_my_school_id());
CREATE POLICY "Admins manage school file folders" ON file_folders FOR ALL 
  USING (school_id = get_my_school_id() AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

-- 4. Files
CREATE POLICY "Files viewable by school" ON files FOR SELECT 
  USING (school_id = get_my_school_id());
CREATE POLICY "Admins manage school files" ON files FOR ALL 
  USING (school_id = get_my_school_id() AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

-- 5. Storage (Optional but recommended)
-- Note: Storage policies are usually set in the storage.objects table
-- This is a reminder to update your storage policies in the Supabase UI
-- to check for (storage.foldername(name))[1] == school_id if you move to school-prefixed paths.
