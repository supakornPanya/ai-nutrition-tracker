import { AppShell } from "@/components/app-shell";
import { SkeletonBlock } from "@/components/skeletons";

export default function AdminLoading() {
  return (
    <AppShell isAdmin={true}>
      <div className="space-y-4 lg:space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <SkeletonBlock className="h-9 w-9 rounded-xl" />
            <div className="space-y-1.5">
              <SkeletonBlock className="h-5 w-40 rounded-lg" />
              <SkeletonBlock className="h-3 w-28 rounded" />
            </div>
          </div>
          <SkeletonBlock className="h-9 w-20 rounded-xl" />
        </div>

        <SkeletonBlock className="h-11 w-full rounded-xl lg:max-w-lg" />

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <SkeletonBlock key={idx} className="h-24 w-full rounded-2xl" />
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-6">
          <SkeletonBlock className="h-64 w-full rounded-2xl" />
          <div className="space-y-4">
            <SkeletonBlock className="h-44 w-full rounded-2xl" />
            <SkeletonBlock className="h-16 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
