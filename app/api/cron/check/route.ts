import { checkUrl } from "@/server/check";
import { CHECKS, type Checks, loadData, notify, recordChecks } from "@/server/data";
import { readJson } from "@/server/store";
import { appUrl, json } from "@/server/http";
import { isUrl, placeName } from "@/app/lib";

export const maxDuration = 300;

// Codzienne sprawdzenie wszystkich adresów (Vercel Cron). Wyniki trafiają do historii,
// a gdy coś, co działało, przestało odpowiadać, agencja dostaje powiadomienie.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== "Bearer " + secret) return json({ error: "unauthorized" }, 401);
  const { data } = await loadData();
  if (!data) return json({ checked: 0 });
  const before = (await readJson<Checks>(CHECKS)).data?.byNode || {};
  const jobs: { key: string; url: string; label: string }[] = [];
  for (const f of data.flows) {
    const folder = data.folders.find((x) => x.id === f.folderId);
    for (const x of f.nodes) {
      const url = String(x.data?.url || "").trim();
      if (!url || !isUrl(url) || placeName(url)) continue;
      jobs.push({ key: f.id + ":" + x.id, url, label: `${folder?.name || ""} / ${f.name} / ${x.data?.name || url}` });
    }
  }
  const results: { key: string; ok: boolean; status: number; at: string }[] = [];
  const down: string[] = [];
  for (let i = 0; i < jobs.length; i += 8) {
    const part = await Promise.all(jobs.slice(i, i + 8).map(async (j) => ({ j, r: await checkUrl(j.url) })));
    for (const { j, r } of part) {
      results.push({ key: j.key, ok: r.ok, status: r.status, at: r.checkedAt });
      const last = before[j.key]?.at(-1);
      if (!r.ok && (!last || last.ok)) down.push(`• ${j.label} (${j.url}, kod ${r.status || "brak odpowiedzi"})`);
    }
  }
  await recordChecks(results);
  if (down.length) await notify(`Just Marketing: ${down.length} ${down.length === 1 ? "adres przestał" : "adresy przestały"} odpowiadać\n${down.join("\n")}\n${appUrl(req)}`);
  return json({ checked: results.length, down: down.length });
}
