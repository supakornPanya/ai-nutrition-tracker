import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/api-auth";
import type { BodyMetric } from "@/types/database";

const UpsertBodyMetricSchema = z.object({
  recorded_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  weight_kg: z.number().positive().max(400),
  body_fat_pct: z.number().min(0).max(100).nullable().optional(),
  muscle_mass_kg: z.number().min(0).max(200).nullable().optional(),
  note: z.string().max(300).nullable().optional(),
});

export async function GET() {
  const auth = await requireApiUser();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { supabase, user } = auth;

  const { data, error } = await supabase
    .from("body_metrics")
    .select("*")
    .eq("user_id", user.id)
    .order("recorded_date", { ascending: false })
    .limit(60);

  if (error) {
    console.error("[body-metrics] GET failed:", error);
    return NextResponse.json(
      { ok: false, code: "DB_ERROR" },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, metrics: (data ?? []) as BodyMetric[] });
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

  const parsed = UpsertBodyMetricSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: "VALIDATION_ERROR", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const input = parsed.data;

  const { data: metric, error } = await supabase
    .from("body_metrics")
    .upsert(
      {
        user_id: user.id,
        recorded_date: input.recorded_date,
        weight_kg: input.weight_kg,
        body_fat_pct: input.body_fat_pct ?? null,
        muscle_mass_kg: input.muscle_mass_kg ?? null,
        note: input.note ?? null,
      },
      { onConflict: "user_id,recorded_date" }
    )
    .select("*")
    .single<BodyMetric>();

  if (error || !metric) {
    console.error("[body-metrics] POST failed:", error);
    return NextResponse.json(
      { ok: false, code: "DB_ERROR" },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, metric });
}
