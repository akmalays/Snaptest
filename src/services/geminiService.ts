import { GoogleGenAI, Type } from "@google/genai";
import { Question } from "../types";

let ai: GoogleGenAI | null = null;

export function getAi() {
  if (!ai) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY environment variable is missing.");
    }
    ai = new GoogleGenAI({ apiKey: key });
  }
  return ai;
}

export async function generateQuestionsFromText(text: string, numQuestions: number = 5): Promise<Question[]> {
  const genAI = getAi();
  
  const prompt = `Generate ${numQuestions} multiple-choice questions based on the following text snippet. Ensure the questions test understanding and key facts. Provide 4 distinct options for each question.\n\nText snippet:\n${text}`;

  try {
    const response = await genAI.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
             type: Type.OBJECT,
             properties: {
               text: { type: Type.STRING, description: "The multiple choice question." },
               options: { 
                 type: Type.ARRAY, 
                 items: { type: Type.STRING },
                 description: "Array of exactly 4 choices."
               },
               correctAnswerIndex: {
                 type: Type.NUMBER,
                 description: "0-based index of the correct option in the options array."
               }
             },
             required: ["text", "options", "correctAnswerIndex"]
          }
        }
      }
    });

    const rawText = response.text || "[]";
    const parsed = JSON.parse(rawText.trim());
    
    return parsed.map((q: any, index: number) => ({
      id: `gen_q_${Date.now()}_${index}`,
      text: q.text,
      options: q.options,
      correctAnswerIndex: q.correctAnswerIndex
    }));
  } catch (error) {
    console.error("Error generating questions:", error);
    throw new Error("Failed to generate questions. Please check the text and try again.");
  }
}
