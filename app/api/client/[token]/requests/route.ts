import { addReq, loadData, notify } from "@/server/data";
import { appUrl, body, json } from "@/server/http";
import { type Req, uid } from "@/app/lib";

// Zlecenie wysłane przez klienta z jego linku. Agencja dostaje powiadomienie.
export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const b = await body<{ flowId?: string; text?: string }>(req);
  const text = (b?.text || "").trim().slice(0, 4000);
  if (!text) return json({ error: "Napisz, czego potrzebujesz." }, 400);
  const { data } = await loadData();
  const folder = token && token.length >= 16 ? data?.folders.find((f) => f.share === token) : undefined;
  if (!data || !folder) return json({ error: "Link wygasł albo jest nieprawidłowy." }, 404);
  const flow = data.flows.find((f) => f.id === b?.flowId && f.folderId === folder.id);
  const r: Req = { id: uid(), folderId: folder.id, flowId: flow?.id, text, at: new Date().toISOString(), status: "nowe", by: "klient" };
  await addReq(r);
  await notify(`Nowe zlecenie od klienta *${folder.name}*${flow ? " (" + flow.name + ")" : ""}:\n${text}\n${appUrl(req)}`);
  const { folderId, ...pub } = r;
  return json({ item: pub });
}
