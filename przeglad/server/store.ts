import { promises as fs } from "fs";
import path from "path";
import { BlobPreconditionFailedError, get, put } from "@vercel/blob";

// Proste przechowywanie dokumentów JSON.
// Na Vercelu: prywatny magazyn Vercel Blob (BLOB_READ_WRITE_TOKEN).
// Lokalnie, bez tokenu: pliki w katalogu .data/.

export class Conflict extends Error {}

const useBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;
const local = (name: string) => path.join(process.cwd(), ".data", name);

export async function readJson<T>(name: string): Promise<{ data: T | null; etag: string | null }> {
  if (!useBlob()) {
    try {
      const raw = await fs.readFile(local(name), "utf8");
      const data = JSON.parse(raw);
      return { data, etag: String(data?.rev ?? "0") };
    } catch {
      return { data: null, etag: null };
    }
  }
  const r = await get(name, { access: "private", useCache: false });
  if (!r || r.statusCode !== 200) return { data: null, etag: null };
  const text = await new Response(r.stream).text();
  return { data: JSON.parse(text), etag: r.blob.etag };
}

// Zapis. Gdy podano etag, zapis udaje się tylko wtedy, gdy nikt w międzyczasie nie zmienił pliku.
export async function writeJson(name: string, data: any, etag?: string | null): Promise<string> {
  if (!useBlob()) {
    const cur = await readJson<any>(name);
    if (etag !== undefined && (cur.etag ?? null) !== (etag ?? null)) throw new Conflict("Dane zmieniły się w międzyczasie");
    const next = { ...data, rev: (Number(cur.data?.rev) || 0) + 1 };
    await fs.mkdir(path.dirname(local(name)), { recursive: true });
    await fs.writeFile(local(name), JSON.stringify(next));
    Object.assign(data, { rev: next.rev });
    return String(next.rev);
  }
  try {
    const r = await put(name, JSON.stringify(data), {
      access: "private",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 60,
      ...(etag ? { ifMatch: etag } : {}),
    });
    return r.etag;
  } catch (err) {
    if (err instanceof BlobPreconditionFailedError) throw new Conflict("Dane zmieniły się w międzyczasie");
    throw err;
  }
}

// Odczyt, zmiana i zapis z ponowieniem przy konflikcie. Do zmian po stronie serwera (cron, zlecenia klientów).
export async function mutate<T>(name: string, empty: T, fn: (d: T) => T | void): Promise<T> {
  for (let i = 0; i < 5; i++) {
    const { data, etag } = await readJson<T>(name);
    const cur = (data ?? structuredClone(empty)) as T;
    const next = (fn(cur) ?? cur) as T;
    try {
      await writeJson(name, next, etag);
      return next;
    } catch (err) {
      if (!(err instanceof Conflict)) throw err;
    }
  }
  throw new Conflict("Nie udało się zapisać po kilku próbach");
}
