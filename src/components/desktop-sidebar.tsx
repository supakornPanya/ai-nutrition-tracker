"use client";

import {
  Calendar,
  Keyboard,
  Plus,
  Scale,
  Settings,
  ShieldCheck,
  Utensils,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { useDesktopShortcuts } from "@/lib/use-desktop-shortcuts";

interface DesktopSidebarProps {
  onAddClick?: () => void;
  quotaBadge?: { label: string; exhausted: boolean };
  isAdmin?: boolean;
}

const SHORTCUTS = [
  { keys: ["N"], label: "เพิ่มมื้ออาหาร" },
  { keys: ["←", "→"], label: "เปลี่ยนวัน (หน้าบันทึก)" },
  { keys: ["Ctrl", "V"], label: "วางรูปอาหาร (หน้าเพิ่มมื้อ)" },
  { keys: ["Esc"], label: "ปิดหน้าต่าง / Dialog" },
  { keys: ["?"], label: "เปิดคู่มือคีย์ลัดนี้" },
] as const;

export function DesktopSidebar({
  onAddClick,
  quotaBadge,
  isAdmin = false,
}: DesktopSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [showShortcuts, setShowShortcuts] = useState(false);

  useDesktopShortcuts({
    onAdd: () => {
      if (onAddClick) {
        onAddClick();
      } else {
        router.push("/?add=1");
      }
    },
    onHelp: () => setShowShortcuts(true),
  });

  useEffect(() => {
    if (!showShortcuts) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowShortcuts(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showShortcuts]);

  const navItem = (
    href: string,
    label: string,
    Icon: typeof Utensils,
    active: boolean
  ) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex h-10 items-center gap-2.5 rounded-[11px] px-3 text-[13px] transition-colors ${
        active
          ? "border border-border-subtle bg-accent-soft font-bold text-ink-primary"
          : "border border-transparent font-medium text-ink-secondary hover:bg-surface-elevated/60 hover:text-ink-primary"
      }`}
    >
      <Icon
        aria-hidden="true"
        className={`h-[17px] w-[17px] shrink-0 ${
          active ? "text-ink-primary" : "text-ink-muted"
        }`}
        strokeWidth={active ? 2.2 : 1.7}
      />
      <span>{label}</span>
    </Link>
  );

  return (
    <>
      <aside
        aria-label="แถบนำทางเดสก์ท็อป"
        className="hidden border-r border-border-subtle bg-surface px-4 py-5 lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex lg:w-60 lg:flex-col lg:justify-between"
      >
        <div className="space-y-5">
          {/* Brand Header */}
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl px-1 py-0.5 transition-opacity hover:opacity-85"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-border-subtle bg-surface-elevated">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-[18px] w-[18px] text-ink-primary"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="8" />
                <circle cx="12" cy="12" r="3.2" />
              </svg>
            </div>
            <div className="min-w-0">
              <span className="tnum block text-[15px] font-bold leading-tight text-ink-primary">
                MacroLens
              </span>
              <span className="block text-[10px] font-medium text-ink-muted">
                Telemetry Tracker
              </span>
            </div>
          </Link>

          {/* Primary CTA */}
          {onAddClick ? (
            <button
              type="button"
              onClick={onAddClick}
              className="flex h-[42px] w-full items-center justify-between rounded-xl bg-accent px-3.5 text-[13px] font-semibold text-on-accent transition-opacity hover:opacity-90 active:scale-[0.99]"
            >
              <span className="flex items-center gap-2">
                <Plus aria-hidden="true" className="h-4 w-4" strokeWidth={2.4} />
                <span>เพิ่มมื้ออาหาร</span>
              </span>
              <kbd className="tnum rounded-md bg-on-accent/15 px-1.5 py-0.5 text-[10px] font-bold text-on-accent">
                N
              </kbd>
            </button>
          ) : (
            <Link
              href="/?add=1"
              className="flex h-[42px] w-full items-center justify-between rounded-xl bg-accent px-3.5 text-[13px] font-semibold text-on-accent transition-opacity hover:opacity-90"
            >
              <span className="flex items-center gap-2">
                <Plus aria-hidden="true" className="h-4 w-4" strokeWidth={2.4} />
                <span>เพิ่มมื้ออาหาร</span>
              </span>
              <kbd className="tnum rounded-md bg-on-accent/15 px-1.5 py-0.5 text-[10px] font-bold text-on-accent">
                N
              </kbd>
            </Link>
          )}

          {/* Navigation Links */}
          <nav aria-label="เมนูหลัก" className="space-y-1">
            {navItem("/", "บันทึก", Utensils, pathname === "/")}
            {navItem(
              "/history",
              "ประวัติ",
              Calendar,
              pathname.startsWith("/history")
            )}
            {navItem("/body", "สัดส่วน", Scale, pathname.startsWith("/body"))}
            {navItem(
              "/settings",
              "ตั้งค่า",
              Settings,
              pathname.startsWith("/settings")
            )}
            {isAdmin &&
              navItem(
                "/admin",
                "Admin",
                ShieldCheck,
                pathname.startsWith("/admin")
              )}
          </nav>
        </div>

        {/* Footer Controls */}
        <div className="space-y-2.5 border-t border-border-subtle pt-3.5">
          {quotaBadge && (
            <div className="flex items-center justify-between rounded-[10px] bg-surface-elevated px-2.5 py-1.5 text-[11px]">
              <span className="flex items-center gap-1.5 font-medium text-ink-secondary">
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    quotaBadge.exhausted ? "bg-rose" : "bg-teal"
                  }`}
                />
                <span>โควตา AI</span>
              </span>
              <span className="tnum font-bold text-ink-primary">
                {quotaBadge.label}
              </span>
            </div>
          )}

          <ThemeToggle compact />

          <button
            type="button"
            onClick={() => setShowShortcuts(true)}
            className="flex w-full items-center justify-between rounded-[10px] px-2.5 py-1.5 text-[11px] font-medium text-ink-muted transition-colors hover:bg-surface-elevated/60 hover:text-ink-primary"
          >
            <span className="flex items-center gap-1.5">
              <Keyboard aria-hidden="true" className="h-3.5 w-3.5" />
              <span>คีย์ลัด Desktop</span>
            </span>
            <kbd className="tnum rounded border border-border-subtle bg-surface-elevated px-1.5 py-0.5 text-[10px] font-bold text-ink-secondary">
              ?
            </kbd>
          </button>
        </div>
      </aside>

      {/* Keyboard Shortcuts Help Dialog */}
      {showShortcuts && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="คีย์ลัด Desktop"
          onClick={() => setShowShortcuts(false)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-6 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-border-subtle bg-surface p-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink-primary">
                คีย์ลัด Desktop
              </h2>
              <button
                type="button"
                onClick={() => setShowShortcuts(false)}
                aria-label="ปิดคู่มือคีย์ลัด"
                className="rounded-lg p-1 text-ink-muted hover:text-ink-primary"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>

            <div className="divide-y divide-border-subtle border-y border-border-subtle">
              {SHORTCUTS.map((s) => (
                <div
                  key={s.label}
                  className="flex items-center justify-between py-2.5 text-xs"
                >
                  <span className="text-ink-secondary">{s.label}</span>
                  <span className="flex items-center gap-1">
                    {s.keys.map((k) => (
                      <kbd
                        key={k}
                        className="tnum rounded-md border border-border-subtle bg-surface-elevated px-2 py-0.5 text-[10px] font-bold text-ink-primary"
                      >
                        {k}
                      </kbd>
                    ))}
                  </span>
                </div>
              ))}
            </div>

            <p className="text-[11px] leading-relaxed text-ink-muted">
              คีย์ลัดจะปิดอัตโนมัติขณะพิมพ์ข้อความในช่องกรอกข้อมูลหรือใช้งาน IME ภาษาไทย
            </p>
          </div>
        </div>
      )}
    </>
  );
}
