import {
  analyzeFoodWithGemini,
  refineFoodWithGemini,
  testGeminiConnection,
} from "@/lib/gemini";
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
import type { AiProvider } from "@/types/database";

export interface AiProviderRuntimeConfig {
  provider: AiProvider;
  model: string;
  apiKey: string;
}

export interface AnalyzeFoodAiInput {
  mode: "photo" | "text" | "label";
  imageBase64?: string;
  mimeType?: "image/webp" | "image/jpeg";
  textPrompt?: string;
  note?: string;
}

const OPENAI_RESPONSE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    is_food: { type: "boolean" },
    menu_name: { type: "string" },
    meal_type: { type: "string", enum: ["Normal", "Buffet"] },
    kcal: { type: "number" },
    protein_g: { type: "number" },
    carb_g: { type: "number" },
    fat_g: { type: "number" },
    breakdown: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          item: { type: "string" },
          portion: { type: "string" },
          kcal: { type: "number" },
          protein_g: { type: "number" },
          carb_g: { type: "number" },
          fat_g: { type: "number" },
        },
        required: ["item", "portion", "kcal", "protein_g", "carb_g", "fat_g"],
      },
    },
    ai_explanation: { type: "string" },
    note: { type: "string" },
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

async function analyzeWithOpenAi(
  config: AiProviderRuntimeConfig,
  input: AnalyzeFoodAiInput,
  fetchImpl: typeof fetch
): Promise<FoodAnalysisOutput> {
  const userPrompt = buildNutritionUserPrompt({
    mode: input.mode,
    textPrompt: input.textPrompt,
    note: input.note,
  });

  const userContent: Array<
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string; detail: "high" | "auto" } }
  > = [{ type: "text", text: userPrompt }];

  if (
    (input.mode === "photo" || input.mode === "label") &&
    input.imageBase64 &&
    input.mimeType
  ) {
    userContent.push({
      type: "image_url",
      image_url: {
        url: `data:${input.mimeType};base64,${input.imageBase64}`,
        detail: "auto",
      },
    });
  }

  const systemPrompt =
    input.mode === "label"
      ? buildNutritionLabelSystemPrompt()
      : buildNutritionSystemPrompt();

  const res = await fetchImpl("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.2,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "food_analysis",
          strict: true,
          schema: OPENAI_RESPONSE_JSON_SCHEMA,
        },
      },
    }),
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    throw new Error(`OpenAI API ${res.status}: ${bodyText.slice(0, 400)}`);
  }

  const payload = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const rawText = payload.choices?.[0]?.message?.content;
  if (!rawText) {
    throw new Error("OpenAI returned an empty response");
  }

  const parsedJson: unknown = JSON.parse(stripJsonCodeFences(rawText));
  return FoodAnalysisOutputSchema.parse(parsedJson);
}

async function analyzeWithAnthropic(
  config: AiProviderRuntimeConfig,
  input: AnalyzeFoodAiInput,
  fetchImpl: typeof fetch
): Promise<FoodAnalysisOutput> {
  const userPrompt = `${buildNutritionUserPrompt({
    mode: input.mode,
    textPrompt: input.textPrompt,
    note: input.note,
  })}\n\nตอบกลับเป็น JSON Object เพียงอย่างเดียว ห้ามมีข้อความอื่นนอก JSON (ต้องมี keys: is_food, menu_name, meal_type, kcal, protein_g, carb_g, fat_g, breakdown, ai_explanation, note)`;

  const userContent: Array<
    | {
        type: "image";
        source: {
          type: "base64";
          media_type: "image/webp" | "image/jpeg";
          data: string;
        };
      }
    | { type: "text"; text: string }
  > = [];

  if (
    (input.mode === "photo" || input.mode === "label") &&
    input.imageBase64 &&
    input.mimeType
  ) {
    userContent.push({
      type: "image",
      source: {
        type: "base64",
        media_type: input.mimeType,
        data: input.imageBase64,
      },
    });
  }
  userContent.push({ type: "text", text: userPrompt });

  const systemPrompt =
    input.mode === "label"
      ? buildNutritionLabelSystemPrompt()
      : buildNutritionSystemPrompt();

  const res = await fetchImpl("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": config.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: 1200,
      temperature: 0.2,
      system: systemPrompt,
      messages: [{ role: "user", content: userContent }],
    }),
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    throw new Error(`Anthropic API ${res.status}: ${bodyText.slice(0, 400)}`);
  }

  const payload = (await res.json()) as {
    content?: Array<{ type?: string; text?: string }>;
  };
  const rawText =
    payload.content?.find((block) => block.type === "text")?.text ?? "";
  if (!rawText) {
    throw new Error("Anthropic returned an empty response");
  }

  const parsedJson: unknown = JSON.parse(stripJsonCodeFences(rawText));
  return FoodAnalysisOutputSchema.parse(parsedJson);
}

