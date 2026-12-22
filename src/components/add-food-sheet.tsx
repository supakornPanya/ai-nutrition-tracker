"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertTriangle,
  Camera,
  FileText,
  ScanBarcode,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FoodLogWithSignedUrl } from "@/app/api/food-logs/route";
import { AIPreviewSheet } from "@/components/ai-preview-sheet";
import { getDateSourceMeta } from "@/lib/date-source-ui";
import type { FoodAnalysisOutput } from "@/lib/gemini-schema";
import {
  compressFoodImage,
  type CompressedFoodImage,
} from "@/lib/image-pipeline";
import { buildBuffetPresetOutput } from "@/lib/nutrition";
import {
  bkkDatetimeLocalToIso,
  formatBkkTime,
  formatThaiShortDate,
  toBkkDatetimeLocalValue,
} from "@/lib/ui-format";
import { toBangkokDateKey } from "@/lib/date-bkk";
import type { FoodLog, FoodSource, MealType } from "@/types/database";

const BarcodeScanner = dynamic(
  () => import("@/components/barcode-scanner").then((m) => m.BarcodeScanner),
  {
    ssr: false,
    loading: () => (
      <div className="flex aspect-video items-center justify-center rounded-xl border border-border-subtle bg-canvas text-xs text-ink-muted">
        กำลังเปิดกล้องสแกนบาร์โค้ด...
      </div>
    ),
  }
);

type TabKey = "photo" | "barcode" | "text" | "manual" | "quick";

type FeedbackState =
  | { kind: "none" }
  | { kind: "duplicate"; menuName: string }
  | { kind: "soft_warning"; menuName: string; diffSeconds: number }
  | { kind: "non_food" }
  | { kind: "quota_exceeded" }
  | {
      kind: "error";
      title: string;
      message: string;
      showManualFallback?: boolean;
      showSettingsLink?: boolean;
      quotaProtected?: boolean;
    };

function mapAnalyzeErrorToFeedback(
  data: { code?: string; reason?: string } | null
): Extract<FeedbackState, { kind: "error" }> {
  if (data?.code === "BYOK_REQUIRED") {
    return {
      kind: "error",
      title: "ต้องตั้งค่า API Key ส่วนตัว (BYOK)",
      message:
        "ผู้ให้บริการ AI ที่เลือกต้องใส่ API Key ของคุณเองในหน้าตั้งค่า หรือสลับกลับไปใช้ Gemini คีย์เซิร์ฟเวอร์",
      showSettingsLink: true,
      showManualFallback: true,
    };
  }

  if (data?.code === "PROVIDER_NOT_CONFIGURED") {
    return {
      kind: "error",
      title: "ยังไม่ได้ตั้งค่าคีย์สำหรับ AI นี้",
      message: "กรุณาใส่ API Key ในหน้าตั้งค่าหรือเลือกใช้ AI ตัวอื่น",
      showSettingsLink: true,
      showManualFallback: true,
    };
  }

  if (data?.code === "GLOBAL_QUOTA_EXCEEDED") {
    return {
      kind: "error",
      title: "โควตาคีย์เซิร์ฟเวอร์วันนี้เต็มแล้ว",
      message:
        "สามารถใส่ API Key ส่วนตัว (BYOK) ในหน้าตั้งค่าเพื่อใช้งานต่อไม่จำกัด หรือกรอกข้อมูลเองด้วยมือ",
      quotaProtected: true,
      showSettingsLink: true,
      showManualFallback: true,
    };
  }

  if (data?.code === "AI_ERROR") {
    if (data.reason === "RATE_LIMITED") {
      return {
        kind: "error",
        title: "ระบบ AI ใช้งานหนาแน่นชั่วคราว",
        message: "กรุณารอสักครู่แล้วลองใหม่ หรือกรอกข้อมูลเองด้วยมือ",
        quotaProtected: true,
        showManualFallback: true,
      };
    }
    if (data.reason === "UNAVAILABLE") {
      return {
        kind: "error",
        title: "เชื่อมต่อบริการ AI ไม่ได้ชั่วคราว",
        message: "กรุณาลองใหม่อีกครั้ง หรือกรอกข้อมูลเองด้วยมือ",
        quotaProtected: true,
        showManualFallback: true,
      };
    }
    return {
      kind: "error",
      title: "วิเคราะห์อาหารไม่สำเร็จ",
      message: "เกิดข้อขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้งหรือกรอกเองด้วยมือ",
      quotaProtected: true,
      showManualFallback: true,
    };
  }

  if (data?.code === "UNAUTHORIZED") {
    return {
      kind: "error",
      title: "เซสชันหมดอายุ",
      message: "กรุณาเข้าสู่ระบบใหม่อีกครั้ง",
    };
  }

  if (data?.code === "VALIDATION_ERROR") {
    return {
      kind: "error",
      title: "ข้อมูลไม่ครบถ้วน",
      message: "กรุณาตรวจสอบรูปภาพหรือข้อความแล้วลองใหม่",
    };
  }

  return {
    kind: "error",
    title: "ไม่สามารถทำรายการได้",
    message: "เกิดข้อขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง",
    showManualFallback: true,
  };
}

