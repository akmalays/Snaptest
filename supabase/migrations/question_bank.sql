-- ============================================================================
--  QUESTION BANK (Bank Soal)
--  ----------------------------------------------------------------------------
--  Atomic, reusable question library — separate from `questions` (which stores
--  per-quiz question copies tied via quiz_id).
--
--  Why a separate table instead of upgrading `questions`?
--    - `questions` rows are owned by one quiz (quiz_id NOT NULL, ON DELETE
--      CASCADE). Bank items live independently, free to be referenced by
--      many quizzes (or none).
--    - Bank items carry richer metadata (topic, difficulty, tags, source,
--      status) that don't belong on per-quiz copies.
--    - Lifecycle differs: a quiz can be deleted, but its source bank items
--      should persist for reuse.
--
--  Per-workspace scoping:
--    - Every row has organization_id NOT NULL → standard tenant isolation
--      via the existing get_my_organization_id() helper.
--    - The `visibility` column ('private' | 'org') is reserved for future
--      promotion to a global library. For v1 we only use 'org'.
--
--  Quiz integration:
--    - quiz_bank_questions = junction table linking quizzes to bank items
--      with their position. Lets one bank item be reused across quizzes
--      without duplication.
--    - Existing quizzes that use only the inline `questions` table keep
--      working unchanged — bank usage is opt-in per quiz.
--
--  Idempotent.
-- ============================================================================


-- ─── 1. question_bank table ───────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS question_bank (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  -- Optional track tag (Career Prep CPNS/BUMN/etc). Quizzes inherit their
  -- own track_id; bank items live above quizzes so the link here is just a
  -- discoverability filter.
  track_id        UUID REFERENCES tracks(id) ON DELETE SET NULL,

  -- Visibility scope.
  --   private = visible only to the creator inside the org (drafts)
  --   org     = visible to all admins of the org (default for published)
  -- Reserved for future: 'global' for cross-org curated library.
  visibility      TEXT NOT NULL DEFAULT 'org'
                  CHECK (visibility IN ('private', 'org')),

  -- Workflow status. Only 'published' items show up in builder pickers.
  status          TEXT NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft', 'published', 'archived')),

  -- Question content (mirrors `questions` columns so the same renderer can
  -- handle either source).
  type            TEXT NOT NULL DEFAULT 'multiple-choice'
                  CHECK (type IN ('multiple-choice', 'essay')),
  text            TEXT NOT NULL,
  options         JSONB,                       -- array<string> for MCQ
  correct_answer_index INTEGER,                -- MCQ
  correct_answer_text  TEXT,                   -- essay key
  image_url       TEXT,
  option_images   JSONB DEFAULT '[]'::jsonb,
  explanation     TEXT,                        -- shown in review screens

  -- Discovery metadata
  topic           TEXT,                        -- e.g. "TWK", "Pancasila"
  difficulty      TEXT CHECK (difficulty IN ('easy', 'medium', 'hard')),
  tags            JSONB NOT NULL DEFAULT '[]'::jsonb, -- array<string>
  source          TEXT,                        -- e.g. "Soal Kemenpan 2023"

  created_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE question_bank IS
  'Reusable per-workspace question library. Items can be attached to many quizzes via quiz_bank_questions.';
COMMENT ON COLUMN question_bank.visibility IS
  'Scope: private (creator only), org (all admins in org). Reserved enum for future global library.';
COMMENT ON COLUMN question_bank.status IS
  'Workflow: draft (in progress), published (usable in quizzes), archived (hidden but kept for history).';


-- ─── 2. Useful indexes ────────────────────────────────────────────────────────
-- Filtering by org + status + (optional) track is the dominant query in the
-- Bank Soal page and quiz builder picker.

CREATE INDEX IF NOT EXISTS idx_question_bank_org_status
  ON question_bank(organization_id, status);

CREATE INDEX IF NOT EXISTS idx_question_bank_org_track
  ON question_bank(organization_id, track_id)
  WHERE track_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_question_bank_org_topic
  ON question_bank(organization_id, topic)
  WHERE topic IS NOT NULL;

-- GIN index for tag search ("find all items tagged 'integral'")
CREATE INDEX IF NOT EXISTS idx_question_bank_tags
  ON question_bank USING GIN (tags);


-- ─── 3. updated_at trigger ────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION question_bank_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_question_bank_updated_at ON question_bank;
CREATE TRIGGER trg_question_bank_updated_at
  BEFORE UPDATE ON question_bank
  FOR EACH ROW
  EXECUTE FUNCTION question_bank_set_updated_at();


-- ─── 4. Quiz <-> bank junction ────────────────────────────────────────────────
-- Lets a single bank item back many quizzes without copying.
-- The actual rendering still goes through the bank_question_id; the inline
-- `questions` table remains the legacy path for quizzes that don't use the
-- bank.

CREATE TABLE IF NOT EXISTS quiz_bank_questions (
  id                UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  quiz_id           UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  bank_question_id  UUID NOT NULL REFERENCES question_bank(id) ON DELETE CASCADE,
  position          INTEGER NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(quiz_id, bank_question_id)
);

CREATE INDEX IF NOT EXISTS idx_quiz_bank_questions_quiz
  ON quiz_bank_questions(quiz_id, position);

CREATE INDEX IF NOT EXISTS idx_quiz_bank_questions_bank
  ON quiz_bank_questions(bank_question_id);

COMMENT ON TABLE quiz_bank_questions IS
  'Junction: which bank items are attached to which quiz, in what order. One item can back many quizzes.';


-- ─── 5. RLS — question_bank ───────────────────────────────────────────────────
-- v1 is per-workspace. visibility column is reserved but only 'org' and
-- 'private' are checked here. Future global mode will loosen the SELECT
-- predicate without rewriting these rules.

ALTER TABLE question_bank ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Bank items viewable in org" ON question_bank;
CREATE POLICY "Bank items viewable in org" ON question_bank FOR SELECT
  TO authenticated
  USING (
    organization_id = get_my_organization_id()
    AND (
      -- 'org' visibility = visible to all org members
      visibility = 'org'
      -- 'private' visibility = creator only
      OR (visibility = 'private' AND created_by = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Admins manage bank items" ON question_bank;
CREATE POLICY "Admins manage bank items" ON question_bank FOR ALL
  TO authenticated
  USING (organization_id = get_my_organization_id() AND is_admin())
  WITH CHECK (organization_id = get_my_organization_id() AND is_admin());


-- ─── 6. RLS — quiz_bank_questions (inherit from quiz) ────────────────────────

ALTER TABLE quiz_bank_questions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Quiz bank links viewable via quiz" ON quiz_bank_questions;
CREATE POLICY "Quiz bank links viewable via quiz" ON quiz_bank_questions FOR SELECT
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM quizzes q
    WHERE q.id = quiz_bank_questions.quiz_id
      AND q.organization_id = get_my_organization_id()
  ));

DROP POLICY IF EXISTS "Admins manage quiz bank links" ON quiz_bank_questions;
CREATE POLICY "Admins manage quiz bank links" ON quiz_bank_questions FOR ALL
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM quizzes q
    WHERE q.id = quiz_bank_questions.quiz_id
      AND q.organization_id = get_my_organization_id()
      AND is_admin()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM quizzes q
    WHERE q.id = quiz_bank_questions.quiz_id
      AND q.organization_id = get_my_organization_id()
      AND is_admin()
  ));
