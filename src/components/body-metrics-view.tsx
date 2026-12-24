"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { formatThaiShortDate } from "@/lib/ui-format";
import { computeWeeklySummaries } from "@/lib/weekly-stats";
import type { BodyMetric } from "@/types/database";

interface BodyMetricsViewProps {
  todayKey: string;
  initialMetrics: BodyMetric[];
  isAdmin?: boolean;
}

export function BodyMetricsView({
  todayKey,
  initialMetrics,
  isAdmin = false,
}: BodyMetricsViewProps) {
  const [metrics, setMetrics] = useState<BodyMetric[]>(initialMetrics);
  const [recordedDate, setRecordedDate] = useState(todayKey);
  const [weightKg, setWeightKg] = useState(
    initialMetrics[0]?.weight_kg ? String(initialMetrics[0].weight_kg) : ""
  );
  const [bodyFatPct, setBodyFatPct] = useState("");
  const [muscleMassKg, setMuscleMassKg] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const latest = metrics[0] ?? null;
  const previous = metrics[1] ?? null;
  const weightDelta =
    latest && previous
      ? Math.round((latest.weight_kg - previous.weight_kg) * 100) / 100
      : null;

  // 4-week weight trend SVG sparkline (oldest -> newest)
  const weeklySummaries = computeWeeklySummaries([], metrics);
  const weightTrend = weeklySummaries
    .slice(0, 4)
    .reverse()
    .filter((s) => s.avgWeightKg !== null);

  let polylinePoints = "";
  if (weightTrend.length >= 2) {
    const minW = Math.min(...weightTrend.map((s) => s.avgWeightKg!));
    const maxW = Math.max(...weightTrend.map((s) => s.avgWeightKg!));
    const span = Math.max(0.2, maxW - minW);
    polylinePoints = weightTrend
      .map((s, idx) => {
        const x = (idx / (weightTrend.length - 1)) * 310 + 6;
        const y = 32 - ((s.avgWeightKg! - minW) / span) * 24;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const w = Number(weightKg);
    if (!Number.isFinite(w) || w <= 0 || saving) return;

    setSaving(true);
    setError(null);

    try {
      const res = await fetch("/api/body-metrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recorded_date: recordedDate,
          weight_kg: w,
          body_fat_pct: bodyFatPct.trim() ? Number(bodyFatPct) : null,
          muscle_mass_kg: muscleMassKg.trim() ? Number(muscleMassKg) : null,
          note: note.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error ?? "บันทึกข้อมูลไม่สำเร็จ");
        return;
      }

      const saved = data.metric as BodyMetric;
      setMetrics((prev) => {
        const filtered = prev.filter(
          (m) => m.recorded_date !== saved.recorded_date
        );
        return [saved, ...filtered].sort((a, b) =>
          b.recorded_date.localeCompare(a.recorded_date)
        );
      });
      setBodyFatPct("");
      setMuscleMassKg("");
      setNote("");
    } catch {
      setError("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/body-metrics/${id}`, { method: "DELETE" });
    if (res.ok) {
      setMetrics((prev) => prev.filter((m) => m.id !== id));
    }
  }

  return (
    <AppShell isAdmin={isAdmin}>
      {/* Header */}
      <header className="flex h-9 items-center justify-between">
        <h1 className="text-lg font-bold text-ink-primary lg:text-[22px]">
          สัดส่วนร่างกาย
        </h1>
        <span className="tnum text-xs font-semibold text-ink-secondary">
          {metrics.length} รายการ
        </span>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8">
        {/* Left Column: Summary + Trend + History Table */}
        <div className="min-w-0 space-y-4">
          {/* Latest Summary Card */}
          <section className="flex items-start justify-between rounded-[18px] border border-border-subtle bg-surface p-4 lg:p-5">
            <div className="space-y-1">
              <p className="text-[11px] text-ink-secondary">น้ำหนักล่าสุด</p>
              <p className="tnum text-2xl font-bold text-ink-primary lg:text-3xl">
                {latest ? `${latest.weight_kg} kg` : "—"}
              </p>
              {weightDelta !== null && (
                <p
                  className={`tnum text-[11px] font-semibold ${
                    weightDelta <= 0 ? "text-teal" : "text-amber"
                  }`}
                >
                  {weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg เทียบครั้งก่อน
                </p>
              )}
            </div>
            <div className="space-y-1 text-right">
              <p className="text-[11px] text-ink-secondary">
                Lean Mass (อัตโนมัติ)
              </p>
              <p className="tnum text-2xl font-bold text-ink-primary lg:text-3xl">
                {latest?.lean_mass_kg != null ? `${latest.lean_mass_kg} kg` : "—"}
              </p>
              <p className="tnum text-[11px] text-ink-muted">
                {latest?.body_fat_pct != null
                  ? `Fat ${latest.body_fat_pct}%`
                  : "Fat —"}
                {latest?.muscle_mass_kg != null
                  ? ` · กล้าม ${latest.muscle_mass_kg}`
                  : ""}
              </p>
            </div>
          </section>

          {/* 4-Week Weight Trend Sparkline (migrated from /weekly) */}
          <section className="space-y-2 rounded-2xl border border-border-subtle bg-surface p-4 lg:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13px] font-bold text-ink-primary lg:text-sm">
                แนวโน้มน้ำหนัก 4 สัปดาห์
              </h2>
              <span className="tnum text-xs font-semibold text-teal">
                {weightTrend.length >= 2
                  ? `${weightTrend[0].avgWeightKg} → ${weightTrend[weightTrend.length - 1].avgWeightKg} kg`
                  : weightTrend[0]?.avgWeightKg
                    ? `${weightTrend[0].avgWeightKg} kg`
                    : "—"}
              </span>
            </div>

            {polylinePoints ? (
              <svg
                viewBox="0 0 322 40"
                className="h-10 w-full overflow-visible lg:h-16"
                aria-label="กราฟแนวโน้มน้ำหนัก"
              >
                <polyline
                  fill="none"
                  stroke="var(--accent-teal)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={polylinePoints}
                />
              </svg>
            ) : (
              <p className="text-xs text-ink-muted">
                บันทึกน้ำหนักอย่างน้อย 2 สัปดาห์เพื่อแสดงกราฟแนวโน้ม
              </p>
            )}
          </section>

          {/* Borderless Hairline History Table */}
          <section className="pt-1">
            <h2 className="mb-1 text-[13px] font-bold text-ink-primary lg:text-sm">
              ประวัติการวัด (กรอกแค่น้ำหนักได้)
            </h2>

            <div className="grid grid-cols-[72px_1fr_56px_72px_28px] items-center border-b border-border-subtle py-2 text-[11px] font-medium text-ink-muted md:grid-cols-[88px_1fr_72px_88px_minmax(120px,1.2fr)_32px]">
              <span>วันที่</span>
              <span className="text-right">น้ำหนัก</span>
              <span className="text-right">% ไขมัน</span>
              <span className="text-right">Lean Mass</span>
              <span className="hidden pl-4 md:inline">หมายเหตุ</span>
              <span />
            </div>

            {metrics.length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-muted">
                ยังไม่มีประวัติการวัดสัดส่วน
              </p>
            ) : (
              <div className="divide-y divide-border-subtle">
                {metrics.map((m) => (
                  <div
                    key={m.id}
                    className="grid grid-cols-[72px_1fr_56px_72px_28px] items-center py-2.5 text-xs md:grid-cols-[88px_1fr_72px_88px_minmax(120px,1.2fr)_32px] md:py-3"
                  >
                    <span className="tnum text-ink-secondary">
                      {formatThaiShortDate(m.recorded_date)}
                    </span>
                    <span className="tnum text-right font-bold text-ink-primary">
                      {m.weight_kg} kg
                    </span>
                    <span className="tnum text-right text-ink-secondary">
                      {m.body_fat_pct != null ? `${m.body_fat_pct}%` : "—"}
                    </span>
                    <span className="tnum text-right font-semibold text-ink-primary">
                      {m.lean_mass_kg != null ? `${m.lean_mass_kg} kg` : "—"}
                    </span>
                    <span className="hidden truncate pl-4 text-ink-muted md:inline">
                      {m.note || "—"}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDelete(m.id)}
                      aria-label="ลบรายการ"
                      className="flex justify-end text-ink-muted hover:text-rose"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Sticky Column: Input Form */}
        <section className="rounded-2xl border border-border-subtle bg-surface p-4 lg:sticky lg:top-8 lg:p-5">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-bold text-ink-primary lg:text-sm">
                บันทึกค่าวัด
              </h2>
              <input
                type="date"
                value={recordedDate}
                onChange={(e) => setRecordedDate(e.target.value)}
                className="tnum rounded-lg border border-border-subtle bg-surface-elevated px-2 py-1 text-xs font-semibold text-ink-primary outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 lg:grid-cols-2">
              <label className="rounded-[10px] border border-border-accent bg-surface-elevated p-2.5">
                <span className="block text-[10px] font-semibold text-ink-primary">
                  น้ำหนัก (kg) *
                </span>
                <input
                  type="number"
                  step="0.1"
                  min={1}
                  required
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="71.4"
                  className="tnum mt-1 w-full bg-transparent text-[15px] font-bold text-ink-primary outline-none"
                />
              </label>
              <label className="rounded-[10px] border border-border-subtle bg-surface-elevated p-2.5">
                <span className="block text-[10px] text-ink-muted">
                  % ไขมัน (ไม่บังคับ)
                </span>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  value={bodyFatPct}
                  onChange={(e) => setBodyFatPct(e.target.value)}
                  placeholder="17.8"
                  className="tnum mt-1 w-full bg-transparent text-[15px] font-semibold text-ink-primary outline-none"
                />
              </label>
              <label className="col-span-1 rounded-[10px] border border-border-subtle bg-surface-elevated p-2.5 lg:col-span-2">
                <span className="block text-[10px] text-ink-muted">
                  กล้ามเนื้อ (kg · ไม่บังคับ)
                </span>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={muscleMassKg}
                  onChange={(e) => setMuscleMassKg(e.target.value)}
                  placeholder="33.2"
                  className="tnum mt-1 w-full bg-transparent text-[15px] font-semibold text-ink-primary outline-none"
                />
              </label>
            </div>

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="หมายเหตุ (เช่น หลังวันบุฟเฟ่ต์)"
              className="h-9 w-full rounded-[10px] border border-border-subtle bg-surface-elevated px-3 text-xs text-ink-primary placeholder:text-ink-muted outline-none"
            />

            {error && <p className="text-xs text-rose">{error}</p>}

            <button
              type="submit"
              disabled={saving}
              className="h-10 w-full rounded-xl bg-accent text-[13px] font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-45"
            >
              {saving ? "กำลังบันทึก..." : "บันทึกสัดส่วนวันนี้"}
            </button>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
