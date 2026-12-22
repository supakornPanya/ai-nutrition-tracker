import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { isOwnedStoragePath } from "@/lib/security";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { supabase, user } = auth;
  const { id } = await context.params;

  const { data: log, error } = await supabase
    .from("food_logs")
    .select("id, image_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle<{ id: string; image_path: string | null }>();

  if (error || !log?.image_path || !isOwnedStoragePath(log.image_path, user.id)) {
    return NextResponse.json(
      { ok: false, code: "NOT_FOUND" },
      { status: 404 }
    );
  }

  let { data: blob, error: dlError } = await supabase.storage
    .from("food-images")
    .download(log.image_path);

  if ((dlError || !blob) && createAdminClient) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const adminRes = await adminClient.storage
        .from("food-images")
        .download(log.image_path);
      blob = adminRes.data;
      dlError = adminRes.error;
    }
  }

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
