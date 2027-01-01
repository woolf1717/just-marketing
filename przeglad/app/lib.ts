// Model danych jest zgodny z Just Marketing (foldery, lejki, węzły), żeby dało się wczytać stamtąd eksport.
export type State = "ok" | "warn" | "bad" | "none";
export type NodeData = {
  kind: string;
  name: string;
  url?: string; // strona, profil, wizytówka
  video?: string; // film pokazywany na bloczku
  note?: string; // rola: po co ten element jest w lejku
  campaigns?: string[]; // podpięte kampanie, np. "meta:123", "google:456"
  form?: boolean; // ta strona ma zbierać kontakty
  manual?: { ok: boolean; at: string }; // ostatni test ręczny
};
export type Flow = { id: string; folderId: string; name: string; nodes: any[]; edges: any[]; example?: boolean };
export type Folder = { id: string; name: string; closed?: boolean };
export type Data = { v: 3; rev?: number; folders: Folder[]; flows: Flow[] };
export type Db = Data & { current: string; menu: boolean };

export type Item = { state: State; text: string };
export type Check = { for: string; at: string; state: State; items: Item[]; ms?: number; frame?: boolean; image?: string };
export type Checks = { byNode: Record<string, Check> };

// Liczby z kont reklamowych, miesiąc po miesiącu.
export type Nums = { views: number; clicks: number; spend: number; leads: number; conv: number };
export type Campaign = { name: string; account: string; currency: string; status?: string; months: Record<string, Nums> };
export type Source = { at?: string; error?: string; campaigns: Record<string, Campaign> };
export type Stats = { meta?: Source; google?: Source };

export const KINDS = ["Reklama Meta", "Reklama Google", "Film", "Post social", "Strona www", "Wizytówka Google", "Mailing", "CRM"];
export const uid = () => Math.random().toString(36).slice(2, 9);
export const COLOR: Record<State, string> = { ok: "#5bd6a0", warn: "#f0b45a", bad: "#ff8a8a", none: "#8a8a8a" };
export const STATUS: Record<State, string> = { ok: "działa", warn: "do sprawdzenia", bad: "nie działa", none: "nie testowano" };
export const SIGN: Record<State, string> = { ok: "✓", warn: "!", bad: "✕", none: "○" };

export const ROLE: Record<string, string> = {
  "Reklama Meta": "Przyciąga nowe osoby z Facebooka i Instagrama.",
  "Reklama Google": "Łapie osoby, które już szukają tej usługi w Google.",
  Film: "Pokazuje ofertę i buduje zaufanie.",
  "Post social": "Kieruje obserwujących dalej do lejka.",
  "Strona www": "Przekonuje do oferty i zbiera kontakt.",
  "Wizytówka Google": "Pokazuje firmę i opinie w Mapach Google.",
  Mailing: "Wraca do osób, które zostawiły kontakt.",
  CRM: "Tu trafiają leady i tu kończy się sprzedaż.",
};

