-- ============================================================================
--  LEARNING MODULES — TRACK TAGGING + PUBLISH FLAG
--  ----------------------------------------------------------------------------
--  Career Prep needs to share study materials (PDFs, etc.) tied to specific
--  tracks (CPNS / BUMN / BPS / etc.) so users can browse them by track.
--
--  Adds:
--    - learning_modules.track_id (optional FK)
--    - learning_modules.is_published (default true; admin can hide)
--
--  Idempotent.
-- ============================================================================

ALTER TABLE learning_modules
  ADD COLUMN IF NOT EXISTS track_id UUID REFERENCES tracks(id) ON DELETE SET NULL;

ALTER TABLE learning_modules
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS idx_learning_modules_track
  ON learning_modules(track_id)
  WHERE track_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_learning_modules_org_published
  ON learning_modules(organization_id, created_at DESC)
  WHERE is_published = true;

COMMENT ON COLUMN learning_modules.track_id IS
  'Optional track tag (Career Prep). Lets users filter modules by track.';
COMMENT ON COLUMN learning_modules.is_published IS
  'When false, the module is hidden from non-admin users (admin still sees it as draft).';
