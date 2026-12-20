import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import {
  isValidBarcode,
  lookupBarcodeOpenFoodFacts,
} from "@/lib/openfoodfacts";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const auth = await requireApiUser();
  if ("errorResponse" in auth) return auth.errorResponse;

  const { code } = await context.params;
  const cleanCode = decodeURIComponent(code).trim();

  if (!isValidBarcode(cleanCode)) {
    return NextResponse.json(
      { ok: false, code: "INVALID_BARCODE" },
      { status: 400 }
    );
  }

  try {
    const product = await lookupBarcodeOpenFoodFacts(cleanCode);
    if (!product) {
      return NextResponse.json(
        { ok: false, code: "PRODUCT_NOT_FOUND", barcode: cleanCode },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      ...product,
    });
  } catch (err) {
    console.error("[barcode] Lookup failed:", err);
    return NextResponse.json(
      { ok: false, code: "LOOKUP_FAILED" },
      { status: 502 }
    );
  }
}