export const isUrl = (s: string) => /^https?:\/\//i.test(s) || /^[^\s]+\.[^\s]+$/.test(s);
export const full = (s: string) => (/^https?:\/\//i.test(s) ? s : "https://" + s);
export const placeName = (s: string) => {
  const m = s.match(/google\.[a-z.]+\/maps\/place\/([^/@?]+)/i);
  return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : "";
};
const maps = (q: string) => "https://www.google.com/maps?output=embed&q=" + encodeURIComponent(q);
export const isPlace = (s: string) => !isUrl(s) || !!placeName(s);
export const frameSrc = (s: string) => (placeName(s) ? maps(placeName(s)) : isUrl(s) ? full(s) : maps(s));

// Rozpoznaje film po adresie i mówi, jak go osadzić.
export type Video = { type: "youtube" | "vimeo" | "drive" | "tiktok" | "loom" | "instagram" | "facebook" | "file"; embed: string; thumb?: string };
export function video(raw?: string): Video | null {
  const s = (raw || "").trim();
  if (!s || !isUrl(s)) return null;
  let u: URL;
  try {
    u = new URL(full(s));
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m)\./, "");
  const q = encodeURIComponent(u.href);
  let m: RegExpMatchArray | null;
  if (host === "youtu.be" || host.endsWith("youtube.com") || host === "youtube-nocookie.com") {
    const id = host === "youtu.be" ? u.pathname.slice(1).split("/")[0] : u.searchParams.get("v") || u.pathname.match(/\/(?:shorts|embed|live)\/([\w-]+)/)?.[1];
    return id ? { type: "youtube", embed: "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(id) + "?autoplay=1&rel=0", thumb: "https://i.ytimg.com/vi/" + encodeURIComponent(id) + "/hqdefault.jpg" } : null;
  }
  if (host.endsWith("vimeo.com") && (m = u.pathname.match(/(\d{5,})(?:\/(\w+))?/))) return { type: "vimeo", embed: "https://player.vimeo.com/video/" + m[1] + (m[2] ? "?h=" + m[2] : "") };
  if (host === "drive.google.com" && (m = u.pathname.match(/\/file\/d\/([\w-]+)/))) return { type: "drive", embed: "https://drive.google.com/file/d/" + m[1] + "/preview", thumb: "https://drive.google.com/thumbnail?id=" + m[1] + "&sz=w640" };
  if (host.endsWith("tiktok.com") && (m = u.pathname.match(/\/video\/(\d+)/))) return { type: "tiktok", embed: "https://www.tiktok.com/player/v1/" + m[1] };
  if (host === "loom.com" && (m = u.pathname.match(/\/share\/(\w+)/))) return { type: "loom", embed: "https://www.loom.com/embed/" + m[1] };
  if (host === "instagram.com" && (m = u.pathname.match(/\/(p|reel|tv)\/([\w-]+)/))) return { type: "instagram", embed: "https://www.instagram.com/" + m[1] + "/" + m[2] + "/embed" };
  if (host === "fb.watch" || (host.endsWith("facebook.com") && /\/(videos?|reel|watch)/.test(u.pathname))) return { type: "facebook", embed: "https://www.facebook.com/plugins/video.php?show_text=false&href=" + q };
  if (/\.(mp4|webm|mov|m4v)$/i.test(u.pathname)) return { type: "file", embed: u.href };
  return null;
}

// Film bloczka: osobne pole albo główny adres, jeśli sam jest filmem.
export const nodeVideo = (d: NodeData) => video(d.video) || video(d.url);
export const nodePage = (d: NodeData) => (d.url && !video(d.url) ? d.url.trim() : "");
// Klucz treści: gdy adres się zmieni, stary wynik testu przestaje obowiązywać.
export const checkKey = (d: NodeData) => [d.url || "", d.video || "", d.form ? "f" : "", (d.campaigns || []).join(",")].join("|");

export function stateOf(d: NodeData, c?: Check): State {
  const auto = c && c.for === checkKey(d) ? c.state : "none";
  if (d.manual && !d.manual.ok) return "bad";
  return auto === "none" && d.manual?.ok ? "ok" : auto;
}

// ---- Liczby ----
export const zero = (): Nums => ({ views: 0, clicks: 0, spend: 0, leads: 0, conv: 0 });
export const plus = (a: Nums, b?: Nums): Nums => (b ? { views: a.views + b.views, clicks: a.clicks + b.clicks, spend: a.spend + b.spend, leads: a.leads + b.leads, conv: a.conv + b.conv } : a);
export const findCampaign = (stats: Stats, id: string): Campaign | undefined => {
  const i = id.indexOf(":");
  return stats[id.slice(0, i) as "meta" | "google"]?.campaigns[id.slice(i + 1)];
};
export function sumOf(stats: Stats, ids: Iterable<string>, month: string) {
  let nums = zero();
  const cur = new Set<string>();
  for (const id of new Set(ids)) {
    const c = findCampaign(stats, id);
    if (!c) continue;
    cur.add(c.currency);
    nums = plus(nums, c.months[month]);
  }
  return { ...nums, currency: cur.size > 1 ? "mix" : [...cur][0] || "PLN" };
}
export type Sum = ReturnType<typeof sumOf>;

// Kampanie, których ruch dociera do węzła: własne i wszystkich węzłów przed nim (bez pętli zwrotnych).
export function upstream(nodes: any[], edges: any[], id: string): string[] {
  const seen = new Set<string>();
  const out = new Set<string>();
  const go = (x: string) => {
    if (seen.has(x)) return;
    seen.add(x);
    (nodes.find((n) => n.id === x)?.data.campaigns || []).forEach((c: string) => out.add(c));
    edges.forEach((e) => e.target === x && !e.animated && go(e.source));
  };
  go(id);
  return [...out];
}

export const num = (v: number) => Math.round(v * 10) / 10 === Math.round(v) ? Math.round(v).toLocaleString("pl-PL") : v.toLocaleString("pl-PL", { maximumFractionDigits: 1 });
export const money = (v: number, currency: string) => (currency === "mix" ? "różne waluty" : v.toLocaleString("pl-PL", { maximumFractionDigits: v < 100 ? 2 : 0 }) + " " + (currency === "PLN" ? "zł" : currency));
export const pct = (a: number, b: number) => (b ? ((100 * a) / b).toLocaleString("pl-PL", { maximumFractionDigits: 1 }) + "%" : "–");
export const monthName = (m: string) => new Date(m + "-15T12:00:00Z").toLocaleDateString("pl-PL", { month: "long", year: "numeric" });
export function lastMonths(count: number, now = new Date()) {
  const [y, m] = now.toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" }).split("-").map(Number);
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(y, m - 1 - i, 15)).toISOString().slice(0, 7));
}

