export type NodeData = { kind: string; name: string; url?: string; note?: string; status?: "live" | "down" | "unknown"; checkedAt?: string; preview?: boolean };
export type Req = { id: string; text: string; at: string };
export type Flow = { id: string; folderId: string; name: string; nodes: any[]; edges: any[]; requests: Req[] };
export type Client = Flow;
export type Alert = { id: string; text: string };
export type Folder = { id: string; name: string; closed?: boolean; alerts?: Alert[]; drive?: string };
export type Db = { v: 2; current: string; menu: boolean; folders: Folder[]; flows: Flow[] };

export const KINDS = ["Reklama Meta", "Reklama Google", "Strona www", "Wizytówka Google", "Post social", "Film", "CRM", "Gen AI"];
export const TABS = [
  { id: "analytics", name: "Analytics", hint: "Wszystko, co widać z zewnątrz, i połączenia między tym." },
  { id: "creator", name: "Creator", hint: "Wybierz węzeł i opisz, co Gen AI ma z niego przygotować." },
  { id: "editor", name: "Editor", hint: "Przeciągaj węzły, łącz wyjścia z wejściami, dodawaj elementy kółkiem na dole." },
  { id: "testing", name: "Testing", hint: "Sprawdź, czy adresy w lejku odpowiadają." },
];
export const uid = () => Math.random().toString(36).slice(2, 9);
export const COLOR = { live: "#5bd6a0", down: "#ff8a8a", unknown: "#f0b45a" };
export const STATUS = { live: "działa", down: "nie odpowiada", unknown: "nie sprawdzono" };

export function n(id: string, x: number, y: number, data: NodeData) {
  return { id, type: "channel", position: { x, y }, data: { status: "unknown", ...data } };
}

export const e = (a: string, b: string, loop = false) => ({
  id: a + "-" + b,
  source: a,
  target: b,
  ...(loop ? { animated: true, style: { stroke: "#b4b8f0" }, label: "statusy leadów → Meta" } : {}),
});

export function makeFlow(name: string, folderId: string, domain?: string): Flow {
  const url = domain ? "https://" + domain : "";
  return {
    id: uid(),
    folderId,
    name,
    requests: [],
    nodes: [
      n("post", 0, 0, { kind: "Post social", name: "Post z linkiem" }),
      n("ad", 0, 150, { kind: "Reklama Meta", name: "Reklama Meta" }),
      n("gads", 0, 300, { kind: "Reklama Google", name: "Reklama Google" }),
      n("landing", 290, 150, { kind: "Strona www", name: "Landing / oferta", url }),
      n("crm", 580, 150, { kind: "CRM", name: "Leady" }),
      n("home", 290, 470, { kind: "Strona www", name: "Strona główna", url }),
      n("gbp", 580, 470, { kind: "Wizytówka Google", name: "Wizytówka Google" }),
    ],
    edges: [e("post", "landing"), e("ad", "landing"), e("gads", "landing"), e("landing", "crm"), e("crm", "ad", true), e("home", "gbp")],
  };
}

const KEY = "just-marketing:v2";

// Czy to wygląda jak adres strony (a nie nazwa firmy do szukania w Mapach).
export const isUrl = (s: string) => /^https?:\/\//i.test(s) || /^[^\s]+\.[^\s]+$/.test(s);
// Nazwa miejsca z linku do Map Google.
export const placeName = (s: string) => {
  const m = s.match(/google\.[a-z.]+\/maps\/place\/([^/@?]+)/i);
  return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : "";
};
// Adres do pokazania w ramce: strona albo osadzone Mapy Google.
export const frameSrc = (s: string) =>
  placeName(s)
    ? "https://www.google.com/maps?output=embed&q=" + encodeURIComponent(placeName(s))
    : /^https?:\/\//i.test(s)
      ? s
      : isUrl(s)
        ? "https://" + s
        : "https://www.google.com/maps?output=embed&q=" + encodeURIComponent(s);

export function loadDb(): Db {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || "null");
    if (d && d.v === 2 && Array.isArray(d.folders) && Array.isArray(d.flows)) return d;
  } catch {}
  try {
    const old = JSON.parse(localStorage.getItem("just-marketing:v1") || "null");
    if (old && old.clients?.length) {
      const folders: Folder[] = [];
      const flows: Flow[] = old.clients.map((c: any) => {
        const f = { id: uid(), name: c.name };
        folders.push(f);
        return { id: c.id, folderId: f.id, name: "Główny lejek", nodes: c.nodes || [], edges: c.edges || [], requests: c.requests || [] };
      });
      return { v: 2, current: old.current || flows[0].id, menu: true, folders, flows };
    }
  } catch {}
  const folder = { id: uid(), name: "Agencja Skali" };
  const flow = makeFlow("Główny lejek", folder.id, "agencjaskali.pl");
  return { v: 2, current: flow.id, menu: true, folders: [folder], flows: [flow] };
}

export function saveDb(d: Db) {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {}
}

// Kolejność kroków lejka: węzły ułożone w warstwy od źródeł ruchu do celu.
// Krawędzie animowane (pętle zwrotne) są pomijane.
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
