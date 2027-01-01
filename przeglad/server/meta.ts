import { lastMonths, zero, type Campaign, type Nums, type Source } from "../app/lib";

const BASE = process.env.META_GRAPH_URL || "https://graph.facebook.com/v25.0";
const MONTHS = 6;

async function graph(path: string, token: string) {
  const res = await fetch(BASE + path, { headers: { authorization: "Bearer " + token }, signal: AbortSignal.timeout(45000) });
  const b = await res.json().catch(() => null);
  if (!res.ok || !b || b.error) {
    const code = b?.error?.code;
    if (code === 190) throw new Error("Token Meta wygasł albo jest nieprawidłowy. Wygeneruj nowy.");
    if (code === 10 || code === 200) throw new Error("Token Meta nie ma uprawnienia ads_read do tego konta.");
    throw new Error("Meta: " + (b?.error?.message || "błąd " + res.status));
  }
  return b;
}

// Wszystkie strony wyników (kursorem, bez używania linku „next”, bo zawiera token).
async function all(path: string, token: string) {
  const out: any[] = [];
  let after = "";
  for (let i = 0; i < 50; i++) {
    const b = await graph(path + (after ? "&after=" + encodeURIComponent(after) : ""), token);
    out.push(...(b.data || []));
    after = b.paging?.next ? b.paging?.cursors?.after || "" : "";
    if (!after) break;
  }
  return out;
}

const action = (list: any[] | undefined, ...types: string[]) => {
  for (const t of types) {
    const hit = list?.find((x) => x.action_type === t);
    if (hit) return Number(hit.value) || 0;
  }
  return 0;
};

export async function syncMeta(token: string): Promise<Source> {
  const accounts = await all("/me/adaccounts?fields=account_id,name,currency&limit=100", token);
  if (!accounts.length) throw new Error("Ten token nie widzi żadnego konta reklamowego. Przypisz konta użytkownikowi systemowemu.");
  const months = lastMonths(MONTHS);
  const range = encodeURIComponent(JSON.stringify({ since: months.at(-1) + "-01", until: new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" }) }));
  const campaigns: Record<string, Campaign> = {};
  const failed: string[] = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (i < accounts.length) {
        const a = accounts[i++];
        try {
          const [list, rows] = await Promise.all([
            all(`/act_${a.account_id}/campaigns?fields=id,name,effective_status&limit=200`, token),
            all(`/act_${a.account_id}/insights?level=campaign&time_increment=monthly&time_range=${range}&fields=campaign_id,campaign_name,impressions,inline_link_clicks,spend,actions&limit=200`, token),
          ]);
          const base = { account: a.name || a.account_id, currency: a.currency || "PLN", months: {} };
          for (const c of list) campaigns[c.id] = { ...base, name: c.name, status: c.effective_status, months: {} };
          for (const r of rows) {
            const c = (campaigns[r.campaign_id] ||= { ...base, name: r.campaign_name, months: {} });
            const n: Nums = zero();
            n.views = Number(r.impressions) || 0;
            n.clicks = Number(r.inline_link_clicks) || 0;
            n.spend = Number(r.spend) || 0;
            n.leads = action(r.actions, "lead", "onsite_conversion.lead_grouped", "offsite_conversion.fb_pixel_lead");
            n.conv = action(r.actions, "omni_purchase", "purchase", "offsite_conversion.fb_pixel_purchase");
            c.months[String(r.date_start).slice(0, 7)] = n;
          }
        } catch (err) {
          failed.push(`${a.name || a.account_id}: ${(err as Error).message}`);
        }
      }
    }),
  );
  if (failed.length === accounts.length) throw new Error(failed[0]);
  return { at: new Date().toISOString(), campaigns, ...(failed.length ? { error: "Nie udało się pobrać części kont. " + failed.join("; ") } : {}) };
}
