"use client";

import { useEffect, useRef, useState } from "react";
import { streamAi } from "./ai";
import { frameSrc, isUrl, placeName } from "./lib";
import "./browser.css";

type Check = { ok: boolean; status?: number; frame?: boolean } | null;

type Msg = { role: "user" | "assistant"; content: string };

// Bloczek otwarty na cały ekran: pasek adresu, podgląd strony w ramce i czat z modelem o tej stronie.
export default function Browser({ title, url, context, onUrl, onClose }: { title: string; url: string; context: string; onUrl: (u: string) => void; onClose: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [msgs]);
  const send = async () => {
    const prompt = q.trim();
    if (!prompt || busy) return;
    const history = msgs;
    setQ("");
    setBusy(true);
    setMsgs([...history, { role: "user", content: prompt }, { role: "assistant", content: "…" }]);
    const put = (t: string) => setMsgs([...history, { role: "user", content: prompt }, { role: "assistant", content: t }]);
    try {
      await streamAi({ mode: "chat", prompt, context, url: url && isUrl(url) && !placeName(url) ? url : undefined, history }, put);
    } catch (err) {
      put(String((err as Error).message));
    }
    setBusy(false);
  };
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
        {msgs.length ? (
          <div className="blog" ref={log} aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} className={"bmsgline " + m.role}>
                {m.content}
              </div>
            ))}
          </div>
        ) : null}
        <form
          className="bchat"
          onSubmit={(ev) => {
            ev.preventDefault();
            send();
          }}
        >
          <input
            className="inp"
            aria-label="Czat z modelem"
            value={q}
            onChange={(ev) => setQ(ev.target.value)}
            placeholder="Zapytaj o tę stronę, np. co poprawić w nagłówku albo czy oferta jest jasna"
          />
          <button className="btn primary" type="submit" disabled={busy || !q.trim()}>
            {busy ? "…" : "Wyślij"}
          </button>
          {msgs.length ? (
            <button className="btn" type="button" onClick={() => setMsgs([])} disabled={busy}>
              Wyczyść
            </button>
          ) : null}
        </form>
      </div>
    </div>
  );
}
