import { describe, expect, it } from "vitest";
import {
  getDefaultModelForProvider,
  isAiProvider,
  isPresetModel,
  isValidModelId,
} from "@/lib/ai-catalog";

describe("ai-catalog", () => {
  it("validates supported providers and default models", () => {
    expect(isAiProvider("gemini")).toBe(true);
    expect(isAiProvider("openai")).toBe(true);
    expect(isAiProvider("anthropic")).toBe(true);
    expect(isAiProvider("other")).toBe(false);

    expect(getDefaultModelForProvider("gemini")).toBe("gemini-3.5-flash-lite");
    expect(isPresetModel("openai", "gpt-4.1-mini")).toBe(true);
    expect(isPresetModel("openai", "custom-ft-model")).toBe(false);
  });

  it("validates custom model identifiers safely", () => {
    expect(isValidModelId("gemini-3.5-flash-lite")).toBe(true);
    expect(isValidModelId("ft:gpt-4.1-mini:org:v1")).toBe(true);
    expect(isValidModelId("")).toBe(false);
    expect(isValidModelId("bad model with spaces")).toBe(false);
  });
});
