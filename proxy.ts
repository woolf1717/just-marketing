import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, verifySession } from "./server/auth";

// Wszystko poza logowaniem, linkiem klienta i cronem wymaga zalogowania agencji.
const OPEN = [/^\/login$/, /^\/api\/login$/, /^\/c\//, /^\/api\/client\//, /^\/api\/cron\//];

export async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (OPEN.some((r) => r.test(path))) return NextResponse.next();
  if (await verifySession(req.cookies.get(COOKIE)?.value)) return NextResponse.next();
  if (path.startsWith("/api/")) return NextResponse.json({ error: "Zaloguj się." }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/|favicon\\.ico|.*\\.(?:png|svg|ico|jpg|webp)$).*)"],
};
