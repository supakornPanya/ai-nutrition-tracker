import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/api-auth";
import {
  getBangkokDayRangeUtc,
  getMondayWeekStartBkk,
  getWeekDateKeys,
  toBangkokDateKey,
} from "@/lib/date-bkk";
import { buildStorageImagePath } from "@/lib/dedup";
import { FoodBreakdownItemSchema } from "@/lib/gemini-schema";
import type { FoodLog } from "@/types/database";

const CreateFoodLogSchema = z.object({
  source: z.enum(["photo_ai", "text_ai", "manual", "quick_add"]),
  menu_name: z.string().trim().min(1).max(200),
  meal_type: z.enum(["Normal", "Buffet"]).default("Normal"),
  kcal: z.number().int().min(0).max(20000),
  protein_g: z.number().min(0).max(1000),
  carb_g: z.number().min(0).max(2000),
  fat_g: z.number().min(0).max(1000),
  breakdown: z.array(FoodBreakdownItemSchema).nullable().optional(),
  note: z.string().max(300).nullable().optional(),
  eaten_at: z.string().datetime({ offset: true }).optional(),
  image_hash: z.string().max(128).nullable().optional(),
  image_path: z.string().max(300).nullable().optional(),
  is_favorite: z.boolean().optional(),
  imageBase64: z.string().optional(),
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
    return NextResponse.json(
      { ok: false, error: dayRes.error.message },
      { status: 500 }
    );
  }

  const dayLogs = (dayRes.data ?? []) as FoodLog[];
  const paths = Array.from(
    new Set(
      dayLogs
        .map((l) => l.image_path)
        .filter((p): p is string => typeof p === "string" && p.length > 0)
    )
  );

  const signedUrlMap = new Map<string, string>();
  if (paths.length > 0) {
    const { data: signed } = await supabase.storage
      .from("food-images")
      .createSignedUrls(paths, 3600);
    for (const item of signed ?? []) {
      if (item.path && item.signedUrl) {
        signedUrlMap.set(item.path, item.signedUrl);
      }
    }
  }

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
  let imagePath: string | null = input.image_path ?? null;

  if (input.imageBase64 && input.imageExt) {
    const storagePath = buildStorageImagePath(
      user.id,
      eatenAtIso,
      input.imageExt
    );
    const buffer = Buffer.from(input.imageBase64, "base64");
    const contentType =
      input.imageExt === "webp" ? "image/webp" : "image/jpeg";

    const { error: uploadError } = await supabase.storage
      .from("food-images")
      .upload(storagePath, buffer, {
        contentType,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { ok: false, error: `อัปโหลดรูปไม่สำเร็จ: ${uploadError.message}` },
        { status: 500 }
      );
    }
    imagePath = storagePath;
  }

  const { data: created, error: insertError } = await supabase
    .from("food_logs")
    .insert({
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
      note: input.note ?? null,
    })
    .select("*")
    .single<FoodLog>();

  if (insertError || !created) {
    return NextResponse.json(
      { ok: false, error: insertError?.message ?? "Failed to create food log" },
      { status: 500 }
    );
  }

  let signedUrl: string | null = null;
  if (created.image_path) {
    const { data: signed } = await supabase.storage
      .from("food-images")
      .createSignedUrl(created.image_path, 3600);
    signedUrl = signed?.signedUrl ?? null;
  }

  return NextResponse.json(
    {
      ok: true,
      log: { ...created, signed_image_url: signedUrl } satisfies FoodLogWithSignedUrl,
    },
    { status: 201 }
  );
}
