import type { Question } from '../types';

/**
 * Helpers that bridge a quiz's two question sources:
 *
 *   1. Inline questions  → rows in `questions` table (legacy + custom-built)
 *   2. Bank attachments  → rows in `quiz_bank_questions` joined to
 *                          `question_bank` (reusable items)
 *
 * The student-side renderer should not care which source each question
 * came from — it just needs a single ordered Question[] with stable ids.
 *
 * Convention for ids:
 *   - Inline questions keep the `questions.id` (raw uuid).
 *   - Bank-sourced questions get the prefix `bank:` followed by the
 *     `question_bank.id`. This keeps lookups unambiguous in
 *     attempts.answers and lets statistics queries identify them.
 */

export const BANK_QUESTION_ID_PREFIX = 'bank:';

export function bankQuestionFrontendId(bankId: string): string {
  return `${BANK_QUESTION_ID_PREFIX}${bankId}`;
}

/**
 * Returns the underlying question_bank.id when the given question id is a
 * bank-prefixed identifier, otherwise null.
 */
export function parseBankQuestionId(id: string): string | null {
  if (id.startsWith(BANK_QUESTION_ID_PREFIX)) {
    return id.slice(BANK_QUESTION_ID_PREFIX.length);
  }
  return null;
}

/**
 * Quiz row shape returned by Supabase when we select with the embedded
 * question and bank-link tables. Loose-typed because we accept whatever
 * Supabase gives back.
 */
export interface RawQuizWithQuestions {
  id: string;
  questions?: any[] | null;
  bank_links?: BankLinkRow[] | null;
}

interface BankLinkRow {
  position: number;
  bank_question_id: string;
  bank_question?: {
    id: string;
    type: 'multiple-choice' | 'essay';
    text: string;
    options?: string[] | null;
    correct_answer_index?: number | null;
    correct_answer_text?: string | null;
    image_url?: string | null;
    option_images?: any;
  } | null;
}

/**
 * Project the inline questions + bank-attached questions into a single
 * Question[] for the renderer. Inline come first (in DB-order); bank
 * follow ordered by `quiz_bank_questions.position`.
 */
export function mergeQuizQuestions(row: RawQuizWithQuestions): Question[] {
  const inline: Question[] = (row.questions || []).map((question: any) => ({
    id: question.id,
    type: question.type || 'multiple-choice',
    text: question.text,
    options: question.options,
    correctAnswerIndex: question.correct_answer_index,
    correctAnswerText: question.correct_answer_text,
    imageUrl: question.image_url ?? undefined,
    optionImages: question.option_images ?? undefined,
  }));

  const bankRows = (row.bank_links || []).slice().sort(
    (a, b) => (a.position ?? 0) - (b.position ?? 0),
  );

  const bank: Question[] = bankRows
    .map((link) => {
      const q = link.bank_question;
      if (!q) return null;
      return {
        id: bankQuestionFrontendId(q.id),
        type: q.type,
        text: q.text,
        options: Array.isArray(q.options) ? q.options : undefined,
        correctAnswerIndex:
          q.correct_answer_index === null
            ? undefined
            : q.correct_answer_index ?? undefined,
        correctAnswerText: q.correct_answer_text ?? undefined,
        imageUrl: q.image_url ?? undefined,
        optionImages: Array.isArray(q.option_images)
          ? (q.option_images as string[])
          : undefined,
      } as Question;
    })
    .filter((x): x is Question => x !== null);

  return [...inline, ...bank];
}

/**
 * The Supabase select() projection used everywhere a quiz is loaded for
 * rendering. Centralized so changes (e.g. adding columns to the bank)
 * happen in one place.
 */
export const QUIZ_WITH_QUESTIONS_SELECT = `
  *,
  questions(*),
  bank_links:quiz_bank_questions(
    position,
    bank_question_id,
    bank_question:question_bank(
      id, type, text, options,
      correct_answer_index, correct_answer_text,
      image_url, option_images
    )
  )
`;


