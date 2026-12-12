let phoneSeq = 0;

/** Every record a test creates starts with this so cleanup and humans can find it. */
export function qaPrefix(stamp = Date.now()) {
  return `QA TEST E2E ${stamp}`;
}

/** 10-digit mobile starting with 9. Unique within a run. */
export function uniquePhone() {
  phoneSeq += 1;
  const mixed = `${Date.now()}${phoneSeq}`;
  return `9${mixed.slice(-9)}`;
}

export function istDate(offsetDays = 0) {
  const now = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function parseRupee(text: string) {
  const match = text.replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
  if (!match) throw new Error(`No rupee amount in: ${text}`);
  return Math.round(Number(match[0]));
}

/** Largest-remainder split used by Reports revenue-by-service. */
export function allocateByLineValue(total: number, weights: number[]) {
  const roundedTotal = Math.round(total);
  const sum = weights.reduce((s, w) => s + Math.max(0, w), 0);
  const raw = weights.map((w) => (roundedTotal * Math.max(0, w)) / (sum || 1));
  const floors = raw.map((n) => Math.floor(n));
  let remainder = roundedTotal - floors.reduce((s, n) => s + n, 0);
  const order = raw
    .map((n, i) => ({ i, frac: n - Math.floor(n) }))
    .sort((a, b) => b.frac - a.frac);
  for (const slot of order) {
    if (remainder <= 0) break;
    floors[slot.i] = (floors[slot.i] ?? 0) + 1;
    remainder -= 1;
  }
  return floors;
}
