import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

export type SmokeParams = {
  orgSlug: string;
  customerId?: string;
  couponId?: string;
  invoiceId?: string;
  locationId?: string;
};

/** Read TanStack `createFileRoute("...")` ids so a new screen is visited without editing the spec. */
export function listRouteIds(routesDir: string) {
  const ids: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      if (name.startsWith("-") || name === "__root.tsx") continue;
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) {
        walk(full);
        continue;
      }
      if (!name.endsWith(".tsx") && !name.endsWith(".ts")) continue;
      const text = readFileSync(full, "utf8");
      const match = text.match(/createFileRoute\(\s*["']([^"']+)["']/);
      if (match?.[1]) ids.push(match[1]);
    }
  };
  walk(routesDir);
  return ids;
}

/** Turn a route id into a URL. Pathless `_app` segments are dropped. Params are substituted. */
export function routeIdToPath(id: string, params: SmokeParams) {
  const map: Record<string, string> = {
    orgSlug: params.orgSlug,
    customerId: params.customerId || "0",
    couponId: params.couponId || "0",
    invoiceId: params.invoiceId || "0",
    locationId: params.locationId || "0",
  };
  const parts = id.split("/").filter(Boolean);
  const url: string[] = [];
  for (const part of parts) {
    if (part.startsWith("_")) continue;
    if (part.startsWith("$")) {
      const key = part.slice(1);
      const value = map[key];
      if (!value) return null;
      url.push(value);
      continue;
    }
    url.push(part);
  }
  if (url.length === 0 && id !== "/") return null;
  return `/${url.join("/")}`;
}

export function smokePaths(routesDir: string, params: SmokeParams) {
  const paths = new Set<string>();
  for (const id of listRouteIds(routesDir)) {
    const url = routeIdToPath(id, params);
    if (url) paths.add(url.replace(/\/+$/, "") || "/");
  }
  return [...paths].sort();
}
