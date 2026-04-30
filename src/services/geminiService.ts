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
    ai = new GoogleGenAI({ 
      apiKey: key,
      apiVersion: "v1beta"
    });
  }
  return ai;
}

export async function generateQuestionsFromText(text: string, numQuestions: number = 5, fileData?: string, mimeType?: string): Promise<Question[]> {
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
    2. DISTRACTOR QUALITY: All 4 options must be plausible.
    3. NO AMBIGUITY: Each question must have exactly one clearly correct answer.
    4. CONTEXTUAL INTEGRITY: Use facts from the text.
    5. CASING & GRAMMAR: Use standard Sentence Case. DO NOT use all-caps for questions or options unless it's a technical acronym (e.g., DNA, NASA).

    OUTPUT FORMAT:
    Return ONLY a JSON array of objects with this structure:
    [
      {
        "text": "Question text here",
        "options": ["Option A", "Option B", "Option C", "Option D"],
        "correctAnswerIndex": 0
      }
    ]

    TASK:
    Generate ${numQuestions} questions.
    The language of the output MUST match the language of the source text.

    TEXT TO ANALYZE:
    ${text}
  `;

  try {
    const parts: any[] = [{ text: prompt }];
    
    if (fileData && mimeType) {
      parts.push({
        inlineData: {
          data: fileData,
          mimeType: mimeType
        }
      });
    }

    const result = await genAI.models.generateContent({
      model: "models/gemini-2.5-flash",
      contents: [{ role: "user", parts }]
    });

    // Safety check for candidates and text
    const candidates = result.candidates || [];
    const firstCandidate = candidates[0];
    const rawText = firstCandidate?.content?.parts?.[0]?.text;

    if (!rawText) {
      console.warn("Gemini returned empty response:", result);
      throw new Error("AI returned an empty response. Please try again.");
    }

    // Clean JSON output safely
    const rawTextString = String(rawText || "");
    const cleanedText = rawTextString.trim()
      .replace(/^```json\n?/, '')
      .replace(/```$/, '')
      .trim() || "[]";

    const parsed = JSON.parse(cleanedText);
    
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
