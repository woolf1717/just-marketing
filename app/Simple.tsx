"use client";

import { useState, type ReactNode } from "react";
import { COLOR, STATUS, type Flow } from "./lib";

// Widok dla klienta: najprostsze rzeczy, które może zrobić sam, i miejsce na prośby.
export default function Simple({ client, onRequest, top }: { client: Flow; onRequest: (text: string) => void; top?: ReactNode }) {
  const [text, setText] = useState("");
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
            <button className="btn primary" onClick={() => onRequest("Zwiększ budżet reklam")}>
              Dodaj budżet
            </button>
            <button className="btn" onClick={() => onRequest("Zmniejsz budżet reklam")}>
              Zmniejsz budżet
            </button>
          </div>
          <button className="btn" style={{ width: "100%", marginTop: 10 }} onClick={() => onRequest("Wstrzymaj reklamy")}>
            Wstrzymaj reklamy
          </button>
          <p className="muted" style={{ margin: "10px 0 0" }}>
            Przycisk zapisuje prośbę. Nic nie zmienia się na koncie reklamowym bez potwierdzenia.
          </p>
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
          onSubmit={(ev) => {
            ev.preventDefault();
            if (!text.trim()) return;
            onRequest(text.trim());
            setText("");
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
        {client.requests.length ? (
          <div className="card">
            <div className="lbl">Zlecenia (na razie zapisane tylko w tej przeglądarce)</div>
            {client.requests.map((r) => (
              <div className="line" key={r.id}>
                <span>{r.text}</span>
                <span className="muted">{new Date(r.at).toLocaleDateString("pl-PL")}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
