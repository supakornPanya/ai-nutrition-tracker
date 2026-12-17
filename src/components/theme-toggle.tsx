"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

const OPTIONS = [
  { value: "system", label: "ตามระบบ" },
  { value: "light", label: "สว่าง" },
  { value: "dark", label: "มืด" },
] as const;

const emptySubscribe = () => () => {};

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const current = mounted ? theme ?? "system" : "system";

  return (
    <div
      role="group"
      aria-label="ธีมหน้าจอ"
      className="grid grid-cols-3 gap-1 rounded-xl border border-border-subtle bg-surface p-1"
    >
      {OPTIONS.map((opt) => {
        const active = current === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setTheme(opt.value)}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
              active
                ? "bg-accent text-on-accent"
                : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
