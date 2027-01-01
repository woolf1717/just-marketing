import { checkKey, findCampaign, full, isPlace, isUrl, nodePage, video, type Check, type Data, type Flow, type Item, type NodeData, type State, type Stats } from "../app/lib";
import { get, readText } from "./net";

const worst = (items: Item[]): State => (["bad", "warn", "ok"] as State[]).find((s) => items.some((x) => x.state === s)) || "none";
const attr = (tag: string, name: string) => tag.match(new RegExp(name + `\\s*=\\s*["']([^"']*)`, "i"))?.[1] || "";

async function checkPage(d: NodeData, page: string, flow: Flow, id: string) {
  const items: Item[] = [];
  const extra: Pick<Check, "ms" | "frame" | "image"> = {};
  const t = Date.now();
  let res: Response, url: URL, html: string;
  try {
    ({ res, url } = await get(full(page)));
    extra.ms = Date.now() - t;
    html = /html|^$/.test(res.headers.get("content-type") || "") ? await readText(res) : "";
  } catch (err) {
    const m = (err as Error).message;
    items.push({ state: "bad", text: m === "Adres niedozwolony" || m === "Za dużo przekierowań" ? "Strona: " + m.toLowerCase() : "Strona nie odpowiada" });
    return { items, extra };
  }
  if (res.status === 403 || res.status === 429) {
    items.push({ state: "warn", text: `Strona blokuje automatyczne testy (kod ${res.status}), otwórz ją i sprawdź sam` });
    return { items, extra };
  }
  if (!res.ok) {
    items.push({ state: "bad", text: `Strona zwraca błąd ${res.status}` });
    return { items, extra };
  }
  const s = (extra.ms! / 1000).toLocaleString("pl-PL", { maximumFractionDigits: 1 });
  items.push(extra.ms! > 3000 ? { state: "warn", text: `Strona odpowiada wolno (${s} s)` } : { state: "ok", text: `Strona odpowiada (${s} s)` });
  const csp = res.headers.get("content-security-policy") || "";
  extra.frame = !res.headers.get("x-frame-options") && !/frame-ancestors/i.test(csp);
  if (url.protocol !== "https:") items.push({ state: "warn", text: "Brak szyfrowania (https)" });
  if (!html) return { items, extra };

  const og = html.match(/<meta[^>]+property=["']og:image["'][^>]*>/i)?.[0];
  const img = og && attr(og, "content").replace(/&amp;/g, "&");
  if (img) {
    try {
      const u = new URL(img, url);
      if (/^https?:$/.test(u.protocol)) extra.image = u.href;
    } catch {}
  }
  if (!/<meta[^>]+name=["']viewport/i.test(html)) items.push({ state: "warn", text: "Strona nie jest dostosowana do telefonów" });
  if (d.form) items.push(/<form[\s>]|typeform\.com|jotform|hsforms|tally\.so|calendly\.com|forms\.gle|docs\.google\.com\/forms/i.test(html) ? { state: "ok", text: "Formularz jest na stronie" } : { state: "warn", text: "Nie widać formularza w kodzie strony" });

  // Śledzenie: wymagane tylko wtedy, gdy na stronę prowadzi dana reklama.
  const before = flow.edges.filter((x) => x.target === id && !x.animated).map((x) => flow.nodes.find((n) => n.id === x.source)?.data.kind);
  const gtm = /googletagmanager\.com\/gtm\.js|GTM-[A-Z0-9]{5,}/.test(html);
  const pixel = /connect\.facebook\.net|fbq\s*\(|facebook\.com\/tr\?/.test(html);
  const gtag = /gtag\/js|gtag\s*\(/.test(html);
  if (pixel) items.push({ state: "ok", text: "Piksel Meta jest w kodzie" });
  else if (before.includes("Reklama Meta")) items.push({ state: "warn", text: gtm ? "Nie widać Piksela Meta, może być w Tag Managerze" : "Nie widać Piksela Meta, a prowadzi tu reklama Meta" });
  if (gtag || gtm) items.push({ state: "ok", text: gtm ? "Google Tag Manager jest w kodzie" : "Tag Google jest w kodzie" });
  else if (before.includes("Reklama Google")) items.push({ state: "warn", text: "Nie widać tagu Google, a prowadzi tu reklama Google" });

  // Czy ze strony da się przejść do następnej strony lejka.
  const links = [...html.matchAll(/href\s*=\s*["']([^"'#]+)/gi)].map((m) => {
    try {
      const u = new URL(m[1].replace(/&amp;/g, "&"), url);
      return u.hostname.replace(/^www\./, "") + u.pathname.replace(/\/$/, "");
    } catch {
      return "";
    }
  });
  for (const edge of flow.edges.filter((x) => x.source === id && !x.animated)) {
    const next = flow.nodes.find((n) => n.id === edge.target);
    const to = next && nodePage(next.data);
    if (!to || isPlace(to)) continue;
    const u = new URL(full(to));
    const ok = links.includes(u.hostname.replace(/^www\./, "") + u.pathname.replace(/\/$/, ""));
    items.push(ok ? { state: "ok", text: `Jest link do „${next.data.name}”` } : { state: "warn", text: `Nie widać linku do „${next.data.name}”` });
  }
  return { items, extra };
}

async function checkVideo(raw: string): Promise<Item> {
  const v = video(raw);
  const manual: Item = { state: "none", text: "Film: tej platformy nie da się sprawdzić automatycznie, odtwórz go i zaznacz wynik" };
  if (!v) return { state: "warn", text: "Nie rozpoznaję tego adresu jako filmu" };
  const q = encodeURIComponent(full(raw.trim()));
  const oembed = { youtube: "https://www.youtube.com/oembed?format=json&url=", vimeo: "https://vimeo.com/api/oembed.json?url=", tiktok: "https://www.tiktok.com/oembed?url=", loom: "https://www.loom.com/v1/oembed?url=" }[v.type as string];
  if (!oembed && v.type !== "file") return manual;
  try {
    const { res } = await get(oembed ? oembed + q : v.embed);
    await res.body?.cancel();
    if (res.ok) return { state: "ok", text: "Film jest dostępny" };
    if (res.status === 429) return manual;
    if (v.type !== "file" && (res.status === 401 || res.status === 403)) return { state: "warn", text: "Film jest prywatny albo ma zablokowane osadzanie" };
    return { state: "bad", text: `Film jest niedostępny (kod ${res.status})` };
  } catch {
    return { state: "bad", text: "Film nie odpowiada" };
  }
}

export async function checkNode(flow: Flow, node: any, stats: Stats): Promise<Check> {
  const d = node.data as NodeData;
  const items: Item[] = [];
  let extra = {};
  const page = nodePage(d);
  if (page && isUrl(page) && !isPlace(page)) {
    const r = await checkPage(d, page, flow, node.id);
    items.push(...r.items);
    extra = r.extra;
  }
  for (const v of [d.video, video(d.url) ? d.url : ""]) if (v?.trim()) items.push(await checkVideo(v));
  for (const id of d.campaigns || []) {
    const c = findCampaign(stats, id);
    if (!c) {
      if (!flow.example) items.push({ state: "warn", text: "Podpiętej kampanii nie ma już w danych z konta" });
    } else if (c.status) items.push(/^(active|enabled)$/i.test(c.status) ? { state: "ok", text: `Kampania „${c.name}” jest włączona` } : { state: "warn", text: `Kampania „${c.name}” jest wyłączona` });
  }
  return { for: checkKey(d), at: new Date().toISOString(), state: worst(items), items, ...extra };
}

export async function checkFlows(data: Data, flowId: string | null, stats: Stats) {
  const jobs = data.flows.filter((f) => !flowId || f.id === flowId).flatMap((f) => f.nodes.map((x) => ({ f, x })));
  const out: Record<string, Check> = {};
  let i = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (i < jobs.length) {
        const { f, x } = jobs[i++];
        out[f.id + ":" + x.id] = await checkNode(f, x, stats);
      }
    }),
  );
  return out;
}
