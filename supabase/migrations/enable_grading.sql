-- Run this in your Supabase SQL Editor to enable grading functionality for admins

-- 1. Ensure columns exist (running ini tidak akan merusak data jika kolom sudah ada)
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending';
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS essay_feedback JSONB DEFAULT '[]'::jsonb;

-- 2. Add UPDATE policy for Admins
-- Ini memungkinkan admin untuk menyimpan nilai dan memperbarui status menjadi 'graded'
DROP POLICY IF EXISTS "Admins can update attempts" ON attempts;
CREATE POLICY "Admins can update attempts" ON attempts 
  FOR UPDATE 
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- 3. Pastikan SELECT policy mencakup admin (untuk melihat hasil)
DROP POLICY IF EXISTS "Admins can view all attempts" ON attempts;
CREATE POLICY "Admins can view all attempts" ON attempts 
  FOR SELECT 
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );
-- 4. Tambahkan DELETE policy untuk Admin
-- Memungkinkan admin untuk meriset hasil ujian siswa
DROP POLICY IF EXISTS "Admins can delete attempts" ON attempts;
CREATE POLICY "Admins can delete attempts" ON attempts 
  FOR DELETE 
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );
