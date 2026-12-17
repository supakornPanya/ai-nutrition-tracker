import { LoginCard } from "@/components/login-card";
import { isSupabaseConfigured } from "@/lib/env";

const SPECS = [
  {
    num: "01",
    title: "AI Vision วิเคราะห์อาหารไทย",
    sub: "แยกส่วนประกอบ Breakdown + ตัวคูณ 0.5x / 1x / 1.5x",
  },
  {
    num: "02",
    title: "กันรูปซ้ำอัจฉริยะ 2 ระดับ",
    sub: "บล็อกไฟล์ซ้ำทันที และเตือนมื้อเดียวกันภายใน 2 นาที",
  },
  {
    num: "03",
    title: "Weekly Trend & Lean Mass",
    sub: "เฉลี่ยตามวันที่บันทึกจริง ลดความผันผวนรายวัน",
  },
] as const;

interface LoginPageProps {
  searchParams: Promise<{ error?: string; setup?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const configured = isSupabaseConfigured();

  const errorMessage =
    params.error === "oauth_failed"
      ? "การเข้าสู่ระบบด้วย Google ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง"
      : params.error === "missing_code"
        ? "ไม่พบรหัสยืนยันจาก Google OAuth"
        : null;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-between px-5 py-10">
      {/* Brand Hero */}
      <section className="flex flex-col items-center pt-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-border-subtle bg-surface">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-7 w-7 text-ink-primary"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="12" cy="12" r="8" />
            <circle cx="12" cy="12" r="3.2" />
          </svg>
        </div>
        <h1 className="tnum mt-3 text-3xl font-bold tracking-tight text-ink-primary">
          MacroLens
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          ติดตามโภชนาการจากรูปถ่ายด้วย AI
          <br />
          และแนวโน้มสัดส่วนร่างกายรายสัปดาห์
        </p>
      </section>

      {/* Hairline Spec List */}
      <section className="my-8 divide-y divide-border-subtle border-y border-border-subtle">
        {SPECS.map((s) => (
          <div key={s.num} className="flex items-start gap-3.5 py-4">
            <span className="tnum w-6 shrink-0 pt-0.5 text-xs font-bold text-ink-muted">
              {s.num}
            </span>
            <div className="space-y-0.5">
              <h2 className="text-sm font-semibold text-ink-primary">
                {s.title}
              </h2>
              <p className="text-xs leading-relaxed text-ink-secondary">
                {s.sub}
              </p>
            </div>
          </div>
        ))}
      </section>

      {/* Actions */}
      <section className="pb-2">
        <LoginCard configured={configured} errorMessage={errorMessage} />
      </section>
    </main>
  );
}
