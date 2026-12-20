import type { AiProvider } from "@/types/database";

export interface AiModelPreset {
  id: string;
  label: string;
  badge?: string;
}

export interface AiProviderInfo {
  id: AiProvider;
  label: string;
  shortLabel: string;
  keyPlaceholder: string;
  defaultModel: string;
  models: AiModelPreset[];
}

export const AI_PROVIDER_CATALOG: Record<AiProvider, AiProviderInfo> = {
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    shortLabel: "Gemini",
    keyPlaceholder: "AIza... หรือ AQ...",
    defaultModel: "gemini-3.5-flash-lite",
    models: [
      { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite", badge: "แนะนำ · ไวสุด" },
      { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro", badge: "ละเอียดสูง" },
      { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
    ],
  },
  openai: {
    id: "openai",
    label: "OpenAI (ChatGPT)",
    shortLabel: "OpenAI",
    keyPlaceholder: "sk-proj-...",
    defaultModel: "gpt-4.1-mini",
    models: [
      { id: "gpt-4.1-mini", label: "GPT-4.1 mini", badge: "แนะนำ · คุ้มค่า" },
      { id: "gpt-4o-mini", label: "GPT-4o mini" },
      { id: "gpt-4.1", label: "GPT-4.1", badge: "ละเอียดสูง" },
    ],
  },
  anthropic: {
    id: "anthropic",
    label: "Anthropic (Claude)",
    shortLabel: "Claude",
    keyPlaceholder: "sk-ant-...",
    defaultModel: "claude-sonnet-4-5",
    models: [
      { id: "claude-sonnet-4-5", label: "Claude Sonnet 4.5", badge: "แนะนำ" },
      { id: "claude-haiku-4-5", label: "Claude Haiku 4.5", badge: "ประหยัด · ไว" },
    ],
  },
};

export const AI_PROVIDER_LIST: AiProviderInfo[] = [
  AI_PROVIDER_CATALOG.gemini,
  AI_PROVIDER_CATALOG.openai,
  AI_PROVIDER_CATALOG.anthropic,
];

export function isAiProvider(value: unknown): value is AiProvider {
  return value === "gemini" || value === "openai" || value === "anthropic";
}

export function getDefaultModelForProvider(provider: AiProvider): string {
  return AI_PROVIDER_CATALOG[provider].defaultModel;
}

export function isPresetModel(provider: AiProvider, modelId: string): boolean {
  return AI_PROVIDER_CATALOG[provider].models.some((m) => m.id === modelId);
}

const MODEL_ID_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{1,99}$/;

export function isValidModelId(modelId: string): boolean {
  return MODEL_ID_REGEX.test(modelId.trim());
}
