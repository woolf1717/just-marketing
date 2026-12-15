
// Sprawdza, czy publiczny adres odpowiada. Odrzuca adresy lokalne i prywatne.
const PRIVATE = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/i;

export function parseTarget(raw: string): URL | null {
  let target: URL;
  try {
    target = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
  } catch {
    return null;
  }
  const host = target.hostname;
  if (!/^https?:$/.test(target.protocol) || PRIVATE.test(host) || !host.includes(".") || /\.(internal|local)$/i.test(host)) return null;
  return target;
}

export async function checkUrl(raw: string) {
  const checkedAt = new Date().toISOString();
  const target = parseTarget(raw);
  if (!target) return { ok: false, status: 0, frame: false, checkedAt, error: "Adres niedozwolony" };
  try {
    const res = await fetch(target, {
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
      headers: { "user-agent": "Mozilla/5.0 (compatible; JustMarketingBot/0.2)" },
    });
    // frame: czy strona pozwala osadzić się w oknie innej aplikacji
    const frame = !res.headers.get("x-frame-options") && !/frame-ancestors/i.test(res.headers.get("content-security-policy") || "");
    // Część stron blokuje boty kodem 403/429, choć działa. Traktujemy to jako "odpowiada".
    const ok = res.ok || res.status === 403 || res.status === 429;
    return { ok, status: res.status, frame, checkedAt };
  } catch {
    return { ok: false, status: 0, frame: true, checkedAt };
  }
}

// Tekst strony do kontekstu modelu (bez skryptów i stylów, przycięty).
export async function pageText(raw: string, limit = 20000) {
  const target = parseTarget(raw);
  if (!target) return "";
  try {
    const res = await fetch(target, { redirect: "follow", signal: AbortSignal.timeout(8000), headers: { "user-agent": "Mozilla/5.0 (compatible; JustMarketingBot/0.2)" } });
    const html = await res.text();
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() || "";
    const desc = html.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)/i)?.[1] || "";
    const text = html
      .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/\s+/g, " ")
      .trim();
    return `Tytuł: ${title}\nOpis: ${desc}\nTreść: ${text}`.slice(0, limit);
  } catch {
    return "";
  }
}
