"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ReactFlowProvider } from "@xyflow/react";
import Canvas from "./Canvas";
import Simple from "./Simple";
import Sidebar from "./Sidebar";
import Centrum from "./Centrum";
import Story from "./Story";
import Alerts from "./Alerts";
import PrintDoc from "./PrintDoc";
import DialogHost, { ask } from "./Dialog";
import { TABS, loadUi, localData, saveUi, starterData, type Data, type Db, type Flow, type Req, type ReqStatus } from "./lib";

type Save = "ok" | "saving" | "error" | "conflict";
type Latest = Record<string, { at: string; ok: boolean }>;

// Dane do zapisu na serwerze: bez stanu widoku (zaznaczenie, przeciąganie, wybrany lejek).
function dataOf(d: Data): Data {
  return {
    v: 3,
    folders: d.folders,
    flows: d.flows.map(({ requests, ...f }) => ({
      ...f,
      nodes: f.nodes.map(({ selected, dragging, ...x }: any) => x),
      edges: f.edges.map(({ selected, ...x }: any) => x),
    })),
  };
}

// Nakłada wyniki codziennego sprawdzania (cron) na węzły, jeśli są nowsze niż to, co zapisano w lejku.
function withLatest(d: Data, latest: Latest): Data {
  return {
    ...d,
    flows: d.flows.map((f) => ({
      ...f,
      nodes: f.nodes.map((x) => {
        const l = latest[f.id + ":" + x.id];
        if (!l || (x.data?.checkedAt && x.data.checkedAt >= l.at)) return x;
        return { ...x, data: { ...x.data, status: l.ok ? "live" : "down", checkedAt: l.at } };
      }),
    })),
  };
}

async function api(path: string, init?: RequestInit) {
  const res = await fetch(path, { ...init, headers: { "content-type": "application/json", ...(init?.headers || {}) } });
  if (res.status === 401) {
    location.href = "/login";
    throw new Error("401");
  }
  return res;
}

