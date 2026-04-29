import { GoogleGenAI, Type } from "@google/genai";
import { Question } from "../types";

let ai: GoogleGenAI | null = null;

export function getAi() {
  if (!ai) {
    const key = import.meta.env.VITE_GEMINI_API_KEY;
    if (!key) {
      console.warn("VITE_GEMINI_API_KEY missing. AI features will use fallback mock data.");
      return null;
    }
    ai = new GoogleGenAI({ apiKey: key });
  }
  return ai;
}

export async function generateQuestionsFromText(text: string, numQuestions: number = 5): Promise<Question[]> {
  const genAI = getAi();
  
  if (!genAI) {
    return [
      {
        id: `mock_${Date.now()}_1`,
        type: 'multiple-choice',
        text: "Mitochondria sering disebut sebagai 'Powerhouse of the Cell' karena...",
        options: ["Tempat sintesis protein", "Menghasilkan energi dalam bentuk ATP", "Penyimpanan materi genetik", "Mengatur transportasi sel"],
        correctAnswerIndex: 1
      }
    ];
  }
  
  const prompt = `
    You are an expert educator and assessment specialist. 
    Analyze the provided text to extract or generate high-quality multiple-choice questions.

    PEDAGOGICAL RULES:
    1. BLOOM'S TAXONOMY: Mix questions across different levels (Recall, Understanding, and Application).
    2. DISTRACTOR QUALITY: All 4 options must be plausible. Avoid obviously wrong or "silly" answers.
    3. NO AMBIGUITY: Each question must have exactly one clearly correct answer based on the text.
    4. CONTEXTUAL INTEGRITY: Use specific facts, terms, or data points from the provided text.
    5. UNIQUENESS: Do not repeat concepts or ask the same fact in different ways.

    TASK:
    1. If the text already contains multiple-choice questions and their answers, extract them accurately.
    2. If there are no questions or not enough to reach ${numQuestions}, generate new ones following the RULES above.
    3. The language of the output MUST match the language of the source text.

    TEXT TO ANALYZE:
    ${text}
  `;

  try {
    const result = await genAI.models.generateContent({
      model: "gemini-1.5-pro",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
             type: Type.OBJECT,
             properties: {
               text: { type: Type.STRING },
               options: { 
                 type: Type.ARRAY, 
                 items: { type: Type.STRING },
                 minItems: 4,
                 maxItems: 4
               },
               correctAnswerIndex: { type: Type.NUMBER }
             },
             required: ["text", "options", "correctAnswerIndex"]
          }
        }
      }
    });

    const rawText = result.text || "[]";
    const parsed = JSON.parse(rawText.trim());
    
    return parsed.map((q: any, index: number) => ({
      id: `gen_q_${Date.now()}_${index}`,
      type: 'multiple-choice',
      text: q.text,
      options: q.options,
      correctAnswerIndex: q.correctAnswerIndex
    }));
  } catch (error) {
    console.error("Error generating questions:", error);
    throw new Error("Failed to generate questions. Please check the text and try again.");
  }
}