interface AddFoodSheetProps {
  quotaLabel: string;
  quotaExhausted: boolean;
  defaultDateKey: string;
  todayKey?: string;
  favorites: FoodLog[];
  recent: FoodLog[];
  onClose: () => void;
  onSaved: (log: FoodLogWithSignedUrl, usedAiQuota: boolean) => void;
}

export function AddFoodSheet({
  quotaLabel,
  quotaExhausted,
  defaultDateKey,
  todayKey,
  favorites,
  recent,
  onClose,
  onSaved,
}: AddFoodSheetProps) {
  const resolvedTodayKey = todayKey ?? toBangkokDateKey(new Date());
  const [targetDateKey, setTargetDateKey] = useState(defaultDateKey);
  const isPastOrDifferentDate = targetDateKey !== resolvedTodayKey;

  const [tab, setTab] = useState<TabKey>(quotaExhausted ? "manual" : "photo");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function buildTargetIso(dateKey: string): string {
    if (dateKey === resolvedTodayKey) {
      return new Date().toISOString();
    }
    const nowLocal = toBkkDatetimeLocalValue(new Date().toISOString());
    return bkkDatetimeLocalToIso(`${dateKey}T${nowLocal.slice(11, 16)}`);
  }

  // Photo / Text AI state
  const [compressed, setCompressed] = useState<CompressedFoodImage | null>(
    null
  );
  const [barcodeSubMode, setBarcodeSubMode] = useState<"barcode" | "label">(
    "barcode"
  );
  const [barcodeInput, setBarcodeInput] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [barcodeNotFoundCode, setBarcodeNotFoundCode] = useState<string | null>(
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
    source: FoodSource;
    freeFixToken: string | null;
    attachImage: boolean;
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

  const [isDraggingOver, setIsDraggingOver] = useState(false);

  // Quick Add multiplier
  const [quickMult, setQuickMult] = useState<number>(1);

  useEffect(() => {
    if (previewState) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, previewState]);

  // Desktop Clipboard Paste (Ctrl+V) support for images
  useEffect(() => {
    if (previewState) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            if (tab !== "photo" && !(tab === "barcode" && barcodeSubMode === "label")) {
              setTab("photo");
            }
            void handleFileSelect(file);
            return;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [previewState, tab, barcodeSubMode]);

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
        title: "เปิดไฟล์รูปภาพไม่สำเร็จ",
        message: "ไม่สามารถอ่านหรือย่อไฟล์ภาพนี้ได้ กรุณาเลือกรูปอื่น",
      });
    } finally {
      setBusy(false);
    }
  }

  async function runAnalyze(
    bypassSoftWarning = false,
    modeOverride?: "photo" | "text" | "label"
  ) {
    setFeedback({ kind: "none" });
    setBarcodeNotFoundCode(null);
    setBusy(true);
    const analyzeMode =
      modeOverride ?? (tab === "text" ? "text" : "photo");
    try {
      const hasPhotoExif =
        (analyzeMode === "photo" || analyzeMode === "label") &&
        Boolean(compressed?.fromExif);
      const eatenAtIso = hasPhotoExif && compressed
        ? compressed.eatenAt.toISOString()
        : buildTargetIso(targetDateKey);
      const res = await fetch("/api/analyze-food", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: analyzeMode,
          imageBase64:
            analyzeMode === "photo" || analyzeMode === "label"
              ? compressed?.base64
              : undefined,
          mimeType:
            analyzeMode === "photo" || analyzeMode === "label"
              ? compressed?.mimeType
              : undefined,
          textPrompt: analyzeMode === "text" ? textPrompt.trim() : undefined,
          note: note.trim() || undefined,
          eatenAt: eatenAtIso,
          imageHash: compressed?.imageHash,
          isBuffetPrechecked: isBuffet,
          bypassSoftWarning,
        }),
      });

      const data = await res.json().catch(() => null);

      if (res.ok && data?.ok) {
        setPreviewState({
          analysis: data.analysis as FoodAnalysisOutput,
          buffetPreset: data.buffetPreset as FoodAnalysisOutput,
          eatenAtIso,
          fromExif: hasPhotoExif,
          source:
            analyzeMode === "text"
              ? "text_ai"
              : analyzeMode === "label"
                ? "label_ai"
                : "photo_ai",
          freeFixToken:
            typeof data.freeFixToken === "string" ? data.freeFixToken : null,
          attachImage: analyzeMode !== "text",
        });
        return;
      }

      if (data?.code === "DUPLICATE_IMAGE") {
        setFeedback({
          kind: "duplicate",
          menuName: data.matchedLog?.menu_name ?? "รายการเดิม",
        });
      } else if (data?.code === "SOFT_WARNING_TIME") {
        setFeedback({
          kind: "soft_warning",
          menuName: data.matchedLog?.menu_name ?? "มื้อก่อนหน้า",
          diffSeconds: data.diffSeconds ?? 0,
        });
      } else if (data?.code === "NOT_FOOD") {
        setFeedback({ kind: "non_food" });
      } else if (data?.code === "QUOTA_EXCEEDED") {
        setFeedback({ kind: "quota_exceeded" });
      } else {
        setFeedback(mapAnalyzeErrorToFeedback(data));
      }
    } catch {
      setFeedback({
        kind: "error",
        title: "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ",
        message: "กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่",
        showManualFallback: true,
      });
    } finally {
      setBusy(false);
    }
  }

  async function lookupBarcode(codeToLookup: string) {
    const clean = codeToLookup.trim();
    if (!clean || busy) return;
    setCameraActive(false);
    setBarcodeNotFoundCode(null);
    setFeedback({ kind: "none" });
    setBusy(true);

    try {
      const res = await fetch(`/api/barcode/${encodeURIComponent(clean)}`);
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok && data?.analysis) {
        const analysis = data.analysis as FoodAnalysisOutput;
        setPreviewState({
          analysis,
          buffetPreset: buildBuffetPresetOutput({
            buffet_default_kcal: analysis.kcal,
            buffet_default_protein: analysis.protein_g,
            buffet_default_carb: analysis.carb_g,
            buffet_default_fat: analysis.fat_g,
          }),
          eatenAtIso: buildTargetIso(targetDateKey),
          fromExif: false,
          source: "barcode",
          freeFixToken: null,
          attachImage: false,
        });
        return;
      }

      if (data?.code === "PRODUCT_NOT_FOUND") {
        setBarcodeNotFoundCode(clean);
      } else if (data?.code === "INVALID_BARCODE") {
        setFeedback({
          kind: "error",
          title: "รูปแบบบาร์โค้ดไม่ถูกต้อง",
          message: "กรุณากรอกตัวเลขบาร์โค้ด 8–14 หลัก",
        });
      } else {
        setFeedback({
          kind: "error",
          title: "ค้นหาบาร์โค้ดไม่สำเร็จ",
          message: "กรุณาลองใหม่ หรือสลับไปถ่ายรูปฉลากโภชนาการด้วย AI",
          showManualFallback: true,
        });
      }
    } catch {
      setFeedback({
        kind: "error",
        title: "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ",
        message: "กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่",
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
          eaten_at_source: "manual",
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setFeedback({
          kind: "error",
          title: "บันทึกข้อมูลไม่สำเร็จ",
          message: "กรุณาตรวจสอบข้อมูลแล้วลองใหม่อีกครั้ง",
        });
        setBusy(false);
        return;
      }
      onSaved(data.log as FoodLogWithSignedUrl, false);
    } catch {
      setFeedback({
        kind: "error",
        title: "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ",
        message: "เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่",
      });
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
          eaten_at: buildTargetIso(targetDateKey),
          eaten_at_source: isPastOrDifferentDate ? "manual" : "upload_now",
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setFeedback({
          kind: "error",
          title: "บันทึก Quick Add ไม่สำเร็จ",
          message: "กรุณาลองใหม่อีกครั้ง",
        });
        setBusy(false);
        return;
      }
      onSaved(data.log as FoodLogWithSignedUrl, false);
    } catch {
      setFeedback({
        kind: "error",
        title: "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ",
        message: "เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่",
      });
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
        selectedDateKey={targetDateKey}
        selectedDateIso={buildTargetIso(targetDateKey)}
        source={previewState.source}
        compressedImage={previewState.attachImage ? compressed : null}
        note={note}
        freeFixToken={previewState.freeFixToken}
        onBack={() => setPreviewState(null)}
        onSaved={(log) =>
          onSaved(log, !isBuffet && previewState.source !== "barcode")
        }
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
    <div
      role="dialog"
      aria-modal="true"
      aria-label="บันทึกมื้ออาหาร"
      onClick={() => {
        if (!busy) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px] md:items-center md:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-[24px] border-t border-border-subtle bg-surface px-4 pb-8 pt-3 md:max-h-[88dvh] md:max-w-2xl md:rounded-2xl md:border md:p-6"
      >
        {/* Handle */}
        <div className="mb-3 flex justify-center md:hidden">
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

        {/* Past/Selected Date Context Banner */}
        {isPastOrDifferentDate && (
          <div
            role="status"
            aria-live="polite"
            className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-amber/50 bg-amber-soft px-3 py-2"
          >
            <span className="text-[11px] font-semibold text-amber">
              กำลังบันทึกให้ {formatThaiShortDate(targetDateKey)}
            </span>
            <button
              type="button"
              onClick={() => {
                setTargetDateKey(resolvedTodayKey);
                const nowLocal = toBkkDatetimeLocalValue(new Date().toISOString());
                setManualTime(`${resolvedTodayKey}T${nowLocal.slice(11, 16)}`);
              }}
              className="shrink-0 text-[10px] font-bold text-ink-primary underline-offset-2 hover:underline"
            >
              สลับเป็นวันนี้
            </button>
          </div>
        )}

        {/* 5-Channel Segmented Tabs */}
        <div className="mb-4 grid grid-cols-5 gap-1 rounded-xl bg-surface-elevated p-1">
          {(
            [
              { key: "photo", label: "รูปภาพ" },
              { key: "barcode", label: "ฉลาก/โค้ด" },
              { key: "text", label: "พิมพ์ AI" },
              { key: "manual", label: "กรอกมือ" },
              { key: "quick", label: "กินบ่อย" },
            ] as const
          ).map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setTab(t.key);
                  setCameraActive(false);
                  setBarcodeNotFoundCode(null);
                  setFeedback({ kind: "none" });
                }}
                className={`rounded-[9px] py-2 text-[10px] transition-colors ${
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
          <div
            role="alert"
            className="mb-3 space-y-1 rounded-2xl border border-rose bg-rose-soft/50 p-3.5"
          >
            <p className="text-xs font-bold text-rose">
              ตรวจพบรูปซ้ำกับรายการ &ldquo;{feedback.menuName}&rdquo;
            </p>
            <p className="text-xs text-ink-secondary">
              ข้ามการเรียก AI เพื่อไม่ให้หักโควตาซ้ำ
            </p>
          </div>
        )}

        {feedback.kind === "non_food" && (
          <div
            role="alert"
            className="mb-3 space-y-2 rounded-2xl border border-rose bg-rose-soft/50 p-3.5"
          >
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
          <div
            role="alert"
            className="mb-3 space-y-2 rounded-2xl border border-rose bg-rose-soft/50 p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-rose">{feedback.title}</p>
              {feedback.quotaProtected && (
                <span className="shrink-0 text-[11px] font-semibold text-teal">
                  ไม่หักโควตา AI
                </span>
              )}
            </div>
            <p className="text-xs text-ink-secondary">{feedback.message}</p>
            <div className="flex flex-wrap gap-2">
              {feedback.showSettingsLink && (
                <Link
                  href="/settings"
                  onClick={onClose}
                  className="flex h-9 flex-1 items-center justify-center rounded-xl bg-accent px-3 text-xs font-semibold text-on-accent"
                >
                  ไปตั้งค่า AI
                </Link>
              )}
              {feedback.showManualFallback && (
                <button
                  type="button"
                  onClick={() => {
                    setTab("manual");
                    setFeedback({ kind: "none" });
                  }}
                  className="h-9 flex-1 rounded-xl border border-border-subtle bg-surface px-3 text-xs font-semibold text-ink-primary transition-colors hover:border-border-accent"
                >
                  กรอกเองด้วยมือ
                </button>
              )}
            </div>
          </div>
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
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingOver(true);
              }}
              onDragLeave={() => setIsDraggingOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingOver(false);
                const dropped = e.dataTransfer?.files?.[0];
                if (dropped && dropped.type.startsWith("image/")) {
                  void handleFileSelect(dropped);
                }
              }}
              className={`flex w-full flex-col items-center justify-center gap-2 rounded-[14px] border p-3 text-center transition-colors ${
                isDraggingOver
                  ? "border-accent bg-accent-soft/60"
                  : "border-border-subtle bg-canvas hover:border-border-accent"
              }`}
            >
              {compressed ? (
                <div className="w-full space-y-2 text-left">
                  <div className="relative overflow-hidden rounded-xl border border-border-subtle bg-surface-elevated">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`data:${compressed.mimeType};base64,${compressed.base64}`}
                      alt="ภาพอาหารที่ Encode แล้ว"
                      className="h-36 w-full object-cover"
                    />
                    <span className="tnum absolute bottom-2 right-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">
                      {compressed.width}×{compressed.height} ·{" "}
                      {compressed.ext.toUpperCase()} ·{" "}
                      {Math.round(compressed.blob.size / 1024)} KB
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <span className="tnum text-[11px] font-semibold text-ink-primary">
                      {formatThaiShortDate(
                        toBangkokDateKey(compressed.eatenAt)
                      )}{" "}
                      · {formatBkkTime(compressed.eatenAt.toISOString())} น.
                    </span>
                    {(() => {
                      const ds = getDateSourceMeta(
                        compressed.fromExif ? "image_exif" : "upload_now"
                      );
                      return (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${ds.badgeClass}`}
                        >
                          {ds.label}
                        </span>
                      );
                    })()}
                  </div>
                  <p className="px-0.5 text-[10px] text-ink-muted">
                    {compressed.fromExif
                      ? "อ่านวัน-เวลาถ่ายภาพจาก EXIF สำเร็จ • แตะเพื่อเปลี่ยนรูป"
                      : "รูปนี้ไม่มีข้อมูลวันที่ใน EXIF จึงใช้เวลาปัจจุบันแทน • แตะเพื่อเปลี่ยนรูป"}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 py-3">
                  <Camera
                    className="h-6 w-6 text-ink-primary"
                    strokeWidth={1.8}
                  />
                  <p className="text-[13px] font-semibold text-ink-primary">
                    ถ่ายรูปอาหาร หรือ เลือกจากอัลบั้ม
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    อ่านเวลา EXIF อัตโนมัติ • ย่อภาพ WebP ≤ 768px
                  </p>
                  <p className="hidden text-[11px] font-medium text-ink-secondary md:block">
                    ลากรูปมาวาง หรือกด{" "}
                    <kbd className="tnum rounded border border-border-subtle bg-surface-elevated px-1.5 py-0.5 text-[10px] font-bold text-ink-primary">
                      Ctrl + V
                    </kbd>{" "}
                    จากคลิปบอร์ดได้ทันที
                  </p>
                </div>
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

        {/* TAB 2: Barcode & Nutrition Label */}
        {tab === "barcode" && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-elevated p-1">
              <button
                type="button"
                onClick={() => {
                  setBarcodeSubMode("barcode");
                  setBarcodeNotFoundCode(null);
                  setFeedback({ kind: "none" });
                }}
                className={`flex items-center justify-center gap-1.5 rounded-[9px] py-2 text-[11px] transition-colors ${
                  barcodeSubMode === "barcode"
                    ? "bg-surface font-bold text-ink-primary"
                    : "font-semibold text-ink-secondary"
                }`}
              >
                <ScanBarcode className="h-3.5 w-3.5" />
                <span>บาร์โค้ด (ฟรี)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setBarcodeSubMode("label");
                  setCameraActive(false);
                  setBarcodeNotFoundCode(null);
                  setFeedback({ kind: "none" });
                }}
                className={`flex items-center justify-center gap-1.5 rounded-[9px] py-2 text-[11px] transition-colors ${
                  barcodeSubMode === "label"
                    ? "bg-surface font-bold text-ink-primary"
                    : "font-semibold text-ink-secondary"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>ถ่ายฉลาก (AI)</span>
              </button>
            </div>

            {barcodeSubMode === "barcode" ? (
              <div className="space-y-3">
                {cameraActive && (
                  <BarcodeScanner
                    onDetected={(code) => {
                      setBarcodeInput(code);
                      void lookupBarcode(code);
                    }}
                  />
                )}

                <button
                  type="button"
                  onClick={() => {
                    setCameraActive((v) => !v);
                    setBarcodeNotFoundCode(null);
                  }}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface-elevated text-xs font-semibold text-ink-primary hover:border-border-accent"
                >
                  <ScanBarcode className="h-4 w-4" />
                  <span>
                    {cameraActive ? "ปิดกล้องสแกน" : "เปิดกล้องสแกนบาร์โค้ด (ฟรี)"}
                  </span>
                </button>

                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void lookupBarcode(barcodeInput);
                      }
                    }}
                    placeholder="หรือพิมพ์เลขบาร์โค้ด 8–14 หลัก (เช่น 885...)"
                    className="tnum h-10 min-w-0 flex-1 rounded-[10px] border border-border-subtle bg-surface-elevated px-3 text-xs text-ink-primary placeholder:text-ink-muted outline-none focus:border-border-accent"
                  />
                  <button
                    type="button"
                    disabled={busy || !barcodeInput.trim()}
                    onClick={() => lookupBarcode(barcodeInput)}
                    className="h-10 shrink-0 rounded-[10px] bg-accent px-4 text-xs font-semibold text-on-accent disabled:opacity-45"
                  >
                    {busy ? "กำลังค้น..." : "ค้นหา"}
                  </button>
                </div>

                {barcodeNotFoundCode && (
                  <div className="space-y-2 rounded-2xl border border-amber bg-amber-soft/50 p-3.5">
                    <p className="text-xs font-bold text-amber">
                      ไม่พบบาร์โค้ด {barcodeNotFoundCode} ในฐานข้อมูล OpenFoodFacts
                    </p>
                    <p className="text-xs text-ink-secondary">
                      สินค้าไทยบางรายการยังไม่มีในฐานข้อมูลกลาง แนะนำให้ถ่ายรูปตารางฉลากโภชนาการให้ AI อ่านแทนครับ
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setBarcodeSubMode("label");
                        setBarcodeNotFoundCode(null);
                      }}
                      className="h-9 w-full rounded-xl bg-accent text-xs font-semibold text-on-accent"
                    >
                      ถ่ายรูปฉลากโภชนาการ (AI) แทน
                    </button>
                  </div>
                )}

                <p className="text-[11px] text-ink-muted">
                  ดึงข้อมูลจาก OpenFoodFacts ฟรี ไม่หักโควตา AI
                </p>
              </div>
            ) : (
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
                  className="flex w-full flex-col items-center justify-center gap-2 rounded-[14px] border border-border-subtle bg-canvas p-3 text-center transition-colors hover:border-border-accent"
                >
                  {compressed ? (
                    <div className="w-full space-y-2 text-left">
                      <div className="relative overflow-hidden rounded-xl border border-border-subtle bg-surface-elevated">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`data:${compressed.mimeType};base64,${compressed.base64}`}
                          alt="ภาพฉลากโภชนาการ"
                          className="h-36 w-full object-cover"
                        />
                        <span className="tnum absolute bottom-2 right-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">
                          {compressed.width}×{compressed.height} ·{" "}
                          {Math.round(compressed.blob.size / 1024)} KB
                        </span>
                      </div>
                      <p className="px-0.5 text-[10px] text-ink-muted">
                        พร้อมส่งให้ AI อ่านตารางข้อมูลโภชนาการ • แตะเพื่อเปลี่ยนรูป
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 py-3">
                      <FileText
                        className="h-6 w-6 text-ink-primary"
                        strokeWidth={1.8}
                      />
                      <p className="text-[13px] font-semibold text-ink-primary">
                        ถ่ายรูปตารางฉลากโภชนาการ (Nutrition Facts)
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        AI จะอ่านแคลอรี่และ Macro ต่อ 1 หน่วยบริโภคให้อัตโนมัติ
                      </p>
                    </div>
                  )}
                </button>

                <button
                  type="button"
                  disabled={busy || !compressed}
                  onClick={() => runAnalyze(false, "label")}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-45"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>
                    {busy ? "กำลังอ่านฉลาก..." : "อ่านฉลากโภชนาการด้วย AI"}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Text AI */}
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
                  className="h-10 w-full rounded-[10px] border border-border-subtle bg-surface-elevated px-2 text-xs font-semibold text-ink-primary focus-visible:border-border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/35"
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
