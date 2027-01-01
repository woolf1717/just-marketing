import { googleKey, loadStats, loadToken, saveToken } from "../../../server/data";
import { appUrl, body, json } from "../../../server/http";
import { syncMeta } from "../../../server/meta";
import { refreshMeta, saveSource } from "../../../server/sync";

export const maxDuration = 300;

export async function GET(req: Request) {
  return json({ meta: !!(await loadToken()), google: { url: appUrl(req) + "/api/google-ads", key: googleKey() } });
}

// token: podłącz Meta (zapisuje się dopiero, gdy zadziała). Bez tokenu: odśwież liczby. disconnect: odłącz.
export async function POST(req: Request) {
  const b = await body<{ token?: string; disconnect?: boolean }>(req);
  if (b?.disconnect) {
    await saveToken("");
    return json({ stats: await saveSource("meta", () => ({ campaigns: {} })) });
  }
  const token = b?.token?.trim();
  if (token) {
    try {
      const fresh = await syncMeta(token);
      await saveToken(token);
      return json({ stats: await saveSource("meta", () => fresh) });
    } catch (err) {
      return json({ error: (err as Error).message }, 400);
    }
  }
  return json({ stats: (await loadToken()) ? await refreshMeta() : await loadStats() });
}
