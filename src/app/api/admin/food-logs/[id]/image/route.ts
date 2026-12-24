import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAdmin } from "@/lib/admin-auth";
import { checkRateLimit, isOwnedStoragePath } from "@/lib/security";

const UuidSchema = z.string().uuid();

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { adminClient, user } = auth;

  const rate = checkRateLimit(`admin:${user.id}:food-image`, 60, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, code: "RATE_LIMITED", retryAfterSec: rate.retryAfterSec },
      { status: 429 }
    );
  }

  const { id } = await context.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { ok: false, code: "INVALID_ID" },
      { status: 400 }
    );
  }

  const { data: log, error } = await adminClient
    .from("food_logs")
    .select("id, user_id, image_path")
    .eq("id", id)
    .maybeSingle<{ id: string; user_id: string; image_path: string | null }>();

  if (
    error ||
    !log?.image_path ||
    !isOwnedStoragePath(log.image_path, log.user_id)
  ) {
    return NextResponse.json(
      { ok: false, code: "NOT_FOUND" },
      { status: 404 }
    );
  }

  const { data: blob, error: dlError } = await adminClient.storage
    .from("food-images")
    .download(log.image_path);

  if (dlError || !blob) {
    return NextResponse.json(
      { ok: false, code: "IMAGE_UNAVAILABLE" },
      { status: 404 }
    );
  }

  const contentType = log.image_path.endsWith(".jpg")
    ? "image/jpeg"
    : "image/webp";
  const buffer = await blob.arrayBuffer();

  return new Response(buffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, max-age=300",
    },
  });
}
