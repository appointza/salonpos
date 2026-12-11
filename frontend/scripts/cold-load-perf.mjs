const base = process.env.PERF_BASE_URL ?? "http://127.0.0.1:4173";
const paths = (process.env.PERF_PATHS ?? "/dashboard,/pos,/coupons,/settings,/reports,/prize-wheel,/memberships").split(",");

async function coldLoad(path) {
  const url = `${base}${path}`;
  const start = performance.now();
  const res = await fetch(url, { headers: { "Cache-Control": "no-cache" } });
  await res.text();
  return { path, ms: Math.round(performance.now() - start), status: res.status };
}

const rows = [];
for (const path of paths) {
  rows.push(await coldLoad(path.trim()));
}
console.log(JSON.stringify({ base, rows }, null, 2));