const BKK_OFFSET_MS = 7 * 60 * 60 * 1000;

function toBkkShiftedDate(input: Date | string): Date {
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid date input");
  }
  return new Date(date.getTime() + BKK_OFFSET_MS);
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Formats a timestamp as `YYYY-MM-DD` in the `Asia/Bangkok` (+07:00) timezone.
 */
export function toBangkokDateKey(input: Date | string): string {
  const d = toBkkShiftedDate(input);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/**
 * Formats a timestamp as `YYYYMMDD_HHMM` in `Asia/Bangkok` for Storage object paths.
 */
export function formatImageTimestampKey(input: Date | string): string {
  const d = toBkkShiftedDate(input);
  return (
    `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}_` +
    `${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}`
  );
}

/**
 * Returns the Monday (`YYYY-MM-DD`) of the Monday-to-Sunday week containing `dateKey`.
 */
export function getMondayWeekStartBkk(dateKey: string): string {
  const [y, m, day] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, day));
  const dow = utc.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diffToMonday = dow === 0 ? -6 : 1 - dow;
  utc.setUTCDate(utc.getUTCDate() + diffToMonday);
  return `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(utc.getUTCDate())}`;
}

/**
 * Returns all 7 `YYYY-MM-DD` date keys (Monday through Sunday) starting at `mondayKey`.
 */
export function getWeekDateKeys(mondayKey: string): string[] {
  const [y, m, day] = mondayKey.split("-").map(Number);
  const keys: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    const utc = new Date(Date.UTC(y, m - 1, day + i));
    keys.push(
      `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(utc.getUTCDate())}`
    );
  }
  return keys;
}

/**
 * Returns the exact UTC ISO-8601 start/end bounds for a `YYYY-MM-DD` day in `Asia/Bangkok`.
 */
export function getBangkokDayRangeUtc(dateKey: string): {
  startIso: string;
  endIso: string;
} {
  const start = new Date(`${dateKey}T00:00:00.000+07:00`);
  const end = new Date(`${dateKey}T23:59:59.999+07:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error(`Invalid Bangkok date key: ${dateKey}`);
  }
  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}
