import { mutate } from "@/server/store";
import { REQS, type Reqs, addReq, loadReqs } from "@/server/data";
import { body, json } from "@/server/http";
import { REQ_STATUSES, type Req, type ReqStatus, uid } from "@/app/lib";

// Zlecenia klientów i agencji.
export async function GET() {
  return json({ items: await loadReqs() });
}

export async function POST(req: Request) {
  const b = await body<{ folderId?: string; flowId?: string; text?: string }>(req);
  const text = (b?.text || "").trim().slice(0, 4000);
  if (!b?.folderId || !text) return json({ error: "Brak treści" }, 400);
  const r: Req = { id: uid(), folderId: b.folderId, flowId: b.flowId, text, at: new Date().toISOString(), status: "nowe", by: "agencja" };
  await addReq(r);
  return json({ item: r });
}

export async function PATCH(req: Request) {
  const b = await body<{ id?: string; status?: ReqStatus; remove?: boolean }>(req);
  if (!b?.id || (!b.remove && !REQ_STATUSES.includes(b.status as ReqStatus))) return json({ error: "Złe dane" }, 400);
  const d = await mutate<Reqs>(REQS, { items: [] }, (d) => {
    d.items = b.remove ? d.items.filter((x) => x.id !== b.id) : d.items.map((x) => (x.id === b.id ? { ...x, status: b.status as ReqStatus } : x));
  });
  return json({ items: d.items });
}
