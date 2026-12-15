"use client";

import { useState } from "react";
import { frameSrc, uid, type Db, type Flow, type Folder } from "./lib";
import "./client.css";

// Alerty widoczne dla klienta: ręczne od agencji i automatyczne, gdy coś nie odpowiada.
export default function Alerts({ folder, flows }: { folder: Folder; flows: Flow[] }) {
  const auto = flows.flatMap((f) =>
    f.nodes.filter((x) => x.data.status === "down").map((x) => ({ id: f.id + x.id, text: "„" + x.data.name + "” teraz nie odpowiada. Zajmujemy się tym." })),
  );
  const all = [...(folder.alerts || []), ...auto];
  return (
    <div className="alerts">
      {all.length ? (
        all.map((a) => (
          <div className="alert" key={a.id}>
            <i />
            <span>{a.text}</span>
          </div>
        ))
      ) : (
        <div className="alert ok">
          <i />
          <span>Wszystko gra. Nie masz teraz nic do zrobienia.</span>
        </div>
      )}
      {folder.drive ? (
        <a className="btn" href={frameSrc(folder.drive)} target="_blank" rel="noreferrer">
          Wrzuć zdjęcia i materiały na dysk ↗
        </a>
      ) : null}
    </div>
  );
}

// Panel agencji do ustawiania alertów i linku do dysku klienta.
export function AlertsAdmin({ folder, setDb }: { folder: Folder; setDb: (f: (d: Db) => Db) => void }) {
  const [text, setText] = useState("");
  const set = (p: Partial<Folder>) => setDb((d) => ({ ...d, folders: d.folders.map((x) => (x.id === folder.id ? { ...x, ...p } : x)) }));
  const add = (t: string) => {
    if (!t.trim()) return;
    set({ alerts: [...(folder.alerts || []), { id: uid(), text: t.trim() }] });
    setText("");
  };
  return (
    <section className="aadmin">
      <h2 style={{ margin: 0 }}>Alerty i dysk klienta (widzi je w widokach Prosty i Zaawansowany)</h2>
      <form
        className="r"
        onSubmit={(ev) => {
          ev.preventDefault();
          add(text);
        }}
      >
        <input className="inp" aria-label="Treść alertu" value={text} onChange={(ev) => setText(ev.target.value)} placeholder="Napisz, co klient ma zrobić albo wiedzieć" />
        <button className="btn primary" type="submit">
          Dodaj alert
        </button>
      </form>
      <div className="r">
        <button className="btn" onClick={() => add("Od tygodnia nie było nowego posta. Zrób 2–3 zdjęcia, dopisz krótki opis i wrzuć na dysk, a my to opublikujemy.")}>
          + Brak postów od tygodnia
        </button>
        <button className="btn" onClick={() => add("Twoja wizytówka Google jest niezweryfikowana. Dokończ weryfikację, żeby firma była widoczna w Mapach.")}>
          + Wizytówka niezweryfikowana
        </button>
      </div>
      {(folder.alerts || []).map((a) => (
        <div className="aitem" key={a.id}>
          <span>{a.text}</span>
          <button className="btn danger" onClick={() => set({ alerts: (folder.alerts || []).filter((x) => x.id !== a.id) })}>
            Usuń
          </button>
        </div>
      ))}
      <label className="lbl" htmlFor="drv">
        Link do dysku klienta (zdjęcia, materiały)
      </label>
      <input id="drv" className="inp" value={folder.drive || ""} onChange={(ev) => set({ drive: ev.target.value.trim() })} placeholder="https://drive.google.com/…" />
    </section>
  );
}
