"use client";

import { useState } from "react";
import { AlertsAdmin } from "./Alerts";
import { COLOR, KINDS, REQ_STATUSES, STATUS, frameSrc, isUrl, placeName, type Db, type Flow, type Req, type ReqStatus } from "./lib";
import { ask } from "./Dialog";
import "./centrum.css";

// Pulpit folderu: wszystkie elementy wszystkich lejków klienta, pogrupowane po typie.
export default function Centrum({
  db,
  folderId,
  update,
  open,
  setDb,
  reqs,
  setReq,
}: {
  db: Db;
  folderId: string;
  update: (id: string, p: Partial<Flow>) => void;
  open: (flowId: string) => void;
  setDb: (f: (d: Db) => Db) => void;
  reqs: Req[];
  setReq: (id: string, p: { status?: ReqStatus; remove?: boolean }) => void;
}) {
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);
  const folder = db.folders.find((f) => f.id === folderId);
  const flows = db.flows.filter((f) => f.folderId === folderId);
  const items = flows.flatMap((flow) => flow.nodes.map((node) => ({ flow, node, st: (node.data.status || "unknown") as keyof typeof STATUS })));
  const count = (s: string) => items.filter((x) => x.st === s).length;
  const kinds = [...KINDS, ...Array.from(new Set(items.map((x) => x.node.data.kind))).filter((k) => !KINDS.includes(k))];
  const withUrl = items.filter((x) => x.node.data.url && isUrl(x.node.data.url) && !placeName(x.node.data.url)).length;
  const mine = reqs.filter((r) => r.folderId === folderId);
  const link = folder?.share ? location.origin + "/c/" + folder.share : "";
  const setShare = (share: string | undefined) => setDb((d) => ({ ...d, folders: d.folders.map((f) => (f.id === folderId ? { ...f, share } : f)) }));
  const makeLink = () => {
    const b = new Uint8Array(18);
    crypto.getRandomValues(b);
    setShare(Array.from(b, (x) => x.toString(16).padStart(2, "0")).join(""));
  };
  const revoke = async () => {
    if (await ask({ title: "Wyłączyć link klienta?", text: "Obecny link przestanie działać. Możesz potem utworzyć nowy.", ok: "Wyłącz", danger: true })) setShare(undefined);
  };

  const checkAll = async () => {
    setChecking(true);
    for (const flow of flows) {
      const nodes = [...flow.nodes];
      let changed = false;
      for (let i = 0; i < nodes.length; i++) {
        const url = nodes[i].data.url;
        if (!url || !isUrl(url) || placeName(url)) continue;
        let ok = false;
        let at = new Date().toISOString();
        try {
          const r = await fetch("/api/check?url=" + encodeURIComponent(url) + "&key=" + encodeURIComponent(flow.id + ":" + nodes[i].id)).then((r) => r.json());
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
        <section className="aadmin">
          <h2 style={{ margin: 0 }}>Link dla klienta</h2>
          <p className="muted" style={{ margin: 0 }}>
            Klient widzi tylko ten folder, w widokach Prosty i Zaawansowany, bez notatek, dostępów i liczb. Może z niego wysyłać zlecenia.
          </p>
          {link ? (
            <div className="r">
              <input className="inp" readOnly value={link} aria-label="Link dla klienta" onFocus={(ev) => ev.target.select()} />
              <button
                className="btn primary"
                onClick={async () => {
                  await navigator.clipboard.writeText(link).catch(() => {});
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? "Skopiowano" : "Kopiuj"}
              </button>
              <a className="btn" href={link} target="_blank" rel="noreferrer">
                Podgląd ↗
              </a>
              <button className="btn danger" onClick={revoke}>
                Wyłącz link
              </button>
            </div>
          ) : (
            <div className="r">
              <button className="btn primary" onClick={makeLink}>
                Utwórz link dla klienta
              </button>
            </div>
          )}
        </section>
        <section className="aadmin">
          <h2 style={{ margin: 0 }}>
            Zlecenia ({mine.filter((r) => r.status !== "zrobione").length} otwarte)
          </h2>
          {mine.length ? null : <p className="muted" style={{ margin: 0 }}>Na razie nikt nic nie zlecił. Zlecenia wysłane przez klienta pojawią się tutaj.</p>}
          {mine.map((r) => (
            <div className="aitem req" key={r.id}>
              <span>
                {r.text}
                <span className="muted">
                  {" "}
                  · {r.by === "klient" ? "klient" : "agencja"} · {new Date(r.at).toLocaleString("pl-PL")}
                  {r.flowId ? " · " + (db.flows.find((f) => f.id === r.flowId)?.name || "") : ""}
                </span>
              </span>
              <select className={"sel rst " + r.status.replace(" ", "-")} aria-label="Status zlecenia" value={r.status} onChange={(ev) => setReq(r.id, { status: ev.target.value as ReqStatus })}>
                {REQ_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <button
                className="btn danger"
                aria-label="Usuń zlecenie"
                onClick={async () => {
                  if (await ask({ title: "Usunąć to zlecenie?", text: r.text, ok: "Usuń", danger: true })) setReq(r.id, { remove: true });
                }}
              >
                Usuń
              </button>
            </div>
          ))}
        </section>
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
