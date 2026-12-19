import type { ReactNode } from "react";
import { BottomNav } from "@/components/bottom-nav";

interface AppShellProps {
  children: ReactNode;
  onAddClick?: () => void;
}

export function AppShell({ children, onAddClick }: AppShellProps) {
  return (
    <div className="min-h-dvh bg-canvas text-ink-primary">
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 pb-28 pt-5">
        {children}
      </main>
      <BottomNav onAddClick={onAddClick} />
    </div>
  );
}
