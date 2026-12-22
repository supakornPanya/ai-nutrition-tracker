"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

const OPTIONS = [
  { value: "system", label: "ตามระบบ", shortLabel: "ระบบ", Icon: Monitor },
  { value: "light", label: "สว่าง", shortLabel: "สว่าง", Icon: Sun },
  { value: "dark", label: "มืด", shortLabel: "มืด", Icon: Moon },
] as const;

const emptySubscribe = () => () => {};

interface ThemeToggleProps {
  compact?: boolean;
}

export function ThemeToggle({ compact = false }: ThemeToggleProps) {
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
      className={`grid grid-cols-3 border border-border-subtle ${
        compact
          ? "gap-0.5 rounded-[10px] bg-canvas p-0.5"
          : "gap-1 rounded-xl bg-surface p-1"
      }`}
    >
      {OPTIONS.map((opt) => {
        const active = current === opt.value;
        const Icon = opt.Icon;
        return (
          <button
            key={opt.value}
            type="button"
            title={opt.label}
            aria-label={opt.label}
            aria-pressed={active}
            onClick={() => setTheme(opt.value)}
            className={`flex items-center justify-center gap-1 transition-colors ${
              compact
                ? "rounded-lg px-1.5 py-1.5 text-[10px] font-semibold"
                : "rounded-lg px-3 py-2 text-xs font-semibold"
            } ${
              active
                ? "bg-accent text-on-accent"
                : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            {compact ? (
              <>
                <Icon aria-hidden="true" className="h-3 w-3 shrink-0" />
                <span>{opt.shortLabel}</span>
              </>
            ) : (
              opt.label
            )}
          </button>
        );
      })}
    </div>
  );
}
