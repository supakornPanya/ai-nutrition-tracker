"use client";

import {
  Expand,
  Pencil,
  Plus,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { FoodLogWithSignedUrl } from "@/app/api/food-logs/route";
import {
  IngredientFormCard,
  type IngredientFormValues,
  type IngredientLiveSummary,
} from "@/components/ingredient-form-card";
import { getDateSourceMeta } from "@/lib/date-source-ui";
import { sumBreakdownNutrition } from "@/lib/nutrition";
import {
  bkkDatetimeLocalToIso,
  toBkkDatetimeLocalValue,
} from "@/lib/ui-format";
import type { FoodBreakdownItem, FoodLog } from "@/types/database";

interface FoodLogDetailModalProps {
  log: FoodLogWithSignedUrl;
  onClose: () => void;
  onUpdated: (updated: FoodLogWithSignedUrl) => void;
  onDeleted: (id: string) => void;
  onShare: (log: FoodLogWithSignedUrl) => void;
  onZoomImage: (url: string) => void;
}

export function FoodLogDetailModal({
  log,
  onClose,
  onUpdated,
  onDeleted,
  onShare,
  onZoomImage,
}: FoodLogDetailModalProps) {
  const initialLocal = toBkkDatetimeLocalValue(log.eaten_at);
  const [menuName, setMenuName] = useState(log.menu_name);
  const [kcal, setKcal] = useState(log.kcal);
  const [proteinG, setProteinG] = useState(log.protein_g);
  const [carbG, setCarbG] = useState(log.carb_g);
  const [fatG, setFatG] = useState(log.fat_g);
  const [eatenLocal, setEatenLocal] = useState(initialLocal);
  const [breakdown, setBreakdown] = useState<FoodBreakdownItem[]>(
    () => log.breakdown ?? []
  );
  const [rowStatuses, setRowStatuses] = useState<
    Array<"ai" | "edited" | "added">
  >(() => (log.breakdown ?? []).map(() => "ai"));
  const [lastChange, setLastChange] = useState<{
    message: string;
    prevKcal: number;
    prevP: number;
    prevC: number;
    prevF: number;
    prevBreakdown: FoodBreakdownItem[];
    prevStatuses: Array<"ai" | "edited" | "added">;
  } | null>(null);

  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editRowValues, setEditRowValues] =
    useState<IngredientFormValues | null>(null);
  const [addingIngredient, setAddingIngredient] = useState(false);
  const [newIngredient, setNewIngredient] = useState<IngredientFormValues>({
    item: "",
    portion: "1 ส่วน",
    kcal: "",
    protein_g: "",
    carb_g: "",
    fat_g: "",
  });
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function toBreakdownItem(vals: IngredientFormValues): FoodBreakdownItem {
    return {
      item: vals.item.trim() || "วัตถุดิบ",
      portion: vals.portion.trim() || "1 ส่วน",
      kcal: Math.max(0, Math.round(Number(vals.kcal) || 0)),
      protein_g: Math.max(0, Number(vals.protein_g) || 0),
      carb_g: Math.max(0, Number(vals.carb_g) || 0),
      fat_g: Math.max(0, Number(vals.fat_g) || 0),
    };
  }

  function computeLiveSummary(
    candidate: FoodBreakdownItem[]
  ): IngredientLiveSummary {
    const next = sumBreakdownNutrition(candidate);
    return {
      nextKcal: next.kcal,
      deltaKcal: next.kcal - kcal,
      deltaProtein: Math.round((next.protein_g - proteinG) * 10) / 10,
      deltaCarb: Math.round((next.carb_g - carbG) * 10) / 10,
      deltaFat: Math.round((next.fat_g - fatG) * 10) / 10,
    };
  }

  function applyBreakdown(
    nextBreakdown: FoodBreakdownItem[],
    nextStatuses: Array<"ai" | "edited" | "added">,
    label: string
  ) {
    const totals = sumBreakdownNutrition(nextBreakdown);
    const delta = totals.kcal - kcal;
    const signed = delta > 0 ? `+${delta}` : String(delta);
    setLastChange({
      message: `${label} • ยอดรวม ${signed} kcal`,
      prevKcal: kcal,
      prevP: proteinG,
      prevC: carbG,
      prevF: fatG,
      prevBreakdown: breakdown,
      prevStatuses: rowStatuses,
    });
    setBreakdown(nextBreakdown);
    setRowStatuses(nextStatuses);
    setKcal(totals.kcal);
    setProteinG(totals.protein_g);
    setCarbG(totals.carb_g);
    setFatG(totals.fat_g);
  }

  function handleUndo() {
    if (!lastChange) return;
    setBreakdown(lastChange.prevBreakdown);
    setRowStatuses(lastChange.prevStatuses);
    setKcal(lastChange.prevKcal);
    setProteinG(lastChange.prevP);
    setCarbG(lastChange.prevC);
    setFatG(lastChange.prevF);
    setLastChange(null);
    setEditingIndex(null);
    setEditRowValues(null);
  }

  function startEditRow(index: number) {
    const row = breakdown[index];
    if (!row) return;
    setAddingIngredient(false);
    setEditingIndex(index);
    setEditRowValues({
      item: row.item,
      portion: row.portion,
      kcal: String(row.kcal),
      protein_g: String(row.protein_g),
      carb_g: String(row.carb_g),
      fat_g: String(row.fat_g),
    });
  }

  function saveEditRow() {
    if (editingIndex === null || !editRowValues) return;
    const cleaned = toBreakdownItem(editRowValues);
    const next = breakdown.map((b, idx) =>
      idx === editingIndex ? cleaned : b
    );
    const nextStatuses = breakdown.map((_, idx) =>
      idx === editingIndex ? ("edited" as const) : (rowStatuses[idx] ?? "ai")
    );
    applyBreakdown(next, nextStatuses, `อัปเดต "${cleaned.item}" แล้ว`);
    setEditingIndex(null);
    setEditRowValues(null);
  }

  function deleteRow(index: number) {
    const removed = breakdown[index];
    applyBreakdown(
      breakdown.filter((_, idx) => idx !== index),
      rowStatuses.filter((_, idx) => idx !== index),
      `ลบ "${removed?.item ?? "วัตถุดิบ"}" แล้ว`
    );
    if (editingIndex === index) {
      setEditingIndex(null);
      setEditRowValues(null);
    }
  }

  function handleAddIngredient() {
    if (!newIngredient.item.trim()) return;
    const itemToAdd = toBreakdownItem(newIngredient);
    applyBreakdown(
      [...breakdown, itemToAdd],
      [...rowStatuses, "added"],
      `เพิ่ม "${itemToAdd.item}" แล้ว`
    );
    setNewIngredient({
      item: "",
      portion: "1 ส่วน",
      kcal: "",
      protein_g: "",
      carb_g: "",
      fat_g: "",
    });
    setAddingIngredient(false);
  }

  async function handleSave() {
    if (mutating) return;
    setMutating(true);
    setError(null);
    try {
      const timeChanged = eatenLocal !== initialLocal;
      const res = await fetch(`/api/food-logs/${log.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          menu_name: menuName.trim() || log.menu_name,
          kcal: Math.max(0, Math.round(kcal)),
          protein_g: Math.max(0, proteinG),
          carb_g: Math.max(0, carbG),
          fat_g: Math.max(0, fatG),
          breakdown,
          ...(timeChanged
            ? {
                eaten_at: bkkDatetimeLocalToIso(eatenLocal),
                eaten_at_source: "manual" as const,
              }
            : {}),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data?.log) {
        setError("บันทึกการแก้ไขไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        setMutating(false);
        return;
      }
      onUpdated({
        ...(data.log as FoodLog),
        signed_image_url: log.signed_image_url,
      });
    } catch {
      setError("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ");
      setMutating(false);
    }
  }

  async function handleDelete() {
    if (mutating) return;
    setMutating(true);
    try {
      const res = await fetch(`/api/food-logs/${log.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        onDeleted(log.id);
      } else {
        setError("ลบรายการไม่สำเร็จ");
        setMutating(false);
      }
    } catch {
      setError("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ");
      setMutating(false);
    }
  }

  const effectiveDateSource =
    eatenLocal !== initialLocal ? "manual" : log.eaten_at_source;
  const ds = getDateSourceMeta(effectiveDateSource);
  const hasImage = Boolean(log.signed_image_url);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="รายละเอียดมื้ออาหาร"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[2px] md:items-center md:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[24px] border-t border-border-subtle bg-surface md:max-h-[88dvh] md:rounded-2xl md:border ${
          hasImage ? "md:max-w-3xl" : "md:max-w-2xl"
        }`}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border-subtle/70 px-4 py-4 md:px-6">
          <h3 className="text-base font-bold text-ink-primary">
            รายละเอียดมื้ออาหาร
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onShare(log)}
              aria-label="แชร์เมนูนี้"
              className="flex items-center gap-1 rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1.5 text-[11px] font-semibold text-ink-primary hover:border-border-accent"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>แชร์</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง"
              className="rounded-lg p-1 text-ink-muted hover:text-ink-primary"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 md:px-6">
          <div
            className={
              hasImage
                ? "grid grid-cols-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-6"
                : "space-y-3"
            }
          >
            {hasImage && (
              <div className="space-y-3 lg:sticky lg:top-0">
                {/* Food Image */}
                <button
                  type="button"
                  onClick={() => onZoomImage(log.signed_image_url ?? "")}
                  className="relative block w-full shrink-0 overflow-hidden rounded-xl border border-border-subtle"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={log.signed_image_url ?? ""}
                    alt={log.menu_name}
                    className="block h-44 w-full object-cover lg:h-56"
                  />
                  <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">
                    <Expand className="h-3 w-3" />
                    <span>ขยาย</span>
                  </span>
                </button>

                {/* AI Explanation */}
                {log.ai_explanation && (
                  <div className="space-y-1 rounded-xl border border-border-subtle bg-surface-elevated p-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold text-ink-primary">
                      <Sparkles className="h-3.5 w-3.5 text-teal" />
                      <span>AI อธิบายสิ่งที่เห็น</span>
                    </p>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      {log.ai_explanation}
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="min-w-0 space-y-3">
              {!hasImage && log.ai_explanation && (
                <div className="space-y-1 rounded-xl border border-border-subtle bg-surface-elevated p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold text-ink-primary">
                    <Sparkles className="h-3.5 w-3.5 text-teal" />
                    <span>AI อธิบายสิ่งที่เห็น</span>
                  </p>
                  <p className="text-xs leading-relaxed text-ink-secondary">
                    {log.ai_explanation}
                  </p>
                </div>
              )}

              {/* Name & Totals */}
              <label className="block">
          <span className="mb-1 block text-[11px] font-semibold text-ink-secondary">
            ชื่อเมนู
          </span>
          <input
            type="text"
            autoComplete="off"
            value={menuName}
            onChange={(e) => setMenuName(e.target.value)}
            className="h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm font-semibold text-ink-primary focus-visible:border-border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/35"
          />
        </label>

        <div className="grid grid-cols-4 gap-2">
          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold text-ink-primary">
              kcal
            </span>
            <input
              type="number"
              min={0}
              value={kcal}
              onChange={(e) => setKcal(Number(e.target.value) || 0)}
              className="tnum h-9 w-full rounded-lg border border-border-subtle bg-surface-elevated px-2 text-xs font-bold text-ink-primary outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold text-teal">
              โปรตีน (g)
            </span>
            <input
              type="number"
              step="0.5"
              min={0}
              value={proteinG}
              onChange={(e) => setProteinG(Number(e.target.value) || 0)}
              className="tnum h-9 w-full rounded-lg border border-border-subtle bg-surface-elevated px-2 text-xs font-bold text-ink-primary outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold text-amber">
              คาร์บ (g)
            </span>
            <input
              type="number"
              step="0.5"
              min={0}
              value={carbG}
              onChange={(e) => setCarbG(Number(e.target.value) || 0)}
              className="tnum h-9 w-full rounded-lg border border-border-subtle bg-surface-elevated px-2 text-xs font-bold text-ink-primary outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold text-rose">
              ไขมัน (g)
            </span>
            <input
              type="number"
              step="0.5"
              min={0}
              value={fatG}
              onChange={(e) => setFatG(Number(e.target.value) || 0)}
              className="tnum h-9 w-full rounded-lg border border-border-subtle bg-surface-elevated px-2 text-xs font-bold text-ink-primary outline-none"
            />
          </label>
        </div>

        {/* Date & Source */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-ink-secondary">
              วัน-เวลาที่กิน
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${ds.badgeClass}`}
            >
              {ds.label}
            </span>
          </div>
          <input
            type="datetime-local"
            value={eatenLocal}
            onChange={(e) => setEatenLocal(e.target.value)}
            className="tnum h-9 w-full rounded-lg border border-border-subtle bg-surface-elevated px-2.5 text-xs font-semibold text-ink-primary outline-none"
          />
        </div>

        {/* Free-Form Editable Breakdown */}
        <section className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-bold text-ink-primary">
                วัตถุดิบ / ส่วนประกอบ (Auto-Sum)
              </h4>
              <p className="text-[10px] text-ink-muted">
                แก้ไขชื่อ แคลอรี่ หรือเพิ่มวัตถุดิบได้เหมือนตอนเพิ่มรายการ
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingIndex(null);
                setEditRowValues(null);
                setAddingIngredient((v) => !v);
              }}
              className="flex shrink-0 items-center gap-1 rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1.5 text-[11px] font-semibold text-ink-primary hover:border-border-accent"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>เพิ่มวัตถุดิบ</span>
            </button>
          </div>

          {lastChange && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center justify-between gap-2 rounded-xl border border-teal/40 bg-teal-soft/50 px-3 py-2 text-[11px]"
            >
              <span className="tnum font-semibold text-teal">
                {lastChange.message}
              </span>
              <button
                type="button"
                onClick={handleUndo}
                className="flex shrink-0 items-center gap-1 font-bold text-ink-primary hover:underline"
              >
                <RotateCcw className="h-3 w-3" />
                <span>ย้อนกลับ</span>
              </button>
            </div>
          )}

          {addingIngredient && (
            <IngredientFormCard
              mode="add"
              values={newIngredient}
              onChange={setNewIngredient}
              liveSummary={computeLiveSummary([
                ...breakdown,
                toBreakdownItem(newIngredient),
              ])}
              onCancel={() => setAddingIngredient(false)}
              onSubmit={handleAddIngredient}
            />
          )}

          {breakdown.length > 0 && (
            <div className="divide-y divide-border-subtle border-y border-border-subtle">
              {breakdown.map((b, i) =>
                editingIndex === i && editRowValues ? (
                  <div key={`edit-${i}`} className="py-2">
                    <IngredientFormCard
                      mode="edit"
                      originalName={b.item}
                      values={editRowValues}
                      onChange={setEditRowValues}
                      liveSummary={computeLiveSummary(
                        breakdown.map((row, idx) =>
                          idx === i ? toBreakdownItem(editRowValues) : row
                        )
                      )}
                      onCancel={() => {
                        setEditingIndex(null);
                        setEditRowValues(null);
                      }}
                      onSubmit={saveEditRow}
                    />
                  </div>
                ) : (
                  <div
                    key={`${b.item}-${i}`}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => startEditRow(i)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-ink-primary">
                          {b.item}
                        </span>
                        {rowStatuses[i] === "added" && (
                          <span className="shrink-0 rounded-full bg-teal-soft px-1.5 py-0.5 text-[9px] font-semibold text-teal">
                            เพิ่มใหม่
                          </span>
                        )}
                        {rowStatuses[i] === "edited" && (
                          <span className="shrink-0 rounded-full bg-amber-soft px-1.5 py-0.5 text-[9px] font-semibold text-amber">
                            แก้ไขแล้ว
                          </span>
                        )}
                      </div>
                      <p className="tnum text-[10px] text-ink-muted">
                        {b.portion} · P{b.protein_g} · C{b.carb_g} · F{b.fat_g}
                      </p>
                    </button>
                    <span className="tnum shrink-0 text-xs font-bold text-ink-primary">
                      {b.kcal} kcal
                    </span>
                    <button
                      type="button"
                      onClick={() => startEditRow(i)}
                      aria-label="แก้ไขวัตถุดิบ"
                      className="p-1 text-ink-muted hover:text-ink-primary"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteRow(i)}
                      aria-label="ลบวัตถุดิบ"
                      className="p-1 text-ink-muted hover:text-rose"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )
              )}
            </div>
          )}
        </section>

            </div>
          </div>
        </div>

        {/* Fixed Footer */}
        <div className="shrink-0 space-y-2 border-t border-border-subtle/70 bg-surface px-4 pb-6 pt-3 md:px-6 md:py-4">
          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose/40 bg-rose-soft px-3 py-2 text-xs text-rose"
            >
              {error}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              disabled={mutating}
              onClick={handleDelete}
              className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose/40 bg-rose-soft px-4 text-xs font-semibold text-rose disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              <span>ลบ</span>
            </button>
            <button
              type="button"
              disabled={mutating}
              onClick={handleSave}
              className="h-11 flex-1 shrink-0 rounded-xl bg-accent text-xs font-semibold text-on-accent disabled:opacity-50"
            >
              {mutating ? "กำลังบันทึก…" : "บันทึกการแก้ไข"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
