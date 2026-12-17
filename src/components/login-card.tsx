"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface LoginCardProps {
  configured: boolean;
  errorMessage?: string | null;
}

export function LoginCard({ configured, errorMessage }: LoginCardProps) {
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(
    errorMessage ?? null
  );

  async function handleGoogleLogin() {
    if (!configured || loading) return;
    setLoading(true);
    setAuthError(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setAuthError(error.message);
        setLoading(false);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "ไม่สามารถเชื่อมต่อ Google Login ได้"
      );
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      {!configured && (
        <div className="rounded-xl border border-amber/40 bg-amber-soft px-4 py-3 text-xs leading-relaxed text-ink-primary">
          <p className="font-semibold text-amber">
            ยังไม่ได้ตั้งค่า Supabase ใน .env.local
          </p>
          <p className="mt-1 text-ink-secondary">
            คัดลอก <code className="tnum font-semibold">.env.example</code> เป็น{" "}
            <code className="tnum font-semibold">.env.local</code> แล้วทำตาม{" "}
            <code className="tnum font-semibold">SUPABASE_SETUP.md</code> เพื่อเปิดใช้
            Google Login
          </p>
        </div>
      )}

      {authError && (
        <div className="rounded-xl border border-rose/40 bg-rose-soft px-4 py-3 text-xs text-rose">
          {authError}
        </div>
      )}

      <button
        type="button"
        disabled={!configured || loading}
        onClick={handleGoogleLogin}
        className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0"
          fill="currentColor"
        >
          <path d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5a4.7 4.7 0 0 1-2 3.1v2.6h3.3c1.9-1.8 3-4.4 3-7.5z" />
          <path d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.6c-.9.6-2.1 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3v2.6A10 10 0 0 0 12 22z" />
          <path d="M6.4 13.9A6 6 0 0 1 6.1 12c0-.7.1-1.3.3-1.9V7.5H3A10 10 0 0 0 2 12c0 1.6.4 3.1 1 4.5l3.4-2.6z" />
          <path d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 12 2 10 10 0 0 0 3 7.5l3.4 2.6C7.2 7.8 9.4 6 12 6z" />
        </svg>
        <span>{loading ? "กำลังเชื่อมต่อไปยัง Google..." : "เข้าสู่ระบบด้วย Google"}</span>
      </button>

      <p className="text-center text-[11px] text-ink-muted">
        โควตา AI ฟรี 3 ครั้ง/วัน • กรอกมือ &amp; กินบ่อยไม่จำกัด
      </p>
    </div>
  );
}
