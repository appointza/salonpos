import type { DayHours } from "@/auth";
import type { Row } from "@/store";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Parse staff.workingHours ("10:00-18:00" or JSON day list) for slot generation. */
export function parseStaffWorkingHours(row: Row | null | undefined): DayHours[] | undefined {
  const raw = String(row?.["workingHours"] ?? "").trim();
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as DayHours[];
    if (Array.isArray(parsed) && parsed.length) return parsed;
  } catch {
    /* plain text */
  }
  const match = raw.match(/(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})/);
  if (!match) return undefined;
  return WEEKDAYS.map((day) => ({
    day,
    open: true,
    from: match[1]!,
    to: match[2]!,
  }));
}

export function staffOffersService(staff: Row, serviceId: string) {
  const listed = String(staff["serviceIds"] ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  if (!listed.length) return true;
  return listed.includes(String(serviceId));
}