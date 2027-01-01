"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ReactFlowProvider } from "@xyflow/react";
import Canvas from "./Canvas";
import Connections from "./Connections";
import DialogHost, { ask } from "./Dialog";
import Sidebar from "./Sidebar";
import { demoStats, mergeImport, starterData, type Check, type Data, type Db, type Stats } from "./lib";

type Save = "ok" | "saving" | "error" | "conflict";
const SAVE: Record<Save, string> = { ok: "Zapisano", saving: "Zapisuję…", error: "Nie zapisano", conflict: "Zmiany w innej karcie" };
const UI = "przeglad:ui";

// Do zapisu: bez stanu widoku (zaznaczenie, przeciąganie, zmierzone wymiary).
const dataOf = (d: Data): Data => ({
  v: 3,
  folders: d.folders,
  flows: d.flows.map((f) => ({ ...f, nodes: f.nodes.map(({ id, type, position, data }: any) => ({ id, type, position, data })), edges: f.edges.map(({ selected, ...x }: any) => x) })),
});

async function api(path: string, init?: RequestInit) {
  const res = await fetch(path, { ...init, headers: { "content-type": "application/json" } });
  if (res.status === 401) {
    location.href = "/login";
    throw new Error("401");
  }
  return res;
}

export default function Page() {
  const [db, setRaw] = useState<Db | null>(null);
  const [checks, setChecks] = useState<Record<string, Check>>({});
  const [stats, setStats] = useState<Stats>({});
  const [save, setSave] = useState<Save>("ok");
  const [loadError, setLoadError] = useState("");
  const [conn, setConn] = useState(false);
  const [epoch, setEpoch] = useState(0);
  const etag = useRef<string | null>(null);
  const saved = useRef("");
  const fileRef = useRef<HTMLInputElement>(null);
  const demo = useMemo(demoStats, []);

  const load = useCallback(async () => {
    try {
      const res = await api("/api/db");
      if (!res.ok) throw new Error();
      const r = await res.json();
      let data: Data | null = r.data;
      etag.current = r.etag ?? null;
      if (!data) {
        data = starterData();
        const put = await api("/api/db", { method: "PUT", body: JSON.stringify({ data: dataOf(data), etag: null }) });
        if (!put.ok) throw new Error();
        etag.current = (await put.json()).etag;
      }
      let ui = { current: "", menu: innerWidth > 1100 };
      try {
        ui = { ...ui, ...JSON.parse(localStorage.getItem(UI) || "{}") };
      } catch {}
      if (innerWidth <= 820) ui.menu = false;
      saved.current = JSON.stringify(dataOf(data));
      setChecks(r.checks || {});
      setStats(r.stats || {});
      setRaw({ ...data, menu: ui.menu, current: data.flows.some((f) => f.id === ui.current) ? ui.current : data.flows[0]?.id || "" });
      setEpoch((x) => x + 1);
      setSave("ok");
    } catch (err) {
      if ((err as Error).message !== "401") setLoadError("Nie udało się wczytać danych. Odśwież stronę za chwilę.");
    }
  }, []);
  useEffect(() => void load(), [load]);
  useEffect(() => {
    if (db)
      try {
        localStorage.setItem(UI, JSON.stringify({ current: db.current, menu: db.menu }));
      } catch {}
  }, [db?.current, db?.menu]); // eslint-disable-line react-hooks/exhaustive-deps

  // Zapisy idą jeden po drugim, żeby szybkie zmiany nie wywołały fałszywego konfliktu wersji.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const push = useCallback((d: Data, force = false) => {
    const data = dataOf(d);
    queue.current = queue.current.then(async () => {
      try {
        const res = await api("/api/db", { method: "PUT", body: JSON.stringify({ data, etag: etag.current, force }) });
        if (res.status === 409) return setSave("conflict");
        if (!res.ok) return setSave("error");
        etag.current = (await res.json()).etag ?? null;
        saved.current = JSON.stringify(data);
        setSave("ok");
      } catch {
        setSave("error");
      }
    });
  }, []);
  useEffect(() => {
    if (!db || save === "conflict") return;
    if (JSON.stringify(dataOf(db)) === saved.current) {
      setSave("ok");
      return;
    }
    setSave("saving");
    const t = setTimeout(() => push(db), 900);
    return () => clearTimeout(t);
  }, [db, push]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const warn = (ev: BeforeUnloadEvent) => {
      if (save !== "ok") ev.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [save]);

  const setDb = useCallback((f: (d: Db) => Db) => setRaw((d) => (d ? f(d) : d)), []);
  const flow = db?.flows.find((x) => x.id === db.current);
  const flowId = flow?.id;
  const onSave = useCallback((nodes: any[], edges: any[]) => setDb((d) => ({ ...d, flows: d.flows.map((x) => (x.id === flowId ? { ...x, nodes, edges } : x)) })), [flowId, setDb]);

  // Przykładowe liczby trafiają wyłącznie do lejka oznaczonego jako przykład.
  const shown = useMemo<Stats>(() => {
    if (!flow?.example) return stats;
    const mix = (k: "meta" | "google") => ({ ...stats[k], campaigns: { ...stats[k]?.campaigns, ...demo[k]!.campaigns } });
    return { meta: mix("meta"), google: mix("google") };
  }, [stats, flow?.example, demo]);

  const exportJson = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(dataOf(db!), null, 2)], { type: "application/json" }));
    a.download = "przeglad-lejkow-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const importJson = async (file: File) => {
    let r: ReturnType<typeof mergeImport> = null;
    try {
      r = mergeImport(dataOf(db!), JSON.parse(await file.text()));
    } catch {}
    if (!r) return void ask({ title: "Nie rozpoznaję tego pliku", text: "Wybierz plik .json zapisany przyciskiem Eksport w Just Marketing albo tutaj.", ok: "OK" });
    if (r.added) {
      const first = r.data.flows[db!.flows.length].id;
      setDb((d) => ({ ...d, ...r!.data, current: first }));
      setEpoch((x) => x + 1);
    }
    ask({ title: r.added ? "Dodane lejki: " + r.added : "Nic nowego", text: r.added ? "Są w menu po lewej. To, co już tu było, zostało bez zmian." : "Wszystkie lejki z tego pliku już tu są.", ok: "OK" });
  };
  const closeConn = useCallback(() => setConn(false), []);

  if (loadError) return <div className="empty">{loadError}</div>;
  if (!db) return <div className="empty">Wczytuję…</div>;
  const folder = db.folders.find((x) => x.id === flow?.folderId);
  return (
    <div className="app">
      <header className="top">
        <div className="row">
          <button className="btn" aria-expanded={db.menu} onClick={() => setDb((d) => ({ ...d, menu: !d.menu }))}>
            ☰ Lejki
          </button>
          <span className="brand">Przegląd lejków</span>
          {flow ? (
            <span className="crumb">
              {folder?.name} / <b>{flow.name}</b>
            </span>
          ) : null}
        </div>
        <div className="row">
          <span className={"save " + save} role="status">
            {SAVE[save]}
          </span>
          <button className="btn" onClick={() => setConn(true)}>
            Połączenia
          </button>
          <details className="more">
            <summary className="btn">Więcej</summary>
            <div className="menu-pop" onClick={(ev) => ev.currentTarget.parentElement!.removeAttribute("open")}>
              <button className="btn" onClick={() => fileRef.current?.click()}>
                Wczytaj z Just Marketing
              </button>
              <p className="muted">W Just Marketing kliknij Eksport i wybierz tu zapisany plik.</p>
              <button className="btn" onClick={exportJson}>
                Eksport (kopia)
              </button>
              <button
                className="btn"
                onClick={async () => {
                  await fetch("/api/logout", { method: "POST" }).catch(() => {});
                  location.href = "/login";
                }}
              >
                Wyloguj
              </button>
            </div>
          </details>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              ev.target.value = "";
              if (f) importJson(f);
            }}
          />
        </div>
      </header>
      {save === "conflict" ? (
        <div className="banner" role="alert">
          <span>Ktoś zmienił dane w innej karcie. Wczytaj najnowszą wersję albo zachowaj swoją.</span>
          <button className="btn" onClick={load}>
            Wczytaj najnowszą
          </button>
          <button className="btn" onClick={() => push(db, true)}>
            Zachowaj moją
          </button>
        </div>
      ) : save === "error" ? (
        <div className="banner" role="alert">
          <span>Nie udało się zapisać zmian.</span>
          <button className="btn" onClick={() => push(db)}>
            Spróbuj ponownie
          </button>
        </div>
      ) : null}
      <div className="shell">
        {db.menu ? <Sidebar db={db} setDb={setDb} /> : null}
        {flow ? (
          <ReactFlowProvider key={flow.id + epoch}>
            <Canvas flow={flow} checks={checks} stats={shown} onSave={onSave} onChecks={(c) => setChecks((o) => ({ ...o, ...c }))} connect={() => setConn(true)} />
          </ReactFlowProvider>
        ) : (
          <div className="empty">Dodaj folder klienta i lejek w menu po lewej.</div>
        )}
      </div>
      {conn ? <Connections stats={stats} setStats={setStats} onClose={closeConn} /> : null}
      <DialogHost />
    </div>
  );
}
