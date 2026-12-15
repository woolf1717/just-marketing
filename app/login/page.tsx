"use client";

import { useState } from "react";

export default function Login() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="login">
      <form
        className="card"
        onSubmit={async (ev) => {
          ev.preventDefault();
          setBusy(true);
          setErr("");
          const r = await fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: pw }) }).catch(() => null);
          if (r?.ok) {
            location.href = "/";
            return;
          }
          setErr((await r?.json().catch(() => null))?.error || "Nie udało się zalogować.");
          setBusy(false);
        }}
      >
        <span className="brand">Just Marketing</span>
        <label className="lbl" htmlFor="pw">
          Hasło agencji
        </label>
        <input id="pw" className="inp" type="password" autoComplete="current-password" autoFocus value={pw} onChange={(ev) => setPw(ev.target.value)} />
        {err ? (
          <p className="err" role="alert">
            {err}
          </p>
        ) : null}
        <button className="btn primary" type="submit" disabled={busy || !pw}>
          {busy ? "Loguję…" : "Zaloguj"}
        </button>
      </form>
    </div>
  );
}
