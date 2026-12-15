import { Conflict, writeJson } from "@/server/store";
import { CHECKS, type Checks, DB, loadData } from "@/server/data";
import { readJson } from "@/server/store";
import { body, json } from "@/server/http";
import type { Data } from "@/app/lib";

// Folder, lejki i węzły. Zapis z kontrolą wersji (etag), żeby dwie osoby nie nadpisały sobie zmian.
// latest: ostatni wynik sprawdzenia każdego adresu (także z codziennego crona), klucz "flowId:nodeId".
export async function GET() {
  const [{ data, etag }, checks] = await Promise.all([loadData(), readJson<Checks>(CHECKS)]);
  const latest: Record<string, { at: string; ok: boolean }> = {};
  for (const [k, v] of Object.entries(checks.data?.byNode || {})) {
    const last = v.at(-1);
    if (last) latest[k] = { at: last.at, ok: last.ok };
  }
  return json({ data, etag, latest });
}

export async function PUT(req: Request) {
  const b = await body<{ data: Data; etag: string | null; force?: boolean }>(req);
  if (!b?.data || !Array.isArray(b.data.folders) || !Array.isArray(b.data.flows)) return json({ error: "Złe dane" }, 400);
  const data: Data = { v: 3, folders: b.data.folders, flows: b.data.flows.map(({ requests, ...f }) => f) };
  try {
    const etag = await writeJson(DB, data, b.force ? undefined : b.etag);
    return json({ etag });
  } catch (err) {
    if (err instanceof Conflict) {
      const cur = await loadData();
      return json({ error: "conflict", data: cur.data, etag: cur.etag }, 409);
    }
    throw err;
  }
}
