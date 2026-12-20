import type { FoodAnalysisOutput } from "@/lib/gemini-schema";

export interface BarcodeLookupResult {
  barcode: string;
  productName: string;
  brand: string | null;
  servingLabel: string;
  baseUnit: "serving" | "100g";
  imageUrl: string | null;
  analysis: FoodAnalysisOutput;
}

const BARCODE_REGEX = /^\d{8,14}$/;

export function isValidBarcode(code: string): boolean {
  return BARCODE_REGEX.test(code.trim());
}

function toFiniteNonNeg(val: unknown): number | null {
  const num = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function parseOpenFoodFactsProduct(
  barcode: string,
  raw: unknown
): BarcodeLookupResult | null {
  if (!raw || typeof raw !== "object") return null;
  const root = raw as {
    status?: number;
    product?: Record<string, unknown>;
  };

  if (root.status !== 1 || !root.product) {
    return null;
  }

  const p = root.product;
  const rawName =
    (typeof p.product_name_th === "string" && p.product_name_th.trim()) ||
    (typeof p.product_name === "string" && p.product_name.trim()) ||
    (typeof p.generic_name === "string" && p.generic_name.trim()) ||
    "";
  const brand =
    typeof p.brands === "string" && p.brands.trim()
      ? p.brands.split(",")[0].trim()
      : null;

  const productName = rawName || (brand ? `${brand} (${barcode})` : `สินค้า ${barcode}`);
  const nutriments =
    p.nutriments && typeof p.nutriments === "object"
      ? (p.nutriments as Record<string, unknown>)
      : {};

  const servingKcalDirect = toFiniteNonNeg(nutriments["energy-kcal_serving"]);
  const servingKj = toFiniteNonNeg(nutriments["energy-kj_serving"]);
  const servingKcal =
    servingKcalDirect ??
    (servingKj !== null ? Math.round(servingKj / 4.184) : null);

  const per100KcalDirect = toFiniteNonNeg(nutriments["energy-kcal_100g"]);
  const per100Kj = toFiniteNonNeg(nutriments["energy-kj_100g"]);
  const per100Kcal =
    per100KcalDirect ??
    (per100Kj !== null ? Math.round(per100Kj / 4.184) : null);

  const useServing = servingKcal !== null;
  const kcalRaw = useServing ? servingKcal : per100Kcal;

  if (kcalRaw === null) {
    return null;
  }

  const suffix = useServing ? "_serving" : "_100g";
  const protein = round1(toFiniteNonNeg(nutriments[`proteins${suffix}`]) ?? 0);
  const carb = round1(
    toFiniteNonNeg(nutriments[`carbohydrates${suffix}`]) ?? 0
  );
  const fat = round1(toFiniteNonNeg(nutriments[`fat${suffix}`]) ?? 0);
  const kcal = Math.round(kcalRaw);

  const servingSizeRaw =
    typeof p.serving_size === "string" && p.serving_size.trim()
      ? p.serving_size.trim()
      : null;
  const servingLabel = useServing
    ? servingSizeRaw || "1 หน่วยบริโภค"
    : "ต่อ 100 กรัม/มล.";

  const imageUrl =
    typeof p.image_front_small_url === "string" &&
    p.image_front_small_url.startsWith("http")
      ? p.image_front_small_url
      : null;

  const menuName =
    brand && !productName.toLowerCase().includes(brand.toLowerCase())
      ? `${productName} (${brand})`
      : productName;

  return {
    barcode,
    productName,
    brand,
    servingLabel,
    baseUnit: useServing ? "serving" : "100g",
    imageUrl,
    analysis: {
      is_food: true,
      menu_name: menuName.slice(0, 120),
      meal_type: "Normal",
      kcal,
      protein_g: protein,
      carb_g: carb,
      fat_g: fat,
      breakdown: [
        {
          item: menuName.slice(0, 100),
          portion: servingLabel,
          kcal,
          protein_g: protein,
          carb_g: carb,
          fat_g: fat,
        },
      ],
      ai_explanation: `ดึงข้อมูลจากฐานข้อมูล OpenFoodFacts (บาร์โค้ด ${barcode}) โดยแสดงค่าสารอาหาร${useServing ? `ต่อ 1 หน่วยบริโภค (${servingLabel})` : "ต่อ 100 กรัม/มล."} คุณสามารถปรับตัวคูณหรือแก้ไขปริมาณได้ตามที่กินจริง`,
      note: `บาร์โค้ด ${barcode}`,
    },
  };
}

export async function lookupBarcodeOpenFoodFacts(
  barcode: string,
  fetchImpl: typeof fetch = fetch
): Promise<BarcodeLookupResult | null> {
  const clean = barcode.trim();
  if (!isValidBarcode(clean)) {
    throw new Error("Invalid barcode format");
  }

  const fields = [
    "code",
    "product_name",
    "product_name_th",
    "generic_name",
    "brands",
    "serving_size",
    "serving_quantity",
    "serving_quantity_unit",
    "quantity",
    "nutriments",
    "image_front_small_url",
  ].join(",");

  const url = `https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=${fields}`;
  const res = await fetchImpl(url, {
    headers: {
      "User-Agent": "MacroLens/1.0 (https://github.com/supakorn/macrolens)",
      Accept: "application/json",
    },
  });

  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`OpenFoodFacts API ${res.status}`);
  }

  const data: unknown = await res.json();
  return parseOpenFoodFactsProduct(clean, data);
}
