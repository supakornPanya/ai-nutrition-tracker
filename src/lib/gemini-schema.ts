import { z } from "zod";

export const FoodBreakdownItemSchema = z.object({
  item: z.string().min(1),
  portion: z.string().min(1),
  kcal: z.number().min(0),
  protein_g: z.number().min(0),
  carb_g: z.number().min(0),
  fat_g: z.number().min(0),
});

export const FoodAnalysisOutputSchema = z.object({
  is_food: z.boolean(),
  menu_name: z.string().min(1),
  meal_type: z.enum(["Normal", "Buffet"]),
  kcal: z.number().int().min(0),
  protein_g: z.number().min(0),
  carb_g: z.number().min(0),
  fat_g: z.number().min(0),
  breakdown: z.array(FoodBreakdownItemSchema),
  note: z.string(),
});

export type FoodAnalysisOutput = z.infer<typeof FoodAnalysisOutputSchema>;

export const AnalyzeFoodRequestSchema = z
  .object({
    mode: z.enum(["photo", "text"]),
    imageBase64: z.string().optional(),
    mimeType: z.enum(["image/webp", "image/jpeg"]).optional(),
    textPrompt: z.string().max(500).optional(),
    note: z.string().max(300).optional(),
    eatenAt: z.string().datetime({ offset: true }).optional(),
    imageHash: z.string().max(128).optional(),
    isBuffetPrechecked: z.boolean().default(false),
    bypassSoftWarning: z.boolean().default(false),
  })
  .superRefine((val, ctx) => {
    if (val.isBuffetPrechecked) return;

    if (val.mode === "photo") {
      if (!val.imageBase64 || val.imageBase64.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["imageBase64"],
          message: "ต้องแนบข้อมูลรูปภาพสำหรับโหมดวิเคราะห์รูป",
        });
      }
      if (!val.mimeType) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["mimeType"],
          message: "ต้องระบุ mimeType (image/webp หรือ image/jpeg)",
        });
      }
    }

    if (val.mode === "text") {
      if (!val.textPrompt || val.textPrompt.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["textPrompt"],
          message: "กรุณาพิมพ์ชื่อเมนูหรือรายละเอียดอาหาร",
        });
      }
    }
  });

export type AnalyzeFoodRequest = z.infer<typeof AnalyzeFoodRequestSchema>;

export function buildNutritionSystemPrompt(): string {
  return [
    "คุณคือผู้เชี่ยวชาญด้านโภชนาการและอาหารไทย วิเคราะห์รูปอาหารหรือข้อความที่ได้รับแล้วตอบกลับเป็น JSON ตามสคีมาเท่านั้น",
    "1) ตรวจสอบว่าเป็นอาหารหรือเครื่องดื่มที่กินได้จริงหรือไม่: หากไม่ใช่ (เช่น สัตว์เลี้ยง ใบหน้า เอกสาร วิวทิวทัศน์) ให้ตั้งค่า is_food = false และใส่ตัวเลขทั้งหมดเป็น 0",
    "2) แยกส่วนประกอบอาหาร (breakdown) เช่น ข้าว เนื้อสัตว์ ไข่ น้ำมัน/ซอส พร้อมปริมาณโดยประมาณก่อนรวมแคลอรี่และ Macro (protein_g, carb_g, fat_g)",
    "3) ตรวจจับมื้อบุฟเฟ่ต์: หากเป็นหม้อชาบู เตาปิ้งย่าง หรือไลน์บุฟเฟ่ต์ ให้ตั้ง meal_type = 'Buffet' มิฉะนั้นตั้ง 'Normal'",
    "4) ตั้ง menu_name เป็นภาษาไทยที่สั้นกระชับ และให้ความสำคัญกับบริบทจากหมายเหตุของผู้ใช้ (เช่น ข้าวครึ่งจาน, ไม่กินหนัง)",
  ].join("\n");
}

export function buildNutritionUserPrompt(input: {
  mode: "photo" | "text";
  textPrompt?: string;
  note?: string;
}): string {
  const parts: string[] = [];

  if (input.mode === "text" && input.textPrompt?.trim()) {
    parts.push(`รายการอาหารที่ผู้ใช้ระบุ: ${input.textPrompt.trim()}`);
  } else {
    parts.push("กรุณาวิเคราะห์อาหารจากรูปภาพนี้และประเมินสารอาหารเป็นภาษาไทย");
  }

  if (input.note?.trim()) {
    parts.push(`หมายเหตุเพิ่มเติมจากผู้ใช้: ${input.note.trim()}`);
  }

  return parts.join("\n");
}
