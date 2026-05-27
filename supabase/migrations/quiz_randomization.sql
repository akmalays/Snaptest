-- ============================================================================
--  QUIZ RANDOMIZATION
--  ----------------------------------------------------------------------------
--  Two flavors:
--
--   1. Shuffle-attached  (mode A, MVP):
--        randomize_questions=true, random_pool_size>=1.
--        At runtime the client takes the merged inline+bank question list
--        and shuffles it, picking the first N. No server work needed; pure
--        client-side seeded shuffle keyed by attempt_id.
--
--   2. Pool-from-bank   (mode B, future):
--        random_pool_filter is non-null. The client (or a server RPC) queries
--        question_bank with the filter and takes N random items. The quiz's
--        own attached questions are ignored in this mode.
--
--  Both modes coexist on the same row; consumer logic decides which to honor
--  based on whether random_pool_filter is set.
--
--  Idempotent.
-- ============================================================================

ALTER TABLE quizzes
  ADD COLUMN IF NOT EXISTS randomize_questions BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE quizzes
  ADD COLUMN IF NOT EXISTS random_pool_size INTEGER;

ALTER TABLE quizzes
  ADD COLUMN IF NOT EXISTS random_pool_filter JSONB;

COMMENT ON COLUMN quizzes.randomize_questions IS
  'When true, each attempt sees a shuffled subset of the attached questions (size = random_pool_size).';
COMMENT ON COLUMN quizzes.random_pool_size IS
  'How many questions a student sees per attempt when randomization is on. NULL means use all attached.';
COMMENT ON COLUMN quizzes.random_pool_filter IS
  'Optional filter for pool-from-bank mode. Shape: {trackId, topic, difficulty, tags}. When set, the client should fetch random items from question_bank matching this filter instead of using attached questions.';
