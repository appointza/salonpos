/** Normalize `?loc=` (strip JSON quotes) and return a numeric outlet id for the router. */
export function parseLocationSearchParam(raw: unknown): number | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const n = Math.trunc(raw);
    return n > 0 ? n : undefined;
  }
  const s = String(raw).trim().replace(/^"+|"+$/g, "");
  if (!s || s === "0") return undefined;
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : undefined;
}

/** String form for components that expect location id as string. */
export function locationSearchParamString(raw: unknown): string | undefined {
  const n = parseLocationSearchParam(raw);
  return n ? String(n) : undefined;
}