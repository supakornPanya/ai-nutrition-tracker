import { NextResponse } from "next/server";
import type { FoodLogWithSignedUrl } from "@/app/api/food-logs/route";
import { requireApiUser } from "@/lib/api-auth";
import { getBangkokDayRangeUtc } from "@/lib/date-bkk";
import { createFoodImageSignedUrlMap } from "@/lib/food-storage";
import { createAdminClient } from "@/lib/supabase/admin";
import type { FoodLog, FoodSource } from "@/types/database";

const VALID_SOURCES = new Set<FoodSource>([
  "photo_ai",
  "text_ai",
  "manual",
  "quick_add",
  "barcode",
  "label_ai",
]);

function sanitizeSearchTerm(raw: string): string {
  return raw.replace(/[%_,()]/g, " ").trim().slice(0, 80);
}

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { supabase, user } = auth;

  const { searchParams } = new URL(request.url);
  const qRaw = searchParams.get("q") ?? "";
  const q = sanitizeSearchTerm(qRaw);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const sourcesParam = searchParams.get("sources");
  const source = searchParams.get("source");
  const mealType = searchParams.get("mealType");
  const favoriteOnly =
    searchParams.get("favoriteOnly") === "1" ||
    searchParams.get("favoriteOnly") === "true";

  const limitParam = Number.parseInt(searchParams.get("limit") ?? "30", 10);
  const offsetParam = Number.parseInt(searchParams.get("offset") ?? "0", 10);
  const limit = Number.isFinite(limitParam)
    ? Math.min(100, Math.max(1, limitParam))
    : 30;
  const offset = Number.isFinite(offsetParam) ? Math.max(0, offsetParam) : 0;

  let query = supabase
    .from("food_logs")
    .select("*", { count: "exact" })
    .eq("user_id", user.id)
    .order("eaten_at", { ascending: false })
    .limit(500);

  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) {
    query = query.gte("eaten_at", getBangkokDayRangeUtc(from).startIso);
  }
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
    query = query.lte("eaten_at", getBangkokDayRangeUtc(to).endIso);
  }
  if (sourcesParam) {
    const selectedSources = sourcesParam
      .split(",")
      .map((s) => s.trim())
      .filter((s): s is FoodSource => VALID_SOURCES.has(s as FoodSource));
    if (selectedSources.length > 0) {
      query = query.in("source", selectedSources);
    }
  } else if (source && VALID_SOURCES.has(source as FoodSource)) {
    query = query.eq("source", source);
  }
  if (mealType === "Normal" || mealType === "Buffet") {
    query = query.eq("meal_type", mealType);
  }
  if (favoriteOnly) {
    query = query.eq("is_favorite", true);
  }
  if (q) {
    query = query.or(
      `menu_name.ilike.%${q}%,note.ilike.%${q}%,ai_explanation.ilike.%${q}%`
    );
  }

  const { data, error, count } = await query;
  if (error) {
    console.error("[food-logs/search] Query failed:", error);
    return NextResponse.json(
      { ok: false, code: "DB_ERROR" },
      { status: 500 }
    );
  }

  const allRows = (data ?? []) as FoodLog[];
  const summary = allRows.reduce(
    (acc, row) => ({
      kcal: acc.kcal + row.kcal,
      protein_g: Math.round((acc.protein_g + Number(row.protein_g)) * 10) / 10,
      carb_g: Math.round((acc.carb_g + Number(row.carb_g)) * 10) / 10,
      fat_g: Math.round((acc.fat_g + Number(row.fat_g)) * 10) / 10,
    }),
    { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0 }
  );

  const pageRows = allRows.slice(offset, offset + limit);
  const paths = pageRows
    .map((l) => l.image_path)
    .filter((p): p is string => typeof p === "string" && p.length > 0);

  const adminClient = createAdminClient();
  const signedUrlMap = await createFoodImageSignedUrlMap(
    supabase,
    adminClient,
    user.id,
    paths
  );

  const logs: FoodLogWithSignedUrl[] = pageRows.map((l) => ({
    ...l,
    signed_image_url: l.image_path
      ? signedUrlMap.get(l.image_path) ?? null
      : null,
  }));

  const totalCount = count ?? allRows.length;
  return NextResponse.json({
    ok: true,
    logs,
    totalCount,
    hasMore: offset + pageRows.length < allRows.length,
    summary,
  });
}
