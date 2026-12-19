"use client";

import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import type { FoodLogWithSignedUrl } from "@/app/api/food-logs/route";
import type { FoodAnalysisOutput } from "@/lib/gemini-schema";
import type { CompressedFoodImage } from "@/lib/image-pipeline";
import { scaleNutritionPreview } from "@/lib/nutrition";
import {
  bkkDatetimeLocalToIso,
  toBkkDatetimeLocalValue,
} from "@/lib/ui-format";
import type { FoodSource } from "@/types/database";

interface AIPreviewSheetProps {
  initialAnalysis: FoodAnalysisOutput;
  buffetPreset: FoodAnalysisOutput;
  eatenAtIso: string;
  fromExif: boolean;
  source: FoodSource;
  compressedImage?: CompressedFoodImage | null;
  note?: string;
  onSaved: (log: FoodLogWithSignedUrl) => void;
  onBack: () => void;
}

const MULTIPLIERS = [
  { value: 0.5, label: "0.5x" },
  { value: 1, label: "1x (เต็มจาน)" },
  { value: 1.5, label: "1.5x" },
] as const;

export function AIPreviewSheet({
  initialAnalysis,
  buffetPreset,
  eatenAtIso,
  fromExif,
  source,
  compressedImage,
  note,
  onSaved,
  onBack,
}: AIPreviewSheetProps) {
  const [multiplier, setMultiplier] = useState<number>(1);
  const [useBuffetPreset, setUseBuffetPreset] = useState<boolean>(
    initialAnalysis.meal_type === "Buffet"
  );
  const [draft, setDraft] = useState<FoodAnalysisOutput>(() =>
    initialAnalysis.meal_type === "Buffet" ? buffetPreset : initialAnalysis
  );
  const [eatenLocal, setEatenLocal] = useState<string>(() =>
    toBkkDatetimeLocalValue(eatenAtIso)
  );
  const [isFavorite, setIsFavorite] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleMultiplier(nextMult: number) {
    setMultiplier(nextMult);
    const base = useBuffetPreset ? buffetPreset : initialAnalysis;
    setDraft(scaleNutritionPreview(base, nextMult));
  }

  function handleToggleBuffetPreset(nextChecked: boolean) {
    setUseBuffetPreset(nextChecked);
    const base = nextChecked ? buffetPreset : initialAnalysis;
    setDraft(scaleNutritionPreview(base, multiplier));
  }

  async function handleConfirmSave() {
    if (saving) return;
    setSaving(true);
    setError(null);

    try {
      const res = await fetch("/api/food-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source,
          menu_name: draft.menu_name.trim() || "มื้ออาหาร",
          meal_type: useBuffetPreset ? "Buffet" : draft.meal_type,
          kcal: Math.max(0, Math.round(Number(draft.kcal) || 0)),
          protein_g: Math.max(0, Number(draft.protein_g) || 0),
          carb_g: Math.max(0, Number(draft.carb_g) || 0),
          fat_g: Math.max(0, Number(draft.fat_g) || 0),
          breakdown: draft.breakdown,
          note: note?.trim() || draft.note || null,
          eaten_at: bkkDatetimeLocalToIso(eatenLocal),
          image_hash: compressedImage?.imageHash ?? null,
          is_favorite: isFavorite,
          imageBase64: compressedImage?.base64,
          imageExt: compressedImage?.ext,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error ?? "บันทึกข้อมูลไม่สำเร็จ กรุณาลองใหม่");
        setSaving(false);
        return;
      }

      onSaved(data.log as FoodLogWithSignedUrl);
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-canvas">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 pb-8 pt-5">
        {/* Borderless Header */}
        <header className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 text-base font-bold text-ink-primary"
          >
            <ChevronLeft className="h-5 w-5" />
            <span>ตรวจสอบก่อนบันทึก</span>
          </button>
          <span className="tnum text-xs font-medium text-ink-muted">
            {eatenLocal.slice(11, 16)} {fromExif ? "· EXIF" : ""}
          </span>
        </header>

        {/* Hero Dish Card */}
        <section className="space-y-3 rounded-[18px] border border-border-subtle bg-surface p-4">
          <div className="flex items-baseline justify-between gap-3">
            <input
              type="text"
              value={draft.menu_name}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, menu_name: e.target.value }))
              }
              aria-label="ชื่อเมนู"
              className="w-full bg-transparent text-base font-bold text-ink-primary outline-none focus:underline"
            />
            <div className="flex shrink-0 items-baseline gap-1">
              <input
                type="number"
                min={0}
                value={draft.kcal}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    kcal: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                aria-label="แคลอรี่"
                className="tnum w-16 bg-transparent text-right text-xl font-bold text-ink-primary outline-none"
              />
              <span className="text-xs text-ink-muted">kcal</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs font-semibold">
            <label className="flex items-center gap-1 text-teal">
              <span>โปรตีน</span>
              <input
                type="number"
                step="0.5"
                min={0}
                value={draft.protein_g}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    protein_g: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="tnum w-12 rounded bg-surface-elevated px-1.5 py-0.5 text-right text-ink-primary outline-none"
              />
              <span className="text-ink-muted">g</span>
            </label>
            <label className="flex items-center gap-1 text-amber">
              <span>คาร์บ</span>
              <input
                type="number"
                step="0.5"
                min={0}
                value={draft.carb_g}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    carb_g: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="tnum w-12 rounded bg-surface-elevated px-1.5 py-0.5 text-right text-ink-primary outline-none"
              />
              <span className="text-ink-muted">g</span>
            </label>
            <label className="flex items-center gap-1 text-rose">
              <span>ไขมัน</span>
              <input
                type="number"
                step="0.5"
                min={0}
                value={draft.fat_g}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    fat_g: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="tnum w-12 rounded bg-surface-elevated px-1.5 py-0.5 text-right text-ink-primary outline-none"
              />
              <span className="text-ink-muted">g</span>
            </label>
          </div>

          {/* Multiplier Chips */}
          <div className="grid grid-cols-3 gap-1.5 pt-1">
            {MULTIPLIERS.map((m) => {
              const active = multiplier === m.value;
              return (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => handleMultiplier(m.value)}
                  className={`tnum h-9 rounded-[10px] text-xs transition-colors ${
                    active
                      ? "bg-accent font-bold text-on-accent"
                      : "bg-surface-elevated font-semibold text-ink-secondary hover:text-ink-primary"
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Breakdown List on Canvas (Hairline) */}
        {draft.breakdown.length > 0 && (
          <section className="pt-1">
            <div className="mb-1.5 flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink-primary">
                แยกส่วนประกอบ
              </h2>
              <span className="text-xs text-ink-muted">
                {draft.breakdown.length} รายการ
              </span>
            </div>
            <div className="divide-y divide-border-subtle border-y border-border-subtle">
              {draft.breakdown.map((b, i) => (
                <div
                  key={`${b.item}-${i}`}
                  className="flex items-center justify-between py-2.5"
                >
                  <div className="min-w-0 pr-3">
                    <p className="truncate text-[13px] font-semibold text-ink-primary">
                      {b.item}
                    </p>
                    <p className="tnum text-[11px] text-ink-muted">
                      {b.portion} · P{b.protein_g} · C{b.carb_g} · F{b.fat_g}
                    </p>
                  </div>
                  <span className="tnum shrink-0 text-[13px] font-bold text-ink-primary">
                    {b.kcal} kcal
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Time & Buffet Switch Strip */}
        <section className="space-y-3 rounded-[14px] border border-border-subtle bg-surface p-3.5">
          <div className="flex items-center justify-between gap-3">
            <label className="flex-1">
              <span className="block text-[10px] text-ink-muted">
                เวลาที่กิน (eaten_at)
              </span>
              <input
                type="datetime-local"
                value={eatenLocal}
                onChange={(e) => setEatenLocal(e.target.value)}
                className="tnum mt-0.5 w-full bg-transparent text-xs font-semibold text-ink-primary outline-none"
              />
            </label>
            <button
              type="button"
              onClick={() => handleToggleBuffetPreset(!useBuffetPreset)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                useBuffetPreset
                  ? "bg-amber-soft text-amber"
                  : "bg-surface-elevated text-ink-secondary"
              }`}
            >
              {useBuffetPreset ? "Buffet Preset ✓" : "สลับเป็น Buffet"}
            </button>
          </div>

          <label className="flex cursor-pointer items-center justify-between border-t border-border-subtle pt-2.5 text-xs">
            <span className="text-ink-secondary">
              ปักดาวเป็นเมนูกินบ่อย (Quick Add)
            </span>
            <input
              type="checkbox"
              checked={isFavorite}
              onChange={(e) => setIsFavorite(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
          </label>
        </section>

        {error && (
          <p className="rounded-xl border border-rose/40 bg-rose-soft px-3 py-2 text-xs text-rose">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={saving}
          onClick={handleConfirmSave}
          className="mt-auto h-12 w-full rounded-xl bg-accent text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {saving ? "กำลังบันทึก..." : "ยืนยันและบันทึกรายการ"}
        </button>
      </div>
    </div>
  );
}