export default function Page() {
  const [db, setDbRaw] = useState<Db | null>(null);
  const [tab, setTab] = useState("editor");
  const [mode, setMode] = useState<"simple" | "adv" | "centrum" | "pro">("pro");
  const [save, setSave] = useState<Save>("ok");
  const [loadError, setLoadError] = useState("");
  const [reqs, setReqs] = useState<Req[]>([]);
  const [epoch, setEpoch] = useState(0); // zmienia się po wczytaniu danych z serwera lub z kopii, żeby canvas narysował się od nowa
  const etag = useRef<string | null>(null);
  const saved = useRef("");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const r = await api("/api/db").then((r) => r.json());
      const ui = loadUi();
      let data: Data | null = r.data;
      etag.current = r.etag ?? null;
      if (!data) {
        // Pierwsze uruchomienie: przenosimy dane z tej przeglądarki (jeśli są) albo zaczynamy od przykładu.
        data = localData() || starterData();
        const put = await api("/api/db", { method: "PUT", body: JSON.stringify({ data: dataOf(data), etag: null }) }).then((r) => r.json());
        etag.current = put.etag ?? null;
      }
      data = withLatest(data, r.latest || {});
      saved.current = JSON.stringify(dataOf(data));
      const current = data.flows.some((f) => f.id === ui.current) ? ui.current : data.flows[0]?.id || "";
      setDbRaw({ ...data, current, menu: ui.menu });
      setEpoch((e) => e + 1);
      setSave("ok");
    } catch (err) {
      if ((err as Error).message !== "401") setLoadError("Nie udało się wczytać danych z serwera. Odśwież stronę za chwilę.");
    }
  }, []);

  const loadReqs = useCallback(() => {
    api("/api/requests")
      .then((r) => r.json())
      .then((r) => setReqs(r.items || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
    loadReqs();
    const t = setInterval(loadReqs, 60000);
    return () => clearInterval(t);
  }, [load, loadReqs]);

  useEffect(() => {
    if (db) saveUi({ current: db.current, menu: db.menu });
  }, [db?.current, db?.menu]); // eslint-disable-line react-hooks/exhaustive-deps

  // Zapis na serwer chwilę po ostatniej zmianie.
  const push = useCallback(async (data: Data, force = false) => {
    const body = JSON.stringify(dataOf(data));
    setSave("saving");
    try {
      const res = await api("/api/db", { method: "PUT", body: JSON.stringify({ data: dataOf(data), etag: etag.current, force }) });
      if (res.status === 409) return setSave("conflict");
      if (!res.ok) return setSave("error");
      etag.current = (await res.json()).etag ?? null;
      saved.current = body;
      setSave("ok");
    } catch {
      setSave("error");
    }
  }, []);

  useEffect(() => {
    if (!db || save === "conflict") return;
    if (JSON.stringify(dataOf(db)) === saved.current) return;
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

  const setDb = useCallback((f: (d: Db) => Db) => setDbRaw((d) => (d ? f(d) : d)), []);
  const update = useCallback((id: string, p: Partial<Flow>) => setDb((d) => ({ ...d, flows: d.flows.map((x) => (x.id === id ? { ...x, ...p } : x)) })), [setDb]);
  const flow = db?.flows.find((x) => x.id === db.current);
  const flowId = flow?.id;
  const onSave = useCallback((nodes: any[], edges: any[]) => {
    if (flowId) update(flowId, { nodes, edges });
  }, [flowId, update]);

  const setReq = async (id: string, p: { status?: ReqStatus; remove?: boolean }) => {
    setReqs((rs) => (p.remove ? rs.filter((r) => r.id !== id) : rs.map((r) => (r.id === id ? { ...r, status: p.status! } : r))));
    const r = await api("/api/requests", { method: "PATCH", body: JSON.stringify({ id, ...p }) }).catch(() => null);
    if (r?.ok) setReqs((await r.json()).items || []);
  };
  const addReq = async (text: string) => {
    if (!flow) return false;
    const r = await api("/api/requests", { method: "POST", body: JSON.stringify({ folderId: flow.folderId, flowId: flow.id, text }) }).catch(() => null);
    if (!r?.ok) return false;
    const { item } = await r.json();
    setReqs((rs) => [item, ...rs]);
    return true;
  };

  const exportJson = () => {
    if (!db) return;
    const blob = new Blob([JSON.stringify(dataOf(db), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "just-marketing-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const importJson = async (file: File) => {
    let data: Data;
    try {
      const d = JSON.parse(await file.text());
      if (!Array.isArray(d.folders) || !Array.isArray(d.flows)) throw new Error();
      data = { v: 3, folders: d.folders, flows: d.flows };
    } catch {
      await ask({ title: "To nie jest kopia z Just Marketing", text: "Wybierz plik .json zapisany przyciskiem Eksport.", ok: "OK" });
      return;
    }
    const ok = await ask({
      title: "Wczytać kopię?",
      text: `W pliku: ${data.folders.length} folderów i ${data.flows.length} lejków. Zastąpią wszystko, co jest teraz w aplikacji.`,
      ok: "Wczytaj i zastąp",
      danger: true,
    });
    if (ok) {
      setDb((d) => ({ ...d, ...data, current: data.flows[0]?.id || "" }));
      setEpoch((e) => e + 1);
    }
  };
  const logout = async () => {
    await fetch("/api/logout", { method: "POST" }).catch(() => {});
    location.href = "/login";
  };

  if (loadError) return <div className="empty">{loadError}</div>;
  if (!db) return <div className="app"><div className="empty">Wczytuję…</div></div>;
  const folder = flow ? db.folders.find((x) => x.id === flow.folderId) : undefined;
  const siblings = flow ? db.flows.filter((x) => x.folderId === flow.folderId) : [];
  const alerts = folder ? <Alerts folder={folder} flows={siblings} /> : null;
  const fresh = reqs.filter((r) => r.status === "nowe").length;
  const freshHere = folder ? reqs.filter((r) => r.status === "nowe" && r.folderId === folder.id).length : 0;

  return (
    <>
      <div className="app">
        <header className="top">
          <div className="row">
            <button className="btn" aria-label={db.menu ? "Zwiń menu" : "Rozwiń menu"} aria-expanded={db.menu} onClick={() => setDb((d) => ({ ...d, menu: !d.menu }))}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <span className="brand">Just Marketing</span>
            {flow ? (
              <span className="crumb">
                {folder ? folder.name + " / " : ""}
                <b>{flow.name}</b>
              </span>
            ) : null}
            <span className={"save " + save} role="status">
              {save === "ok" ? "Zapisano" : save === "saving" ? "Zapisuję…" : save === "error" ? "Błąd zapisu" : "Konflikt"}
            </span>
          </div>
          {mode === "pro" && flow ? (
            <nav className="seg" aria-label="Zakładki">
              {TABS.map((t) => (
                <button key={t.id} className={tab === t.id ? "on" : ""} onClick={() => setTab(t.id)}>
                  {t.name}
                </button>
              ))}
            </nav>
          ) : null}
          <div className="row">
            <div className="seg" role="group" aria-label="Tryb">
              <button className={mode === "simple" ? "on" : ""} onClick={() => setMode("simple")}>Prosty</button>
              <button className={mode === "adv" ? "on" : ""} onClick={() => setMode("adv")}>Zaawansowany</button>
              <button className={mode === "centrum" ? "on" : ""} onClick={() => setMode("centrum")}>
                Centrum{freshHere ? <span className="badge" aria-label={freshHere + " nowych zleceń"}>{freshHere}</span> : null}
              </button>
              <button className={mode === "pro" ? "on" : ""} onClick={() => setMode("pro")}>Pro</button>
            </div>
            <details className="more">
              <summary className="btn" aria-label="Więcej">
                ⋯{fresh > freshHere ? <span className="badge">{fresh - freshHere}</span> : null}
              </summary>
              <div className="menu-pop">
                {fresh > freshHere ? <p className="muted">Nowe zlecenia w innych folderach: {fresh - freshHere}. Zobaczysz je w Centrum danego folderu.</p> : null}
                <button className="btn" onClick={() => window.print()} disabled={!folder}>
                  Dokumentacja folderu (PDF)
                </button>
                <button className="btn" onClick={exportJson}>
                  Eksport kopii (.json)
                </button>
                <button className="btn" onClick={() => fileRef.current?.click()}>
                  Import kopii
                </button>
                <button className="btn" onClick={logout}>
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
            <span>Ktoś inny zmienił dane w międzyczasie (np. w innej karcie). Twoje ostatnie zmiany nie zostały zapisane.</span>
            <button className="btn" onClick={load}>
              Wczytaj wersję z serwera
            </button>
            <button className="btn primary" onClick={() => db && push(db, true)}>
              Zapisz moją wersję
            </button>
          </div>
        ) : save === "error" ? (
          <div className="banner" role="alert">
            <span>Nie udało się zapisać zmian.</span>
            <button className="btn primary" onClick={() => db && push(db)}>
              Spróbuj ponownie
            </button>
          </div>
        ) : null}
        <div className="shell">
          {db.menu ? <Sidebar db={db} setDb={setDb} /> : null}
          {flow ? (
            mode === "centrum" ? (
              <Centrum
                db={db}
                folderId={flow.folderId}
                update={update}
                open={(id) => {
                  setDb((d) => ({ ...d, current: id }));
                  setMode("pro");
                }}
                setDb={setDb}
                reqs={reqs}
                setReq={setReq}
              />
            ) : mode === "adv" ? (
              <Story flow={flow} flows={siblings} folderName={folder?.name || ""} top={alerts} onPick={(id) => setDb((d) => ({ ...d, current: id }))} />
            ) : mode === "pro" ? (
              <ReactFlowProvider key={flow.id + ":" + epoch}>
                <Canvas client={flow} tab={tab} onSave={onSave} />
              </ReactFlowProvider>
            ) : (
              <Simple
                client={{ ...flow, name: (folder ? folder.name + " · " : "") + flow.name }}
                top={alerts}
                requests={reqs.filter((r) => r.folderId === flow.folderId)}
                onRequest={addReq}
              />
            )
          ) : (
            <div className="empty">Nie ma jeszcze żadnego lejka. Rozwiń menu po lewej i dodaj lejek w folderze.</div>
          )}
        </div>
      </div>
      {folder ? <PrintDoc folder={folder} flows={siblings} /> : null}
      <DialogHost />
    </>
  );
}
