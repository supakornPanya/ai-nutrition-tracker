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
    const isPrimaryAdmin = Boolean(adminEmail && userEmail === adminEmail);

    if (adminClient) {
      const { data: existingProfile, error: readError } = await adminClient
        .from("user_profiles")
        .select("user_id, role")
        .eq("user_id", user.id)
        .maybeSingle<{ user_id: string; role: string }>();

      if (readError) {
        console.error("Failed to read user profile role:", readError.message);
      } else if (!existingProfile) {
        const { error: insertError } = await adminClient
          .from("user_profiles")
          .insert({
            user_id: user.id,
            email: user.email ?? "",
            role: isPrimaryAdmin ? "admin" : "user",
          });

        if (insertError) {
          console.error(
            "Failed to create user profile:",
            insertError.message
          );
        }
      } else {
        const updatePayload: { email: string; role?: "admin" } = {
          email: user.email ?? "",
        };
        if (isPrimaryAdmin && existingProfile.role !== "admin") {
          updatePayload.role = "admin";
        }
        const { error: updateError } = await adminClient
          .from("user_profiles")
          .update(updatePayload)
          .eq("user_id", user.id);

        if (updateError) {
          console.error(
            "Failed to sync user profile:",
            updateError.message
          );
        }
      }
    } else {
      console.warn(
        "SUPABASE_SERVICE_ROLE_KEY is not set; skipping server-side role sync."
      );
    }
  }

  return NextResponse.redirect(`${origin}${safeNext}`);
}
