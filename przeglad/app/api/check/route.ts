import { checkFlows } from "../../../server/check";
import { CHECKS, loadStats } from "../../../server/data";
import { body, json } from "../../../server/http";
import { mutate } from "../../../server/store";
import type { Checks, Flow } from "../../lib";

export const maxDuration = 120;

// Testuje cały lejek. Dostaje go z przeglądarki, więc obejmuje też zmiany sprzed chwili.
export async function POST(req: Request) {
  const flow = (await body<{ flow: Flow }>(req))?.flow;
  if (!flow?.id || !Array.isArray(flow.nodes) || !Array.isArray(flow.edges) || flow.nodes.length > 200) return json({ error: "Złe dane" }, 400);
  const res = await checkFlows({ v: 3, folders: [], flows: [flow] }, flow.id, await loadStats());
  await mutate<Checks>(CHECKS, { byNode: {} }, (d) => void Object.assign(d.byNode, res));
  return json({ checks: res });
}