/**
 * Same idea as mergeQuizQuestions but emits the *raw DB column names*
 * (text, options, correct_answer_index, ...) so it slots into admin
 * pages that already render attempts using `q.text` and friends.
 *
 * Keeps the same id convention (`bank:<uuid>` for bank-sourced rows).
 */
export interface RawQuestionShape {
  id: string;
  type: 'multiple-choice' | 'essay';
  text: string;
  options?: string[] | null;
  correct_answer_index?: number | null;
  correct_answer_text?: string | null;
  image_url?: string | null;
  option_images?: any;
}

export function mergeQuizQuestionsRaw(row: RawQuizWithQuestions): RawQuestionShape[] {
  const inline: RawQuestionShape[] = (row.questions || []).map((q: any) => ({
    id: q.id,
    type: q.type || 'multiple-choice',
    text: q.text,
    options: q.options ?? null,
    correct_answer_index: q.correct_answer_index ?? null,
    correct_answer_text: q.correct_answer_text ?? null,
    image_url: q.image_url ?? null,
    option_images: q.option_images ?? null,
  }));

  const bankRows = (row.bank_links || []).slice().sort(
    (a, b) => (a.position ?? 0) - (b.position ?? 0),
  );

  const bank: RawQuestionShape[] = bankRows
    .map((link) => {
      const q = link.bank_question;
      if (!q) return null;
      return {
        id: bankQuestionFrontendId(q.id),
        type: q.type,
        text: q.text,
        options: q.options ?? null,
        correct_answer_index: q.correct_answer_index ?? null,
        correct_answer_text: q.correct_answer_text ?? null,
        image_url: q.image_url ?? null,
        option_images: q.option_images ?? null,
      } as RawQuestionShape;
    })
    .filter((x): x is RawQuestionShape => x !== null);

  return [...inline, ...bank];
}

/**
 * Embedded Supabase select for grading pages: raw DB shape, includes both
 * inline questions and bank links. Pair with mergeQuizQuestionsRaw to
 * collapse the two sources into one ordered array.
 */
export const QUIZ_FOR_GRADING_SELECT = `
  id, title, folder_id,
  questions(id, text, type, options, correct_answer_index, correct_answer_text, image_url, option_images),
  bank_links:quiz_bank_questions(
    position,
    bank_question_id,
    bank_question:question_bank(
      id, type, text, options,
      correct_answer_index, correct_answer_text,
      image_url, option_images
    )
  )
`;


// ─── Randomization helpers ──────────────────────────────────────

/**
 * Tiny xmur3 + sfc32 PRNG combo for a deterministic shuffle keyed by a
 * string (e.g. attempt id). The same seed always produces the same
 * sequence, so a student who refreshes mid-attempt sees the same order.
 */
function seededRandom(seed: string): () => number {
  // xmur3 hash → 32-bit seed
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  let b = (a + 0x6d2b79f5) >>> 0;
  let c = (b + 0x6d2b79f5) >>> 0;
  let d = (c + 0x6d2b79f5) >>> 0;

  return function () {
    a |= 0; b |= 0; c |= 0; d |= 0;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}

/**
 * Fisher–Yates shuffle using the provided RNG. Returns a new array.
 */
export function seededShuffle<T>(items: T[], seed: string): T[] {
  const rng = seededRandom(seed);
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Apply randomization to an already-merged question list:
 *  - if `randomize` is false, returns the list as-is
 *  - otherwise shuffles deterministically by `seed` and trims to `poolSize`
 *    (or returns the full shuffled list when poolSize is null/undefined or
 *    larger than the list)
 */
export function applyRandomization(
  questions: Question[],
  options: { randomize?: boolean; poolSize?: number | null; seed: string },
): Question[] {
  if (!options.randomize) return questions;
  const shuffled = seededShuffle(questions, options.seed);
  if (
    options.poolSize === undefined ||
    options.poolSize === null ||
    options.poolSize <= 0 ||
    options.poolSize >= shuffled.length
  ) {
    return shuffled;
  }
  return shuffled.slice(0, options.poolSize);
}
