export type NodeData = {
  kind: string;
  name: string;
  url?: string;
  note?: string;
  status?: "live" | "down" | "unknown";
  checkedAt?: string;
  preview?: boolean;
  // Dokumentacja elementu
  owner?: string; // kto prowadzi
  access?: string; // gdzie są dostępy (bez haseł)
  utm?: string; // parametry UTM / link śledzący
  tracking?: string; // piksel, konwersje, tagi
  budget?: number; // budżet miesięczny, zł
  spend?: number; // wydane w tym miesiącu, zł
  leads?: number; // leady / konwersje w tym miesiącu
  start?: string; // data startu
  end?: string; // data końca
};
export type ReqStatus = "nowe" | "w toku" | "zrobione";
export type Req = { id: string; folderId: string; flowId?: string; text: string; at: string; status: ReqStatus; by: "klient" | "agencja" };
export type Flow = { id: string; folderId: string; name: string; nodes: any[]; edges: any[]; requests?: any[] };
export type Client = Flow;
export type Alert = { id: string; text: string };
export type Folder = { id: string; name: string; closed?: boolean; alerts?: Alert[]; drive?: string; share?: string };
// Dane zapisywane na serwerze
export type Data = { v: 3; rev?: number; folders: Folder[]; flows: Flow[] };
// Dane w aplikacji: to, co na serwerze, plus stan widoku z tej przeglądarki
export type Db = Data & { current: string; menu: boolean };

export const REQ_STATUSES: ReqStatus[] = ["nowe", "w toku", "zrobione"];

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

export const TEMPLATES = [
  { id: "leadgen", name: "Pozyskiwanie leadów", hint: "Reklamy i post prowadzą na landing, leady trafiają do CRM, a ich statusy wracają do reklam." },
  { id: "local", name: "Usługa lokalna", hint: "Wizytówka Google, strona i reklama w wyszukiwarce, telefony i formularze w jednym miejscu." },
  { id: "shop", name: "Sklep internetowy", hint: "Reklamy i social prowadzą na produkt, potem koszyk, a porzucone koszyki wracają mailem." },
  { id: "empty", name: "Pusty lejek", hint: "Zaczynasz od czystego canvasu." },
];

export function makeFlow(name: string, folderId: string, domain?: string, template = "leadgen"): Flow {
  const url = domain ? "https://" + domain : "";
  const base = { id: uid(), folderId, name };
  if (template === "empty") return { ...base, nodes: [], edges: [] };
  if (template === "local")
    return {
      ...base,
      nodes: [
        n("gbp", 0, 0, { kind: "Wizytówka Google", name: "Wizytówka Google" }),
        n("gads", 0, 150, { kind: "Reklama Google", name: "Reklama w wyszukiwarce" }),
        n("post", 0, 300, { kind: "Post social", name: "Posty z realizacji" }),
        n("site", 290, 150, { kind: "Strona www", name: "Strona usługi", url }),
        n("crm", 580, 150, { kind: "CRM", name: "Telefony i formularze" }),
      ],
      edges: [e("gbp", "site"), e("gads", "site"), e("post", "site"), e("site", "crm"), e("gbp", "crm")],
    };
  if (template === "shop")
    return {
      ...base,
      nodes: [
        n("ad", 0, 0, { kind: "Reklama Meta", name: "Reklama katalogowa Meta" }),
        n("gads", 0, 150, { kind: "Reklama Google", name: "Google Shopping" }),
        n("post", 0, 300, { kind: "Post social", name: "Post z produktem" }),
        n("product", 290, 150, { kind: "Strona www", name: "Strona produktu", url }),
        n("cart", 580, 150, { kind: "Strona www", name: "Koszyk i zamówienie", url }),
        n("crm", 870, 150, { kind: "CRM", name: "Mailing: porzucone koszyki" }),
      ],
      edges: [e("ad", "product"), e("gads", "product"), e("post", "product"), e("product", "cart"), e("cart", "crm"), e("crm", "ad", true)],
    };
  return {
    ...base,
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

export const DESC: Record<string, string> = {
  "Reklama Meta": "Reklama na Facebooku i Instagramie, która przyciąga nowe osoby.",
  "Reklama Google": "Reklama w Google, gdy ktoś szuka Twojej usługi.",
  "Strona www": "Strona, na którą trafiają zainteresowani.",
  "Wizytówka Google": "Twoja firma w Mapach Google razem z opiniami klientów.",
  "Post social": "Post w social mediach, który kieruje ludzi dalej.",
  Film: "Film, który pokazuje Twoją ofertę.",
  CRM: "Miejsce, w którym zbieramy kontakty od zainteresowanych.",
  "Gen AI": "Treści przygotowywane z pomocą AI.",
};

const KEY = "just-marketing:v2";
const UI = "just-marketing:ui";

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

// Dane z localStorage z poprzedniej wersji aplikacji (do jednorazowego przeniesienia na serwer).
export function localData(): Data | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || "null");
    if (d && d.v === 2 && Array.isArray(d.folders) && Array.isArray(d.flows)) return { v: 3, folders: d.folders, flows: d.flows };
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
      return { v: 3, folders, flows };
    }
  } catch {}
  return null;
}

export function starterData(): Data {
  const folder = { id: uid(), name: "Agencja Skali" };
  const flow = makeFlow("Główny lejek", folder.id, "agencjaskali.pl");
  return { v: 3, folders: [folder], flows: [flow] };
}

export function loadUi(): { current: string; menu: boolean } {
  try {
    const u = JSON.parse(localStorage.getItem(UI) || "null");
    if (u) return { current: u.current || "", menu: u.menu !== false };
    const d = JSON.parse(localStorage.getItem(KEY) || "null");
    if (d) return { current: d.current || "", menu: d.menu !== false };
  } catch {}
  return { current: "", menu: true };
}

export function saveUi(u: { current: string; menu: boolean }) {
  try {
    localStorage.setItem(UI, JSON.stringify(u));
  } catch {}
}

// Liczby do zakładki Analytics: budżet, wydatki, leady i koszt leada.
export function totals(nodes: any[]) {
  const sum = (k: "budget" | "spend" | "leads") => nodes.reduce((a, x) => a + (Number(x.data?.[k]) || 0), 0);
  const budget = sum("budget");
  const spend = sum("spend");
  const leads = sum("leads");
  return { budget, spend, leads, cpl: leads ? spend / leads : 0 };
}

export const zl = (v: number) => (v ? v.toLocaleString("pl-PL", { maximumFractionDigits: 2 }) + " zł" : "–");

// Dane wysyłane do klienta: bez notatek wewnętrznych, dostępów i liczb.
export function publicNode(x: any) {
  const d = x.data || {};
  return { id: x.id, type: x.type, position: x.position, data: { kind: d.kind, name: d.name, url: d.url, status: d.status, checkedAt: d.checkedAt } };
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
