"use client";

import { useEffect, useRef, useState } from "react";

// Okienka zamiast window.prompt / window.confirm. Wywołanie: await ask({ ... }).
export type Ask = {
  title: string;
  text?: string;
  input?: string; // etykieta pola tekstowego; bez niej okienko tylko potwierdza
  value?: string;
  placeholder?: string;
  optional?: boolean; // pole może zostać puste
  options?: { id: string; name: string; hint?: string }[]; // wybór jednej opcji (np. szablon lejka)
  option?: string;
  ok?: string;
  danger?: boolean;
};
export type Answer = { value: string; option: string } | null;

let show: ((a: Ask, done: (x: Answer) => void) => void) | null = null;

export function ask(a: Ask): Promise<Answer> {
  return new Promise((resolve) => (show ? show(a, resolve) : resolve(null)));
}

export default function DialogHost() {
  const [cur, setCur] = useState<{ a: Ask; done: (x: Answer) => void } | null>(null);
  const [value, setValue] = useState("");
  const [option, setOption] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  const okRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    show = (a, done) => {
      setValue(a.value || "");
      setOption(a.option || a.options?.[0]?.id || "");
      setCur({ a, done });
    };
    return () => {
      show = null;
    };
  }, []);

  useEffect(() => {
    if (!cur) return;
    setTimeout(() => (cur.a.input ? ref.current?.select() : okRef.current?.focus()), 30);
    const k = (ev: KeyboardEvent) => ev.key === "Escape" && close(null);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  if (!cur) return null;
  const { a } = cur;
  const close = (x: Answer) => {
    cur.done(x);
    setCur(null);
  };
  const disabled = !!a.input && !a.optional && !value.trim();

  return (
    <div className="dveil" onMouseDown={() => close(null)}>
      <form
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={a.title}
        onMouseDown={(ev) => ev.stopPropagation()}
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!disabled) close({ value: value.trim(), option });
        }}
      >
        <h2>{a.title}</h2>
        {a.text ? <p className="muted">{a.text}</p> : null}
        {a.input ? (
          <>
            <label className="lbl" htmlFor="dlg-in">
              {a.input}
            </label>
            <input id="dlg-in" ref={ref} className="inp" value={value} placeholder={a.placeholder} onChange={(ev) => setValue(ev.target.value)} />
          </>
        ) : null}
        {a.options ? (
          <div className="dopts" role="radiogroup">
            {a.options.map((o) => (
              <label key={o.id} className={"dopt" + (o.id === option ? " on" : "")}>
                <input type="radio" name="dlg-opt" checked={o.id === option} onChange={() => setOption(o.id)} />
                <b>{o.name}</b>
                {o.hint ? <span className="muted">{o.hint}</span> : null}
              </label>
            ))}
          </div>
        ) : null}
        <div className="dbtns">
          <button type="button" className="btn" onClick={() => close(null)}>
            Anuluj
          </button>
          <button ref={okRef} type="submit" className={"btn " + (a.danger ? "danger" : "primary")} disabled={disabled}>
            {a.ok || "OK"}
          </button>
        </div>
      </form>
    </div>
  );
}
