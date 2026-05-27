-- ============================================================================
-- Anti-cheating / Proctor mode
-- ----------------------------------------------------------------------------
-- Adds proctor logging to attempts and a per-quiz toggle.
-- Safe to run multiple times.
-- ============================================================================

-- 1. Quiz-level toggle: per-quiz proctor mode opt-in
ALTER TABLE quizzes
  ADD COLUMN IF NOT EXISTS proctor_mode BOOLEAN DEFAULT false;

-- 2. Per-attempt proctor data
--    proctor_log: chronological list of events (tab-blur, fullscreen-exit, etc.)
--    proctor_violations: cached count for fast list rendering
--    proctor_terminated: true if attempt was force-submitted by the proctor
ALTER TABLE attempts
  ADD COLUMN IF NOT EXISTS proctor_log JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS proctor_violations INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS proctor_terminated BOOLEAN DEFAULT false;

-- 3. Helpful indexes for admin filtering
CREATE INDEX IF NOT EXISTS idx_attempts_proctor_violations
  ON attempts(proctor_violations)
  WHERE proctor_violations > 0;

-- 4. Comments (documentation in db)
COMMENT ON COLUMN quizzes.proctor_mode IS
  'When true, the student client logs cheating signals (tab switch, blur, etc.) and may auto-submit on excessive violations.';

COMMENT ON COLUMN attempts.proctor_log IS
  'Array of proctor events. Each event: { type, at (iso), meta }.';

COMMENT ON COLUMN attempts.proctor_violations IS
  'Count of severity-weighted violations. Cached from proctor_log for fast queries.';

COMMENT ON COLUMN attempts.proctor_terminated IS
  'True if the attempt was force-submitted because the violation threshold was exceeded.';
