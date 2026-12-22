import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/api-auth";
import type { UserProfile } from "@/types/database";

const UpdateProfileSchema = z.object({
  target_kcal: z.number().int().min(500).max(15000).optional(),
  target_protein_g: z.number().int().min(0).max(1000).optional(),
  target_carb_g: z.number().int().min(0).max(2000).optional(),
  target_fat_g: z.number().int().min(0).max(1000).optional(),
  buffet_default_kcal: z.number().int().min(0).max(15000).optional(),
  buffet_default_protein: z.number().int().min(0).max(1000).optional(),
  buffet_default_carb: z.number().int().min(0).max(2000).optional(),
  buffet_default_fat: z.number().int().min(0).max(1000).optional(),
  theme: z.enum(["system", "light", "dark"]).optional(),
});

export async function GET() {
  const auth = await requireApiUser();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle<UserProfile>();

  if (error) {
    console.error("[profile] GET failed:", error);
    return NextResponse.json(
      { ok: false, code: "DB_ERROR" },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, profile: data });
}

export async function PATCH(request: Request) {
  const auth = await requireApiUser();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { supabase, user } = auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const parsed = UpdateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: "VALIDATION_ERROR", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { data: profile, error } = await supabase
    .from("user_profiles")
    .update(parsed.data)
    .eq("user_id", user.id)
    .select("*")
    .single<UserProfile>();

  if (error || !profile) {
    console.error("[profile] PATCH failed:", error);
    return NextResponse.json(
      { ok: false, code: "DB_ERROR" },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, profile });
}
