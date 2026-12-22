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
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-between px-5 py-10 lg:grid lg:max-w-5xl lg:grid-cols-[1.15fr_420px] lg:items-center lg:gap-14 lg:px-8">
      <div className="lg:space-y-8">
        {/* Brand Hero */}
        <section className="flex flex-col items-center pt-6 text-center lg:items-start lg:pt-0 lg:text-left">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-border-subtle bg-surface lg:h-[60px] lg:w-[60px]">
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
          <h1 className="tnum mt-3 text-3xl font-bold tracking-tight text-ink-primary lg:mt-4 lg:text-[42px]">
            MacroLens
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary lg:max-w-lg lg:text-base">
            ติดตามโภชนาการจากรูปถ่ายด้วย AI
            <br className="lg:hidden" />
            {" "}และแนวโน้มสัดส่วนร่างกายรายสัปดาห์
          </p>
        </section>

        {/* Hairline Spec List */}
        <section className="my-8 divide-y divide-border-subtle border-y border-border-subtle lg:my-0">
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
      </div>

      {/* Actions */}
      <section className="pb-2 lg:rounded-2xl lg:border lg:border-border-subtle lg:bg-surface lg:p-8">
        <div className="mb-5 hidden space-y-1.5 lg:block">
          <h2 className="text-xl font-bold text-ink-primary">เข้าสู่ระบบ</h2>
          <p className="text-xs leading-relaxed text-ink-secondary">
            เชื่อมต่อบัญชี Google เพื่อซิงก์ข้อมูลระหว่างมือถือและคอมพิวเตอร์
          </p>
        </div>
        <LoginCard configured={configured} errorMessage={errorMessage} />
      </section>
    </main>
  );
}
