import { NextResponse } from "next/server";

// Sprawdza, czy publiczny adres odpowiada. Zwraca tylko kod statusu.
const PRIVATE = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/i;

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("url") || "";
  let target: URL;
  try {
    target = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
  } catch {
    return NextResponse.json({ ok: false, error: "Zły adres" }, { status: 400 });
  }
  const host = target.hostname;
  if (!/^https?:$/.test(target.protocol) || PRIVATE.test(host) || !host.includes(".") || /\.(internal|local)$/i.test(host)) {
    return NextResponse.json({ ok: false, error: "Adres niedozwolony" }, { status: 400 });
  }
  try {
    const res = await fetch(target, { redirect: "follow", signal: AbortSignal.timeout(8000), headers: { "user-agent": "JustMarketingBot/0.1" } });
    // frame: czy strona pozwala osadzić się w oknie innej aplikacji
    const frame = !res.headers.get("x-frame-options") && !/frame-ancestors/i.test(res.headers.get("content-security-policy") || "");
    return NextResponse.json({ ok: res.ok, status: res.status, frame, checkedAt: new Date().toISOString() });
  } catch {
    return NextResponse.json({ ok: false, status: 0, checkedAt: new Date().toISOString() });
  }
}
