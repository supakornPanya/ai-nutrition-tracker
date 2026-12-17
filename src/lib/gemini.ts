import "server-only";

import { GoogleGenAI } from "@google/genai";
import { getGeminiApiKey } from "@/lib/env";
import {
  buildNutritionSystemPrompt,
  buildNutritionUserPrompt,
  FoodAnalysisOutputSchema,
  type FoodAnalysisOutput,
} from "@/lib/gemini-schema";

export async function analyzeFoodWithGemini(input: {
  mode: "photo" | "text";
  imageBase64?: string;
  mimeType?: "image/webp" | "image/jpeg";
  textPrompt?: string;
  note?: string;
}): Promise<FoodAnalysisOutput> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const ai = new GoogleGenAI({ apiKey });
  const userPrompt = buildNutritionUserPrompt({
    mode: input.mode,
    textPrompt: input.textPrompt,
    note: input.note,
  });

  const parts: Array<
    | { text: string }
    | { inlineData: { data: string; mimeType: string } }
  > = [{ text: userPrompt }];

  if (input.mode === "photo" && input.imageBase64 && input.mimeType) {
    parts.push({
      inlineData: {
        data: input.imageBase64,
        mimeType: input.mimeType,
      },
    });
  }

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: parts,
    config: {
      systemInstruction: buildNutritionSystemPrompt(),
      responseMimeType: "application/json",
      temperature: 0.2,
    },
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error("Gemini returned an empty response");
  }

  const parsedJson: unknown = JSON.parse(rawText);
  return FoodAnalysisOutputSchema.parse(parsedJson);
}
