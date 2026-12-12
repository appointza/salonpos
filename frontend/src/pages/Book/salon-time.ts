/** Salon wall clock. Krios outlets operate in India (IST, UTC+5:30), not the browser zone. */
export const SALON_TIME_ZONE = "Asia/Kolkata";

function partMap(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(now);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  if (map.hour === "24") map.hour = "00";
  return map;
}

/** Calendar date in the salon zone, YYYY-MM-DD. */
export function salonToday(now = new Date(), timeZone = SALON_TIME_ZONE) {
  const map = partMap(now, timeZone);
  return `${map.year}-${map.month}-${map.day}`;
}

/** `YYYY-MM-DD HH:mm` in the salon zone. */
export function salonStamp(now = new Date(), timeZone = SALON_TIME_ZONE) {
  const map = partMap(now, timeZone);
  return `${map.year}-${map.month}-${map.day} ${map.hour}:${map.minute}`;
}

/**
 * UTC epoch for a salon wall-clock date + HH:mm.
 * `new Date(y, m, d, h, min)` would use the browser zone and mark afternoon IST slots as already past.
 */
export function salonTimestamp(date: string, time: string, timeZone = SALON_TIME_ZONE) {
  const [y, mo, d] = String(date).slice(0, 10).split("-").map(Number);
  const match = String(time).match(/(\d{1,2}):(\d{2})/);
  const hh = match ? Number(match[1]) : 0;
  const mm = match ? Number(match[2]) : 0;
  if (!y || !mo || !d) return Number.NaN;
  const utcGuess = Date.UTC(y, mo - 1, d, hh || 0, mm || 0, 0);
  const map = partMap(new Date(utcGuess), timeZone);
  const asUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    Number(map.hour),
    Number(map.minute),
    Number(map.second),
  );
  return utcGuess - (asUtc - utcGuess);
}
