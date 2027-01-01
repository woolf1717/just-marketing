import { COOKIE } from "../../../server/auth";
import { json } from "../../../server/http";

export async function POST() {
  const res = json({ ok: true });
  res.cookies.set(COOKIE, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}
