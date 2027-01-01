import { Conflict, writeJson } from "../../../server/store";
import { DB, loadChecks, loadData, loadStats } from "../../../server/data";
import { body, json } from "../../../server/http";
import type { Data } from "../../lib";

export async function GET() {
  const [{ data, etag }, checks, stats] = await Promise.all([loadData(), loadChecks(), loadStats()]);
  return json({ data, etag, checks, stats });
}

// Zapis z kontrolą wersji (etag), żeby dwie otwarte karty nie nadpisały sobie zmian.
export async function PUT(req: Request) {
  const b = await body<{ data: Data; etag: string | null; force?: boolean }>(req);
  if (!b?.data || !Array.isArray(b.data.folders) || !Array.isArray(b.data.flows)) return json({ error: "Złe dane" }, 400);
  try {
    return json({ etag: await writeJson(DB, { v: 3, folders: b.data.folders, flows: b.data.flows }, b.force ? undefined : b.etag) });
  } catch (err) {
    if (err instanceof Conflict) return json({ error: "conflict" }, 409);
    throw err;
  }
}
