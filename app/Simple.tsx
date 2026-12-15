"use client";

import { useState, type ReactNode } from "react";
import { COLOR, STATUS, type Flow, type Req } from "./lib";

type PubReq = Pick<Req, "id" | "text" | "at" | "status" | "by">;

// Widok dla klienta: najprostsze rzeczy, które może zrobić sam, i miejsce na prośby.
export default function Simple({
  client,
  requests,
  onRequest,
  top,
}: {
  client: Flow;
  requests: PubReq[];
  onRequest: (text: string) => Promise<boolean> | boolean | void;
  top?: ReactNode;
}) {
  const [text, setText] = useState("");
  const [sent, setSent] = useState("");
  const send = async (t: string) => {
    const ok = await onRequest(t);
    setSent(ok === false ? "Nie udało się wysłać. Spróbuj jeszcze raz." : "Wysłane: „" + t + "”. Agencja dostała powiadomienie.");
    return ok !== false;
  };
  return (
    <div className="simple">
      <div className="col">
        <div>
          <div className="muted">{client.name}</div>
          <h1 className="big">Twój marketing</h1>
        </div>
        {top}
        <div className="card">
          <div className="lbl" style={{ marginBottom: 12 }}>
            Budżet reklam
          </div>
          <div className="grid2">
            <button className="btn primary" onClick={() => send("Zwiększ budżet reklam")}>
              Dodaj budżet
            </button>
            <button className="btn" onClick={() => send("Zmniejsz budżet reklam")}>
              Zmniejsz budżet
            </button>
          </div>
          <button className="btn" style={{ width: "100%", marginTop: 10 }} onClick={() => send("Wstrzymaj reklamy")}>
            Wstrzymaj reklamy
          </button>
          <p className="muted" style={{ margin: "10px 0 0" }}>
            Przycisk wysyła prośbę do agencji. Nic nie zmienia się na koncie reklamowym bez potwierdzenia.
          </p>
          {sent ? (
            <p className="sent" role="status">
              {sent}
            </p>
          ) : null}
        </div>
        <div className="card">
          {client.nodes.map((x) => (
            <div className="line" key={x.id}>
              <span>{x.data.name}</span>
              <span style={{ color: COLOR[(x.data.status || "unknown") as keyof typeof COLOR] }}>● {STATUS[(x.data.status || "unknown") as keyof typeof STATUS]}</span>
            </div>
          ))}
        </div>
        <form
          className="card"
          onSubmit={async (ev) => {
            ev.preventDefault();
            if (!text.trim()) return;
            if (await send(text.trim())) setText("");
          }}
        >
          <label className="lbl" htmlFor="rq">
            Napisz, czego potrzebujesz
          </label>
          <div className="row" style={{ marginTop: 8, flexWrap: "nowrap" }}>
            <input id="rq" className="inp" value={text} onChange={(ev) => setText(ev.target.value)} placeholder="Np. przygotuj post o nowej ofercie" />
            <button className="btn primary" type="submit">
              Wyślij
            </button>
          </div>
        </form>
        {requests.length ? (
          <div className="card">
            <div className="lbl">Zlecenia</div>
            {requests.map((r) => (
              <div className="line" key={r.id}>
                <span>{r.text}</span>
                <span className="muted nowrap">
                  <span className={"rst " + r.status.replace(" ", "-")}>{r.status}</span> · {new Date(r.at).toLocaleDateString("pl-PL")}
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
