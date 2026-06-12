import { GoogleGenAI, Type } from '@google/genai';
import { Question } from '../types';

let ai: GoogleGenAI | null = null;

export function getAi() {
  if (!ai) {
    const key = import.meta.env.VITE_GEMINI_API_KEY;
    if (!key) {
      console.warn(
        'VITE_GEMINI_API_KEY missing. AI features will use fallback mock data.',
      );
      return null;
    }
    ai = new GoogleGenAI({
      apiKey: key,
      apiVersion: 'v1beta',
    });
  }
  return ai;
}

/**
 * Optional context describing what kind of test we're generating questions for.
 * The prompt adapts to it: a TWK CPNS question looks very different from a
 * SMA biology question, and giving the model that hint dramatically improves
 * relevance and tone.
 */
export interface GenerationContext {
  audience?: 'school' | 'cpns' | 'bumn' | 'bps' | 'pppk' | 'wawancara' | 'umum';
  trackName?: string;
  difficulty?: 'easy' | 'medium' | 'hard' | 'mixed';
  language?: 'id' | 'en' | 'auto';
}

export async function generateQuestionsFromText(
  text: string,
  numQuestions: number = 5,
  fileData?: string,
  mimeType?: string,
  context?: GenerationContext,
): Promise<Question[]> {
  const genAI = getAi();

  if (!genAI) {
    return [
      {
        id: `mock_${Date.now()}_1`,
        type: 'multiple-choice',
        text: "Mitochondria sering disebut sebagai 'Powerhouse of the Cell' karena...",
        options: [
          'Tempat sintesis protein',
          'Menghasilkan energi dalam bentuk ATP',
          'Penyimpanan materi genetik',
          'Mengatur transportasi sel',
        ],
        correctAnswerIndex: 1,
      },
    ];
  }

  const prompt = buildPrompt(text, numQuestions, context);

  try {
    const parts: any[] = [{ text: prompt }];

    if (fileData && mimeType) {
      parts.push({
        inlineData: {
          data: fileData,
          mimeType: mimeType,
        },
      });
    }

    // Use structured output via responseSchema. This forces Gemini to return
    // valid JSON matching our shape, no markdown fences, no extra commentary.
    const result = await genAI.models.generateContent({
      model: 'models/gemini-2.5-flash',
      contents: [{ role: 'user', parts }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              text: {
                type: Type.STRING,
                description:
                  'The question stem. Plain prose, no leading numbering, no "1." prefix.',
              },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  'Exactly four answer choices (A through D), short and parallel in form.',
              },
              correctAnswerIndex: {
                type: Type.INTEGER,
                description: 'Zero-based index of the correct option (0-3).',
              },
              explanation: {
                type: Type.STRING,
                description:
                  'One-sentence rationale explaining why the correct option is correct.',
              },
            },
            required: ['text', 'options', 'correctAnswerIndex'],
          },
        },
        // Slightly cooler than default to keep questions grounded
        temperature: 0.6,
      },
    });

    const candidates = result.candidates || [];
    const firstCandidate = candidates[0];
    const rawText = firstCandidate?.content?.parts?.[0]?.text;

    if (!rawText) {
      console.warn('Gemini returned empty response:', result);
      throw new Error('AI returned an empty response. Please try again.');
    }

    // With responseMimeType=application/json the output should already be
    // clean JSON, but strip code fences just in case.
    const cleaned = String(rawText)
      .trim()
      .replace(/^```json\n?/, '')
      .replace(/```$/, '')
      .trim();

    const parsed = JSON.parse(cleaned || '[]');

    // Validate + normalize so a single bad item doesn't poison the batch.
    const valid: Question[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const q = parsed[i];
      if (!q || typeof q !== 'object') continue;
      if (typeof q.text !== 'string' || !q.text.trim()) continue;
      if (!Array.isArray(q.options) || q.options.length !== 4) continue;
      if (q.options.some((o: any) => typeof o !== 'string' || !o.trim())) continue;
      const idx = Number(q.correctAnswerIndex);
      if (!Number.isInteger(idx) || idx < 0 || idx > 3) continue;

      valid.push({
        id: `gen_q_${Date.now()}_${i}`,
        type: 'multiple-choice',
        text: q.text.trim(),
        options: q.options.map((o: string) => o.trim()),
        correctAnswerIndex: idx,
      });
    }

    if (valid.length === 0) {
      throw new Error(
        'AI returned no valid questions. Try a different source or rephrase.',
      );
    }

    return valid;
  } catch (error: any) {
    console.error('Error generating questions:', error);
    // Surface the underlying message instead of a generic one
    throw new Error(
      error?.message || 'Failed to generate questions. Please try again.',
    );
  }
}

