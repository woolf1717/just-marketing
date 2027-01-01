"use client";

import { useEffect, useState } from "react";
import { frameSrc, full, nodePage, nodeVideo, type Check, type NodeData } from "./lib";

// Duży podgląd: strona w wersji na komputer i telefon albo film.
export default function Preview({ d, check, onClose }: { d: NodeData; check?: Check; onClose: () => void }) {
  const page = nodePage(d);
  const film = nodeVideo(d);
  const [tab, setTab] = useState<"desktop" | "phone" | "film">(page ? "desktop" : "film");
  useEffect(() => {
    const k = (ev: KeyboardEvent) => ev.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const href = tab === "film" ? full(d.video || d.url || "") : page ? frameSrc(page) : "";
  return (
    <div className="bveil" onClick={onClose}>
      <div className="browser" role="dialog" aria-modal="true" aria-label={d.name} onClick={(ev) => ev.stopPropagation()}>
        <div className="bbar">
          <button className="btn" onClick={onClose} autoFocus>
            ← Wróć
          </button>
          <b className="bt">{d.name}</b>
          <div className="seg">
            {page ? (
              <>
                <button className={tab === "desktop" ? "on" : ""} onClick={() => setTab("desktop")}>
                  Komputer
                </button>
                <button className={tab === "phone" ? "on" : ""} onClick={() => setTab("phone")}>
                  Telefon
                </button>
              </>
            ) : null}
            {film ? (
              <button className={tab === "film" ? "on" : ""} onClick={() => setTab("film")}>
                Film
              </button>
            ) : null}
          </div>
          {href ? (
            <a className="btn" href={href} target="_blank" rel="noreferrer">
              Nowa karta ↗
            </a>
          ) : null}
        </div>
        <div className={"bview " + tab}>
          {tab === "film" && film ? (
            film.type === "file" ? (
              <video src={film.embed} controls autoPlay playsInline />
            ) : (
              <iframe src={film.embed} title={"Film: " + d.name} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
            )
          ) : page && check?.frame === false ? (
            <div className="bmsg">
              <b>Ta strona nie pozwala się wyświetlać w innych aplikacjach</b>
              <a className="btn primary" href={href} target="_blank" rel="noreferrer">
                Otwórz w nowej karcie ↗
              </a>
            </div>
          ) : page ? (
            <iframe key={tab} src={frameSrc(page)} title={"Strona: " + d.name} sandbox="allow-scripts allow-same-origin allow-forms allow-popups" />
          ) : (
            <div className="bmsg">
              <b>Ten element nie ma jeszcze strony ani filmu</b>
              <p>Dodasz je przyciskiem Edytuj.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
