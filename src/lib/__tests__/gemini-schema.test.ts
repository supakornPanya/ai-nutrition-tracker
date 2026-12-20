import { describe, expect, it } from "vitest";
import {
  AnalyzeFoodRequestSchema,
  buildNutritionUserPrompt,
  FoodAnalysisOutputSchema,
} from "@/lib/gemini-schema";

describe("gemini-schema", () => {
  it("validates structured Gemini JSON output for food and non-food", () => {
    const valid = FoodAnalysisOutputSchema.parse({
      is_food: true,
      menu_name: "ข้าวกะเพราอกไก่ไข่ดาว",
      meal_type: "Normal",
      kcal: 585,
      protein_g: 42,
      carb_g: 58,
      fat_g: 18,
      breakdown: [
        {
          item: "ข้าวสวย",
          portion: "150 กรัม",
          kcal: 195,
          protein_g: 4,
          carb_g: 42,
          fat_g: 0.5,
        },
      ],
      note: "ปริมาณปกติ",
      ai_explanation: "เห็นข้าวสวยและอกไก่ผัดกะเพราพร้อมไข่ดาว 1 ฟอง",
    });
    expect(valid.is_food).toBe(true);
    expect(valid.ai_explanation).toContain("อกไก่ผัดกะเพรา");

    const nonFood = FoodAnalysisOutputSchema.parse({
      is_food: false,
      menu_name: "ไม่ใช่รูปอาหาร",
      meal_type: "Normal",
      kcal: 0,
      protein_g: 0,
      carb_g: 0,
      fat_g: 0,
      breakdown: [],
      note: "ไม่พบอาหารในภาพ",
    });
    expect(nonFood.is_food).toBe(false);
  });

  it("rejects negative macro values", () => {
    expect(() =>
      FoodAnalysisOutputSchema.parse({
        is_food: true,
        menu_name: "test",
        meal_type: "Normal",
        kcal: -10,
        protein_g: 10,
        carb_g: 10,
        fat_g: 5,
        breakdown: [],
        note: "",
      })
    ).toThrow();
  });

  it("validates photo, text, and pre-checked Buffet requests", () => {
    expect(
      AnalyzeFoodRequestSchema.safeParse({
        mode: "photo",
        isBuffetPrechecked: true,
      }).success
    ).toBe(true);

    expect(
      AnalyzeFoodRequestSchema.safeParse({
        mode: "photo",
        isBuffetPrechecked: false,
      }).success
    ).toBe(false);

    expect(
      AnalyzeFoodRequestSchema.safeParse({
        mode: "text",
        textPrompt: "อกไก่เซเว่น 1 ชิ้น",
      }).success
    ).toBe(true);

    expect(
      AnalyzeFoodRequestSchema.safeParse({
        mode: "label",
        imageBase64: "abc",
        mimeType: "image/webp",
      }).success
    ).toBe(true);
  });

  it("includes user note as prompt context", () => {
    const prompt = buildNutritionUserPrompt({
      mode: "photo",
      note: "ข้าวครึ่งจาน ไม่กินหนัง",
    });
    expect(prompt).toContain("ข้าวครึ่งจาน ไม่กินหนัง");
  });
});
