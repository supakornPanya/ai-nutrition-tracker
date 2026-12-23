"use client";

import {
  ChevronLeft,
  Expand,
  Pencil,
  Plus,
  RotateCcw,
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
import type { FoodAnalysisOutput } from "@/lib/gemini-schema";
import type { CompressedFoodImage } from "@/lib/image-pipeline";
import { scaleNutritionPreview, sumBreakdownNutrition } from "@/lib/nutrition";
import {
  bkkDatetimeLocalToIso,
  formatThaiShortDate,
  toBkkDatetimeLocalValue,
} from "@/lib/ui-format";
import type {
  EatenAtSource,
  FoodBreakdownItem,
  FoodSource,
} from "@/types/database";

interface AIPreviewSheetProps {
  initialAnalysis: FoodAnalysisOutput;
  buffetPreset: FoodAnalysisOutput;
  eatenAtIso: string;
  fromExif: boolean;
  selectedDateKey?: string;
  selectedDateIso?: string;
  source: FoodSource;
  compressedImage?: CompressedFoodImage | null;
  note?: string;
  freeFixToken?: string | null;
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
  selectedDateKey,
  selectedDateIso,
  source,
  compressedImage,
  note,
  freeFixToken: initialFreeFixToken = null,
  onSaved,
  onBack,
}: AIPreviewSheetProps) {
  const [baseAnalysis, setBaseAnalysis] =
    useState<FoodAnalysisOutput>(initialAnalysis);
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
  const [eatenAtSource, setEatenAtSource] = useState<EatenAtSource>(() =>
    fromExif ? "image_exif" : "upload_now"
  );
  const [isFavorite, setIsFavorite] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (zoomOpen) setZoomOpen(false);
        else onBack();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [zoomOpen, onBack]);

  // Fix with AI state
  const [freeFixToken, setFreeFixToken] = useState<string | null>(
    initialFreeFixToken
  );
  const [fixInstruction, setFixInstruction] = useState("");
  const [fixing, setFixing] = useState(false);
  const [fixFeedback, setFixFeedback] = useState<string | null>(null);
  const [previousDraft, setPreviousDraft] =
    useState<FoodAnalysisOutput | null>(null);

  // Free-form ingredient editor state
  const [rowStatuses, setRowStatuses] = useState<Array<"ai" | "edited" | "added">>(
    () =>
      (initialAnalysis.meal_type === "Buffet"
        ? buffetPreset.breakdown
        : initialAnalysis.breakdown
      ).map(() => "ai")
  );
  const [lastBreakdownChange, setLastBreakdownChange] = useState<{
    message: string;
    previousDraft: FoodAnalysisOutput;
    previousStatuses: Array<"ai" | "edited" | "added">;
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

  const encodedImageSrc = compressedImage
    ? `data:${compressedImage.mimeType};base64,${compressedImage.base64}`
    : null;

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
    candidateBreakdown: FoodBreakdownItem[]
  ): IngredientLiveSummary {
    const next = sumBreakdownNutrition(candidateBreakdown);
    return {
      nextKcal: next.kcal,
      deltaKcal: next.kcal - draft.kcal,
      deltaProtein: Math.round((next.protein_g - draft.protein_g) * 10) / 10,
      deltaCarb: Math.round((next.carb_g - draft.carb_g) * 10) / 10,
      deltaFat: Math.round((next.fat_g - draft.fat_g) * 10) / 10,
    };
  }

  function formatSignedKcal(n: number): string {
    return n > 0 ? `+${n}` : String(n);
  }

  function applyBreakdownWithAutoSum(
    nextBreakdown: FoodBreakdownItem[],
    nextStatuses: Array<"ai" | "edited" | "added">,
    changeMessage: string
  ) {
    const prevSnapshot = draft;
    const prevStatuses = rowStatuses;
    const totals = sumBreakdownNutrition(nextBreakdown);
    const deltaKcal = totals.kcal - prevSnapshot.kcal;
    setLastBreakdownChange({
      message: `${changeMessage} • ยอดรวม ${formatSignedKcal(deltaKcal)} kcal`,
      previousDraft: prevSnapshot,
      previousStatuses: prevStatuses,
    });
    setRowStatuses(nextStatuses);
    setDraft((prev) => ({
      ...prev,
      breakdown: nextBreakdown,
      kcal: totals.kcal,
      protein_g: totals.protein_g,
      carb_g: totals.carb_g,
      fat_g: totals.fat_g,
    }));
  }

  function handleUndoBreakdownChange() {
    if (!lastBreakdownChange) return;
    setDraft(lastBreakdownChange.previousDraft);
    setRowStatuses(lastBreakdownChange.previousStatuses);
    setLastBreakdownChange(null);
    setEditingIndex(null);
    setEditRowValues(null);
  }

  function handleMultiplier(nextMult: number) {
    setMultiplier(nextMult);
    setEditingIndex(null);
    setEditRowValues(null);
    setLastBreakdownChange(null);
    const base = useBuffetPreset ? buffetPreset : baseAnalysis;
    const scaled = scaleNutritionPreview(base, nextMult);
    setDraft(scaled);
    setRowStatuses(scaled.breakdown.map(() => "ai"));
  }

  function handleToggleBuffetPreset(nextChecked: boolean) {
    setUseBuffetPreset(nextChecked);
    setEditingIndex(null);
    setEditRowValues(null);
    setLastBreakdownChange(null);
    const base = nextChecked ? buffetPreset : baseAnalysis;
    const scaled = scaleNutritionPreview(base, multiplier);
    setDraft(scaled);
    setRowStatuses(scaled.breakdown.map(() => "ai"));
  }

  function handleRestoreExifTime() {
    setEatenLocal(toBkkDatetimeLocalValue(eatenAtIso));
    setEatenAtSource("image_exif");
  }

  function handleUseNowTime() {
    setEatenLocal(toBkkDatetimeLocalValue(new Date().toISOString()));
    setEatenAtSource("upload_now");
  }

  async function handleFixWithAi() {
    const cleanInstruction = fixInstruction.trim();
    if (!cleanInstruction || fixing) return;
    setFixing(true);
    setFixFeedback(null);
    setError(null);

    try {
      const res = await fetch("/api/fix-food", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentAnalysis: draft,
          instruction: cleanInstruction,
          freeFixToken: freeFixToken ?? undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data?.analysis) {
        if (data?.code === "QUOTA_EXCEEDED") {
          setFixFeedback("โควตา AI วันนี้ครบ 3/3 ครั้งแล้ว สามารถแก้ไขส่วนประกอบเองด้านล่างได้ฟรี");
        } else if (data?.code === "BYOK_REQUIRED") {
          setFixFeedback("AI ที่เลือกต้องใช้ BYOK Key ในหน้าตั้งค่า หรือแก้ส่วนประกอบเองด้านล่าง");
        } else if (data?.code === "GLOBAL_QUOTA_EXCEEDED") {
          setFixFeedback("โควตาคีย์เซิร์ฟเวอร์เต็มแล้ว กรุณาแก้ส่วนประกอบเองด้านล่าง");
        } else {
          setFixFeedback("ปรับแก้ด้วย AI ไม่สำเร็จ (ไม่หักโควตา) กรุณาลองใหม่หรือแก้เองด้านล่าง");
        }
        return;
      }

      setPreviousDraft(draft);
      const updated = data.analysis as FoodAnalysisOutput;
      setBaseAnalysis(updated);
      setMultiplier(1);
      setDraft(updated);
      setRowStatuses(updated.breakdown.map(() => "ai"));
      setLastBreakdownChange(null);
      setEditingIndex(null);
      setEditRowValues(null);
      setFixInstruction("");
      if (data.usedFreeFix) {
        setFreeFixToken(null);
        setFixFeedback("ปรับแก้ด้วย AI เรียบร้อย (ใช้สิทธิ์ฟรี 1 ครั้ง)");
      } else {
        setFixFeedback("ปรับแก้ด้วย AI เรียบร้อย");
      }
    } catch {
      setFixFeedback("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ");
    } finally {
      setFixing(false);
    }
  }

  function handleUndoFix() {
    if (!previousDraft) return;
    setDraft(previousDraft);
    setBaseAnalysis(previousDraft);
    setRowStatuses(previousDraft.breakdown.map(() => "ai"));
    setLastBreakdownChange(null);
    setPreviousDraft(null);
    setFixFeedback("ย้อนกลับค่าก่อนหน้าแล้ว");
  }

  function startEditRow(index: number) {
    const row = draft.breakdown[index];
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
    const next = draft.breakdown.map((b, idx) =>
      idx === editingIndex ? cleaned : b
    );
    const nextStatuses = draft.breakdown.map((_, idx) =>
      idx === editingIndex ? ("edited" as const) : (rowStatuses[idx] ?? "ai")
    );
    applyBreakdownWithAutoSum(
      next,
      nextStatuses,
      `อัปเดต "${cleaned.item}" แล้ว`
    );
    setEditingIndex(null);
    setEditRowValues(null);
  }

  function deleteBreakdownRow(index: number) {
    const removed = draft.breakdown[index];
    const next = draft.breakdown.filter((_, idx) => idx !== index);
    const nextStatuses = rowStatuses.filter((_, idx) => idx !== index);
    applyBreakdownWithAutoSum(
      next,
      nextStatuses,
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
    applyBreakdownWithAutoSum(
      [...draft.breakdown, itemToAdd],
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
          ai_explanation:
            !useBuffetPreset && draft.ai_explanation?.trim()
              ? draft.ai_explanation.trim().slice(0, 1500)
              : null,
          note: (note?.trim() || draft.note || "").slice(0, 300) || null,
          eaten_at: bkkDatetimeLocalToIso(eatenLocal),
          eaten_at_source: eatenAtSource,
          image_hash: compressedImage?.imageHash ?? null,
          is_favorite: isFavorite,
          imageBase64: compressedImage?.base64,
          imageExt: compressedImage?.ext,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        if (data?.code === "UPLOAD_FAILED") {
          setError("อัปโหลดรูปอาหารไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        } else if (data?.code === "VALIDATION_ERROR") {
          setError("ข้อมูลบางช่องไม่ถูกต้อง กรุณาตรวจสอบแล้วลองใหม่");
        } else {
          setError("บันทึกข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        }
        setSaving(false);
        return;
      }

      onSaved(data.log as FoodLogWithSignedUrl);
    } catch {
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
      setSaving(false);
    }
  }

  const dateSourceMeta = getDateSourceMeta(eatenAtSource);
  const hasImage = Boolean(encodedImageSrc && compressedImage);

  const imageBanner =
    encodedImageSrc && compressedImage ? (
      <button
        type="button"
        onClick={() => setZoomOpen(true)}
        className="group relative block w-full shrink-0 overflow-hidden rounded-[18px] border border-border-subtle bg-surface-elevated"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={encodedImageSrc}
          alt={draft.menu_name}
          className="block h-48 w-full object-cover transition-transform group-hover:scale-[1.01] lg:h-60"
        />
        <span className="tnum absolute bottom-2.5 left-2.5 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-semibold text-white">
          {compressedImage.width}×{compressedImage.height} ·{" "}
          {compressedImage.ext.toUpperCase()} ·{" "}
          {Math.round(compressedImage.blob.size / 1024)} KB
        </span>
        <span className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-semibold text-white">
          <Expand className="h-3 w-3" />
          <span>ขยายรูป</span>
        </span>
      </button>
    ) : null;

  const aiExplanationCard =
    !useBuffetPreset && draft.ai_explanation ? (
      <section className="space-y-1.5 rounded-[14px] border border-border-subtle bg-surface p-3.5 md:bg-canvas">
        <div className="flex items-center gap-1.5 text-xs font-bold text-ink-primary">
          <Sparkles className="h-3.5 w-3.5 text-teal" />
          <span>AI อธิบายสิ่งที่เห็น</span>
        </div>
        <p className="text-xs leading-relaxed text-ink-secondary">
          {draft.ai_explanation}
        </p>
      </section>
    ) : null;

  const heroDishCard = (
    <section className="space-y-3 rounded-[18px] border border-border-subtle bg-surface p-4 md:bg-canvas">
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
  );

  const fixWithAiCard = !useBuffetPreset ? (
    <section className="space-y-2 rounded-[14px] border border-border-accent bg-surface p-3.5 md:bg-canvas">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-ink-primary">
          แก้ไขผลวิเคราะห์ด้วย AI
        </span>
        {freeFixToken ? (
          <span className="rounded-full bg-teal-soft px-2 py-0.5 text-[10px] font-semibold text-teal">
            ฟรี 1 ครั้ง
          </span>
        ) : (
          <span className="rounded-full bg-surface-elevated px-2 py-0.5 text-[10px] font-semibold text-ink-muted">
            ใช้โควตา AI
          </span>
        )}
      </div>
      <div className="flex gap-2">
        <input
          type="text"
          value={fixInstruction}
          onChange={(e) => setFixInstruction(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void handleFixWithAi();
            }
          }}
          placeholder="เช่น ข้าวครึ่งจาน ไม่กินหนังไก่ เพิ่มไข่ต้ม 1 ฟอง"
          className="h-9 min-w-0 flex-1 rounded-[10px] border border-border-subtle bg-surface-elevated px-3 text-xs text-ink-primary placeholder:text-ink-muted outline-none focus:border-border-accent"
        />
        <button
          type="button"
          disabled={fixing || !fixInstruction.trim()}
          onClick={handleFixWithAi}
          className="h-9 shrink-0 rounded-[10px] bg-accent px-3 text-xs font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-45"
        >
          {fixing ? "กำลังแก้..." : "ให้ AI แก้"}
        </button>
      </div>
      <div className="flex items-center justify-between gap-2">
        {fixFeedback ? (
          <p role="status" aria-live="polite" className="text-[11px] text-ink-secondary">
            {fixFeedback}
          </p>
        ) : (
          <span />
        )}
        {previousDraft && (
          <button
            type="button"
            onClick={handleUndoFix}
            className="flex shrink-0 items-center gap-1 text-[11px] font-semibold text-ink-secondary hover:text-ink-primary"
          >
            <RotateCcw className="h-3 w-3" />
            <span>ย้อนกลับ</span>
          </button>
        )}
      </div>
    </section>
  ) : null;

  const ingredientEditorSection = (
    <section className="pt-1">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-ink-primary">
            แยกส่วนประกอบ (Auto-Sum)
          </h2>
          <p className="text-[10px] text-ink-muted">
            แก้ชื่อ/แคลอรี่ หรือเพิ่มวัตถุดิบใหม่ — ยอดรวมด้านบนจะคำนวณให้อัตโนมัติ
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

      {lastBreakdownChange && (
        <div
          role="status"
          aria-live="polite"
          className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-teal/40 bg-teal-soft/50 px-3 py-2 text-[11px]"
        >
          <span className="tnum font-semibold text-teal">
            {lastBreakdownChange.message}
          </span>
          <button
            type="button"
            onClick={handleUndoBreakdownChange}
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
            ...draft.breakdown,
            toBreakdownItem(newIngredient),
          ])}
          onCancel={() => setAddingIngredient(false)}
          onSubmit={handleAddIngredient}
        />
      )}

      {draft.breakdown.length > 0 && (
        <div className="divide-y divide-border-subtle border-y border-border-subtle">
          {draft.breakdown.map((b, i) =>
            editingIndex === i && editRowValues ? (
              <div key={`edit-${i}`} className="py-2">
                <IngredientFormCard
                  mode="edit"
                  originalName={b.item}
                  values={editRowValues}
                  onChange={setEditRowValues}
                  liveSummary={computeLiveSummary(
                    draft.breakdown.map((row, idx) =>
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
                    <span className="truncate text-[13px] font-semibold text-ink-primary">
                      {b.item}
                    </span>
                    {rowStatuses[i] === "added" && (
                      <span className="shrink-0 rounded-full bg-teal-soft px-2 py-0.5 text-[9px] font-semibold text-teal">
                        เพิ่มใหม่
                      </span>
                    )}
                    {rowStatuses[i] === "edited" && (
                      <span className="shrink-0 rounded-full bg-amber-soft px-2 py-0.5 text-[9px] font-semibold text-amber">
                        แก้ไขแล้ว
                      </span>
                    )}
                  </div>
                  <p className="tnum text-[11px] text-ink-muted">
                    {b.portion} · P{b.protein_g} · C{b.carb_g} · F{b.fat_g}
                  </p>
                </button>
                <span className="tnum shrink-0 text-[13px] font-bold text-ink-primary">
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
                  onClick={() => deleteBreakdownRow(i)}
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
  );

  const timeAndMetaCard = (
    <section className="space-y-3 rounded-[14px] border border-border-subtle bg-surface p-3.5 md:bg-canvas">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-ink-secondary">
            วัน-เวลาที่กิน
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${dateSourceMeta.badgeClass}`}
          >
            {dateSourceMeta.label}
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <input
            type="datetime-local"
            value={eatenLocal}
            onChange={(e) => {
              setEatenLocal(e.target.value);
              setEatenAtSource("manual");
            }}
            className="tnum min-w-0 flex-1 rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1.5 text-xs font-semibold text-ink-primary outline-none"
          />
          <button
            type="button"
            onClick={() => handleToggleBuffetPreset(!useBuffetPreset)}
            className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              useBuffetPreset
                ? "bg-amber-soft text-amber"
                : "bg-surface-elevated text-ink-secondary"
            }`}
          >
            {useBuffetPreset ? "Buffet Preset ✓" : "สลับเป็น Buffet"}
          </button>
        </div>
        <p className="text-[10px] text-ink-muted">
          {dateSourceMeta.description}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {fromExif && eatenAtSource !== "image_exif" && (
            <button
              type="button"
              onClick={handleRestoreExifTime}
              className="rounded-full border border-border-subtle bg-surface-elevated px-2.5 py-1 text-[10px] font-semibold text-ink-primary hover:border-border-accent"
            >
              ใช้เวลาจากรูป (EXIF)
            </button>
          )}
          {selectedDateKey && selectedDateIso && fromExif && (
            <button
              type="button"
              onClick={() => {
                setEatenLocal(toBkkDatetimeLocalValue(selectedDateIso));
                setEatenAtSource("manual");
              }}
              className="rounded-full border border-amber/50 bg-amber-soft px-2.5 py-1 text-[10px] font-semibold text-amber hover:opacity-90"
            >
              ใช้วันที่เลือก ({formatThaiShortDate(selectedDateKey)})
            </button>
          )}
          {eatenAtSource !== "upload_now" && (
            <button
              type="button"
              onClick={handleUseNowTime}
              className="rounded-full border border-border-subtle bg-surface-elevated px-2.5 py-1 text-[10px] font-semibold text-ink-secondary hover:text-ink-primary"
            >
              ใช้เวลาปัจจุบัน
            </button>
          )}
        </div>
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
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ตรวจสอบก่อนบันทึก"
      onClick={onBack}
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-canvas md:flex md:items-center md:justify-center md:bg-black/70 md:p-6 md:backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`mx-auto flex min-h-dvh w-full max-w-md flex-col bg-canvas md:max-h-[90dvh] md:min-h-0 md:overflow-hidden md:rounded-2xl md:border md:border-border-subtle md:bg-surface ${
          hasImage ? "md:max-w-4xl" : "md:max-w-2xl"
        }`}
      >
        {/* Fixed Header */}
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border-subtle/70 px-4 py-4 md:px-6">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 text-base font-bold text-ink-primary"
          >
            <ChevronLeft className="h-5 w-5" />
            <span>ตรวจสอบก่อนบันทึก</span>
          </button>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${dateSourceMeta.badgeClass}`}
            >
              {dateSourceMeta.shortLabel}
            </span>
            <button
              type="button"
              onClick={onBack}
              aria-label="ปิดหน้าต่าง"
              className="hidden rounded-lg p-1 text-ink-muted hover:text-ink-primary md:inline-flex"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Scrollable Block/Grid Body (prevents Flexbox shrinking of image & cards) */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 md:px-6">
          {hasImage ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start lg:gap-6">
              <div className="space-y-4 lg:sticky lg:top-0">
                {imageBanner}
                {aiExplanationCard}
                {timeAndMetaCard}
              </div>
              <div className="min-w-0 space-y-4">
                {heroDishCard}
                {fixWithAiCard}
                {ingredientEditorSection}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {heroDishCard}
              {aiExplanationCard}
              {fixWithAiCard}
              {ingredientEditorSection}
              {timeAndMetaCard}
            </div>
          )}
        </div>

        {/* Fixed Footer (guarantees full h-12 button height) */}
        <footer className="shrink-0 space-y-2 border-t border-border-subtle/70 bg-canvas px-4 pb-6 pt-3 md:bg-surface md:px-6 md:py-4">
          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose/40 bg-rose-soft px-3 py-2 text-xs text-rose"
            >
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={handleConfirmSave}
            className="h-12 w-full shrink-0 rounded-xl bg-accent text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {saving ? "กำลังบันทึก…" : "ยืนยันและบันทึกรายการ"}
          </button>
        </footer>
      </div>

      {/* Full-screen Image Lightbox */}
      {zoomOpen && encodedImageSrc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ดูรูปอาหาร"
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-[60] flex items-center justify-center overscroll-contain bg-black/90 p-4"
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="ปิดรูปภาพ"
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={encodedImageSrc}
            alt={draft.menu_name}
            className="max-h-[85dvh] max-w-full rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
