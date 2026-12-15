import { mutate, readJson } from "./store";
import type { Data, Req } from "@/app/lib";

export const DB = "db.json";
export const REQS = "requests.json";
export const CHECKS = "checks.json";

export type Reqs = { items: Req[] };
export type Check = { at: string; ok: boolean; status: number };
export type Checks = { byNode: Record<string, Check[]> };

export const emptyData: Data = { v: 3, folders: [], flows: [] };

export async function loadData() {
  const { data, etag } = await readJson<Data>(DB);
  return { data, etag };
}

export async function loadReqs() {
  return ((await readJson<Reqs>(REQS)).data ?? { items: [] }).items;
}

export function addReq(r: Req) {
  return mutate<Reqs>(REQS, { items: [] }, (d) => {
    d.items = [r, ...d.items].slice(0, 2000);
  });
}

export async function recordChecks(results: { key: string; ok: boolean; status: number; at: string }[]) {
  if (!results.length) return;
  await mutate<Checks>(CHECKS, { byNode: {} }, (d) => {
    for (const r of results) d.byNode[r.key] = [...(d.byNode[r.key] || []), { at: r.at, ok: r.ok, status: r.status }].slice(-60);
  });
}

// Powiadomienie na Slacka (albo inny webhook zgodny ze Slackiem). Bez NOTIFY_WEBHOOK_URL nic nie robi.
export async function notify(text: string) {
  const url = process.env.NOTIFY_WEBHOOK_URL;
  if (!url) return;
  try {
    await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(5000) });
  } catch {}
}
