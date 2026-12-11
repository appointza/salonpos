/** Display label for one or more booked services (public API expects a string, not an array). */
export function publicBookServiceLabel(names: string[]): string {
  return names.map((s) => s.trim()).filter(Boolean).join(" + ");
}

export function publicBookServiceIds(ids: Array<string | number>): string {
  return ids.map((id) => String(id)).filter(Boolean).join(",");
}