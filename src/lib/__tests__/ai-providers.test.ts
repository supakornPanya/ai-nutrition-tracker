import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  analyzeFoodWithProvider,
  refineFoodWithProvider,
} from "@/lib/ai-providers";

describe("ai-providers (OpenAI & Anthropic mocked fetch)", () => {
  it("parses OpenAI structured JSON output including ai_explanation", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  is_food: true,
                  menu_name: "ข้าวกะเพราอกไก่",
                  meal_type: "Normal",
                  kcal: 520.4,
                  protein_g: 38,
                  carb_g: 55,
                  fat_g: 14,
                  breakdown: [
                    {
                      item: "ข้าวสวย",
                      portion: "150g",
                      kcal: 195,
                      protein_g: 4,
                      carb_g: 42,
                      fat_g: 0.5,
                    },
                  ],
                  ai_explanation:
                    "เห็นข้าวสวยประมาณ 1 ทัพพีคู่กับอกไก่ผัดกะเพราสับหยาบ ปริมาณน้ำมันอยู่ในระดับปานกลาง",
                  note: "",
                }),
              },
            },
          ],
        }),
        { status: 200 }
      )
    );

    const out = await analyzeFoodWithProvider(
      { provider: "openai", model: "gpt-4.1-mini", apiKey: "sk-test" },
      { mode: "photo", imageBase64: "AQID", mimeType: "image/webp" },
      mockFetch as unknown as typeof fetch
    );

    expect(out.menu_name).toBe("ข้าวกะเพราอกไก่");
    expect(out.kcal).toBe(520);
    expect(out.ai_explanation).toContain("อกไก่ผัดกะเพรา");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("strips code fences from Anthropic response and validates schema", async () => {
    const fencedJson = [
      "```json",
      JSON.stringify({
        is_food: true,
        menu_name: "สลัดอกไก่",
        meal_type: "Normal",
        kcal: 310,
        protein_g: 32,
        carb_g: 18,
        fat_g: 11,
        breakdown: [],
        ai_explanation: "เห็นผักสลัดสดและอกไก่ย่างหั่นชิ้น พร้อมน้ำสลัดงาแยกถ้วย",
        note: "",
      }),
      "```",
    ].join("\n");

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          content: [{ type: "text", text: fencedJson }],
        }),
        { status: 200 }
      )
    );

    const out = await analyzeFoodWithProvider(
      { provider: "anthropic", model: "claude-sonnet-4-5", apiKey: "sk-ant" },
      { mode: "text", textPrompt: "สลัดอกไก่" },
      mockFetch as unknown as typeof fetch
    );

    expect(out.menu_name).toBe("สลัดอกไก่");
    expect(out.ai_explanation).toContain("อกไก่ย่าง");
  });

  it("refines existing food analysis via Fix with AI (text-only)", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  is_food: true,
                  menu_name: "ข้าวกะเพราอกไก่ (ข้าวครึ่งจาน)",
                  meal_type: "Normal",
                  kcal: 420,
                  protein_g: 36,
                  carb_g: 34,
                  fat_g: 14,
                  breakdown: [],
                  ai_explanation: "ลดข้าวสวยลงครึ่งหนึ่งเหลือ 75 กรัม",
                  note: "",
                }),
              },
            },
          ],
        }),
        { status: 200 }
      )
    );

    const refined = await refineFoodWithProvider(
      { provider: "openai", model: "gpt-4.1-mini", apiKey: "sk-test" },
      {
        currentAnalysis: {
          is_food: true,
          menu_name: "ข้าวกะเพราอกไก่",
          meal_type: "Normal",
          kcal: 520,
          protein_g: 38,
          carb_g: 55,
          fat_g: 14,
          breakdown: [],
          ai_explanation: "",
          note: "",
        },
        instruction: "ข้าวครึ่งจาน",
      },
      mockFetch as unknown as typeof fetch
    );

    expect(refined.kcal).toBe(420);
    expect(refined.carb_g).toBe(34);
  });
});
