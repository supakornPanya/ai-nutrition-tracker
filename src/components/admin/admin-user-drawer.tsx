"use client";

import { Eye, EyeOff, Image as ImageIcon, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { formatBytes, type AdminUserSummary } from "@/lib/admin-stats";
import { formatBkkTime, formatThaiShortDate } from "@/lib/ui-format";
import type { FoodSource, MealType } from "@/types/database";

interface AdminUserDrawerLog {
  id: string;
  menu_name: string;
  kcal: number;
  protein_g: number;
  carb_g: number;
  fat_g: number;
  source: FoodSource;
  meal_type: MealType;
  eaten_at: string;
  created_at: string;
  has_image: boolean;
}

interface AdminUserDrawerProps {
  user: AdminUserSummary;
  onClose: () => void;
}

const SOURCE_LABEL: Record<FoodSource, string> = {
  photo_ai: "Photo AI",
  barcode: "บาร์โค้ด",
  label_ai: "ฉลาก AI",
  text_ai: "Text AI",
  manual: "Manual",
  quick_add: "Quick Add",
};

export function AdminUserDrawer({ user, onClose }: AdminUserDrawerProps) {
  const [logs, setLogs] = useState<AdminUserDrawerLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revealedImages, setRevealedImages] = useState<Record<string, boolean>>(
    {}
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/admin/users/${encodeURIComponent(user.user_id)}/logs?limit=30`,
          { cache: "no-store" }
        );
        const data = await res.json().catch(() => null);
        if (!active) return;
        if (!res.ok || !data?.ok) {
          setError("ไม่สามารถโหลดรายการมื้ออาหารได้");
          return;
        }
        setLogs(data.logs ?? []);
      } catch {
        if (active) setError("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [user.user_id]);

  const toggleImage = (logId: string) => {
    setRevealedImages((prev) => ({ ...prev, [logId]: !prev[logId] }));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`รายละเอียดผู้ใช้ ${user.email}`}
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/65 backdrop-blur-[2px] md:items-center md:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-border-subtle bg-surface md:rounded-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-5 py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-sm font-bold text-ink-primary md:text-base">
                {user.email}
              </h2>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                  user.role === "admin"
                    ? "bg-teal/15 text-teal"
                    : "bg-surface-elevated text-ink-secondary"
                }`}
              >
                {user.role}
              </span>
            </div>
            <p className="tnum text-[11px] text-ink-muted">
              บันทึกทั้งหมด {user.totalLogs.toLocaleString("en-US")} มื้อ · รูปภาพ{" "}
              {user.imageCount} ไฟล์ ({formatBytes(user.storageBytes)})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดรายละเอียดผู้ใช้"
            className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-surface-elevated hover:text-ink-primary"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-2 border-b border-border-subtle bg-canvas/50 px-5 py-3 text-center">
          <div>
            <p className="text-[10px] text-ink-muted">โควตาวันนี้</p>
            <p className="tnum text-xs font-bold text-ink-primary">
              {user.role === "admin"
                ? "ไม่จำกัด"
                : `${user.effectiveDailyScans}/${user.dailyLimit}`}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-ink-muted">BYOK</p>
            <p className="text-xs font-bold text-ink-primary">
              {user.byokProviders.length > 0
                ? user.byokProviders.join(", ").toUpperCase()
                : "ไม่มี"}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-ink-muted">AI หลัก</p>
            <p className="text-xs font-bold uppercase text-ink-primary">
              {user.aiProvider}
            </p>
          </div>
        </div>

        {/* Logs List */}
        <div className="flex-1 overflow-y-auto px-5 py-4 overscroll-contain">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-bold text-ink-primary">
              รายการมื้ออาหารล่าสุด (ซ่อนรูปไว้โดยค่าเริ่มต้น)
            </h3>
            <span className="tnum text-[11px] text-ink-muted">
              {logs.length} รายการ
            </span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-ink-muted">
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              <span>กำลังโหลดรายการ...</span>
            </div>
          ) : error ? (
            <p className="rounded-xl border border-rose/30 bg-rose/10 px-4 py-3 text-xs text-rose">
              {error}
            </p>
          ) : logs.length === 0 ? (
            <p className="rounded-xl border border-border-subtle bg-canvas px-4 py-8 text-center text-xs text-ink-muted">
              ยังไม่มีรายการบันทึกอาหาร
            </p>
          ) : (
            <div className="divide-y divide-border-subtle border-y border-border-subtle">
              {logs.map((log) => {
                const isRevealed = Boolean(revealedImages[log.id]);
                const datePart = log.eaten_at
                  ? formatThaiShortDate(log.eaten_at.slice(0, 10))
                  : "—";
                return (
                  <div key={log.id} className="space-y-2 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-[13px] font-semibold text-ink-primary">
                            {log.menu_name}
                          </span>
                          <span className="rounded bg-surface-elevated px-1.5 py-0.5 text-[10px] font-medium text-ink-secondary">
                            {SOURCE_LABEL[log.source]}
                          </span>
                          {log.meal_type === "Buffet" && (
                            <span className="rounded bg-amber/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber">
                              Buffet
                            </span>
                          )}
                        </div>
                        <p className="tnum text-[11px] text-ink-muted">
                          {datePart} · {formatBkkTime(log.eaten_at)} · P{" "}
                          {log.protein_g}g · C {log.carb_g}g · F {log.fat_g}g
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <span className="tnum text-xs font-bold text-ink-primary">
                          {log.kcal.toLocaleString("en-US")} kcal
                        </span>
                        {log.has_image && (
                          <button
                            type="button"
                            onClick={() => toggleImage(log.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface-elevated px-2 py-1 text-[10px] font-semibold text-ink-secondary transition-colors hover:border-border-accent hover:text-ink-primary"
                          >
                            {isRevealed ? (
                              <>
                                <EyeOff
                                  aria-hidden="true"
                                  className="h-3 w-3"
                                />
                                <span>ซ่อนรูป</span>
                              </>
                            ) : (
                              <>
                                <Eye aria-hidden="true" className="h-3 w-3" />
                                <span>ดูรูป</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {log.has_image && isRevealed && (
                      <div className="overflow-hidden rounded-xl border border-border-subtle bg-canvas p-2">
                        <div className="mb-1.5 flex items-center gap-1 text-[10px] text-ink-muted">
                          <ImageIcon aria-hidden="true" className="h-3 w-3" />
                          <span>รูปภาพโหลดแบบ on-demand ผ่านสิทธิ์ Admin</span>
                        </div>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/api/admin/food-logs/${encodeURIComponent(log.id)}/image`}
                          alt={log.menu_name}
                          loading="lazy"
                          className="max-h-60 w-full rounded-lg object-contain"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
