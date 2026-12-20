import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { getBangkokDayRangeUtc, toBangkokDateKey } from "@/lib/date-bkk";
import {
  buildBackupJson,
  buildBodyMetricsCsv,
  buildFoodLogsCsv,
} from "@/lib/export-data";
import type { BodyMetric, FoodLog } from "@/types/database";

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { supabase, user } = auth;

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") === "csv" ? "csv" : "json";
  const scopeRaw = searchParams.get("scope");
  const scope: "all" | "food" | "body" =
    scopeRaw === "food" || scopeRaw === "body" ? scopeRaw : "all";
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const validFrom = from && /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : null;
  const validTo = to && /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : null;

  let foodLogs: FoodLog[] = [];
  let bodyMetrics: BodyMetric[] = [];

  if (scope === "all" || scope === "food") {
    let foodQuery = supabase
      .from("food_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("eaten_at", { ascending: false });

    if (validFrom) {
      foodQuery = foodQuery.gte(
        "eaten_at",
        getBangkokDayRangeUtc(validFrom).startIso
      );
    }
    if (validTo) {
      foodQuery = foodQuery.lte(
        "eaten_at",
        getBangkokDayRangeUtc(validTo).endIso
      );
    }

    const { data, error } = await foodQuery;
    if (error) {
      console.error("[export] food_logs failed:", error);
      return NextResponse.json(
        { ok: false, code: "DB_ERROR" },
        { status: 500 }
      );
    }
    foodLogs = (data ?? []) as FoodLog[];
  }

  if (scope === "all" || scope === "body") {
    let bodyQuery = supabase
      .from("body_metrics")
      .select("*")
      .eq("user_id", user.id)
      .order("recorded_date", { ascending: false });

    if (validFrom) {
      bodyQuery = bodyQuery.gte("recorded_date", validFrom);
    }
    if (validTo) {
      bodyQuery = bodyQuery.lte("recorded_date", validTo);
    }

    const { data, error } = await bodyQuery;
    if (error) {
      console.error("[export] body_metrics failed:", error);
      return NextResponse.json(
        { ok: false, code: "DB_ERROR" },
        { status: 500 }
      );
    }
    bodyMetrics = (data ?? []) as BodyMetric[];
  }

  const todayKey = toBangkokDateKey(new Date());

  if (format === "csv") {
    const csvBody =
      scope === "body"
        ? buildBodyMetricsCsv(bodyMetrics)
        : buildFoodLogsCsv(foodLogs);
    const filename =
      scope === "body"
        ? `macrolens-body-metrics-${todayKey}.csv`
        : `macrolens-food-logs-${todayKey}.csv`;

    return new Response(csvBody, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  const jsonBody = buildBackupJson({
    exportedAt: new Date().toISOString(),
    scope,
    ...(scope === "all" || scope === "food" ? { foodLogs } : {}),
    ...(scope === "all" || scope === "body" ? { bodyMetrics } : {}),
  });
  const filename = `macrolens-backup-${scope}-${todayKey}.json`;

  return new Response(jsonBody, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
