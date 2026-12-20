import { describe, expect, it } from "vitest";
import {
  isValidBarcode,
  parseOpenFoodFactsProduct,
} from "@/lib/openfoodfacts";

describe("openfoodfacts", () => {
  it("validates 8 to 14 digit barcodes", () => {
    expect(isValidBarcode("8850123456789")).toBe(true);
    expect(isValidBarcode("12345678")).toBe(true);
    expect(isValidBarcode("1234567")).toBe(false);
    expect(isValidBarcode("8850abc")).toBe(false);
  });

  it("parses serving nutriments when available and falls back to 100g with kJ conversion", () => {
    const servingRes = parseOpenFoodFactsProduct("8850123456789", {
      status: 1,
      product: {
        product_name_th: "นมโปรตีนสูง",
        brands: "Meiji",
        serving_size: "350 ml",
        nutriments: {
          "energy-kcal_serving": 210,
          proteins_serving: 28,
          carbohydrates_serving: 16,
          fat_serving: 3.5,
        },
      },
    });
    expect(servingRes).not.toBeNull();
    expect(servingRes?.baseUnit).toBe("serving");
    expect(servingRes?.analysis.kcal).toBe(210);
    expect(servingRes?.analysis.protein_g).toBe(28);
    expect(servingRes?.analysis.breakdown[0].portion).toBe("350 ml");

    const per100Res = parseOpenFoodFactsProduct("3017624010701", {
      status: 1,
      product: {
        product_name: "Hazelnut Spread",
        nutriments: {
          "energy-kj_100g": 2252,
          proteins_100g: 6.3,
          carbohydrates_100g: 57.5,
          fat_100g: 30.9,
        },
      },
    });
    expect(per100Res).not.toBeNull();
    expect(per100Res?.baseUnit).toBe("100g");
    expect(per100Res?.analysis.kcal).toBe(Math.round(2252 / 4.184));

    expect(parseOpenFoodFactsProduct("00000000", { status: 0 })).toBeNull();
  });
});
