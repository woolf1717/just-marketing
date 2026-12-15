// Logowanie agencji: jedno hasło (ADMIN_PASSWORD) i podpisane ciasteczko sesji.
// Działa zarówno w proxy, jak i w route handlerach (Web Crypto).

export const COOKIE = "jm_session";
const DAYS = 30;

const enc = new TextEncoder();
const b64 = (buf: ArrayBuffer) => Buffer.from(new Uint8Array(buf)).toString("base64url");

function secret() {
  return process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD || "";
}

async function sign(payload: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64(await crypto.subtle.sign("HMAC", key, enc.encode(payload)));
}

export async function makeSession() {
  const exp = Date.now() + DAYS * 864e5;
  const payload = "admin." + exp;
  return { value: payload + "." + (await sign(payload)), maxAge: DAYS * 86400 };
}

export async function verifySession(value?: string | null) {
  if (!value || !secret()) return false;
  const i = value.lastIndexOf(".");
  if (i < 0) return false;
  const payload = value.slice(0, i);
  const sig = value.slice(i + 1);
  const exp = Number(payload.split(".")[1]);
  if (!exp || exp < Date.now()) return false;
  const good = await sign(payload);
  if (good.length !== sig.length) return false;
  let diff = 0;
  for (let k = 0; k < good.length; k++) diff |= good.charCodeAt(k) ^ sig.charCodeAt(k);
  return diff === 0;
}

export async function checkPassword(pw: string) {
  const want = process.env.ADMIN_PASSWORD || "";
  if (!want) return false;
  const a = await crypto.subtle.digest("SHA-256", enc.encode(pw));
  const b = await crypto.subtle.digest("SHA-256", enc.encode(want));
  return b64(a) === b64(b);
}
