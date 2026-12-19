import { redirect } from "next/navigation";
import type { FoodLogWithSignedUrl } from "@/app/api/food-logs/route";
import { DailyFoodLog } from "@/components/daily-food-log";
import {
  getBangkokDayRangeUtc,
  getMondayWeekStartBkk,
  getWeekDateKeys,
  toBangkokDateKey,
} from "@/lib/date-bkk";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { FoodLog, UserProfile } from "@/types/database";

interface HomePageProps {
  searchParams: Promise<{ date?: string; add?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  if (!isSupabaseConfigured()) {
    redirect("/login?setup=missing-env");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const params = await searchParams;
  const dateKey =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : toBangkokDateKey(new Date());

  const { startIso, endIso } = getBangkokDayRangeUtc(dateKey);
  const weekKeys = getWeekDateKeys(getMondayWeekStartBkk(dateKey));
  const weekStartIso = getBangkokDayRangeUtc(weekKeys[0]).startIso;
  const weekEndIso = getBangkokDayRangeUtc(weekKeys[6]).endIso;

  const [profileRes, dayRes, weekRes, favRes, recentRes] = await Promise.all([
    supabase
      .from("user_profiles")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle<UserProfile>(),
    supabase
      .from("food_logs")
      .select("*")
      .eq("user_id", user.id)
      .gte("eaten_at", startIso)
      .lte("eaten_at", endIso)
      .order("eaten_at", { ascending: true }),
    supabase
      .from("food_logs")
      .select("eaten_at")
      .eq("user_id", user.id)
      .gte("eaten_at", weekStartIso)
      .lte("eaten_at", weekEndIso),
    supabase
      .from("food_logs")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_favorite", true)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("food_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const dayLogs = (dayRes.data ?? []) as FoodLog[];
  const paths = Array.from(
    new Set(
      dayLogs
        .map((l) => l.image_path)
        .filter((p): p is string => typeof p === "string" && p.length > 0)
    )
  );

  const signedUrlMap = new Map<string, string>();
  if (paths.length > 0) {
    const { data: signed } = await supabase.storage
      .from("food-images")
      .createSignedUrls(paths, 3600);
    for (const item of signed ?? []) {
      if (item.path && item.signedUrl) {
        signedUrlMap.set(item.path, item.signedUrl);
      }
    }
  }

  const initialLogs: FoodLogWithSignedUrl[] = dayLogs.map((l) => ({
    ...l,
    signed_image_url: l.image_path
      ? signedUrlMap.get(l.image_path) ?? null
      : null,
  }));

  const loggedDateKeys = Array.from(
    new Set(
      (weekRes.data ?? []).map((r: { eaten_at: string }) =>
        toBangkokDateKey(r.eaten_at)
      )
    )
  );

  const seenMenus = new Set<string>();
  const recent: FoodLog[] = [];
  for (const row of (recentRes.data ?? []) as FoodLog[]) {
    const key = row.menu_name.trim().toLowerCase();
    if (!seenMenus.has(key)) {
      seenMenus.add(key);
      recent.push(row);
      if (recent.length >= 15) break;
    }
  }

  return (
    <DailyFoodLog
      initialDateKey={dateKey}
      initialProfile={profileRes.data ?? null}
      initialLogs={initialLogs}
      initialLoggedDateKeys={loggedDateKeys}
      initialFavorites={(favRes.data ?? []) as FoodLog[]}
      initialRecent={recent}
      openAddInitially={params.add === "1"}
    />
  );
}
