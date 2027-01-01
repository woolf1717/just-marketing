import { checkFlows } from "../../../server/check";
import { CHECKS, loadData } from "../../../server/data";
import { json } from "../../../server/http";
import { writeJson } from "../../../server/store";
import { refreshMeta } from "../../../server/sync";

export const maxDuration = 300;

// Raz dziennie: świeże liczby z Meta, potem test wszystkich lejków. Google Ads przysyła dane sam.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== "Bearer " + secret) return json({ error: "unauthorized" }, 401);
  const stats = await refreshMeta();
  const { data } = await loadData();
  const byNode = data ? await checkFlows(data, null, stats) : {};
  await writeJson(CHECKS, { byNode });
  return json({ checked: Object.keys(byNode).length, meta: stats.meta?.error || "ok" });
}
