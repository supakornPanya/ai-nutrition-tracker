import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/api-auth";
import { shouldDeleteStorageObject } from "@/lib/dedup";
import { FoodBreakdownItemSchema } from "@/lib/gemini-schema";
import { isOwnedStoragePath } from "@/lib/security";
import type { FoodLog } from "@/types/database";

const UpdateFoodLogSchema = z.object({
  menu_name: z.string().trim().min(1).max(200).optional(),
  meal_type: z.enum(["Normal", "Buffet"]).optional(),
  kcal: z.number().int().min(0).max(20000).optional(),
  protein_g: z.number().min(0).max(1000).optional(),
  carb_g: z.number().min(0).max(2000).optional(),
  fat_g: z.number().min(0).max(1000).optional(),
  breakdown: z.array(FoodBreakdownItemSchema).nullable().optional(),
  eaten_at: z.string().datetime({ offset: true }).optional(),
  eaten_at_source: z.enum(["image_exif", "upload_now", "manual"]).optional(),
  is_favorite: z.boolean().optional(),
  note: z.string().max(300).nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { supabase, user } = auth;
  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const parsed = UpdateFoodLogSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: "VALIDATION_ERROR", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { data: updated, error } = await supabase
    .from("food_logs")
    .update(parsed.data)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .maybeSingle<FoodLog>();

  if (error) {
    console.error("[food-logs/id] PATCH failed:", error);
    return NextResponse.json(
      { ok: false, code: "DB_ERROR" },
      { status: 500 }
    );
  }

  if (!updated) {
    return NextResponse.json(
      { ok: false, code: "NOT_FOUND" },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true, log: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { supabase, user } = auth;
  const { id } = await context.params;

  const { data: existing, error: fetchError } = await supabase
    .from("food_logs")
    .select("id, image_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle<{ id: string; image_path: string | null }>();

  if (fetchError) {
    console.error("[food-logs/id] DELETE fetch failed:", fetchError);
    return NextResponse.json(
      { ok: false, code: "DB_ERROR" },
      { status: 500 }
    );
  }

  if (!existing) {
    return NextResponse.json(
      { ok: false, code: "NOT_FOUND" },
      { status: 404 }
    );
  }

  const { error: deleteError } = await supabase
    .from("food_logs")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (deleteError) {
    console.error("[food-logs/id] DELETE failed:", deleteError);
    return NextResponse.json(
      { ok: false, code: "DB_ERROR" },
      { status: 500 }
    );
  }

  if (existing.image_path && isOwnedStoragePath(existing.image_path, user.id)) {
    const { count } = await supabase
      .from("food_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("image_path", existing.image_path);

    if (shouldDeleteStorageObject(count ?? 0)) {
      await supabase.storage.from("food-images").remove([existing.image_path]);
    }
  }

  return NextResponse.json({ ok: true });
}
