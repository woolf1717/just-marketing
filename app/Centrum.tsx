"use client";

import { useState } from "react";
import { AlertsAdmin } from "./Alerts";
import { COLOR, KINDS, STATUS, frameSrc, isUrl, type Db, type Flow } from "./lib";
import "./centrum.css";

// Pulpit folderu: wszystkie elementy wszystkich lejków klienta, pogrupowane po typie.
export default function Centrum({
  db,
  folderId,
  update,
  open,
  setDb,
}: {
  db: Db;
  folderId: string;
  update: (id: string, p: Partial<Flow>) => void;
  open: (flowId: string) => void;
  setDb: (f: (d: Db) => Db) => void;
}) {
  const [checking, setChecking] = useState(false);
  const folder = db.folders.find((f) => f.id === folderId);
  const flows = db.flows.filter((f) => f.folderId === folderId);
  const items = flows.flatMap((flow) => flow.nodes.map((node) => ({ flow, node, st: (node.data.status || "unknown") as keyof typeof STATUS })));
  const count = (s: string) => items.filter((x) => x.st === s).length;
  const kinds = [...KINDS, ...Array.from(new Set(items.map((x) => x.node.data.kind))).filter((k) => !KINDS.includes(k))];
  const withUrl = items.filter((x) => x.node.data.url && isUrl(x.node.data.url)).length;

  const checkAll = async () => {
    setChecking(true);
    for (const flow of flows) {
      const nodes = [...flow.nodes];
      let changed = false;
      for (let i = 0; i < nodes.length; i++) {
        const url = nodes[i].data.url;
        if (!url || !isUrl(url)) continue;
        let ok = false;
        let at = new Date().toISOString();
        try {
          const r = await fetch("/api/check?url=" + encodeURIComponent(url)).then((r) => r.json());
          ok = !!r.ok;
          at = r.checkedAt || at;
        } catch {}
        nodes[i] = { ...nodes[i], data: { ...nodes[i].data, status: ok ? "live" : "down", checkedAt: at } };
        changed = true;
      }
      if (changed) update(flow.id, { nodes });
    }
    setChecking(false);
  };

  return (
    <div className="centrum">
      <div className="in">
        <div className="chead">
          <div>
            <div className="muted">
              {folder?.name || "Folder"} · {flows.length} {flows.length === 1 ? "lejek" : flows.length < 5 ? "lejki" : "lejków"}
            </div>
            <h1 className="big">Centrum marketingu</h1>
          </div>
          <div className="chips">
            <span className="chip" style={{ color: COLOR.live }}>
              ● działa: {count("live")}
            </span>
            <span className="chip" style={{ color: COLOR.down }}>
              ● nie odpowiada: {count("down")}
            </span>
            <span className="chip" style={{ color: COLOR.unknown }}>
              ● nie sprawdzono: {count("unknown")}
            </span>
            <button className="btn primary" onClick={checkAll} disabled={checking || !withUrl}>
              {checking ? "Sprawdzam…" : "Sprawdź wszystko"}
            </button>
          </div>
        </div>
        {folder ? <AlertsAdmin folder={folder} setDb={setDb} /> : null}
        {items.length ? null : <p className="muted">Ten folder nie ma jeszcze żadnych elementów. Dodaj lejek w menu po lewej.</p>}
        {kinds.map((kind) => {
          const list = items.filter((x) => x.node.data.kind === kind);
          if (!list.length) return null;
          return (
            <section key={kind}>
              <h2>
                {kind} ({list.length})
              </h2>
              <div className="cgrid">
                {list.map(({ flow, node, st }) => (
                  <div className="ccard" key={flow.id + node.id}>
                    {node.data.url ? (
                      <div className="cthumb">
                        <iframe src={frameSrc(node.data.url)} title={"Podgląd: " + node.data.name} loading="lazy" sandbox="allow-scripts allow-same-origin" />
                      </div>
                    ) : null}
                    <div className="cbody">
                      <b>{node.data.name}</b>
                      <span className="muted">Lejek: {flow.name}</span>
                      <span style={{ color: COLOR[st], fontSize: 13 }}>
                        ● {STATUS[st]}
                        {node.data.checkedAt ? " · " + new Date(node.data.checkedAt).toLocaleString("pl-PL") : ""}
                      </span>
                      <div className="clinks">
                        {node.data.url ? (
                          <a href={frameSrc(node.data.url)} target="_blank" rel="noreferrer">
                            Otwórz ↗
                          </a>
                        ) : null}
                        <button onClick={() => open(flow.id)}>Pokaż w lejku</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
