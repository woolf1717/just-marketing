import { checkUrl } from "@/server/check";
import { recordChecks } from "@/server/data";
import { json } from "@/server/http";

// Sprawdza, czy publiczny adres odpowiada. Z parametrem key zapisuje wynik w historii.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const r = await checkUrl(q.get("url") || "");
  if (r.error) return json(r, 400);
  const key = q.get("key");
  if (key) await recordChecks([{ key, ok: r.ok, status: r.status, at: r.checkedAt }]).catch(() => {});
  return json(r);
}
