"use client";

import { AlertTriangle, Camera, Sparkles, Star, X } from "lucide-react";
import { useRef, useState } from "react";
import type { FoodLogWithSignedUrl } from "@/app/api/food-logs/route";
import { AIPreviewSheet } from "@/components/ai-preview-sheet";
import type { FoodAnalysisOutput } from "@/lib/gemini-schema";
import {
  compressFoodImage,
  type CompressedFoodImage,
} from "@/lib/image-pipeline";
import { bkkDatetimeLocalToIso, toBkkDatetimeLocalValue } from "@/lib/ui-format";
import type { FoodLog, MealType } from "@/types/database";

type TabKey = "photo" | "text" | "manual" | "quick";

type FeedbackState =
  | { kind: "none" }
  | { kind: "duplicate"; menuName: string }
  | { kind: "soft_warning"; menuName: string; diffSeconds: number }
  | { kind: "non_food" }
  | { kind: "quota_exceeded" }
  | { kind: "error"; message: string };

interface AddFoodSheetProps {
  quotaLabel: string;
  quotaExhausted: boolean;
  defaultDateKey: string;
  favorites: FoodLog[];
  recent: FoodLog[];
  onClose: () => void;
  onSaved: (log: FoodLogWithSignedUrl, usedAiQuota: boolean) => void;
}

