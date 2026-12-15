"use client";

import type { ReactNode } from "react";
import { COLOR, STATUS, frameSrc, layers, type Flow } from "./lib";
import "./client.css";

const DESC: Record<string, string> = {
  "Reklama Meta": "Reklama na Facebooku i Instagramie, która przyciąga nowe osoby.",
  "Reklama Google": "Reklama w Google, gdy ktoś szuka Twojej usługi.",
  "Strona www": "Strona, na którą trafiają zainteresowani.",
  "Wizytówka Google": "Twoja firma w Mapach Google razem z opiniami klientów.",
  "Post social": "Post w social mediach, który kieruje ludzi dalej.",
  Film: "Film, który pokazuje Twoją ofertę.",
  CRM: "Miejsce, w którym zbieramy kontakty od zainteresowanych.",
  "Gen AI": "Treści przygotowywane z pomocą AI.",
};

// Widok dla klienta: lejek opowiedziany krok po kroku, bez canvasu.
export default function Story({ flow, flows, folderName, top, onPick }: { flow: Flow; flows: Flow[]; folderName: string; top?: ReactNode; onPick: (id: string) => void }) {
  const depth = layers(flow.nodes, flow.edges);
  const steps: any[][] = [];
  flow.nodes.forEach((x) => (steps[depth[x.id]] = steps[depth[x.id]] || []).push(x));
  const rows = steps.filter(Boolean);
  const loop = flow.edges.some((x) => x.animated);

  return (
    <div className="story">
      <div className="in">
        <div>
          <div className="muted">{folderName}</div>
          <h1 className="big">Jak działa Twój marketing</h1>
        </div>
        {top}
        {flows.length > 1 ? (
          <div className="pills" role="group" aria-label="Twoje lejki">
            {flows.map((f) => (
              <button key={f.id} className={"pill" + (f.id === flow.id ? " on" : "")} onClick={() => onPick(f.id)}>
                {f.name}
              </button>
            ))}
          </div>
        ) : null}
        {rows.length ? null : <p className="muted">Ten lejek jest jeszcze pusty.</p>}
        {rows.map((row, i) => (
          <div className="step" key={i}>
            {i ? (
              <div className="down" aria-hidden="true">
                <svg width="24" height="34" viewBox="0 0 24 34" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2v28M5 23l7 8 7-8" />
                </svg>
              </div>
            ) : null}
            <div className="num">Krok {i + 1}</div>
            <div className="rowc">
              {row.map((x) => {
                const st = (x.data.status || "unknown") as keyof typeof STATUS;
                return (
                  <div className="scard" key={x.id}>
                    {x.data.url ? (
                      <div className="th">
                        <iframe src={frameSrc(x.data.url)} title={"Podgląd: " + x.data.name} loading="lazy" sandbox="allow-scripts allow-same-origin" />
                      </div>
                    ) : null}
                    <div className="bd">
                      <span className="kd">{x.data.kind}</span>
                      <b>{x.data.name}</b>
                      <span className="muted">{DESC[x.data.kind] || ""}</span>
                      <span style={{ color: COLOR[st], fontSize: 13 }}>● {STATUS[st]}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        {loop ? (
          <p className="muted" style={{ textAlign: "center" }}>
            Informacja o tym, kto został klientem, wraca do reklam, żeby trafiały do coraz lepiej dobranych osób.
          </p>
        ) : null}
      </div>
    </div>
  );
}
