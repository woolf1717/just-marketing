import { readJson } from "@/server/store";
import { CHECKS, type Checks } from "@/server/data";
import { json } from "@/server/http";

// Historia sprawdzeń adresów jednego lejka: { [nodeId]: [{ at, ok, status }] }.
export async function GET(req: Request) {
  const flowId = new URL(req.url).searchParams.get("flowId") || "";
  const all = (await readJson<Checks>(CHECKS)).data?.byNode || {};
  const out: Record<string, Checks["byNode"][string]> = {};
  for (const [k, v] of Object.entries(all)) if (flowId && k.startsWith(flowId + ":")) out[k.slice(flowId.length + 1)] = v;
  return json({ byNode: out });
}