// ─── Bank Question Generator ────────────────────────────────────
// Richer output than the quiz generator: includes topic, difficulty,
// tags, and explanation so bank items arrive already curated.

export interface GeneratedBankItem {
  text: string;
  options: string[];
  correctAnswerIndex: number;
  explanation?: string;
  topic?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  tags?: string[];
}

/**
 * Generate bank-quality questions from a file (base64) and/or pasted text.
 * Returns richer objects than `generateQuestionsFromText` — ready for
 * insertion into question_bank via `questionBankActions.create()`.
 */
export async function generateBankQuestionsFromFile(
  sourceText: string,
  numQuestions: number,
  fileData?: string,
  mimeType?: string,
  context?: GenerationContext,
): Promise<GeneratedBankItem[]> {
  const genAI = getAi();

  if (!genAI) {
    // Mock fallback when no API key
    return [
      {
        text: 'Contoh soal: Apa fungsi utama mitokondria dalam sel?',
        options: [
          'Sintesis protein',
          'Menghasilkan energi (ATP)',
          'Menyimpan DNA',
          'Transportasi zat',
        ],
        correctAnswerIndex: 1,
        explanation:
          'Mitokondria menghasilkan ATP melalui proses respirasi seluler.',
        topic: 'Biologi Sel',
        difficulty: 'easy',
        tags: ['biologi', 'sel', 'mitokondria'],
      },
    ];
  }

  const prompt = buildBankPrompt(sourceText, numQuestions, context);

  try {
    const parts: any[] = [{ text: prompt }];

    if (fileData && mimeType) {
      parts.push({
        inlineData: {
          data: fileData,
          mimeType,
        },
      });
    }

    const result = await genAI.models.generateContent({
      model: 'models/gemini-2.5-flash',
      contents: [{ role: 'user', parts }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              text: {
                type: Type.STRING,
                description: 'The question stem.',
              },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Exactly four answer choices.',
              },
              correctAnswerIndex: {
                type: Type.INTEGER,
                description: 'Zero-based index of the correct option (0-3).',
              },
              explanation: {
                type: Type.STRING,
                description:
                  'One or two sentence rationale for the correct answer.',
              },
              topic: {
                type: Type.STRING,
                description:
                  'Short topic label, e.g. "Pancasila", "Aljabar Linear".',
              },
              difficulty: {
                type: Type.STRING,
                description: 'One of: easy, medium, hard.',
              },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  'Two to four short keyword tags for discoverability.',
              },
            },
            required: ['text', 'options', 'correctAnswerIndex'],
          },
        },
        temperature: 0.6,
      },
    });

    const candidates = result.candidates || [];
    const rawText = candidates[0]?.content?.parts?.[0]?.text;

    if (!rawText) {
      throw new Error('AI returned an empty response. Please try again.');
    }

    const cleaned = String(rawText)
      .trim()
      .replace(/^```json\n?/, '')
      .replace(/```$/, '')
      .trim();

    const parsed = JSON.parse(cleaned || '[]');

    const valid: GeneratedBankItem[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const q = parsed[i];
      if (!q || typeof q !== 'object') continue;
      if (typeof q.text !== 'string' || !q.text.trim()) continue;
      if (!Array.isArray(q.options) || q.options.length !== 4) continue;
      if (q.options.some((o: any) => typeof o !== 'string' || !o.trim()))
        continue;
      const idx = Number(q.correctAnswerIndex);
      if (!Number.isInteger(idx) || idx < 0 || idx > 3) continue;

      const diff = ['easy', 'medium', 'hard'].includes(q.difficulty)
        ? (q.difficulty as 'easy' | 'medium' | 'hard')
        : undefined;

      valid.push({
        text: q.text.trim(),
        options: q.options.map((o: string) => o.trim()),
        correctAnswerIndex: idx,
        explanation:
          typeof q.explanation === 'string' ? q.explanation.trim() : undefined,
        topic: typeof q.topic === 'string' ? q.topic.trim() : undefined,
        difficulty: diff,
        tags: Array.isArray(q.tags)
          ? q.tags
              .filter((t: any) => typeof t === 'string' && t.trim())
              .map((t: string) => t.trim())
          : undefined,
      });
    }

    if (valid.length === 0) {
      throw new Error(
        'AI returned no valid questions. Try a different source or rephrase.',
      );
    }

    return valid;
  } catch (error: any) {
    console.error('Error generating bank questions:', error);
    throw new Error(
      error?.message || 'Failed to generate questions. Please try again.',
    );
  }
}

