import { toBangkokDateKey } from "@/lib/date-bkk";
import type { UserProfile } from "@/types/database";

const THAI_MONTHS_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

const THAI_WEEKDAYS_SHORT = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

/**
 * Formats `YYYY-MM-DD` as e.g. `พฤ. 17 ธ.ค.`
 */
export function formatThaiShortDate(dateKey: string): string {
  const [y, m, day] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, day));
  const dow = THAI_WEEKDAYS_SHORT[utc.getUTCDay()];
  const month = THAI_MONTHS_SHORT[m - 1] ?? "";
  return `${dow}. ${day} ${month}`;
}

/**
 * Returns Thai short weekday letter (`จ`..`อา`) and day number (`14`) for a `YYYY-MM-DD` key.
 */
export function getThaiWeekdayAndDay(dateKey: string): {
  weekday: string;
  dayNum: string;
} {
  const [y, m, day] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, day));
  return {
    weekday: THAI_WEEKDAYS_SHORT[utc.getUTCDay()],
    dayNum: String(day),
  };
}

/**
 * Formats an ISO timestamp as `HH:MM` in `Asia/Bangkok`.
 */
export function formatBkkTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--";
  const bkk = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  const hh = String(bkk.getUTCHours()).padStart(2, "0");
  const mm = String(bkk.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Converts an ISO timestamp to `YYYY-MM-DDTHH:mm` in `Asia/Bangkok` for `<input type="datetime-local">`.
 */
export function toBkkDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const bkk = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  const y = bkk.getUTCFullYear();
  const m = String(bkk.getUTCMonth() + 1).padStart(2, "0");
  const day = String(bkk.getUTCDate()).padStart(2, "0");
  const hh = String(bkk.getUTCHours()).padStart(2, "0");
  const mm = String(bkk.getUTCMinutes()).padStart(2, "0");
  return `${y}-${m}-${day}T${hh}:${mm}`;
}

/**
 * Converts a `YYYY-MM-DDTHH:mm` local value (assumed Asia/Bangkok) to UTC ISO-8601.
 */
export function bkkDatetimeLocalToIso(localVal: string): string {
  const parsed = new Date(`${localVal}:00+07:00`);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString();
  }
  return parsed.toISOString();
}

/**
 * Computes effective daily AI quota display for today in `Asia/Bangkok`.
 */
export function getQuotaDisplay(profile: Pick<UserProfile, "role" | "daily_scan_count" | "last_scan_date"> | null) {
  if (profile?.role === "admin") {
    return {
      isAdmin: true,
      used: 0,
      limit: Infinity,
      exhausted: false,
      label: "Admin (Unlimited)",
    };
  }
  const todayBkk = toBangkokDateKey(new Date());
  const used =
    profile?.last_scan_date === todayBkk ? profile.daily_scan_count : 0;
  return {
    isAdmin: false,
    used,
    limit: 3,
    exhausted: used >= 3,
    label: `AI ${used}/3`,
  };
}
