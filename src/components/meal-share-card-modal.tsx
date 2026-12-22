"use client";

import { Check, Copy, Download, Share2, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { FoodLogWithSignedUrl } from "@/app/api/food-logs/route";
import { toBangkokDateKey } from "@/lib/date-bkk";
import { formatBkkTime, formatThaiShortDate } from "@/lib/ui-format";

interface MealShareCardModalProps {
  log: FoodLogWithSignedUrl;
  onClose: () => void;
}

type ShareCardStyle = "photo" | "stat";

function roundMacro(n: number): string {
  const num = Number(n) || 0;
  return Number.isInteger(num)
    ? String(num)
    : (Math.round(num * 10) / 10).toString();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image load failed"));
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number
) {
  const imgRatio = img.width / img.height;
  const canvasRatio = w / h;
  let drawW = w;
  let drawH = h;
  let offsetX = 0;
  let offsetY = 0;

  if (imgRatio > canvasRatio) {
    drawW = h * imgRatio;
    offsetX = (w - drawW) / 2;
  } else {
    drawH = w / imgRatio;
    offsetY = (h - drawH) / 2;
  }
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

export function MealShareCardModal({ log, onClose }: MealShareCardModalProps) {
  const hasPhoto = Boolean(log.image_path);
  const [cardStyle, setCardStyle] = useState<ShareCardStyle>(
    hasPhoto ? "photo" : "stat"
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pngBlob, setPngBlob] = useState<Blob | null>(null);
  const [rendering, setRendering] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const dateKey = toBangkokDateKey(log.eaten_at);
  const dateDisplay = `${formatThaiShortDate(dateKey)} · ${formatBkkTime(
    log.eaten_at
  )} น.`;

  useEffect(() => {
    let cancelled = false;

    async function renderCard() {
      setRendering(true);
      const W = 1080;
      const H = 1350;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Base background (True Graphite)
      ctx.fillStyle = "#09090B";
      ctx.fillRect(0, 0, W, H);

      if (cardStyle === "photo" && log.image_path) {
        try {
          const img = await loadImage(`/api/food-logs/${log.id}/image`);
          if (cancelled) return;
          drawCoverImage(ctx, img, W, H);

          // Dark Strava-style gradient overlay for sharp contrast
          const grad = ctx.createLinearGradient(0, 0, 0, H);
          grad.addColorStop(0, "rgba(9,9,11,0.55)");
          grad.addColorStop(0.32, "rgba(9,9,11,0.08)");
          grad.addColorStop(0.62, "rgba(9,9,11,0.72)");
          grad.addColorStop(1, "rgba(9,9,11,0.96)");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, W, H);
        } catch {
          ctx.fillStyle = "#121215";
          ctx.fillRect(0, 0, W, H);
        }
      } else {
        // Clean Athletic Stat Card background
        ctx.fillStyle = "#121215";
        drawRoundedRect(ctx, 48, 48, W - 96, H - 96, 48);
        ctx.fill();
        ctx.strokeStyle = "#26262B";
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      const padX = 88;
      // Header brand pill
      ctx.fillStyle = "#F5F5F7";
      drawRoundedRect(ctx, padX, 92, 232, 54, 27);
      ctx.fill();
      ctx.fillStyle = "#09090B";
      ctx.font = "700 24px Inter, sans-serif";
      ctx.textBaseline = "middle";
      ctx.fillText("MACROLENS", padX + 38, 119);

      // Date top right
      ctx.fillStyle = "#D4D4D8";
      ctx.font = "600 28px 'Noto Sans Thai', Inter, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(dateDisplay, W - padX, 119);
      ctx.textAlign = "left";

      // Stat Card optional breakdown preview in middle
      if (cardStyle === "stat" && log.breakdown && log.breakdown.length > 0) {
        let rowY = 260;
        ctx.fillStyle = "#71717A";
        ctx.font = "600 26px 'Noto Sans Thai', sans-serif";
        ctx.fillText("ส่วนประกอบสำคัญ", padX, rowY);
        rowY += 54;

        for (const item of log.breakdown.slice(0, 4)) {
          ctx.fillStyle = "#1C1C20";
          drawRoundedRect(ctx, padX, rowY - 28, W - padX * 2, 74, 18);
          ctx.fill();

          ctx.fillStyle = "#F5F5F7";
          ctx.font = "600 28px 'Noto Sans Thai', sans-serif";
          ctx.fillText(item.item.slice(0, 26), padX + 28, rowY + 10);

          ctx.fillStyle = "#A1A1AA";
          ctx.font = "700 28px Inter, sans-serif";
          ctx.textAlign = "right";
          ctx.fillText(`${item.kcal} kcal`, W - padX - 28, rowY + 10);
          ctx.textAlign = "left";
          rowY += 94;
        }
      }

      // Bottom Telemetry Block
      const titleY = H - 415;
      ctx.fillStyle = "#F5F5F7";
      ctx.font = "700 52px 'Noto Sans Thai', Inter, sans-serif";
      ctx.fillText(log.menu_name.slice(0, 24), padX, titleY);

      // Huge Calorie Number
      ctx.fillStyle = "#F5F5F7";
      ctx.font = "700 132px Inter, sans-serif";
      const kcalStr = log.kcal.toLocaleString("en-US");
      ctx.fillText(kcalStr, padX, titleY + 115);
      const kcalWidth = ctx.measureText(kcalStr).width;
      ctx.fillStyle = "#A1A1AA";
      ctx.font = "600 42px Inter, sans-serif";
      ctx.fillText("kcal", padX + kcalWidth + 20, titleY + 135);

      // 3 Macro Columns
      const colW = (W - padX * 2) / 3;
      const macroY = titleY + 225;
      const macros = [
        { label: "โปรตีน", value: `${roundMacro(log.protein_g)}g`, color: "#52B788" },
        { label: "คาร์บ", value: `${roundMacro(log.carb_g)}g`, color: "#D49A3A" },
        { label: "ไขมัน", value: `${roundMacro(log.fat_g)}g`, color: "#D96B6B" },
      ];
      macros.forEach((m, idx) => {
        const mx = padX + colW * idx;
        ctx.fillStyle = m.color;
        ctx.font = "600 28px 'Noto Sans Thai', sans-serif";
        ctx.fillText(m.label, mx, macroY);
        ctx.fillStyle = "#F5F5F7";
        ctx.font = "700 54px Inter, sans-serif";
        ctx.fillText(m.value, mx, macroY + 56);
      });

      // 3-Color Strava Macro Split Bar
      const barY = H - 96;
      const barW = W - padX * 2;
      const barH = 18;
      ctx.fillStyle = "#26262B";
      drawRoundedRect(ctx, padX, barY, barW, barH, 9);
      ctx.fill();

      const pKcal = Math.max(0, (Number(log.protein_g) || 0) * 4);
      const cKcal = Math.max(0, (Number(log.carb_g) || 0) * 4);
      const fKcal = Math.max(0, (Number(log.fat_g) || 0) * 9);
      const totalMacroKcal = pKcal + cKcal + fKcal;

      if (totalMacroKcal > 0) {
        ctx.save();
        drawRoundedRect(ctx, padX, barY, barW, barH, 9);
        ctx.clip();
        let bx = padX;
        const pW = (pKcal / totalMacroKcal) * barW;
        const cW = (cKcal / totalMacroKcal) * barW;
        const fW = (fKcal / totalMacroKcal) * barW;

        ctx.fillStyle = "#52B788";
        ctx.fillRect(bx, barY, pW, barH);
        bx += pW;
        ctx.fillStyle = "#D49A3A";
        ctx.fillRect(bx, barY, cW, barH);
        bx += cW;
        ctx.fillStyle = "#D96B6B";
        ctx.fillRect(bx, barY, fW, barH);
        ctx.restore();
      }

      if (cancelled) return;
      const dataUrl = canvas.toDataURL("image/png");
      setPreviewUrl(dataUrl);
      canvas.toBlob((blob) => {
        if (!cancelled) {
          setPngBlob(blob);
          setRendering(false);
        }
      }, "image/png");
    }

    void renderCard();
    return () => {
      cancelled = true;
    };
  }, [cardStyle, dateDisplay, log]);

  function buildShareText(): string {
    const lines = [
      `🍽 ${log.menu_name} (${dateDisplay})`,
      `🔥 ${log.kcal} kcal | โปรตีน ${roundMacro(log.protein_g)}g · คาร์บ ${roundMacro(log.carb_g)}g · ไขมัน ${roundMacro(log.fat_g)}g`,
    ];
    if (log.breakdown && log.breakdown.length > 0) {
      lines.push("ส่วนประกอบ:");
      for (const b of log.breakdown.slice(0, 8)) {
        lines.push(`- ${b.item} (${b.portion}): ${b.kcal} kcal`);
      }
    }
    lines.push("บันทึกด้วย MacroLens");
    return lines.join("\n");
  }

  function handleDownloadPng() {
    if (!previewUrl) return;
    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = `macrolens-${dateKey}-${log.id.slice(0, 6)}.png`;
    link.click();
  }

  async function handleNativeShare() {
    const text = buildShareText();
    if (pngBlob && typeof navigator !== "undefined" && navigator.share) {
      const file = new File(
        [pngBlob],
        `macrolens-${dateKey}-${log.id.slice(0, 6)}.png`,
        { type: "image/png" }
      );
      try {
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ title: log.menu_name, text, files: [file] });
          return;
        }
        await navigator.share({ title: log.menu_name, text });
        return;
      } catch {
        // User cancelled or share unsupported — fallback gracefully
      }
    }
    handleDownloadPng();
  }

  async function handleCopyText() {
    try {
      await navigator.clipboard.writeText(buildShareText());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="แชร์เมนูอาหาร"
      onClick={onClose}
      className="fixed inset-0 z-[65] flex items-end justify-center bg-black/75 backdrop-blur-[2px] md:items-center md:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[94dvh] w-full max-w-md space-y-3 overflow-y-auto overscroll-contain rounded-t-[24px] border-t border-border-subtle bg-surface px-4 pb-8 pt-4 md:max-h-[90dvh] md:max-w-2xl md:rounded-2xl md:border md:p-6"
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-ink-primary">แชร์เมนูอาหาร</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าแชร์"
            className="rounded-lg p-1 text-ink-muted hover:text-ink-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-[260px_minmax(0,1fr)] md:items-start md:gap-6">
          {/* Canvas PNG Preview */}
          <div className="overflow-hidden rounded-[20px] border border-border-subtle bg-canvas">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={`การ์ดแชร์ ${log.menu_name}`}
                className="mx-auto max-h-[52dvh] w-auto object-contain md:max-h-[60dvh]"
              />
            ) : (
              <div className="flex h-72 items-center justify-center text-xs text-ink-muted">
                {rendering ? "กำลังสร้างการ์ดแชร์…" : "ไม่พบตัวอย่างการ์ด"}
              </div>
            )}
          </div>

          <div className="space-y-3">
            {/* Style Switcher */}
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-elevated p-1">
              <button
                type="button"
                disabled={!hasPhoto}
                onClick={() => setCardStyle("photo")}
                className={`rounded-[9px] py-2 text-[11px] transition-colors disabled:opacity-40 ${
                  cardStyle === "photo"
                    ? "bg-accent font-bold text-on-accent"
                    : "font-semibold text-ink-secondary"
                }`}
              >
                Photo Overlay (Strava)
              </button>
              <button
                type="button"
                onClick={() => setCardStyle("stat")}
                className={`rounded-[9px] py-2 text-[11px] transition-colors ${
                  cardStyle === "stat"
                    ? "bg-accent font-bold text-on-accent"
                    : "font-semibold text-ink-secondary"
                }`}
              >
                Stat Card (คลีน)
              </button>
            </div>

            {/* Actions */}
            <button
              type="button"
              disabled={rendering}
              onClick={handleNativeShare}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-xs font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <Share2 className="h-4 w-4" />
              <span>แชร์ลงแอป</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!previewUrl}
                onClick={handleDownloadPng}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated text-xs font-semibold text-ink-primary hover:border-border-accent disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>บันทึก PNG</span>
              </button>
              <button
                type="button"
                onClick={handleCopyText}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated text-xs font-semibold text-ink-primary hover:border-border-accent"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-teal" />
                    <span className="text-teal">คัดลอกแล้ว</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>คัดลอกข้อความ</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
