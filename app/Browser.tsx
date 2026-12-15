"use client";

import { useEffect, useState } from "react";
import { frameSrc, isUrl, placeName } from "./lib";
import "./browser.css";

type Check = { ok: boolean; status?: number; frame?: boolean } | null;

// Bloczek otwarty na cały ekran: pasek adresu, podgląd strony w ramce i (na razie wyłączony) czat.
export default function Browser({ title, url, onUrl, onClose }: { title: string; url: string; onUrl: (u: string) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(url);
  const [nonce, setNonce] = useState(0);
  const [auto, setAuto] = useState(false);
  const [check, setCheck] = useState<Check>(null);

  useEffect(() => {
    let live = true;
    setDraft(url);
    setCheck(null);
    if (!url) return;
    if (!isUrl(url) || placeName(url)) {
      setCheck({ ok: true, frame: true });
      return;
    }
    fetch("/api/check?url=" + encodeURIComponent(url))
      .then((r) => r.json())
      .then((r) => live && setCheck(r))
      .catch(() => live && setCheck({ ok: false, status: 0 }));
    return () => {
      live = false;
    };
  }, [url]);

  useEffect(() => {
    if (!auto) return;
    const t = setInterval(() => setNonce((x) => x + 1), 10000);
    return () => clearInterval(t);
  }, [auto]);

  useEffect(() => {
    const k = (ev: KeyboardEvent) => ev.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const blocked = check?.frame === false;
  const down = check !== null && !blocked && check.ok === false;

  return (
    <div className="bveil" onClick={onClose}>
      <div className="browser" role="dialog" aria-modal="true" aria-label={title || "Bloczek"} onClick={(ev) => ev.stopPropagation()}>
        <div className="bbar">
          <button className="btn" onClick={onClose}>
            ← Wróć
          </button>
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              const v = draft.trim();
              if (!v) return;
              if (v === url) setNonce((x) => x + 1);
              else onUrl(v);
            }}
          >
            <input
              className="inp"
              aria-label="Adres strony"
              value={draft}
              onChange={(ev) => setDraft(ev.target.value)}
              placeholder="Adres strony (np. agencjaskali.pl) albo nazwa firmy i miasto z Map Google, potem Enter"
            />
          </form>
          <button className="btn" onClick={() => setNonce((x) => x + 1)} disabled={!url}>
            Odśwież
          </button>
          <label className="chk">
            <input type="checkbox" checked={auto} onChange={(ev) => setAuto(ev.target.checked)} /> Auto co 10 s
          </label>
          {url ? (
            <a className="btn" href={frameSrc(url)} target="_blank" rel="noreferrer">
              Nowa karta ↗
            </a>
          ) : null}
        </div>
        {down ? (
          <div className="bnote">
            Nie udało się potwierdzić, że ta strona odpowiada{check?.status ? " (kod " + check.status + ")" : ""}. Podgląd poniżej może być pusty.
          </div>
        ) : null}
        <div className="bview">
          {url ? (
            blocked ? (
              <div className="bmsg">
                <b>Ta strona nie pozwala się wyświetlać w innych aplikacjach</b>
                <p>Blokuje to ustawienie na serwerze strony. Na stronach, którymi zarządzasz, można je zmienić tak, żeby wpuszczały Just Marketing.</p>
                <a className="btn primary" href={frameSrc(url)} target="_blank" rel="noreferrer">
                  Otwórz w nowej karcie ↗
                </a>
              </div>
            ) : (
              <iframe key={nonce + url} src={frameSrc(url)} title={"Strona " + url} sandbox="allow-scripts allow-same-origin allow-forms allow-popups" />
            )
          ) : (
            <div className="bmsg">
              <b>{title || "Ten bloczek"} nie ma jeszcze adresu</b>
              <p>Wpisz w pasku u góry adres strony albo nazwę firmy i miasto (tak jak w Mapach Google) i naciśnij Enter.</p>
            </div>
          )}
        </div>
        <div className="bchat">
          <input className="inp" disabled aria-label="Czat z modelem" placeholder="Tu będzie czat: napiszesz, co zmienić, a model zrobi to na stronie (do podłączenia po logowaniu)" />
          <button className="btn" disabled>
            Wyślij
          </button>
        </div>
      </div>
    </div>
  );
}