export async function analyzeFoodWithProvider(
  config: AiProviderRuntimeConfig,
  input: AnalyzeFoodAiInput,
  fetchImpl: typeof fetch = fetch
): Promise<FoodAnalysisOutput> {
  switch (config.provider) {
    case "gemini":
      return analyzeFoodWithGemini(input, {
        apiKey: config.apiKey,
        model: config.model,
      });
    case "openai":
      return analyzeWithOpenAi(config, input, fetchImpl);
    case "anthropic":
      return analyzeWithAnthropic(config, input, fetchImpl);
  }
}

export async function refineFoodWithProvider(
  config: AiProviderRuntimeConfig,
  input: { currentAnalysis: FoodAnalysisOutput; instruction: string },
  fetchImpl: typeof fetch = fetch
): Promise<FoodAnalysisOutput> {
  if (config.provider === "gemini") {
    return refineFoodWithGemini(input, {
      apiKey: config.apiKey,
      model: config.model,
    });
  }

  const userPrompt = buildFixFoodUserPrompt(input);

  if (config.provider === "openai") {
    const res = await fetchImpl("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        temperature: 0.2,
        messages: [
          { role: "system", content: buildFixFoodSystemPrompt() },
          { role: "user", content: userPrompt },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "food_analysis",
            strict: true,
            schema: OPENAI_RESPONSE_JSON_SCHEMA,
          },
        },
      }),
    });
    if (!res.ok) {
      const bodyText = await res.text().catch(() => "");
      throw new Error(`OpenAI API ${res.status}: ${bodyText.slice(0, 400)}`);
    }
    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const rawText = payload.choices?.[0]?.message?.content;
    if (!rawText) throw new Error("OpenAI returned an empty response");
    return FoodAnalysisOutputSchema.parse(
      JSON.parse(stripJsonCodeFences(rawText))
    );
  }

  const res = await fetchImpl("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": config.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: 1200,
      temperature: 0.2,
      system: buildFixFoodSystemPrompt(),
      messages: [
        {
          role: "user",
          content: `${userPrompt}\n\nตอบกลับเป็น JSON Object เพียงอย่างเดียว`,
        },
      ],
    }),
  });
  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    throw new Error(`Anthropic API ${res.status}: ${bodyText.slice(0, 400)}`);
  }
  const payload = (await res.json()) as {
    content?: Array<{ type?: string; text?: string }>;
  };
  const rawText =
    payload.content?.find((block) => block.type === "text")?.text ?? "";
  if (!rawText) throw new Error("Anthropic returned an empty response");
  return FoodAnalysisOutputSchema.parse(
    JSON.parse(stripJsonCodeFences(rawText))
  );
}

export async function testAiProviderConnection(
  config: AiProviderRuntimeConfig,
  fetchImpl: typeof fetch = fetch
): Promise<void> {
  if (config.provider === "gemini") {
    await testGeminiConnection({ apiKey: config.apiKey, model: config.model });
    return;
  }

  if (config.provider === "openai") {
    const res = await fetchImpl("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        max_completion_tokens: 8,
        messages: [{ role: "user", content: "Reply OK" }],
      }),
    });
    if (!res.ok) {
      const bodyText = await res.text().catch(() => "");
      throw new Error(`OpenAI API ${res.status}: ${bodyText.slice(0, 400)}`);
    }
    return;
  }

  const res = await fetchImpl("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": config.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: 8,
      messages: [{ role: "user", content: "Reply OK" }],
    }),
  });
  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    throw new Error(`Anthropic API ${res.status}: ${bodyText.slice(0, 400)}`);
  }
}
