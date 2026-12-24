import type { ReactNode } from "react";
import { BottomNav } from "@/components/bottom-nav";
import { DesktopSidebar } from "@/components/desktop-sidebar";

interface AppShellProps {
  children: ReactNode;
  onAddClick?: () => void;
  quotaBadge?: { label: string; exhausted: boolean };
  isAdmin?: boolean;
}

export function AppShell({
  children,
  onAddClick,
  quotaBadge,
  isAdmin = false,
}: AppShellProps) {
  return (
    <div className="min-h-dvh bg-canvas text-ink-primary lg:pl-60">
      <DesktopSidebar
        onAddClick={onAddClick}
        quotaBadge={quotaBadge}
        isAdmin={isAdmin}
      />
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 pb-28 pt-5 md:max-w-2xl md:px-6 lg:max-w-[1200px] lg:gap-6 lg:px-8 lg:pb-12 lg:pt-8">
        {children}
      </main>
      <BottomNav onAddClick={onAddClick} />
    </div>
  );
}
