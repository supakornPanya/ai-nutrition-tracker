import { NextResponse } from "next/server";
import { getAdminEmail, isSupabaseConfigured } from "@/lib/env";
import { sanitizeRedirectPath } from "@/lib/security";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next");
  const safeNext = sanitizeRedirectPath(next, origin);

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/login?setup=missing-env`);
  }

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=missing_code`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(`${origin}/login?error=oauth_failed`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const adminClient = createAdminClient();
    const adminEmail = getAdminEmail();
    const userEmail = user.email?.trim().toLowerCase() ?? "";
    const targetRole =
      adminEmail && userEmail === adminEmail ? "admin" : "user";

    if (adminClient) {
      const { error: syncError } = await adminClient
        .from("user_profiles")
        .upsert(
          {
            user_id: user.id,
            email: user.email ?? "",
            role: targetRole,
          },
          { onConflict: "user_id" }
        );

      if (syncError) {
        console.error("Failed to sync user profile role:", syncError.message);
      }
    } else {
      console.warn(
        "SUPABASE_SERVICE_ROLE_KEY is not set; skipping server-side role sync."
      );
    }
  }

  return NextResponse.redirect(`${origin}${safeNext}`);
}
