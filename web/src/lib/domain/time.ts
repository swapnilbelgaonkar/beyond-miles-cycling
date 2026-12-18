// Timestamps are stored as UTC epoch ms. Display uses the zone of the place.

export type ZoneId = "Asia/Kolkata" | "Asia/Thimphu";

export const ZONES: Record<ZoneId, { label: string; short: string }> = {
  "Asia/Kolkata": { label: "India Standard Time (UTC+05:30)", short: "IST" },
  "Asia/Thimphu": { label: "Bhutan Time (UTC+06:00)", short: "BTT" },
};

export function formatInZone(utcMs: number, zone: ZoneId, opts: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" }): string {
  return new Intl.DateTimeFormat("en-IN", { ...opts, timeZone: zone, hour12: false }).format(new Date(utcMs));
}

/**
 * Convert a local wall-clock time (date "YYYY-MM-DD", time "HH:mm") in a zone
 * to UTC ms. India and Bhutan have no DST, so a fixed offset is exact.
 */
export function localToUtc(date: string, time: string, zone: ZoneId): number {
  const offsetMin = zone === "Asia/Kolkata" ? 330 : 360;
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  return Date.UTC(y, mo - 1, d, h, mi) - offsetMin * 60_000;
}

/** Sort scheduled activities by their absolute instant, not by wall-clock string. */
export function sortByInstant<T extends { date: string; time: string; zone: ZoneId }>(items: T[]): T[] {
  return [...items].sort((a, b) => localToUtc(a.date, a.time, a.zone) - localToUtc(b.date, b.time, b.zone));
}
