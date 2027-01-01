"use client";

import { useEffect, useState } from "react";
import { googleScript } from "./googleScript";
import type { Source, Stats } from "./lib";

const info = (s?: Source) => (s?.at ? `Ostatnie dane: ${new Date(s.at).toLocaleString("pl-PL", { dateStyle: "short", timeStyle: "short" })}, kampanii: ${Object.keys(s.campaigns).length}.` : "");

export default function Connections({ stats, setStats, onClose }: { stats: Stats; setStats: (s: Stats) => void; onClose: () => void }) {
  const [con, setCon] = useState<{ meta: boolean; google: { url: string; key: string } } | null>(null);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    fetch("/api/connections")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setCon)
      .catch(() => setErr("Nie udało się wczytać połączeń."));
    const k = (ev: KeyboardEvent) => ev.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const post = async (b: object, meta: boolean) => {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/connections", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
      const r = await res.json();
      if (!res.ok) throw new Error(r.error);
      setStats(r.stats);
      setToken("");
      setCon((c) => c && { ...c, meta });
    } catch (e) {
      setErr((e as Error).message || "Nie udało się. Spróbuj jeszcze raz.");
    }
    setBusy(false);
  };
  const script = con ? googleScript(con.google.url, con.google.key) : "";
  return (
    <div className="dveil" onMouseDown={onClose}>
      <div className="dialog wide" role="dialog" aria-modal="true" aria-label="Połączenia" onMouseDown={(ev) => ev.stopPropagation()}>
        <h2>Połączenia</h2>
        <p className="muted">Aplikacja tylko czyta liczby. Nie może niczego zmienić na kontach reklamowych.</p>
        {err ? (
          <p className="err" role="alert">
            {err}
          </p>
        ) : null}
        <section>
          <h3>
            Meta {con?.meta ? <span className="st" style={{ color: "#5bd6a0" }}>✓ podłączone</span> : null}
          </h3>
          {con?.meta ? (
            <>
              <p className="muted">{info(stats.meta)} Liczby odświeżają się same raz dziennie.</p>
              {stats.meta?.error ? <p className="err">{stats.meta.error}</p> : null}
              <div className="row">
                <button className="btn primary" disabled={busy} onClick={() => post({}, true)}>
                  {busy ? "Pobieram…" : "Odśwież teraz"}
                </button>
                <button className="btn danger" disabled={busy} onClick={() => post({ disconnect: true }, false)}>
                  Odłącz
                </button>
              </div>
            </>
          ) : (
            <>
              <ol className="steps">
                <li>
                  Otwórz{" "}
                  <a href="https://business.facebook.com/settings/system-users" target="_blank" rel="noreferrer">
                    Użytkowników systemowych
                  </a>{" "}
                  w ustawieniach firmy i dodaj użytkownika, np. „Przegląd lejków”.
                </li>
                <li>Przypisz mu konta reklamowe klientów z samym podglądem wyników.</li>
                <li>Wygeneruj token z uprawnieniem ads_read, bez daty wygaśnięcia, i wklej go tutaj. Meta poprosi przy tym o wybranie aplikacji należącej do firmy.</li>
              </ol>
              <form
                className="row"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  post({ token }, true);
                }}
              >
                <input className="inp grow" type="password" autoComplete="off" aria-label="Token Meta" placeholder="Token Meta" value={token} onChange={(ev) => setToken(ev.target.value)} />
                <button className="btn primary" disabled={busy || !token.trim()}>
                  {busy ? "Sprawdzam…" : "Podłącz"}
                </button>
              </form>
            </>
          )}
        </section>
        <section>
          <h3>
            Google Ads {stats.google?.at ? <span className="st" style={{ color: "#5bd6a0" }}>✓ podłączone</span> : null}
          </h3>
          {stats.google?.at ? <p className="muted">{info(stats.google)}</p> : null}
          <ol className="steps">
            <li>
              W Google Ads otwórz{" "}
              <a href="https://ads.google.com/aw/bulk/scripts" target="_blank" rel="noreferrer">
                Skrypty
              </a>
              , najlepiej na koncie menedżera, bo wtedy obejmie wszystkich klientów.
            </li>
            <li>Dodaj nowy skrypt, wklej skopiowany kod i zatwierdź autoryzację.</li>
            <li>Uruchom go raz i ustaw częstotliwość na codziennie. Potem wróć tutaj i odśwież stronę.</li>
          </ol>
          <div className="row">
            <button
              className="btn primary"
              disabled={!con}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(script);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                } catch {
                  setErr("Przeglądarka zablokowała kopiowanie. Rozwiń kod i skopiuj go ręcznie.");
                }
              }}
            >
              {copied ? "Skopiowano" : "Kopiuj skrypt"}
            </button>
          </div>
          <details>
            <summary className="muted">Pokaż kod (zawiera Twój klucz, nie udostępniaj go)</summary>
            <textarea className="inp code" readOnly rows={8} value={script} aria-label="Skrypt Google Ads" onFocus={(ev) => ev.target.select()} />
          </details>
        </section>
        <div className="dbtns">
          <button className="btn" onClick={onClose}>
            Zamknij
          </button>
        </div>
      </div>
    </div>
  );
}