// ---- Układ ----
export const W = 290;
const GX = W + 110;
const GY = 46;
export function heightOf(d: NodeData) {
  return 128 + (nodeVideo(d) ? 162 : 0) + (nodePage(d) ? 162 : 0) + 58;
}
export function layers(nodes: any[], edges: any[]): Record<string, number> {
  const out: Record<string, string[]> = {};
  nodes.forEach((x) => (out[x.id] = []));
  edges.forEach((x) => {
    if (!x.animated && out[x.source] && out[x.target] && x.source !== x.target) out[x.source].push(x.target);
  });
  const mark: Record<string, number> = {};
  const order: string[] = [];
  const visit = (id: string) => {
    if (mark[id]) return;
    mark[id] = 1;
    out[id] = out[id].filter((t) => mark[t] !== 1);
    out[id].forEach(visit);
    mark[id] = 2;
    order.unshift(id);
  };
  Object.keys(out).forEach(visit);
  const depth: Record<string, number> = {};
  order.forEach((id) => {
    depth[id] = depth[id] || 0;
    out[id].forEach((t) => (depth[t] = Math.max(depth[t] || 0, depth[id] + 1)));
  });
  return depth;
}
// Kolumny od źródeł ruchu do celu, każda wyśrodkowana w pionie.
export function arrange(nodes: any[], edges: any[]) {
  const depth = layers(nodes, edges);
  const cols: any[][] = [];
  nodes.forEach((x) => (cols[depth[x.id] || 0] ||= []).push(x));
  const h = (x: any) => x.measured?.height || heightOf(x.data);
  const total = (c: any[]) => c.reduce((a, x) => a + h(x) + GY, -GY);
  const tallest = Math.max(0, ...cols.filter(Boolean).map(total));
  const pos: Record<string, { x: number; y: number }> = {};
  cols.forEach((c, i) => {
    let y = (tallest - total(c)) / 2;
    c.forEach((x) => {
      pos[x.id] = { x: i * GX, y };
      y += h(x) + GY;
    });
  });
  return nodes.map(({ width, height, style, ...x }) => ({ ...x, position: pos[x.id] }));
}

export const n = (id: string, data: NodeData) => ({ id, type: "channel", position: { x: 0, y: 0 }, data });
export const e = (a: string, b: string, loop = false) => ({ id: a + "-" + b, source: a, target: b, ...(loop ? { animated: true, label: "statusy leadów" } : {}) });
const flow = (base: Omit<Flow, "nodes" | "edges">, nodes: any[], edges: any[]): Flow => ({ ...base, nodes: arrange(nodes, edges), edges });

export const TEMPLATES = [
  { id: "leadgen", name: "Pozyskiwanie leadów", hint: "Reklamy i film prowadzą na landing, a leady trafiają do CRM." },
  { id: "local", name: "Usługa lokalna", hint: "Wizytówka Google i reklama w wyszukiwarce prowadzą na stronę, a stamtąd są telefony i formularze." },
  { id: "shop", name: "Sklep internetowy", hint: "Reklamy prowadzą na produkt, potem koszyk, a porzucone koszyki wracają mailem." },
  { id: "empty", name: "Pusty lejek", hint: "Zaczynasz od czystego canvasu." },
];

