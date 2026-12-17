import { redirect } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { UserProfile } from "@/types/database";

export default async function HomePage() {
  if (!isSupabaseConfigured()) {
    redirect("/login?setup=missing-env");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle<UserProfile>();

  const isAdmin = profile?.role === "admin";
  const scanCount = profile?.daily_scan_count ?? 0;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 pb-10 pt-6">
      <header className="flex items-center justify-between">
        <h1 className="tnum text-lg font-bold text-ink-primary">MacroLens</h1>
        <div className="flex items-center gap-2 text-xs font-semibold text-ink-secondary">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-teal"
          />
          <span className="tnum">
            {isAdmin ? "Admin (Unlimited)" : `AI ${scanCount}/3`}
          </span>
        </div>
      </header>

      <section className="rounded-2xl border border-border-subtle bg-surface p-5">
        <p className="text-xs font-medium text-ink-muted">บัญชีที่เข้าสู่ระบบ</p>
        <p className="mt-1 text-sm font-semibold text-ink-primary">
          {user.email}
        </p>
        <p className="mt-1 text-xs text-ink-secondary">
          สิทธิ์:{" "}
          <span className="font-semibold text-ink-primary">
            {isAdmin ? "Admin (ไม่จำกัด)" : "User (โควตา AI 3 ครั้ง/วัน)"}
          </span>
        </p>

        <div className="mt-4 border-t border-border-subtle pt-4">
          <p className="mb-2 text-xs font-semibold text-ink-secondary">
            เป้าหมายรายวันปัจจุบัน
          </p>
          <div className="grid grid-cols-4 gap-2 text-center">
            <div>
              <p className="text-[10px] text-ink-muted">Kcal</p>
              <p className="tnum text-sm font-bold text-ink-primary">
                {profile?.target_kcal ?? 2200}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-ink-muted">โปรตีน</p>
              <p className="tnum text-sm font-bold text-teal">
                {profile?.target_protein_g ?? 140}g
              </p>
            </div>
            <div>
              <p className="text-[10px] text-ink-muted">คาร์บ</p>
              <p className="tnum text-sm font-bold text-amber">
                {profile?.target_carb_g ?? 220}g
              </p>
            </div>
            <div>
              <p className="text-[10px] text-ink-muted">ไขมัน</p>
              <p className="tnum text-sm font-bold text-rose">
                {profile?.target_fat_g ?? 70}g
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-2">
        <p className="text-xs font-semibold text-ink-secondary">
          ธีมหน้าจอ (17 True Graphite Monochrome Tokens)
        </p>
        <ThemeToggle />
      </section>

      <form action="/auth/signout" method="post" className="mt-auto">
        <button
          type="submit"
          className="h-11 w-full rounded-xl border border-border-subtle bg-surface-elevated text-xs font-semibold text-ink-primary transition-colors hover:border-border-accent"
        >
          ออกจากระบบ
        </button>
      </form>
    </main>
  );
}
