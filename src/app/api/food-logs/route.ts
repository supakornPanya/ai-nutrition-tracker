import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/api-auth";
import {
  getBangkokDayRangeUtc,
  getMondayWeekStartBkk,
  getWeekDateKeys,
  toBangkokDateKey,
} from "@/lib/date-bkk";
import {
  createFoodImageSignedUrlMap,
  uploadFoodImage,
} from "@/lib/food-storage";
import { FoodBreakdownItemSchema } from "@/lib/gemini-schema";
import { isOwnedStoragePath } from "@/lib/security";
import { createAdminClient } from "@/lib/supabase/admin";
import type { FoodLog } from "@/types/database";

const CreateFoodLogSchema = z.object({
  source: z.enum([
    "photo_ai",
    "text_ai",
    "manual",
    "quick_add",
    "barcode",
    "label_ai",
  ]),
  menu_name: z.string().trim().min(1).max(200),
  meal_type: z.enum(["Normal", "Buffet"]).default("Normal"),
  kcal: z.number().int().min(0).max(20000),
  protein_g: z.number().min(0).max(1000),
  carb_g: z.number().min(0).max(2000),
  fat_g: z.number().min(0).max(1000),
  breakdown: z.array(FoodBreakdownItemSchema).nullable().optional(),
  note: z.string().max(300).nullable().optional(),
  eaten_at: z.string().datetime({ offset: true }).optional(),
  eaten_at_source: z
    .enum(["image_exif", "upload_now", "manual"])
    .default("upload_now"),
  ai_explanation: z.string().max(1500).nullable().optional(),
  image_hash: z.string().max(128).nullable().optional(),
  image_path: z.string().max(300).nullable().optional(),
  is_favorite: z.boolean().optional(),
  imageBase64: z.string().max(750_000).optional(),
  imageExt: z.enum(["webp", "jpg"]).optional(),
});

