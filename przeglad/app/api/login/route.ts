import { COOKIE, checkPassword, makeSession } from "../../../server/auth";
import { body, json } from "../../../server/http";

export async function POST(req: Request) {
  const b = await body<{ password?: string }>(req);
  if (!process.env.ADMIN_PASSWORD) return json({ error: "Hasło nie jest ustawione na serwerze (ADMIN_PASSWORD)." }, 503);
  if (!b?.password || !(await checkPassword(b.password))) {
    await new Promise((r) => setTimeout(r, 600));
    return json({ error: "Złe hasło." }, 401);
  }
  const s = await makeSession();
  const res = json({ ok: true });
  res.cookies.set(COOKIE, s.value, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: s.maxAge });
  return res;
}
