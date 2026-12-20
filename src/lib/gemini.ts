import "server-only";

import { GoogleGenAI, Type } from "@google/genai";
import { getGeminiApiKey, getGeminiModel } from "@/lib/env";
import {
  buildFixFoodSystemPrompt,
  buildFixFoodUserPrompt,
  buildNutritionLabelSystemPrompt,
  buildNutritionSystemPrompt,
  buildNutritionUserPrompt,
  FoodAnalysisOutputSchema,
  stripJsonCodeFences,
  type FoodAnalysisOutput,
} from "@/lib/gemini-schema";

const FOOD_ANALYSIS_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    is_food: { type: Type.BOOLEAN },
    menu_name: { type: Type.STRING },
    meal_type: { type: Type.STRING, enum: ["Normal", "Buffet"] },
    kcal: { type: Type.NUMBER },
    protein_g: { type: Type.NUMBER },
    carb_g: { type: Type.NUMBER },
    fat_g: { type: Type.NUMBER },
    breakdown: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          item: { type: Type.STRING },
          portion: { type: Type.STRING },
          kcal: { type: Type.NUMBER },
          protein_g: { type: Type.NUMBER },
          carb_g: { type: Type.NUMBER },
          fat_g: { type: Type.NUMBER },
        },
        required: ["item", "portion", "kcal", "protein_g", "carb_g", "fat_g"],
      },
    },
    note: { type: Type.STRING },
    ai_explanation: { type: Type.STRING },
  },
  required: [
    "is_food",
    "menu_name",
    "meal_type",
    "kcal",
    "protein_g",
    "carb_g",
    "fat_g",
    "breakdown",
    "ai_explanation",
    "note",
  ],
};

function isApiKeyAuthError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /API[_\s-]?KEY|API key not valid|UNAUTHENTICATED|401|403|PERMISSION_DENIED/i.test(
    msg
  );
}

async function generateWithGeminiFallback(
  apiKey: string,
  fn: (vertexai: boolean) => Promise<{ text?: string }>
) {
  try {
    return await fn(false);
  } catch (err) {
    if (apiKey.startsWith("AQ.") && isApiKeyAuthError(err)) {
      console.warn(
        "[gemini] AQ. key rejected on Gemini Developer endpoint, retrying with vertexai: true"
      );
      return await fn(true);
    }
    throw err;
  }
}

export async function analyzeFoodWithGemini(
  input: {
    mode: "photo" | "text" | "label";
    imageBase64?: string;
    mimeType?: "image/webp" | "image/jpeg";
    textPrompt?: string;
    note?: string;
  },
  override?: { apiKey?: string; model?: string }
): Promise<FoodAnalysisOutput> {
  const apiKey = override?.apiKey?.trim() || getGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }
  const model = override?.model?.trim() || getGeminiModel();

  const userPrompt = buildNutritionUserPrompt({
    mode: input.mode,
    textPrompt: input.textPrompt,
    note: input.note,
  });

  const parts: Array<
    | { text: string }
    | { inlineData: { data: string; mimeType: string } }
  > = [{ text: userPrompt }];

  if (
    (input.mode === "photo" || input.mode === "label") &&
    input.imageBase64 &&
    input.mimeType
  ) {
    parts.push({
      inlineData: {
        data: input.imageBase64,
        mimeType: input.mimeType,
      },
    });
  }

  const systemInstruction =
    input.mode === "label"
      ? buildNutritionLabelSystemPrompt()
      : buildNutritionSystemPrompt();

  const response = await generateWithGeminiFallback(apiKey, async (vertexai) => {
    const ai = vertexai
      ? new GoogleGenAI({ apiKey, vertexai: true })
      : new GoogleGenAI({ apiKey });
    return ai.models.generateContent({
      model,
      contents: parts,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: FOOD_ANALYSIS_RESPONSE_SCHEMA,
        temperature: 0.2,
      },
    });
  }).catch((err) => {
    console.error("[gemini] generateContent failed:", err);
    throw err;
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error("Gemini returned an empty response");
  }

  const cleaned = stripJsonCodeFences(rawText);
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch (err) {
    console.error("[gemini] Failed to parse JSON:", rawText, err);
    throw err;
  }

  return FoodAnalysisOutputSchema.parse(parsedJson);
}

export async function refineFoodWithGemini(
  input: { currentAnalysis: FoodAnalysisOutput; instruction: string },
  override?: { apiKey?: string; model?: string }
): Promise<FoodAnalysisOutput> {
  const apiKey = override?.apiKey?.trim() || getGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }
  const model = override?.model?.trim() || getGeminiModel();

  const response = await generateWithGeminiFallback(apiKey, async (vertexai) => {
    const ai = vertexai
      ? new GoogleGenAI({ apiKey, vertexai: true })
      : new GoogleGenAI({ apiKey });
    return ai.models.generateContent({
      model,
      contents: buildFixFoodUserPrompt(input),
      config: {
        systemInstruction: buildFixFoodSystemPrompt(),
        responseMimeType: "application/json",
        responseSchema: FOOD_ANALYSIS_RESPONSE_SCHEMA,
        temperature: 0.2,
      },
    });
  }).catch((err) => {
    console.error("[gemini] refineFood failed:", err);
    throw err;
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error("Gemini returned an empty response");
  }

  const parsedJson: unknown = JSON.parse(stripJsonCodeFences(rawText));
  return FoodAnalysisOutputSchema.parse(parsedJson);
}

export async function testGeminiConnection(opts: {
  apiKey: string;
  model: string;
}): Promise<void> {
  await generateWithGeminiFallback(opts.apiKey, async (vertexai) => {
    const ai = vertexai
      ? new GoogleGenAI({ apiKey: opts.apiKey, vertexai: true })
      : new GoogleGenAI({ apiKey: opts.apiKey });
    return ai.models.generateContent({
      model: opts.model,
      contents: "Reply with OK",
      config: {
        maxOutputTokens: 8,
        temperature: 0,
      },
    });
  });
}