export function makeFlow(name: string, folderId: string, domain?: string, template = "leadgen"): Flow {
  const url = domain ? "https://" + domain : "";
  const base = { id: uid(), folderId, name };
  if (template === "empty") return { ...base, nodes: [], edges: [] };
  if (template === "local")
    return flow(
      base,
      [
        n("gbp", { kind: "Wizytówka Google", name: "Wizytówka Google" }),
        n("gads", { kind: "Reklama Google", name: "Reklama w wyszukiwarce" }),
        n("site", { kind: "Strona www", name: "Strona usługi", url, form: true }),
        n("crm", { kind: "CRM", name: "Telefony i formularze" }),
      ],
      [e("gbp", "site"), e("gads", "site"), e("site", "crm")],
    );
  if (template === "shop")
    return flow(
      base,
      [
        n("ad", { kind: "Reklama Meta", name: "Reklama katalogowa Meta" }),
        n("gads", { kind: "Reklama Google", name: "Google Shopping" }),
        n("product", { kind: "Strona www", name: "Strona produktu", url }),
        n("cart", { kind: "Strona www", name: "Koszyk i zamówienie" }),
        n("mail", { kind: "Mailing", name: "Porzucone koszyki" }),
      ],
      [e("ad", "product"), e("gads", "product"), e("product", "cart"), e("cart", "mail")],
    );
  return flow(
    base,
    [
      n("film", { kind: "Film", name: "Film z ofertą" }),
      n("ad", { kind: "Reklama Meta", name: "Reklama Meta" }),
      n("gads", { kind: "Reklama Google", name: "Reklama Google" }),
      n("landing", { kind: "Strona www", name: "Landing / oferta", url, form: true }),
      n("crm", { kind: "CRM", name: "Leady" }),
    ],
    [e("film", "landing"), e("ad", "landing"), e("gads", "landing"), e("landing", "crm")],
  );
}

// Lejek przykładowy: prawdziwa strona i film, zmyślone liczby (oznaczone w aplikacji jako przykład).
export function starterData(): Data {
  const folder = { id: uid(), name: "Agencja Skali" };
  const f = makeFlow("Przykładowy lejek", folder.id, "agencjaskali.pl");
  f.example = true;
  const set: Record<string, Partial<NodeData>> = { ad: { campaigns: ["meta:demo"] }, gads: { campaigns: ["google:demo"] }, film: { video: "https://www.youtube.com/watch?v=vhDcgvq39os" } };
  f.nodes = arrange(f.nodes.map((x) => ({ ...x, data: { ...x.data, ...set[x.id] } })), f.edges);
  return { v: 3, folders: [folder], flows: [f] };
}
export function demoStats(): Stats {
  const [, m0, m1, m2] = lastMonths(4);
  const c = (name: string, k: number, a: Nums): Campaign => {
    const s = (q: number): Nums => ({ views: Math.round(a.views * q), clicks: Math.round(a.clicks * q), spend: Math.round(a.spend * q), leads: Math.round(a.leads * q * k), conv: Math.round(a.conv * q * k) });
    return { name, account: "Konto przykładowe", currency: "PLN", status: "active", months: { [m0]: s(1), [m1]: s(0.9), [m2]: s(0.8) } };
  };
  return {
    meta: { campaigns: { demo: c("Leady, oferta (przykład)", 0.9, { views: 48200, clicks: 960, spend: 2400, leads: 41, conv: 6 }) } },
    google: { campaigns: { demo: c("Wyszukiwarka (przykład)", 1, { views: 7300, clicks: 410, spend: 1650, leads: 27, conv: 5 }) } },
  };
}

// Eksport z Just Marketing (albo kopia stąd): nowe foldery i lejki, których jeszcze tu nie ma.
export function mergeImport(cur: Data, raw: any): { data: Data; added: number } | null {
  if (!raw || !Array.isArray(raw.folders) || !Array.isArray(raw.flows)) return null;
  const have = new Set(cur.flows.map((f) => f.id));
  const flows: Flow[] = raw.flows
    .filter((f: any) => f?.id && !have.has(f.id) && Array.isArray(f.nodes))
    .map((f: any) => {
      const edges = (f.edges || []).map(({ style, selected, ...x }: any) => x);
      const nodes = f.nodes.map((x: any) => {
        const d = x.data || {};
        const data: NodeData = { kind: d.kind || "Strona www", name: d.name || d.kind || "Element", url: d.url || "", video: d.video || "", note: d.note || "", campaigns: d.campaigns || [], form: d.form, manual: d.manual };
        return { id: x.id, type: "channel", position: x.position, data };
      });
      return { id: f.id, folderId: f.folderId, name: f.name, example: f.example, edges, nodes: arrange(nodes, edges) };
    });
  const folders = raw.folders.filter((x: any) => x?.id && !cur.folders.some((y) => y.id === x.id) && flows.some((f) => f.folderId === x.id)).map((x: any) => ({ id: x.id, name: x.name }));
  return { data: { v: 3, folders: [...cur.folders, ...folders], flows: [...cur.flows, ...flows] }, added: flows.length };
}
