import type { Row } from "@/store";

/** Published catalogue / guest prize active flag (Yes, Active, empty = on). */
export function isRowActive(row: Row): boolean {
  if (row["isActive"] === true || row["isActive"] === "true") return true;
  if (row["isActive"] === false || row["isActive"] === "false") return false;
  const status = String(row["status"] ?? "").trim().toLowerCase();
  if (status === "inactive" || status === "paused") return false;
  const active = String(row["active"] ?? "Yes").trim().toLowerCase();
  return active !== "no" && active !== "inactive";
}