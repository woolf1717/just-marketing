import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import { readJson, writeJson } from "./store";
import type { Checks, Data, Stats } from "../app/lib";

export const DB = "db.json";
export const CHECKS = "checks.json";
export const STATS = "stats.json";
const SECRETS = "secrets.json";

export const loadData = () => readJson<Data>(DB);
export const loadChecks = async () => (await readJson<Checks>(CHECKS)).data?.byNode || {};
export const loadStats = async () => (await readJson<Stats>(STATS)).data || {};

// Token Meta zapisujemy zaszyfrowany (AES-GCM, klucz z AUTH_SECRET) i nigdy nie odsyłamy go do przeglądarki.
const key = () => {
  const s = process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD;
  if (!s) throw new Error("Brak AUTH_SECRET na serwerze.");
  return createHash("sha256").update("przeglad:" + s).digest();
};
export async function saveToken(token: string) {
  if (!token) return void (await writeJson(SECRETS, { meta: "" }));
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(token, "utf8"), c.final()]);
  await writeJson(SECRETS, { meta: Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64") });
}
export async function loadToken() {
  const raw = (await readJson<{ meta: string }>(SECRETS)).data?.meta;
  if (!raw) return "";
  try {
    const b = Buffer.from(raw, "base64");
    const d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return "";
  }
}

// Osobny klucz do przyjmowania danych ze skryptu Google Ads, wyliczany z AUTH_SECRET.
export const googleKey = () => createHash("sha256").update("google:").update(key()).digest("hex").slice(0, 40);
