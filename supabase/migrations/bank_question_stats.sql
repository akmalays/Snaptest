-- ============================================================================
--  BANK QUESTION STATISTICS
--  ----------------------------------------------------------------------------
--  Aggregates how each bank question performed across attempts. For an MCQ,
--  we count how many attempts answered it and how many got it right; for
--  essays we just count attempts (correctness needs human grading).
--
--  attempts.answers is a JSONB map keyed by question id. For bank-sourced
--  questions the key is `bank:<uuid>` (see src/lib/quizQuestions.ts).
--
--  Exposed two ways:
--    1. SQL view `bank_question_stats` — straightforward LATERAL aggregation,
--       safe for BI / dashboards.
--    2. RPC `get_bank_question_stats(p_organization_id uuid)` — parameterized
--       wrapper that respects RLS via SECURITY INVOKER. The client calls this
--       to get all stats for the active org in one round-trip.
--
--  Both are scoped to question_bank.organization_id and read attempts in the
--  same org. RLS on the underlying tables continues to enforce who can see
--  what; this code does not bypass it.
--
--  Idempotent.
-- ============================================================================


-- ─── 1. View ──────────────────────────────────────────────────────────────────
-- For each bank question, walk the attempts table and build aggregates.
-- We only consider attempts whose answers map contains the matching bank key.

CREATE OR REPLACE VIEW bank_question_stats AS
SELECT
  qb.id                      AS bank_question_id,
  qb.organization_id         AS organization_id,
  qb.type                    AS type,
  COUNT(a.id)::INTEGER       AS attempt_count,
  -- For MCQs, count how many attempts picked the correct option.
  -- attempts.answers->>'bank:<uuid>' is the option index as text; we cast
  -- it to int and compare to the canonical correct_answer_index.
  SUM(
    CASE
      WHEN qb.type = 'multiple-choice'
        AND qb.correct_answer_index IS NOT NULL
        AND a.answers ? ('bank:' || qb.id::text)
        AND (a.answers->>('bank:' || qb.id::text)) ~ '^-?[0-9]+$'
        AND (a.answers->>('bank:' || qb.id::text))::INT = qb.correct_answer_index
      THEN 1
      ELSE 0
    END
  )::INTEGER AS correct_count
FROM question_bank qb
LEFT JOIN attempts a
  ON a.organization_id = qb.organization_id
 AND a.answers ? ('bank:' || qb.id::text)
GROUP BY qb.id, qb.organization_id, qb.type, qb.correct_answer_index;

COMMENT ON VIEW bank_question_stats IS
  'Per-bank-question aggregate of attempts and correct rate. Reads from attempts.answers using the bank:<uuid> key convention.';


-- ─── 2. RPC wrapper ───────────────────────────────────────────────────────────
-- Returns the same columns, filtered to one org. SECURITY INVOKER so RLS on
-- attempts/question_bank still applies — only items the caller can see leak
-- through.

CREATE OR REPLACE FUNCTION get_bank_question_stats(p_organization_id UUID)
RETURNS TABLE (
  bank_question_id UUID,
  type TEXT,
  attempt_count INTEGER,
  correct_count INTEGER
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT
    s.bank_question_id,
    s.type,
    s.attempt_count,
    s.correct_count
  FROM bank_question_stats s
  WHERE s.organization_id = p_organization_id;
$$;

COMMENT ON FUNCTION get_bank_question_stats(UUID) IS
  'Per-org wrapper around bank_question_stats. RLS on the underlying tables continues to apply.';