export interface FoodLogWithSignedUrl extends FoodLog {
  signed_image_url: string | null;
}

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { supabase, user } = auth;

  const { searchParams } = new URL(request.url);
  const dateParam = searchParams.get("date");
  const dateKey =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
      ? dateParam
      : toBangkokDateKey(new Date());

  const { startIso, endIso } = getBangkokDayRangeUtc(dateKey);
  const weekStart = getMondayWeekStartBkk(dateKey);
  const weekKeys = getWeekDateKeys(weekStart);
  const weekRangeStart = getBangkokDayRangeUtc(weekKeys[0]).startIso;
  const weekRangeEnd = getBangkokDayRangeUtc(weekKeys[6]).endIso;

  const [dayRes, weekRes, favRes, recentRes] = await Promise.all([
    supabase
      .from("food_logs")
      .select("*")
      .eq("user_id", user.id)
      .gte("eaten_at", startIso)
      .lte("eaten_at", endIso)
      .order("eaten_at", { ascending: true }),
    supabase
      .from("food_logs")
      .select("eaten_at")
      .eq("user_id", user.id)
      .gte("eaten_at", weekRangeStart)
      .lte("eaten_at", weekRangeEnd),
    supabase
      .from("food_logs")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_favorite", true)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("food_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  if (dayRes.error) {
    console.error("[food-logs] GET failed:", dayRes.error);
    return NextResponse.json(
      { ok: false, code: "DB_ERROR" },
      { status: 500 }
    );
  }

  const dayLogs = (dayRes.data ?? []) as FoodLog[];
  const paths = dayLogs
    .map((l) => l.image_path)
    .filter((p): p is string => typeof p === "string" && p.length > 0);

  const adminClient = createAdminClient();
  const signedUrlMap = await createFoodImageSignedUrlMap(
    supabase,
    adminClient,
    user.id,
    paths
  );

  const logs: FoodLogWithSignedUrl[] = dayLogs.map((l) => ({
    ...l,
    signed_image_url: l.image_path
      ? signedUrlMap.get(l.image_path) ?? null
      : null,
  }));

  const loggedDateKeys = Array.from(
    new Set(
      (weekRes.data ?? []).map((row: { eaten_at: string }) =>
        toBangkokDateKey(row.eaten_at)
      )
    )
  );

  // Deduplicate recent items by menu_name for Quick Add
  const seenMenus = new Set<string>();
  const recent: FoodLog[] = [];
  for (const row of (recentRes.data ?? []) as FoodLog[]) {
    const key = row.menu_name.trim().toLowerCase();
    if (!seenMenus.has(key)) {
      seenMenus.add(key);
      recent.push(row);
      if (recent.length >= 15) break;
    }
  }

  return NextResponse.json({
    ok: true,
    dateKey,
    logs,
    loggedDateKeys,
    favorites: (favRes.data ?? []) as FoodLog[],
    recent,
  });
}

export async function POST(request: Request) {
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

  const parsed = CreateFoodLogSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: "VALIDATION_ERROR", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const eatenAtIso = input.eaten_at ?? new Date().toISOString();
  const adminClient = createAdminClient();
  let imagePath: string | null = null;
  let uploadedNewImagePath: string | null = null;

  if (input.image_path) {
    if (!isOwnedStoragePath(input.image_path, user.id)) {
      return NextResponse.json(
        { ok: false, code: "INVALID_IMAGE_PATH" },
        { status: 400 }
      );
    }
    imagePath = input.image_path;
  }

  if (input.imageBase64 && input.imageExt) {
    try {
      const uploaded = await uploadFoodImage(supabase, adminClient, {
        userId: user.id,
        eatenAtIso,
        base64: input.imageBase64,
        ext: input.imageExt,
      });
      imagePath = uploaded.path;
      uploadedNewImagePath = uploaded.path;
    } catch (err) {
      console.error("[food-logs] Image upload failed:", err);
      return NextResponse.json(
        { ok: false, code: "UPLOAD_FAILED" },
        { status: 500 }
      );
    }
  }

  const fullRow = {
    user_id: user.id,
    eaten_at: eatenAtIso,
    source: input.source,
    image_hash: input.image_hash ?? null,
    image_path: imagePath,
    meal_type: input.meal_type,
    menu_name: input.menu_name,
    kcal: input.kcal,
    protein_g: input.protein_g,
    carb_g: input.carb_g,
    fat_g: input.fat_g,
    breakdown: input.breakdown ?? null,
    is_favorite: input.is_favorite ?? false,
    eaten_at_source: input.eaten_at_source,
    ai_explanation: input.ai_explanation ?? null,
    note: input.note ?? null,
  };

  let { data: created, error: insertError } = await supabase
    .from("food_logs")
    .insert(fullRow)
    .select("*")
    .single<FoodLog>();

  if (insertError) {
    console.error("[food-logs] Insert failed:", insertError);

    if (insertError.code === "23503" && adminClient) {
      await adminClient
        .from("user_profiles")
        .upsert(
          {
            user_id: user.id,
            email: user.email ?? "",
            role: "user",
          },
          { onConflict: "user_id", ignoreDuplicates: true }
        );

      const retryProfile = await supabase
        .from("food_logs")
        .insert(fullRow)
        .select("*")
        .single<FoodLog>();
      created = retryProfile.data;
      insertError = retryProfile.error;
    }

    if (
      insertError &&
      (insertError.code === "PGRST204" ||
        insertError.code === "42703" ||
        /eaten_at_source|ai_explanation/i.test(insertError.message))
    ) {
      console.warn(
        "[food-logs] Missing migration 002 columns in schema cache; retrying insert without eaten_at_source/ai_explanation"
      );
      const {
        eaten_at_source: _omitSource,
        ai_explanation: _omitExplanation,
        ...legacyRow
      } = fullRow;
      void _omitSource;
      void _omitExplanation;

      const retryLegacy = await supabase
        .from("food_logs")
        .insert(legacyRow)
        .select("*")
        .single<FoodLog>();
      created = retryLegacy.data;
      insertError = retryLegacy.error;
    }
  }

  if (insertError || !created) {
    if (insertError) {
      console.error("[food-logs] Final insert error:", insertError);
    }
    if (uploadedNewImagePath) {
      await (adminClient ?? supabase).storage
        .from("food-images")
        .remove([uploadedNewImagePath]);
    }
    return NextResponse.json(
      { ok: false, code: "DB_ERROR" },
      { status: 500 }
    );
  }

  const signedUrlMap = created.image_path
    ? await createFoodImageSignedUrlMap(supabase, adminClient, user.id, [
        created.image_path,
      ])
    : new Map<string, string>();
  const signedUrl = created.image_path
    ? signedUrlMap.get(created.image_path) ?? null
    : null;

  return NextResponse.json(
    {
      ok: true,
      log: { ...created, signed_image_url: signedUrl } satisfies FoodLogWithSignedUrl,
    },
    { status: 201 }
  );
}
