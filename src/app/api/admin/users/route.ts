import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/admin-auth";
import { getAdminUsersData } from "@/lib/admin-data";
import { checkRateLimit } from "@/lib/security";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if ("errorResponse" in auth) return auth.errorResponse;
  const { adminClient, user } = auth;

  const limit = checkRateLimit(`admin:${user.id}:users`, 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, code: "RATE_LIMITED", retryAfterSec: limit.retryAfterSec },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  const rawRole = searchParams.get("role");
  const role: "all" | "admin" | "user" =
    rawRole === "admin" || rawRole === "user" ? rawRole : "all";
  const page = Number.parseInt(searchParams.get("page") ?? "1", 10) || 1;
  const pageLimit =
    Number.parseInt(searchParams.get("limit") ?? "20", 10) || 20;

  try {
    const data = await getAdminUsersData(adminClient, {
      q,
      role,
      page,
      limit: pageLimit,
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    console.error("[admin/users] GET failed:", err);
    return NextResponse.json(
      { ok: false, code: "DB_ERROR" },
      { status: 500 }
    );
  }
}
