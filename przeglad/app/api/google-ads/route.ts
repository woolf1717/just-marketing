import { timingSafeEqual } from "crypto";
import { googleKey } from "../../../server/data";
import { json } from "../../../server/http";
import { saveSource } from "../../../server/sync";
import type { Campaign } from "../../lib";

const n = (v: unknown) => Math.max(0, Number(v) || 0);
const s = (v: unknown, max = 200) => String(v ?? "").slice(0, max);

// Przyjmuje dane ze skryptu uruchomionego w Google Ads (patrz app/googleScript.ts).
export async function POST(req: Request) {
  const given = Buffer.from((req.headers.get("x-key") || "").padEnd(40).slice(0, 40));
  const want = Buffer.from(googleKey());
  if (given.length !== want.length || !timingSafeEqual(given, want)) return json({ error: "unauthorized" }, 401);
  const text = await req.text();
  if (text.length > 4_000_000) return json({ error: "Za dużo danych" }, 413);
  let rows: any[];
  try {
    rows = JSON.parse(text).campaigns;
    if (!Array.isArray(rows)) throw new Error();
  } catch {
    return json({ error: "Złe dane" }, 400);
  }
  const campaigns: Record<string, Campaign> = {};
  for (const r of rows.slice(0, 5000)) {
    if (!/^\d+$/.test(String(r?.id))) continue;
    const months: Campaign["months"] = {};
    for (const [m, v] of Object.entries<any>(r.months || {})) if (/^\d{4}-\d{2}$/.test(m)) months[m] = { views: n(v.views), clicks: n(v.clicks), spend: n(v.spend), leads: n(v.leads), conv: n(v.conv) };
    campaigns[r.id] = { name: s(r.name), account: s(r.account), currency: s(r.currency, 3) || "PLN", status: s(r.status, 30), months };
  }
  // Dokładamy do tego, co już jest, bo skrypt może działać osobno na kilku kontach.
  await saveSource("google", (old) => ({ at: new Date().toISOString(), campaigns: { ...old?.campaigns, ...campaigns } }));
  return json({ saved: Object.keys(campaigns).length });
}