// ─── Bank-specific prompt ───────────────────────────────────────
function buildBankPrompt(
  text: string,
  numQuestions: number,
  context?: GenerationContext,
): string {
  // Reuse the same audience/difficulty/language logic from the quiz builder
  const base = buildPrompt(text, numQuestions, context);

  // Extend with bank-specific instructions for the extra fields
  return `${base}

ADDITIONAL BANK METADATA RULES (you must also fill these fields):
- topic: a short topic label (2-4 words, Sentence case) that categorises the question.
- difficulty: exactly one of "easy", "medium", "hard".
- tags: 2-4 short keyword tags for search and filtering. Use lowercase.
- explanation: 1-2 sentence rationale for why the correct answer is correct.

Every item must include topic, difficulty, tags, and explanation.`;
}

// ─── Prompt builder ─────────────────────────────────────────────
function buildPrompt(
  text: string,
  numQuestions: number,
  context?: GenerationContext,
): string {
  const audience = context?.audience ?? 'umum';
  const difficulty = context?.difficulty ?? 'mixed';
  const language = context?.language ?? 'auto';
  const trackName = context?.trackName;

  // Audience-specific style guidance. This is the biggest lever for quality —
  // a CPNS TWK question reads very differently from a SMA biology question.
  const audienceGuide: Record<string, string> = {
    school:
      'Audience: SMA/SMK students. Use textbook-grounded questions. Prefer clarity over trickiness.',
    cpns:
      'Audience: Indonesian CPNS exam candidates. Mirror the BKN style: TWK (kebangsaan, Pancasila, NKRI), TIU (logical/numerical/verbal reasoning), or TKP (situational/behavioral). Keep prose formal Indonesian.',
    bumn:
      'Audience: BUMN selection candidates. Cover wawasan kebangsaan, basic English, numerical reasoning, and current affairs. Keep prose formal Indonesian.',
    bps:
      'Audience: BPS Statistics School (STIS) candidates. Strong focus on math, statistics, logic, and analytical reasoning. Questions should test reasoning, not memorization.',
    pppk:
      'Audience: PPPK Guru candidates. Focus on pedagogical content, teaching scenarios, and basic subject mastery. Prose: formal Indonesian.',
    wawancara:
      'Audience: candidates preparing for job interviews. Frame questions as situational/behavioral scenarios. Options should reflect plausible responses ranging from poor to excellent.',
    umum:
      'Audience: general test takers. Aim for broad relevance and accessible prose.',
  };

  const difficultyGuide: Record<string, string> = {
    easy: 'Difficulty: easy. Direct recall and straightforward application.',
    medium:
      'Difficulty: medium. Mix of recall, comprehension, and one-step inference.',
    hard:
      'Difficulty: hard. Multi-step reasoning, edge cases, and synthesis across concepts.',
    mixed:
      'Difficulty: mixed. Spread across easy, medium, and hard so the test discriminates between weak and strong test takers.',
  };

  const languageInstr =
    language === 'id'
      ? 'Output language: Bahasa Indonesia (formal, baku).'
      : language === 'en'
      ? 'Output language: English.'
      : 'Output language MUST match the language of the source text. If the source is Indonesian, write Indonesian; if English, write English.';

  const trackHint = trackName
    ? `\nTrack focus: "${trackName}". Tailor questions to that subject area.`
    : '';

  return `
You are an expert assessment writer. Your job is to produce ${numQuestions} high-quality multiple-choice questions from the source material below.

${audienceGuide[audience]}${trackHint}
${difficultyGuide[difficulty]}
${languageInstr}

QUESTION CRAFTING RULES (these matter for quality):
1. Bloom's Taxonomy spread: roughly 30% recall ("what is..."), 40% understanding/application ("which best explains..."), 30% analysis/evaluation ("which conclusion is supported by...").
2. Question stem: a complete prompt or a partial sentence ending in "..." for completion. Never start with "Soal nomor...".
3. Exactly 4 options labelled internally A-D in your head. The four options must be:
   - Mutually exclusive (no overlap in meaning)
   - Parallel in length and grammatical form
   - Plausible distractors based on real misconceptions, not random words
4. Exactly one correct answer per question. Avoid "all of the above" or "none of the above".
5. No clues from grammar (e.g. "an" vs "a" pointing to a specific option).
6. Use Sentence Case prose. Do not shout in ALL CAPS unless the term is a real acronym (DNA, BPS, TIU).
7. Stay grounded in the source text. Do not invent facts not supported by the material. If the source is too thin to support N questions, return fewer.
8. Avoid culturally insensitive or politically partisan content. Stay neutral and factual.

OUTPUT FORMAT:
Return a JSON array. Each item must have:
- text: the question stem
- options: array of exactly 4 strings
- correctAnswerIndex: integer 0-3
- explanation: optional one-sentence rationale

Do not include any prose outside the JSON. Do not wrap in markdown.

SOURCE MATERIAL:
${text}
`.trim();
}

