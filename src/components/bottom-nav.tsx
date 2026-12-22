"use client";

import { Calendar, Plus, Scale, Settings, Utensils } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface BottomNavProps {
  onAddClick?: () => void;
}

export function BottomNav({ onAddClick }: BottomNavProps) {
  const pathname = usePathname();

  const navItem = (
    href: string,
    label: string,
    Icon: typeof Utensils,
    active: boolean
  ) => (
    <Link
      href={href}
      className={`flex w-14 flex-col items-center gap-1 py-1 text-[11px] transition-colors ${
        active
          ? "font-bold text-ink-primary"
          : "font-medium text-ink-muted hover:text-ink-secondary"
      }`}
    >
      <Icon
        aria-hidden="true"
        className="h-[18px] w-[18px]"
        strokeWidth={active ? 2.2 : 1.7}
      />
      <span>{label}</span>
    </Link>
  );

  return (
    <nav
      aria-label="เมนูหลัก"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border-subtle bg-surface/95 backdrop-blur-md lg:hidden"
    >
      <div className="mx-auto flex max-w-md items-center justify-between px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:max-w-2xl">
        {navItem("/", "บันทึก", Utensils, pathname === "/")}
        {navItem(
          "/history",
          "ประวัติ",
          Calendar,
          pathname.startsWith("/history")
        )}

        {onAddClick ? (
          <button
            type="button"
            onClick={onAddClick}
            aria-label="เพิ่มมื้ออาหาร"
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-on-accent transition-transform active:scale-95"
          >
            <Plus aria-hidden="true" className="h-5 w-5" strokeWidth={2.4} />
          </button>
        ) : (
          <Link
            href="/?add=1"
            aria-label="เพิ่มมื้ออาหาร"
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-on-accent transition-transform active:scale-95"
          >
            <Plus aria-hidden="true" className="h-5 w-5" strokeWidth={2.4} />
          </Link>
        )}

        {navItem("/body", "สัดส่วน", Scale, pathname.startsWith("/body"))}
        {navItem(
          "/settings",
          "ตั้งค่า",
          Settings,
          pathname.startsWith("/settings")
        )}
      </div>
    </nav>
  );
}
