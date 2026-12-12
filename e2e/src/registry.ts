import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync } from "node:fs";
import path from "node:path";
import { authFile, baseURL, registryFile } from "./env";

export type CreatedRecord = {
  entity: string;
  id: number;
  orgId?: number;
};

const NO_DELETE = new Set(["Invoice"]);

export function trackRecord(record: CreatedRecord) {
  if (!record.id || record.id <= 0) return;
  mkdirSync(path.dirname(registryFile), { recursive: true });
  appendFileSync(registryFile, `${JSON.stringify(record)}\n`);
}

export function trackFromResponse(url: string, body: unknown) {
  const entity = entityFromUrl(url);
  if (!entity) return;
  const item = unwrap(body);
  const rows = Array.isArray(item) ? item : item ? [item] : [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const rec = row as Record<string, unknown>;
    const nested = rec.invoice && typeof rec.invoice === "object" ? (rec.invoice as Record<string, unknown>) : null;
    if (nested) {
      trackRecord({
        entity: "Invoice",
        id: Number(nested.id ?? 0),
        orgId: Number(nested.orgId ?? rec.orgId ?? 0) || undefined,
      });
    }
    const customer = rec.customer && typeof rec.customer === "object" ? (rec.customer as Record<string, unknown>) : null;
    if (customer && /QA TEST E2E/i.test(JSON.stringify(customer))) {
      trackRecord({
        entity: "Customer",
        id: Number(customer.id ?? 0),
        orgId: Number(customer.orgId ?? rec.orgId ?? 0) || undefined,
      });
    }
    trackRecord({
      entity: nested ? "Invoice" : entity,
      id: Number(nested?.id ?? rec.id ?? 0),
      orgId: Number(nested?.orgId ?? rec.orgId ?? 0) || undefined,
    });
  }
}

function entityFromUrl(url: string) {
  const crud = url.match(/\/api\/([^/]+)\/(Save|Insert|CompleteSale|Adjust)$/i);
  if (crud) return crud[1]!;
  if (/book-appointment/i.test(url)) return "Appointment";
  if (/walk-in-check-in/i.test(url)) return "QrCheckin";
  if (/ensure-guest/i.test(url)) return "Customer";
  return "";
}

function unwrap(body: unknown): unknown {
  if (!body || typeof body !== "object") return body;
  const rec = body as Record<string, unknown>;
  return rec.item ?? rec.Item ?? body;
}

type StorageState = {
  origins?: { localStorage?: { name: string; value: string }[] }[];
};

export function readAdminSession() {
  if (!existsSync(authFile)) return null;
  const state = JSON.parse(readFileSync(authFile, "utf8")) as StorageState;
  const entries = state.origins?.flatMap((o) => o.localStorage ?? []) ?? [];
  const tokenRaw = entries.find((e) => e.name === "salon-crm-tokens-v1")?.value;
  const sessionRaw = entries.find((e) => e.name === "salon-crm-session-v1")?.value;
  const token = tokenRaw ? (JSON.parse(tokenRaw) as { access_token?: string }).access_token : "";
  const session = sessionRaw ? (JSON.parse(sessionRaw) as { orgId?: number }) : {};
  if (!token) return null;
  return { token, orgId: Number(session.orgId || 0) };
}

/** Deletes QA rows through the app APIs. Invoices have no delete and are skipped. */
export async function cleanupCreated() {
  if (!existsSync(registryFile)) return;
  const raw = readFileSync(registryFile, "utf8");
  const done = `${registryFile}.done`;
  try {
    renameSync(registryFile, done);
  } catch {
    return;
  }
  const session = readAdminSession();
  const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);
  const records: CreatedRecord[] = [];
  for (const line of lines) {
    try {
      records.push(JSON.parse(line) as CreatedRecord);
    } catch {
      /* ignore a torn write */
    }
  }
  const seen = new Set<string>();
  const pending = records.filter((r) => {
    const key = `${r.entity}:${r.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (!session) {
    console.warn(`e2e cleanup skipped API deletes (${pending.length} rows). No admin token in ${authFile}.`);
    return;
  }
  const kept: string[] = [];
  for (const record of pending.reverse()) {
    if (NO_DELETE.has(record.entity)) {
      kept.push(`${record.entity} ${record.id} (no delete API)`);
      continue;
    }
    const res = await fetch(`${baseURL()}/api/${record.entity}/Delete`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ item: { id: record.id, orgId: record.orgId || session.orgId || 0 } }),
    });
    if (!res.ok) kept.push(`${record.entity} ${record.id} (HTTP ${res.status})`);
  }
  if (kept.length) {
    console.warn(`e2e cleanup left ${kept.length} row(s):\n${kept.join("\n")}`);
  }
}
