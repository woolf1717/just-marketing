"use client";

import { useState } from "react";
import { makeFlow, uid, type Db } from "./lib";
import "./sidebar.css";

const PEN = "M4 20h4L19 9l-4-4L4 16v4z";
const BIN = "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13";
const Icon = ({ d }: { d: string }) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

// Menu po lewej: foldery (klienci) i lejki w nich.
export default function Sidebar({ db, setDb }: { db: Db; setDb: (f: (d: Db) => Db) => void }) {
  const [moving, setMoving] = useState<string | null>(null);
  const ask = (q: string, def = "") => (window.prompt(q, def) || "").trim();

  const addFolder = () => {
    const name = ask("Nazwa folderu");
    if (name) setDb((d) => ({ ...d, folders: [...d.folders, { id: uid(), name }] }));
  };
  const toggle = (id: string) => setDb((d) => ({ ...d, folders: d.folders.map((f) => (f.id === id ? { ...f, closed: !f.closed } : f)) }));
  const addFlow = (folderId: string) => {
    const name = ask("Nazwa lejka");
    if (!name) return;
    const f = makeFlow(name, folderId);
    setDb((d) => ({ ...d, flows: [...d.flows, f], current: f.id, folders: d.folders.map((x) => (x.id === folderId ? { ...x, closed: false } : x)) }));
  };
  const renameFolder = (id: string, old: string) => {
    const name = ask("Nowa nazwa folderu", old);
    if (name) setDb((d) => ({ ...d, folders: d.folders.map((f) => (f.id === id ? { ...f, name } : f)) }));
  };
  const removeFolder = (id: string, name: string, count: number) => {
    if (!window.confirm("Usunąć folder „" + name + "”" + (count ? " i wszystkie lejki w nim (" + count + ")" : "") + "? Tego nie da się cofnąć.")) return;
    setDb((d) => {
      const flows = d.flows.filter((f) => f.folderId !== id);
      return { ...d, folders: d.folders.filter((f) => f.id !== id), flows, current: flows.some((f) => f.id === d.current) ? d.current : flows[0]?.id || "" };
    });
  };
  const renameFlow = (id: string, old: string) => {
    const name = ask("Nowa nazwa lejka", old);
    if (name) setDb((d) => ({ ...d, flows: d.flows.map((f) => (f.id === id ? { ...f, name } : f)) }));
  };
  const moveFlow = (id: string, folderId: string) => {
    setDb((d) => ({ ...d, flows: d.flows.map((f) => (f.id === id ? { ...f, folderId } : f)) }));
    setMoving(null);
  };
  const removeFlow = (id: string, name: string) => {
    if (!window.confirm("Usunąć lejek „" + name + "”? Tego nie da się cofnąć.")) return;
    setDb((d) => {
      const flows = d.flows.filter((f) => f.id !== id);
      return { ...d, flows, current: d.current === id ? flows[0]?.id || "" : d.current };
    });
  };

  return (
    <nav className="menu" aria-label="Foldery i lejki">
      <div className="head">
        <span className="lbl">Foldery</span>
        <button className="btn" onClick={addFolder}>
          + Folder
        </button>
      </div>
      {db.folders.map((folder) => {
        const flows = db.flows.filter((f) => f.folderId === folder.id);
        return (
          <div key={folder.id}>
            <div className="frow">
              <button className="nm" aria-expanded={!folder.closed} onClick={() => toggle(folder.id)}>
                <i className={"chev" + (folder.closed ? "" : " open")}>
                  <Icon d="M9 6l6 6-6 6" />
                </i>
                <span>{folder.name}</span>
              </button>
              <button className="ib" aria-label={"Dodaj lejek w folderze " + folder.name} title="Dodaj lejek" onClick={() => addFlow(folder.id)}>
                <Icon d="M12 5v14M5 12h14" />
              </button>
              <button className="ib" aria-label={"Zmień nazwę folderu " + folder.name} title="Zmień nazwę" onClick={() => renameFolder(folder.id, folder.name)}>
                <Icon d={PEN} />
              </button>
              <button className="ib" aria-label={"Usuń folder " + folder.name} title="Usuń folder" onClick={() => removeFolder(folder.id, folder.name, flows.length)}>
                <Icon d={BIN} />
              </button>
            </div>
            {folder.closed ? null : flows.length ? (
              flows.map((f) => (
                <div key={f.id}>
                  <div className={"lrow" + (f.id === db.current ? " on" : "")}>
                    <button className="nm" aria-current={f.id === db.current ? "page" : undefined} onClick={() => setDb((d) => ({ ...d, current: f.id }))}>
                      <span>{f.name}</span>
                    </button>
                    <button className="ib" aria-label={"Zmień nazwę lejka " + f.name} title="Zmień nazwę" onClick={() => renameFlow(f.id, f.name)}>
                      <Icon d={PEN} />
                    </button>
                    {db.folders.length > 1 ? (
                      <button className="ib" aria-label={"Przenieś lejek " + f.name} title="Przenieś do folderu" onClick={() => setMoving(moving === f.id ? null : f.id)}>
                        <Icon d="M3 7h7l2 2h9v10H3zM9 14h6M13 12l2 2-2 2" />
                      </button>
                    ) : null}
                    <button className="ib" aria-label={"Usuń lejek " + f.name} title="Usuń lejek" onClick={() => removeFlow(f.id, f.name)}>
                      <Icon d={BIN} />
                    </button>
                  </div>
                  {moving === f.id ? (
                    <select className="sel mv" aria-label="Przenieś do folderu" value={f.folderId} onChange={(ev) => moveFlow(f.id, ev.target.value)}>
                      {db.folders.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              ))
            ) : (
              <div className="none">Pusty folder</div>
            )}
          </div>
        );
      })}
      {db.folders.length ? null : <div className="none">Dodaj pierwszy folder.</div>}
    </nav>
  );
}
