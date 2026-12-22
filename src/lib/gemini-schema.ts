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
  menu_name: z.string().trim().min(1).default("มื้ออาหาร"),
  meal_type: z.enum(["Normal", "Buffet"]),
  kcal: z
    .number()
    .min(0)
    .transform((n) => Math.round(n)),
  protein_g: z.number().min(0),
  carb_g: z.number().min(0),
  fat_g: z.number().min(0),
  breakdown: z.array(FoodBreakdownItemSchema).default([]),
  ai_explanation: z.string().trim().default(""),
  note: z.string().default(""),
});

export type FoodAnalysisOutput = z.infer<typeof FoodAnalysisOutputSchema>;

export const AnalyzeFoodRequestSchema = z
  .object({
    mode: z.enum(["photo", "text", "label"]),
    imageBase64: z.string().max(750_000).optional(),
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

    if (val.mode === "photo" || val.mode === "label") {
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
    "5) อธิบายสิ่งที่เห็นในรูป (หรือรายการอาหารที่ได้รับ) ลงใน ai_explanation เป็นภาษาไทย 1 ย่อหน้ากระชับ (2–4 ประโยค) ครอบคลุมส่วนประกอบที่มองเห็น วิธีปรุง สัดส่วนโดยประมาณ และจุดที่อาจมีแคลอรี่แฝง เช่น น้ำมันหรือซอส",
  ].join("\n");
}

export function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (match) {
    return match[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export function buildNutritionLabelSystemPrompt(): string {
  return [
    "คุณคือผู้เชี่ยวชาญด้านการอ่านฉลากโภชนาการ (Nutrition Facts) ทั้งภาษาไทยและภาษาอังกฤษ ตอบกลับเป็น JSON ตามสคีมาเท่านั้น",
    "1) ตรวจสอบว่าภาพเป็นฉลากโภชนาการหรือบรรจุภัณฑ์อาหาร/เครื่องดื่มจริงหรือไม่: หากไม่ใช่ให้ตั้ง is_food = false และใส่ตัวเลขทั้งหมดเป็น 0",
    "2) อ่านค่าต่อ 1 หน่วยบริโภค (1 Serving) ให้แม่นยำ: พลังงาน (kcal), โปรตีน (protein_g), คาร์โบไฮเดรต (carb_g), และไขมัน (fat_g)",
    "3) ใส่ 1 รายการใน breakdown แทนค่าต่อ 1 หน่วยบริโภค พร้อมระบุปริมาณต่อ 1 หน่วยบริโภคใน portion (เช่น '1 ซอง (45 กรัม)' หรือ '1 ขวด (350 มล.)')",
    "4) ตั้ง meal_type = 'Normal' และตั้ง menu_name เป็นชื่อสินค้า/อาหารภาษาไทยที่อ่านง่าย (หากไม่เห็นชื่อสินค้าให้ตั้งจากประเภทอาหารบนฉลาก)",
    "5) อธิบายใน ai_explanation เป็นภาษาไทย 1 ย่อหน้ากระชับ: ระบุขนาด 1 หน่วยบริโภค จำนวนหน่วยบริโภคต่อบรรจุภัณฑ์ (เช่น กินทั้งซองต้องคูณ 2) และจุดเด่นทางโภชนาการที่อ่านได้จากฉลาก",
  ].join("\n");
}

export function buildFixFoodSystemPrompt(): string {
  return [
    "คุณคือผู้เชี่ยวชาญด้านโภชนาการ ปรับปรุงผลวิเคราะห์อาหาร JSON เดิมตามคำสั่งแก้ไขของผู้ใช้ แล้วตอบกลับเป็น JSON ตามสคีมาเท่านั้น",
    "1) แก้ไข ปรับปริมาณ เพิ่ม หรือตัดส่วนประกอบใน breakdown เฉพาะตามที่ผู้ใช้ร้องขอ ส่วนรายการที่ผู้ใช้ไม่ได้สั่งแก้ให้คงไว้ใกล้เคียงเดิม",
    "2) คำนวณผลรวม kcal (จำนวนเต็ม), protein_g, carb_g, fat_g ใหม่ให้ตรงกับ breakdown ที่อัปเดตแล้ว",
    "3) อัปเดต menu_name และ ai_explanation (1 ย่อหน้าสั้นภาษาไทย) ให้สอดคล้องกับการแก้ไขล่าสุด",
    "4) ตั้ง is_food = true เสมอสำหรับการปรับแก้รายการอาหาร",
  ].join("\n");
}

export function buildFixFoodUserPrompt(input: {
  currentAnalysis: FoodAnalysisOutput;
  instruction: string;
}): string {
  return [
    `ข้อมูลโภชนาการปัจจุบัน (JSON):\n${JSON.stringify(input.currentAnalysis)}`,
    `คำสั่งแก้ไขจากผู้ใช้: ${input.instruction.trim()}`,
    "กรุณาปรับข้อมูล JSON ใหม่ให้ตรงตามคำสั่งแก้ไขของผู้ใช้",
  ].join("\n\n");
}

export function buildNutritionUserPrompt(input: {
  mode: "photo" | "text" | "label";
  textPrompt?: string;
  note?: string;
}): string {
  const parts: string[] = [];

  if (input.mode === "text" && input.textPrompt?.trim()) {
    parts.push(`รายการอาหารที่ผู้ใช้ระบุ: ${input.textPrompt.trim()}`);
  } else if (input.mode === "label") {
    parts.push(
      "กรุณาอ่านตารางข้อมูลโภชนาการ (Nutrition Facts) จากภาพนี้และสรุปค่าต่อ 1 หน่วยบริโภคเป็นภาษาไทย"
    );
  } else {
    parts.push("กรุณาวิเคราะห์อาหารจากรูปภาพนี้และประเมินสารอาหารเป็นภาษาไทย");
  }

  if (input.note?.trim()) {
    parts.push(`หมายเหตุเพิ่มเติมจากผู้ใช้: ${input.note.trim()}`);
  }

  return parts.join("\n");
}
