"use client";

import { use, useCallback, useEffect, useState } from "react";
import Simple from "../../Simple";
import Story from "../../Story";
import Alerts from "../../Alerts";
import type { Flow, Folder, Req } from "../../lib";

type PubReq = Pick<Req, "id" | "flowId" | "text" | "at" | "status" | "by">;
type View = { folder: Folder; flows: Flow[]; requests: PubReq[] };

// Strona dla klienta otwierana z linku: jego folder w widokach Prosty i Zaawansowany.
export default function ClientPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [view, setView] = useState<View | null>(null);
  const [err, setErr] = useState("");
  const [mode, setMode] = useState<"simple" | "adv">("simple");
  const [current, setCurrent] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/client/" + encodeURIComponent(token)).catch(() => null);
    if (!r?.ok) {
      setErr((await r?.json().catch(() => null))?.error || "Nie udało się wczytać danych.");
      return;
    }
    const v: View = await r.json();
    setView(v);
    setCurrent((c) => (v.flows.some((f) => f.id === c) ? c : v.flows[0]?.id || ""));
  }, [token]);

  useEffect(() => {
    load();
    const t = setInterval(load, 120000);
    return () => clearInterval(t);
  }, [load]);

  if (err) return <div className="empty">{err}</div>;
  if (!view) return <div className="empty">Wczytuję…</div>;
  const flow = view.flows.find((f) => f.id === current);
  const alerts = <Alerts folder={view.folder} flows={view.flows} />;

  const send = async (text: string) => {
    const r = await fetch("/api/client/" + encodeURIComponent(token) + "/requests", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ flowId: flow?.id, text }),
    }).catch(() => null);
    if (!r?.ok) return false;
    const { item } = await r.json();
    setView((v) => (v ? { ...v, requests: [item, ...v.requests] } : v));
    return true;
  };

  return (
    <div className="app">
      <header className="top">
        <div className="row">
          <span className="brand">Just Marketing</span>
          <span className="crumb">
            <b>{view.folder.name}</b>
          </span>
        </div>
        <div className="seg" role="group" aria-label="Widok">
          <button className={mode === "simple" ? "on" : ""} onClick={() => setMode("simple")}>
            Prosty
          </button>
          <button className={mode === "adv" ? "on" : ""} onClick={() => setMode("adv")}>
            Zaawansowany
          </button>
        </div>
      </header>
      <div className="shell">
        {!flow ? (
          <div className="empty">Agencja nie dodała jeszcze żadnego lejka.</div>
        ) : mode === "adv" ? (
          <Story flow={flow} flows={view.flows} folderName={view.folder.name} top={alerts} onPick={setCurrent} />
        ) : (
          <Simple client={{ ...flow, name: view.folder.name + " · " + flow.name }} top={alerts} requests={view.requests} onRequest={send} />
        )}
      </div>
    </div>
  );
}