export async function generateModuleContent(
  title: string,
  promptDetails: string,
): Promise<string> {
  const genAI = getAi();
  if (!genAI) {
    return `
      <div style="font-family: sans-serif; padding: 20px; line-height: 1.7; max-width: 800px; margin: 0 auto;">
        <h1 style="border-b: 1px solid #ddd; padding-bottom: 10px;">${title}</h1>
        <p>This is a mock learning module for <strong>${title}</strong>.</p>
        <p>Detailed content generation requires a valid <code>VITE_GEMINI_API_KEY</code>.</p>
      </div>
    `;
  }

  const prompt = `
You are an expert educator and writer. Create a comprehensive, professional, and beautifully structured learning module in HTML format for the following topic:
Title: "${title}"
Details/Requirements: "${promptDetails}"

The output MUST be clean HTML wrapped in a single <div> element. Use standard HTML tags for layout:
- <h1> for the main title
- <h2> and <h3> for sections and subsections
- <p> for paragraphs
- <ul> and <li> for lists
- <strong> and <em> for emphasis
- <blockquote> for notes or callouts
- <pre> and <code> for code snippets if applicable
- <table style="width: 100%; border-collapse: collapse; margin: 16px 0;"> for tables if needed (use <thead>, <tbody>, <tr>, <th>, <td> with basic inline styles or simple borders)

Design style:
- Clean and modern typography.
- Use a readable font size and line height (e.g., line-height: 1.7).
- Add margins and paddings for structural breathing room.
- Make it look premium, clear, and easy to study.
- DO NOT wrap in markdown code blocks like \`\`\`html.
- DO NOT include <html>, <head>, or <body> tags. Just return the content inside a wrapper <div>.
- Output language should match the language of the prompt (usually Indonesian or English).
`;

  try {
    const result = await genAI.models.generateContent({
      model: 'models/gemini-2.5-flash',
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
    });

    const candidates = result.candidates || [];
    const rawText = candidates[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error('AI returned an empty response.');
    }

    // Clean up code blocks if the model returned it wrapped in ```html or ```
    const cleaned = String(rawText)
      .trim()
      .replace(/^```html\n?/, '')
      .replace(/^```\n?/, '')
      .replace(/```$/, '')
      .trim();

    return cleaned;
  } catch (error: any) {
    console.error('Error generating module with Gemini:', error);
    throw new Error(error?.message || 'Failed to generate module content.');
  }
}

