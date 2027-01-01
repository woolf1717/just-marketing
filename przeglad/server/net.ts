import { lookup } from "dns/promises";
import { isIP } from "net";

// Pobieranie publicznych adresów. Odrzuca adresy lokalne i prywatne, także po przekierowaniu.
const PRIVATE4 = /^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|22[4-9]\.|2[3-5]\d\.)/;
const isPrivate = (ip: string) => {
  const v4 = ip.replace(/^::ffff:/i, "");
  return isIP(v4) === 4 ? PRIVATE4.test(v4) : /^(::1?$|f[cd]|fe[89ab]|ff)/i.test(ip);
};

async function allowed(u: URL) {
  if (!/^https?:$/.test(u.protocol)) return false;
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) return !isPrivate(host);
  if (!host.includes(".") || /\.(internal|local|localhost)$/i.test(host)) return false;
  // Gdy serwer nie ma własnego DNS (np. za proxy), rozstrzygnie sam fetch.
  const ips = await lookup(host, { all: true }).catch(() => []);
  return !ips.some((x) => isPrivate(x.address));
}

export async function get(raw: string) {
  let u = new URL(raw);
  const until = AbortSignal.timeout(12000);
  for (let i = 0; i < 6; i++) {
    if (!(await allowed(u))) throw new Error("Adres niedozwolony");
    const res = await fetch(u, { redirect: "manual", signal: until, headers: { "user-agent": "Mozilla/5.0 (compatible; PrzegladLejkow/1.0)", accept: "text/html,*/*" } });
    const to = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
    if (!to) return { res, url: u };
    await res.body?.cancel();
    u = new URL(to, u);
  }
  throw new Error("Za dużo przekierowań");
}

// Czyta najwyżej limit bajtów, żeby duży plik nie zajął pamięci.
export async function readText(res: Response, limit = 3_000_000) {
  const r = res.body?.getReader();
  if (!r) return "";
  const parts: Uint8Array[] = [];
  let size = 0;
  while (size < limit) {
    const { done, value } = await r.read();
    if (done) break;
    parts.push(value);
    size += value.length;
  }
  await r.cancel().catch(() => {});
  return Buffer.concat(parts).toString("utf8");
}