export function AddFoodSheet({
  quotaLabel,
  quotaExhausted,
  defaultDateKey,
  favorites,
  recent,
  onClose,
  onSaved,
}: AddFoodSheetProps) {
  const [tab, setTab] = useState<TabKey>(quotaExhausted ? "manual" : "photo");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Photo / Text AI state
  const [compressed, setCompressed] = useState<CompressedFoodImage | null>(
    null
  );
  const [textPrompt, setTextPrompt] = useState("");
  const [note, setNote] = useState("");
  const [isBuffet, setIsBuffet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>({ kind: "none" });

  // Preview state
  const [previewState, setPreviewState] = useState<{
    analysis: FoodAnalysisOutput;
    buffetPreset: FoodAnalysisOutput;
    eatenAtIso: string;
    fromExif: boolean;
    source: "photo_ai" | "text_ai";
  } | null>(null);

  // Manual Entry state
  const [manualName, setManualName] = useState("");
  const [manualKcal, setManualKcal] = useState("");
  const [manualP, setManualP] = useState("");
  const [manualC, setManualC] = useState("");
  const [manualF, setManualF] = useState("");
  const [manualType, setManualType] = useState<MealType>("Normal");
  const [manualTime, setManualTime] = useState(() => {
    const nowLocal = toBkkDatetimeLocalValue(new Date().toISOString());
    return `${defaultDateKey}T${nowLocal.slice(11, 16)}`;
  });

  // Quick Add multiplier
  const [quickMult, setQuickMult] = useState<number>(1);

  async function handleFileSelect(file: File | undefined) {
    if (!file) return;
    setFeedback({ kind: "none" });
    setBusy(true);
    try {
      const result = await compressFoodImage(file);
      setCompressed(result);
    } catch {
      setFeedback({
        kind: "error",
        message: "ไม่สามารถอ่านหรือย่อไฟล์ภาพนี้ได้",
      });
    } finally {
      setBusy(false);
    }
  }

  async function runAnalyze(bypassSoftWarning = false) {
    setFeedback({ kind: "none" });
    setBusy(true);
    try {
      const eatenAtIso =
        compressed?.eatenAt.toISOString() ?? new Date().toISOString();
      const res = await fetch("/api/analyze-food", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: tab === "text" ? "text" : "photo",
          imageBase64: tab === "photo" ? compressed?.base64 : undefined,
          mimeType: tab === "photo" ? compressed?.mimeType : undefined,
          textPrompt: tab === "text" ? textPrompt.trim() : undefined,
          note: note.trim() || undefined,
          eatenAt: eatenAtIso,
          imageHash: compressed?.imageHash,
          isBuffetPrechecked: isBuffet,
          bypassSoftWarning,
        }),
      });

      const data = await res.json();

      if (data.ok) {
        setPreviewState({
          analysis: data.analysis as FoodAnalysisOutput,
          buffetPreset: data.buffetPreset as FoodAnalysisOutput,
          eatenAtIso,
          fromExif: compressed?.fromExif ?? false,
          source: tab === "text" ? "text_ai" : "photo_ai",
        });
        return;
      }

      if (data.code === "DUPLICATE_IMAGE") {
        setFeedback({
          kind: "duplicate",
          menuName: data.matchedLog?.menu_name ?? "รายการเดิม",
        });
      } else if (data.code === "SOFT_WARNING_TIME") {
        setFeedback({
          kind: "soft_warning",
          menuName: data.matchedLog?.menu_name ?? "มื้อก่อนหน้า",
          diffSeconds: data.diffSeconds ?? 0,
        });
      } else if (data.code === "NOT_FOOD") {
        setFeedback({ kind: "non_food" });
      } else if (data.code === "QUOTA_EXCEEDED") {
        setFeedback({ kind: "quota_exceeded" });
      } else {
        setFeedback({
          kind: "error",
          message: "วิเคราะห์ไม่สำเร็จ (ไม่หักโควตา AI) กรุณาลองใหม่",
        });
      }
    } catch {
      setFeedback({
        kind: "error",
        message: "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleManualSave(e: React.FormEvent) {
    e.preventDefault();
    if (!manualName.trim() || busy) return;
    setBusy(true);
    setFeedback({ kind: "none" });
    try {
      const res = await fetch("/api/food-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "manual",
          menu_name: manualName.trim(),
          meal_type: manualType,
          kcal: Math.max(0, Math.round(Number(manualKcal) || 0)),
          protein_g: Math.max(0, Number(manualP) || 0),
          carb_g: Math.max(0, Number(manualC) || 0),
          fat_g: Math.max(0, Number(manualF) || 0),
          note: note.trim() || null,
          eaten_at: bkkDatetimeLocalToIso(manualTime),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setFeedback({
          kind: "error",
          message: data.error ?? "บันทึกข้อมูลไม่สำเร็จ",
        });
        setBusy(false);
        return;
      }
      onSaved(data.log as FoodLogWithSignedUrl, false);
    } catch {
      setFeedback({ kind: "error", message: "เกิดข้อผิดพลาดในการเชื่อมต่อ" });
      setBusy(false);
    }
  }

  async function handleQuickAdd(item: FoodLog) {
    if (busy) return;
    setBusy(true);
    setFeedback({ kind: "none" });
    try {
      const res = await fetch("/api/food-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "quick_add",
          menu_name: item.menu_name,
          meal_type: item.meal_type,
          kcal: Math.round(item.kcal * quickMult),
          protein_g: Math.round(item.protein_g * quickMult * 10) / 10,
          carb_g: Math.round(item.carb_g * quickMult * 10) / 10,
          fat_g: Math.round(item.fat_g * quickMult * 10) / 10,
          breakdown: item.breakdown,
          image_path: item.image_path,
          eaten_at: new Date().toISOString(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setFeedback({
          kind: "error",
          message: data.error ?? "บันทึก Quick Add ไม่สำเร็จ",
        });
        setBusy(false);
        return;
      }
      onSaved(data.log as FoodLogWithSignedUrl, false);
    } catch {
      setFeedback({ kind: "error", message: "เกิดข้อผิดพลาดในการเชื่อมต่อ" });
      setBusy(false);
    }
  }

  if (previewState) {
    return (
      <AIPreviewSheet
        initialAnalysis={previewState.analysis}
        buffetPreset={previewState.buffetPreset}
        eatenAtIso={previewState.eatenAtIso}
        fromExif={previewState.fromExif}
        source={previewState.source}
        compressedImage={compressed}
        note={note}
        onBack={() => setPreviewState(null)}
        onSaved={(log) => onSaved(log, !isBuffet)}
      />
    );
  }

  const quickList = [...favorites];
  for (const r of recent) {
    if (!quickList.some((f) => f.id === r.id)) {
      quickList.push(r);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px]">
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-[24px] border-t border-border-subtle bg-surface px-4 pb-8 pt-3">
        {/* Handle */}
        <div className="mb-3 flex justify-center">
          <div className="h-1 w-10 rounded-full bg-border-subtle" />
        </div>

        {/* Header */}
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink-primary">บันทึกมื้ออาหาร</h2>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
              <span className="h-1.5 w-1.5 rounded-full bg-teal" />
              <span className="tnum">{quotaLabel}</span>
            </span>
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

        {/* 4-Channel Segmented Tabs */}
        <div className="mb-4 grid grid-cols-4 gap-1 rounded-xl bg-surface-elevated p-1">
          {(
            [
              { key: "photo", label: "รูปภาพ" },
              { key: "text", label: "พิมพ์ AI" },
              { key: "manual", label: "กรอกมือ" },
              { key: "quick", label: "กินบ่อย ★" },
            ] as const
          ).map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setTab(t.key);
                  setFeedback({ kind: "none" });
                }}
                className={`rounded-[9px] py-2 text-[11px] transition-colors ${
                  active
                    ? "bg-accent font-bold text-on-accent"
                    : "font-semibold text-ink-secondary hover:text-ink-primary"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Edge-Case Feedback Cards */}
        {feedback.kind === "soft_warning" && (
          <div className="mb-3 space-y-2 rounded-2xl border border-amber bg-amber-soft/50 p-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-amber">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>ถ่ายห่างจากมื้อก่อนไม่เกิน 2 นาที ({feedback.diffSeconds} วิ)</span>
            </div>
            <p className="text-xs text-ink-secondary">
              พบรายการ &ldquo;{feedback.menuName}&rdquo; หากเป็นคนละจานในมื้อเดียวกันสามารถกดยืนยันต่อได้
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => runAnalyze(true)}
                className="h-9 rounded-xl border border-amber bg-amber-soft text-xs font-semibold text-amber"
              >
                บันทึกเป็นอีกจาน
              </button>
              <button
                type="button"
                onClick={() => setFeedback({ kind: "none" })}
                className="h-9 rounded-xl border border-border-subtle bg-surface-elevated text-xs font-semibold text-ink-primary"
              >
                ยกเลิก
              </button>
            </div>
          </div>
        )}

        {feedback.kind === "duplicate" && (
          <div className="mb-3 space-y-1 rounded-2xl border border-rose bg-rose-soft/50 p-3.5">
            <p className="text-xs font-bold text-rose">
              ตรวจพบรูปซ้ำกับรายการ &ldquo;{feedback.menuName}&rdquo;
            </p>
            <p className="text-xs text-ink-secondary">
              ข้ามการเรียก AI เพื่อไม่ให้หักโควตาซ้ำ
            </p>
          </div>
        )}

        {feedback.kind === "non_food" && (
          <div className="mb-3 space-y-2 rounded-2xl border border-rose bg-rose-soft/50 p-3.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-rose">ไม่พบอาหารในภาพนี้</p>
              <span className="text-[11px] font-semibold text-teal">
                ไม่หักโควตา AI
              </span>
            </div>
            <p className="text-xs text-ink-secondary">
              กรุณาเลือกรูปอาหารหรือเครื่องดื่มใหม่โดยยังคงโควตาเท่าเดิม
            </p>
          </div>
        )}

        {feedback.kind === "quota_exceeded" && (
          <div className="mb-3 space-y-2 rounded-2xl border border-border-accent bg-surface-elevated p-3.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-ink-primary">
                โควตา AI วันนี้ครบ 3/3 ครั้งแล้ว
              </p>
              <span className="tnum text-[11px] text-ink-muted">
                รีเซ็ต 00:00
              </span>
            </div>
            <p className="text-xs text-ink-secondary">
              ยังบันทึกมื้ออาหารต่อได้ฟรีไม่จำกัดผ่านการกรอกมือหรือเมนูกินบ่อย
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setTab("manual");
                  setFeedback({ kind: "none" });
                }}
                className="h-9 rounded-xl border border-border-subtle bg-surface text-xs font-semibold text-ink-primary"
              >
                กรอกเองด้วยมือ
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("quick");
                  setFeedback({ kind: "none" });
                }}
                className="h-9 rounded-xl bg-accent text-xs font-semibold text-on-accent"
              >
                เมนูกินบ่อย ★
              </button>
            </div>
          </div>
        )}

        {feedback.kind === "error" && (
          <p className="mb-3 rounded-xl border border-rose/40 bg-rose-soft px-3 py-2 text-xs text-rose">
            {feedback.message}
          </p>
        )}

        {/* TAB 1: Photo AI */}
        {tab === "photo" && (
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFileSelect(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-[14px] border border-border-subtle bg-canvas px-4 py-5 text-center transition-colors hover:border-border-accent"
            >
              <Camera className="h-6 w-6 text-ink-primary" strokeWidth={1.8} />
              {compressed ? (
                <>
                  <p className="text-[13px] font-semibold text-ink-primary">
                    พร้อมวิเคราะห์ ({compressed.width}×{compressed.height}px ·{" "}
                    {Math.round(compressed.blob.size / 1024)} KB)
                  </p>
                  <p className="tnum text-[11px] text-teal">
                    {compressed.fromExif
                      ? "อ่านเวลา EXIF สำเร็จ"
                      : "ไม่พบ EXIF ใช้เวลาปัจจุบัน"}{" "}
                    · แตะเพื่อเปลี่ยนรูป
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[13px] font-semibold text-ink-primary">
                    ถ่ายรูปอาหาร หรือ เลือกจากอัลบั้ม
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    อ่านเวลา EXIF อัตโนมัติ • ย่อภาพ WebP ≤ 768px
                  </p>
                </>
              )}
            </button>

            {/* Buffet Pre-check Switch */}
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-border-subtle bg-surface-elevated p-3">
              <div>
                <p className="text-[13px] font-semibold text-ink-primary">
                  โหมดมื้อบุฟเฟ่ต์ (Buffet)
                </p>
                <p className="text-[11px] text-ink-muted">
                  ข้าม AI ไม่เสียโควตา • ใช้ค่า Preset 4 Macro
                </p>
              </div>
              <input
                type="checkbox"
                checked={isBuffet}
                onChange={(e) => setIsBuffet(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
            </label>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-secondary">
                หมายเหตุถึง AI (ไม่บังคับ)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="เช่น ข้าวครึ่งจาน ไม่กินหนังไก่"
                className="h-10 w-full rounded-[10px] border border-border-subtle bg-surface-elevated px-3 text-xs text-ink-primary placeholder:text-ink-muted outline-none focus:border-border-accent"
              />
            </div>

            <button
              type="button"
              disabled={busy || (!isBuffet && !compressed)}
              onClick={() => runAnalyze(false)}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-45"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {busy
                  ? "กำลังวิเคราะห์..."
                  : isBuffet
                    ? "ใช้ค่า Buffet Preset (ไม่เสียโควตา)"
                    : "วิเคราะห์สารอาหารด้วย AI"}
              </span>
            </button>
          </div>
        )}

        {/* TAB 2: Text AI */}
        {tab === "text" && (
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-secondary">
                พิมพ์ชื่อเมนูหรือสิ่งที่กิน
              </label>
              <textarea
                rows={3}
                value={textPrompt}
                onChange={(e) => setTextPrompt(e.target.value)}
                placeholder="เช่น อกไก่เซเว่น 1 ชิ้น + ลาเต้เย็นไม่หวาน 1 แก้ว"
                className="w-full rounded-xl border border-border-subtle bg-surface-elevated p-3 text-xs text-ink-primary placeholder:text-ink-muted outline-none focus:border-border-accent"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-border-subtle bg-surface-elevated p-3">
              <div>
                <p className="text-[13px] font-semibold text-ink-primary">
                  โหมดมื้อบุฟเฟ่ต์ (Buffet)
                </p>
                <p className="text-[11px] text-ink-muted">
                  ข้าม AI ไม่เสียโควตา • ใช้ค่า Preset 4 Macro
                </p>
              </div>
              <input
                type="checkbox"
                checked={isBuffet}
                onChange={(e) => setIsBuffet(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
            </label>

            <button
              type="button"
              disabled={busy || (!isBuffet && !textPrompt.trim())}
              onClick={() => runAnalyze(false)}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-45"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {busy
                  ? "กำลังคำนวณ..."
                  : isBuffet
                    ? "ใช้ค่า Buffet Preset"
                    : "ให้ AI คำนวณสารอาหาร"}
              </span>
            </button>
          </div>
        )}

        {/* TAB 3: Manual Entry */}
        {tab === "manual" && (
          <form onSubmit={handleManualSave} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-secondary">
                ชื่อเมนู *
              </label>
              <input
                type="text"
                required
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="เช่น เวย์โปรตีน 1 สกู๊ป"
                className="h-10 w-full rounded-[10px] border border-border-subtle bg-surface-elevated px-3 text-xs text-ink-primary outline-none focus:border-border-accent"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1 block text-[11px] text-ink-muted">
                  แคลอรี่ (kcal) *
                </span>
                <input
                  type="number"
                  min={0}
                  required
                  value={manualKcal}
                  onChange={(e) => setManualKcal(e.target.value)}
                  className="tnum h-10 w-full rounded-[10px] border border-border-subtle bg-surface-elevated px-3 text-sm font-semibold text-ink-primary outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] text-ink-muted">
                  โปรตีน (g)
                </span>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  value={manualP}
                  onChange={(e) => setManualP(e.target.value)}
                  className="tnum h-10 w-full rounded-[10px] border border-border-subtle bg-surface-elevated px-3 text-sm font-semibold text-ink-primary outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] text-ink-muted">
                  คาร์บ (g)
                </span>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  value={manualC}
                  onChange={(e) => setManualC(e.target.value)}
                  className="tnum h-10 w-full rounded-[10px] border border-border-subtle bg-surface-elevated px-3 text-sm font-semibold text-ink-primary outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] text-ink-muted">
                  ไขมัน (g)
                </span>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  value={manualF}
                  onChange={(e) => setManualF(e.target.value)}
                  className="tnum h-10 w-full rounded-[10px] border border-border-subtle bg-surface-elevated px-3 text-sm font-semibold text-ink-primary outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1 block text-[11px] text-ink-muted">
                  เวลาที่กิน
                </span>
                <input
                  type="datetime-local"
                  value={manualTime}
                  onChange={(e) => setManualTime(e.target.value)}
                  className="tnum h-10 w-full rounded-[10px] border border-border-subtle bg-surface-elevated px-2 text-xs text-ink-primary outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] text-ink-muted">
                  ประเภทมื้อ
                </span>
                <select
                  value={manualType}
                  onChange={(e) => setManualType(e.target.value as MealType)}
                  className="h-10 w-full rounded-[10px] border border-border-subtle bg-surface-elevated px-2 text-xs font-semibold text-ink-primary outline-none"
                >
                  <option value="Normal">Normal</option>
                  <option value="Buffet">Buffet</option>
                </select>
              </label>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="h-11 w-full rounded-xl bg-accent text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-45"
            >
              {busy ? "กำลังบันทึก..." : "บันทึกรายการ (ฟรี ไม่เสียโควตา)"}
            </button>
          </form>
        )}

        {/* TAB 4: Quick Add (Favorites + Recent) */}
        {tab === "quick" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-secondary">
                ตัวคูณปริมาณก่อนกดเพิ่ม
              </span>
              <div className="flex gap-1">
                {[0.5, 1, 1.5].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setQuickMult(m)}
                    className={`tnum rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      quickMult === m
                        ? "bg-accent text-on-accent"
                        : "bg-surface-elevated text-ink-secondary"
                    }`}
                  >
                    {m}x
                  </button>
                ))}
              </div>
            </div>

            {quickList.length === 0 ? (
              <p className="rounded-xl border border-border-subtle bg-canvas px-4 py-6 text-center text-xs text-ink-muted">
                ยังไม่มีเมนูปักดาวหรือรายการล่าสุด กดปักดาว ★ ที่รายการอาหารเพื่อเพิ่มที่นี่
              </p>
            ) : (
              <div className="divide-y divide-border-subtle border-y border-border-subtle">
                {quickList.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={busy}
                    onClick={() => handleQuickAdd(item)}
                    className="flex w-full items-center justify-between py-3 text-left transition-opacity hover:opacity-80 disabled:opacity-50"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="flex items-center gap-1.5">
                        {item.is_favorite && (
                          <Star className="h-3 w-3 shrink-0 fill-amber text-amber" />
                        )}
                        <span className="truncate text-[13px] font-semibold text-ink-primary">
                          {item.menu_name}
                        </span>
                      </div>
                      <p className="tnum text-[11px] text-ink-muted">
                        P{Math.round(item.protein_g * quickMult)} · C
                        {Math.round(item.carb_g * quickMult)} · F
                        {Math.round(item.fat_g * quickMult)}
                      </p>
                    </div>
                    <span className="tnum shrink-0 text-xs font-bold text-ink-primary">
                      +{Math.round(item.kcal * quickMult)} kcal
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
