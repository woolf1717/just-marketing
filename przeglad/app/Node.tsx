"use client";

import { createContext, useContext, useState } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { COLOR, ROLE, SIGN, STATUS, findCampaign, frameSrc, money, nodePage, nodeVideo, num, pct, stateOf, sumOf, upstream, type Check, type NodeData, type Stats, type Sum } from "./lib";

export type View = { flowId: string; nodes: any[]; edges: any[]; checks: Record<string, Check>; stats: Stats; month: string; testing: boolean; open: (id: string) => void };
export const Ctx = createContext<View>(null!);

export function Badge({ state }: { state: keyof typeof STATUS }) {
  return (
    <span className="st" style={{ color: COLOR[state] }}>
      <i aria-hidden="true">{SIGN[state]}</i> {STATUS[state]}
    </span>
  );
}

// Film: miniatura, a po kliknięciu odtwarzacz. Dzięki temu canvas nie ładuje wszystkich filmów naraz.
export function VideoBox({ d }: { d: NodeData }) {
  const [play, setPlay] = useState(false);
  const v = nodeVideo(d);
  if (!v) return null;
  if (v.type === "file") return <video className="shot nodrag" src={v.embed} controls preload="metadata" playsInline />;
  if (!play && v.thumb)
    return (
      <button className="shot poster nodrag" onClick={() => setPlay(true)} aria-label={"Odtwórz film: " + d.name}>
        <img src={v.thumb} alt="" draggable={false} onError={(ev) => (ev.currentTarget.style.visibility = "hidden")} />
        <span className="play" aria-hidden="true">
          ▶
        </span>
      </button>
    );
  if (!play)
    return (
      <button className="shot poster nodrag" onClick={() => setPlay(true)} aria-label={"Odtwórz film: " + d.name}>
        <span className="play" aria-hidden="true">
          ▶
        </span>
        <span className="pl">{v.type}</span>
      </button>
    );
  return <iframe className="shot nodrag" src={v.embed} title={"Film: " + d.name} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />;
}

export function PageBox({ d, check, open }: { d: NodeData; check?: Check; open: () => void }) {
  const page = nodePage(d);
  if (!page) return null;
  return (
    <button className="shot pagebox nodrag" onClick={open} aria-label={"Otwórz podgląd: " + d.name}>
      {check?.frame === false ? (
        check.image ? (
          <img src={check.image} alt="" draggable={false} />
        ) : (
          <span className="pl">Ta strona nie pozwala na podgląd</span>
        )
      ) : (
        <iframe src={frameSrc(page)} title={"Strona: " + d.name} loading="lazy" tabIndex={-1} sandbox="allow-scripts allow-same-origin" />
      )}
    </button>
  );
}

// Liczby bloczka. Reklamy pokazują swoje kampanie, dalsze etapy to, co dociera z kampanii przed nimi.
export function useNums(id: string, d: NodeData) {
  const c = useContext(Ctx);
  const own = (d.campaigns || []).filter((x) => findCampaign(c.stats, x));
  const ids = own.length ? own : upstream(c.nodes, c.edges, id).filter((x) => findCampaign(c.stats, x));
  return { own: own.length > 0, any: ids.length > 0, sum: sumOf(c.stats, ids, c.month) };
}

export function rowsOf(kind: string, own: boolean, s: Sum): [string, string][] {
  if (own)
    return [
      ["Wydane", money(s.spend, s.currency)],
      ["Kliknięcia", num(s.clicks)],
      ["Leady", num(s.leads)],
      ["Koszt leada", s.leads ? money(s.spend / s.leads, s.currency) : "–"],
    ];
  if (kind === "CRM" || kind === "Mailing")
    return [
      ["Leady", num(s.leads)],
      ["Konwersje", num(s.conv)],
      ["Lead → konwersja", pct(s.conv, s.leads)],
      ["Koszt konwersji", s.conv ? money(s.spend / s.conv, s.currency) : "–"],
    ];
  return [
    ["Wejścia z reklam", num(s.clicks)],
    ["Leady", num(s.leads)],
    ["Wejście → lead", pct(s.leads, s.clicks)],
    ["Konwersje", num(s.conv)],
  ];
}

export default function Channel({ id, data, selected }: NodeProps) {
  const c = useContext(Ctx);
  const d = data as NodeData;
  const check = c.checks[c.flowId + ":" + id];
  const state = stateOf(d, check);
  const n = useNums(id, d);
  const ad = d.kind.startsWith("Reklama");
  return (
    <div className={"node s-" + state + (selected ? " sel" : "")}>
      <Handle type="target" position={Position.Left} />
      <div className="k">
        <span>{d.kind}</span>
        {c.testing ? <span className="st">testuję…</span> : <Badge state={state} />}
      </div>
      <div className="n">{d.name}</div>
      <div className="role">{d.note || ROLE[d.kind] || ""}</div>
      <VideoBox key={d.video || d.url} d={d} />
      <PageBox d={d} check={check} open={() => c.open(id)} />
      {n.any ? (
        <dl className="nums">
          {rowsOf(d.kind, n.own, n.sum).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      ) : ad ? (
        <div className="nonum">Brak podpiętej kampanii</div>
      ) : null}
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
