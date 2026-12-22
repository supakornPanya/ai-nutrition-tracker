import { AppShell } from "@/components/app-shell";

interface SkeletonBlockProps {
  className?: string;
}

export function SkeletonBlock({ className = "" }: SkeletonBlockProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-surface-elevated ${className}`}
    />
  );
}

export function MealListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="กำลังโหลดรายการอาหาร"
      className="divide-y divide-border-subtle border-y border-border-subtle"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-2.5 py-3">
          <SkeletonBlock className="h-3 w-9 shrink-0 rounded" />
          <SkeletonBlock className="h-12 w-12 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <SkeletonBlock
              className={`h-3.5 rounded ${idx % 2 === 0 ? "w-3/4" : "w-2/3"}`}
            />
            <SkeletonBlock className="h-2.5 w-1/2 rounded opacity-80" />
            <SkeletonBlock className="h-1 w-4/5 rounded-full opacity-60" />
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <SkeletonBlock className="h-3.5 w-10 rounded" />
            <SkeletonBlock className="h-2.5 w-6 rounded opacity-70" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DailyLogSkeleton() {
  return (
    <AppShell>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start lg:gap-9">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex h-9 items-center justify-between">
            <SkeletonBlock className="h-6 w-28 rounded-lg" />
            <SkeletonBlock className="h-4 w-16 rounded-full" />
          </div>

          {/* 7-day Week Strip */}
          <div className="grid grid-cols-7 gap-1.5 py-0.5">
            {Array.from({ length: 7 }).map((_, idx) => (
              <SkeletonBlock
                key={idx}
                className={`h-14 w-full rounded-xl ${idx === 3 ? "opacity-100" : "opacity-65"}`}
              />
            ))}
          </div>

          {/* Hero Calorie & Macro Card */}
          <div className="space-y-3.5 rounded-[18px] border border-border-subtle bg-surface p-[18px]">
            <div className="flex items-center justify-between gap-2">
              <SkeletonBlock className="h-8 w-36 rounded-lg" />
              <SkeletonBlock className="h-4 w-16 rounded-md opacity-80" />
            </div>
            <SkeletonBlock className="h-[7px] w-full rounded-full opacity-75" />
            <div className="grid grid-cols-3 gap-3.5 border-t border-border-subtle pt-3.5">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="space-y-2">
                  <SkeletonBlock className="h-2.5 w-12 rounded opacity-75" />
                  <SkeletonBlock className="h-5 w-16 rounded-md" />
                  <SkeletonBlock className="h-1 w-full rounded-full opacity-60" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Meal list */}
        <div className="space-y-2 pt-2 lg:pt-0">
          <div className="flex items-center justify-between">
            <SkeletonBlock className="h-4 w-24 rounded" />
            <SkeletonBlock className="h-3 w-14 rounded opacity-75" />
          </div>
          <MealListSkeleton count={4} />
        </div>
      </div>
    </AppShell>
  );
}

export function HistoryCalendarSkeleton() {
  return (
    <div aria-busy="true" aria-label="กำลังโหลดปฏิทินสถิติ" className="space-y-3">
      {/* Month nav */}
      <div className="flex items-center justify-between">
        <SkeletonBlock className="h-8 w-8 rounded-lg" />
        <SkeletonBlock className="h-4 w-28 rounded" />
        <SkeletonBlock className="h-8 w-8 rounded-lg" />
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: 7 }).map((_, idx) => (
          <SkeletonBlock key={idx} className="mx-auto h-3 w-5 rounded opacity-60" />
        ))}
      </div>

      {/* Calendar grid */}
      <div className="space-y-1.5">
        {Array.from({ length: 5 }).map((_, wk) => (
          <div key={wk} className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: 7 }).map((__, d) => (
              <SkeletonBlock key={d} className="h-11 w-full rounded-[10px]" />
            ))}
          </div>
        ))}
      </div>

      {/* Selected Week Summary Card */}
      <div className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-4">
        <div className="flex items-center justify-between">
          <SkeletonBlock className="h-3.5 w-36 rounded" />
          <SkeletonBlock className="h-4 w-12 rounded-full opacity-75" />
        </div>
        <div className="grid grid-cols-2 gap-3.5">
          <div className="space-y-1.5">
            <SkeletonBlock className="h-2.5 w-20 rounded opacity-75" />
            <SkeletonBlock className="h-6 w-16 rounded" />
          </div>
          <div className="space-y-1.5">
            <SkeletonBlock className="h-2.5 w-20 rounded opacity-75" />
            <SkeletonBlock className="h-6 w-16 rounded" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3.5 border-t border-border-subtle pt-3">
          <SkeletonBlock className="h-5 w-20 rounded" />
          <SkeletonBlock className="h-5 w-20 rounded" />
        </div>
      </div>
    </div>
  );
}

export function HistoryListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div aria-busy="true" aria-label="กำลังโหลดรายการประวัติ" className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <SkeletonBlock key={idx} className="h-6 w-16 rounded-full" />
        ))}
      </div>
      <MealListSkeleton count={count} />
    </div>
  );
}

export function HistoryPageSkeleton() {
  return (
    <AppShell>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex h-9 items-center justify-between gap-3">
          <SkeletonBlock className="h-6 w-20 rounded-lg" />
          <SkeletonBlock className="h-4 w-16 rounded-full" />
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <SkeletonBlock className="h-10 w-full rounded-xl lg:w-72" />
          <SkeletonBlock className="h-10 w-full rounded-xl sm:w-44" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.15fr)_380px] lg:items-start lg:gap-8">
        <HistoryCalendarSkeleton />
        <div className="hidden space-y-3 rounded-2xl border border-border-subtle bg-surface p-5 lg:block">
          <SkeletonBlock className="h-6 w-32 rounded-lg" />
          <MealListSkeleton count={3} />
        </div>
      </div>
    </AppShell>
  );
}

export function BodyMetricsSkeleton() {
  return (
    <AppShell>
      <div className="flex h-9 items-center justify-between">
        <SkeletonBlock className="h-6 w-28 rounded-lg" />
        <SkeletonBlock className="h-4 w-16 rounded-full" />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8">
        <div className="space-y-4">
          <div className="flex items-start justify-between rounded-[18px] border border-border-subtle bg-surface p-4">
            <div className="space-y-2">
              <SkeletonBlock className="h-3 w-20 rounded opacity-75" />
              <SkeletonBlock className="h-7 w-24 rounded-lg" />
              <SkeletonBlock className="h-3 w-28 rounded opacity-70" />
            </div>
            <div className="flex flex-col items-end space-y-2">
              <SkeletonBlock className="h-3 w-24 rounded opacity-75" />
              <SkeletonBlock className="h-7 w-20 rounded-lg" />
              <SkeletonBlock className="h-3 w-24 rounded opacity-70" />
            </div>
          </div>
          <div className="space-y-2 rounded-2xl border border-border-subtle bg-surface p-4">
            <div className="flex items-center justify-between">
              <SkeletonBlock className="h-3.5 w-32 rounded" />
              <SkeletonBlock className="h-3.5 w-20 rounded" />
            </div>
            <SkeletonBlock className="h-10 w-full rounded-lg opacity-75 lg:h-16" />
          </div>
          <div className="space-y-2.5 pt-1">
            {Array.from({ length: 4 }).map((_, idx) => (
              <SkeletonBlock key={idx} className="h-8 w-full rounded-lg" />
            ))}
          </div>
        </div>
        <div className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-4">
          <div className="flex items-center justify-between">
            <SkeletonBlock className="h-4 w-24 rounded" />
            <SkeletonBlock className="h-7 w-28 rounded-lg" />
          </div>
          <div className="grid grid-cols-3 gap-2 lg:grid-cols-2">
            <SkeletonBlock className="h-16 w-full rounded-[10px]" />
            <SkeletonBlock className="h-16 w-full rounded-[10px]" />
            <SkeletonBlock className="h-16 w-full rounded-[10px] lg:col-span-2" />
          </div>
          <SkeletonBlock className="h-10 w-full rounded-xl" />
        </div>
      </div>
    </AppShell>
  );
}

export function SettingsSkeleton() {
  return (
    <AppShell>
      <div className="flex h-9 items-center justify-between">
        <SkeletonBlock className="h-6 w-20 rounded-lg" />
        <SkeletonBlock className="h-4 w-20 rounded-full" />
      </div>
      <div className="flex items-center gap-3 rounded-2xl border border-border-subtle bg-surface p-4">
        <SkeletonBlock className="h-10 w-10 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2">
          <SkeletonBlock className="h-3.5 w-2/3 rounded" />
          <SkeletonBlock className="h-2.5 w-1/2 rounded opacity-75" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start lg:gap-8">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-4"
          >
            <SkeletonBlock className="h-4 w-36 rounded" />
            <SkeletonBlock className="h-10 w-full rounded-xl" />
            <SkeletonBlock className="h-10 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </AppShell>
  );
}
