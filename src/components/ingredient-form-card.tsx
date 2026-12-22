"use client";

import { Check } from "lucide-react";

export interface IngredientFormValues {
  item: string;
  portion: string;
  kcal: string;
  protein_g: string;
  carb_g: string;
  fat_g: string;
}

export interface IngredientLiveSummary {
  nextKcal: number;
  deltaKcal: number;
  deltaProtein: number;
  deltaCarb: number;
  deltaFat: number;
}

interface IngredientFormCardProps {
  mode: "add" | "edit";
  originalName?: string;
  values: IngredientFormValues;
  onChange: (next: IngredientFormValues) => void;
  liveSummary: IngredientLiveSummary;
  onCancel: () => void;
  onSubmit: () => void;
}

function formatSigned(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return rounded > 0 ? `+${rounded}` : String(rounded);
}

export function IngredientFormCard({
  mode,
  originalName,
  values,
  onChange,
  liveSummary,
  onCancel,
  onSubmit,
}: IngredientFormCardProps) {
  const canSubmit = values.item.trim().length > 0;
  const macroDeltas: string[] = [];
  if (liveSummary.deltaProtein !== 0) {
    macroDeltas.push(`P ${formatSigned(liveSummary.deltaProtein)}g`);
  }
  if (liveSummary.deltaCarb !== 0) {
    macroDeltas.push(`C ${formatSigned(liveSummary.deltaCarb)}g`);
  }
  if (liveSummary.deltaFat !== 0) {
    macroDeltas.push(`F ${formatSigned(liveSummary.deltaFat)}g`);
  }

  return (
    <div className="mb-2.5 space-y-3 rounded-[14px] border border-border-accent bg-surface p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-xs font-bold text-ink-primary">
          {mode === "edit"
            ? `แก้ไขวัตถุดิบ: ${originalName || values.item || "รายการ"}`
            : "เพิ่มวัตถุดิบใหม่"}
        </p>
        <span className="shrink-0 text-[10px] font-medium text-ink-muted">
          Auto-Sum
        </span>
      </div>

      {/* Row 1: Name & Portion */}
      <div className="grid grid-cols-3 gap-2">
        <label className="col-span-2 block">
          <span className="mb-1 block text-[11px] font-semibold text-ink-secondary">
            ชื่อวัตถุดิบ *
          </span>
          <input
            type="text"
            autoComplete="off"
            value={values.item}
            onChange={(e) => onChange({ ...values, item: e.target.value })}
            placeholder="เช่น ไข่ไก่, ข้าวสวย"
            className="h-10 w-full rounded-[10px] border border-border-subtle bg-surface-elevated px-3 text-xs font-semibold text-ink-primary placeholder:text-ink-muted focus-visible:border-border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/35"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold text-ink-secondary">
            ปริมาณ
          </span>
          <input
            type="text"
            autoComplete="off"
            value={values.portion}
            onChange={(e) => onChange({ ...values, portion: e.target.value })}
            placeholder="1 ฟอง"
            className="h-10 w-full rounded-[10px] border border-border-subtle bg-surface-elevated px-2.5 text-xs text-ink-primary placeholder:text-ink-muted focus-visible:border-border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/35"
          />
        </label>
      </div>

      {/* Row 2: 2x2 Grid with Persistent Colored Labels & Units */}
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold text-ink-primary">
            แคลอรี่ *
          </span>
          <div className="flex h-10 items-center rounded-[10px] border border-border-subtle bg-surface-elevated px-3 focus-within:border-border-accent focus-within:ring-2 focus-within:ring-accent/35">
            <input
              type="number"
              min={0}
              value={values.kcal}
              onChange={(e) => onChange({ ...values, kcal: e.target.value })}
              placeholder="0"
              className="tnum w-full bg-transparent text-xs font-bold text-ink-primary focus:outline-none"
            />
            <span className="ml-1.5 shrink-0 text-[11px] text-ink-muted">
              kcal
            </span>
          </div>
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold text-teal">
            โปรตีน
          </span>
          <div className="flex h-10 items-center rounded-[10px] border border-border-subtle bg-surface-elevated px-3 focus-within:border-border-accent focus-within:ring-2 focus-within:ring-accent/35">
            <input
              type="number"
              step="0.5"
              min={0}
              value={values.protein_g}
              onChange={(e) =>
                onChange({ ...values, protein_g: e.target.value })
              }
              placeholder="0"
              className="tnum w-full bg-transparent text-xs font-semibold text-ink-primary focus:outline-none"
            />
            <span className="ml-1.5 shrink-0 text-[11px] text-ink-muted">g</span>
          </div>
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold text-amber">
            คาร์บ
          </span>
          <div className="flex h-10 items-center rounded-[10px] border border-border-subtle bg-surface-elevated px-3 focus-within:border-border-accent focus-within:ring-2 focus-within:ring-accent/35">
            <input
              type="number"
              step="0.5"
              min={0}
              value={values.carb_g}
              onChange={(e) => onChange({ ...values, carb_g: e.target.value })}
              placeholder="0"
              className="tnum w-full bg-transparent text-xs font-semibold text-ink-primary focus:outline-none"
            />
            <span className="ml-1.5 shrink-0 text-[11px] text-ink-muted">g</span>
          </div>
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold text-rose">
            ไขมัน
          </span>
          <div className="flex h-10 items-center rounded-[10px] border border-border-subtle bg-surface-elevated px-3 focus-within:border-border-accent focus-within:ring-2 focus-within:ring-accent/35">
            <input
              type="number"
              step="0.5"
              min={0}
              value={values.fat_g}
              onChange={(e) => onChange({ ...values, fat_g: e.target.value })}
              placeholder="0"
              className="tnum w-full bg-transparent text-xs font-semibold text-ink-primary focus:outline-none"
            />
            <span className="ml-1.5 shrink-0 text-[11px] text-ink-muted">g</span>
          </div>
        </label>
      </div>

      {/* Live Total Impact Preview */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-canvas px-3 py-2 text-[11px]">
        <span className="tnum font-semibold text-teal">
          ยอดรวมใหม่: {liveSummary.nextKcal.toLocaleString("en-US")} kcal (
          {formatSigned(liveSummary.deltaKcal)})
        </span>
        {macroDeltas.length > 0 && (
          <span className="tnum text-[10px] text-ink-secondary">
            {macroDeltas.join(" · ")}
          </span>
        )}
      </div>

      {/* Actions */}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-9 rounded-xl border border-border-subtle bg-surface-elevated px-3.5 text-xs font-semibold text-ink-secondary hover:text-ink-primary"
        >
          ยกเลิก
        </button>
        <button
          type="button"
          disabled={!canSubmit}
          onClick={onSubmit}
          className="flex h-9 items-center gap-1 rounded-xl bg-accent px-4 text-xs font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-45"
        >
          <Check aria-hidden="true" className="h-3.5 w-3.5" />
          <span>{mode === "edit" ? "บันทึกการแก้ไข" : "เพิ่มวัตถุดิบ"}</span>
        </button>
      </div>
    </div>
  );
}
