import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export async function requireApiUser() {
  if (!isSupabaseConfigured()) {
    return {
      errorResponse: NextResponse.json(
        { ok: false, code: "SERVER_NOT_CONFIGURED" },
        { status: 503 }
      ),
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { ok: false, code: "UNAUTHORIZED" },
        { status: 401 }
      ),
    };
  }

  return { supabase, user };
}
