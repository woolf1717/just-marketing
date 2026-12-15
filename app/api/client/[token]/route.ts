import { loadData, loadReqs } from "@/server/data";
import { json } from "@/server/http";
import { publicNode } from "@/app/lib";

// Widok dla klienta: tylko jego folder, bez notatek wewnętrznych, dostępów i liczb.
export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const { data } = await loadData();
  const folder = token && token.length >= 16 ? data?.folders.find((f) => f.share === token) : undefined;
  if (!data || !folder) return json({ error: "Link wygasł albo jest nieprawidłowy." }, 404);
  const flows = data.flows
    .filter((f) => f.folderId === folder.id)
    .map((f) => ({ id: f.id, folderId: f.folderId, name: f.name, nodes: f.nodes.map(publicNode), edges: f.edges }));
  const requests = (await loadReqs())
    .filter((r) => r.folderId === folder.id)
    .map(({ id, flowId, text, at, status, by }) => ({ id, flowId, text, at, status, by }));
  return json({ folder: { id: folder.id, name: folder.name, alerts: folder.alerts || [], drive: folder.drive || "" }, flows, requests });
}
