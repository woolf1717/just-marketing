"use client";

import { useCallback, useEffect, useState } from "react";
import { ReactFlowProvider } from "@xyflow/react";
import Canvas from "./Canvas";
import Simple from "./Simple";
import Sidebar from "./Sidebar";
import Centrum from "./Centrum";
import Story from "./Story";
import Alerts from "./Alerts";
import { type Db, type Flow, TABS, loadDb, saveDb, uid } from "./lib";

export default function Page() {
  const [db, setDbRaw] = useState<Db | null>(null);
  const [tab, setTab] = useState("editor");
  const [mode, setMode] = useState<"simple" | "adv" | "centrum" | "pro">("pro");

  useEffect(() => { setDbRaw(loadDb()); }, []);
  useEffect(() => { if (db) saveDb(db); }, [db]);

  const setDb = useCallback((f: (d: Db) => Db) => setDbRaw((d) => (d ? f(d) : d)), []);
  const update = useCallback((id: string, p: Partial<Flow>) => setDb((d) => ({ ...d, flows: d.flows.map((x) => (x.id === id ? { ...x, ...p } : x)) })), [setDb]);
  const flow = db?.flows.find((x) => x.id === db.current);
  const flowId = flow?.id;
  const onSave = useCallback((nodes: any[], edges: any[]) => { if (flowId) update(flowId, { nodes, edges }); }, [flowId, update]);

  if (!db) return <div className="app" />;
  const folder = flow ? db.folders.find((x) => x.id === flow.folderId) : undefined;
  const siblings = flow ? db.flows.filter((x) => x.folderId === flow.folderId) : [];
  const alerts = folder ? <Alerts folder={folder} flows={siblings} /> : null;

  return (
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
        <div className="seg" role="group" aria-label="Tryb">
          <button className={mode === "simple" ? "on" : ""} onClick={() => setMode("simple")}>Prosty</button>
          <button className={mode === "adv" ? "on" : ""} onClick={() => setMode("adv")}>Zaawansowany</button>
          <button className={mode === "centrum" ? "on" : ""} onClick={() => setMode("centrum")}>Centrum</button>
          <button className={mode === "pro" ? "on" : ""} onClick={() => setMode("pro")}>Pro</button>
        </div>
      </header>
      <div className="shell">
        {db.menu ? <Sidebar db={db} setDb={setDb} /> : null}
        {flow ? (
          mode === "centrum" ? (
            <Centrum db={db} folderId={flow.folderId} update={update} open={(id) => { setDb((d) => ({ ...d, current: id })); setMode("pro"); }} setDb={setDb} />
          ) : mode === "adv" ? (
            <Story flow={flow} flows={siblings} folderName={folder?.name || ""} top={alerts} onPick={(id) => setDb((d) => ({ ...d, current: id }))} />
          ) : mode === "pro" ? (
            <ReactFlowProvider key={flow.id}>
              <Canvas client={flow} tab={tab} onSave={onSave} />
            </ReactFlowProvider>
          ) : (
            <Simple
              client={{ ...flow, name: (folder ? folder.name + " · " : "") + flow.name }}
              top={alerts}
              onRequest={(text) => update(flow.id, { requests: [{ id: uid(), text, at: new Date().toISOString() }, ...flow.requests] })}
            />
          )
        ) : (
          <div className="empty">Nie ma jeszcze żadnego lejka. Rozwiń menu po lewej i dodaj lejek w folderze.</div>
        )}
      </div>
    </div>
  );
}
