import type { Source, Stats } from "../app/lib";
import { STATS, loadStats, loadToken } from "./data";
import { syncMeta } from "./meta";
import { mutate } from "./store";

export async function saveSource(name: "meta" | "google", fn: (old?: Source) => Source) {
  return mutate<Stats>(STATS, {}, (d) => {
    d[name] = fn(d[name]);
  });
}

// Pobiera liczby z Meta. Przy błędzie zostają ostatnie dobre liczby i zapisuje się powód.
export async function refreshMeta() {
  const token = await loadToken();
  if (!token) return loadStats();
  try {
    const fresh = await syncMeta(token);
    return await saveSource("meta", (old) => ({ ...fresh, campaigns: fresh.error ? { ...old?.campaigns, ...fresh.campaigns } : fresh.campaigns }));
  } catch (err) {
    const error = (err as Error).message;
    return saveSource("meta", (old) => ({ at: old?.at, campaigns: old?.campaigns || {}, error }));
  }
}
