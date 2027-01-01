"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Background, Controls, MiniMap, ReactFlow, addEdge, useEdgesState, useNodesState, useReactFlow, type Connection } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import Channel, { Badge, Ctx, rowsOf, type View } from "./Node";
import Edge from "./Edge";
import Preview from "./Preview";
import { COLOR, KINDS, SIGN, STATUS, arrange, checkKey, findCampaign, frameSrc, full, lastMonths, money, monthName, n, nodePage, nodeVideo, num, pct, stateOf, sumOf, uid, upstream, type Check, type Flow, type NodeData, type State, type Stats } from "./lib";

const nodeTypes = { channel: Channel };
const edgeTypes = { default: Edge };
const when = (s: string) => new Date(s).toLocaleString("pl-PL", { dateStyle: "short", timeStyle: "short" });

export default function Canvas({
  flow,
  checks,
  stats,
  onSave,
  onChecks,
  connect,
}: {
  flow: Flow;
  checks: Record<string, Check>;
  stats: Stats;
  onSave: (nodes: any[], edges: any[]) => void;
  onChecks: (c: Record<string, Check>) => void;
  connect: () => void;
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState<any>(flow.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<any>(flow.edges);
  const [edit, setEdit] = useState(!flow.nodes.length);
  const [adding, setAdding] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testErr, setTestErr] = useState("");
  const [full_, setFull] = useState<string | null>(null);
  const [find, setFind] = useState("");
  const wrap = useRef<HTMLDivElement>(null);
  const rf = useReactFlow();

  useEffect(() => onSave(nodes, edges), [nodes, edges]); // eslint-disable-line react-hooks/exhaustive-deps

  // Miesiąc: domyślnie najnowszy, w którym kampanie tego lejka mają jakieś liczby.
  const months = useMemo(() => lastMonths(6), []);
  const ids = useMemo(() => nodes.flatMap((x) => x.data.campaigns || []) as string[], [nodes]);
  const auto = months.find((m) => ids.some((id) => findCampaign(stats, id)?.months[m])) || months[0];
  const [picked, setPicked] = useState("");
  const month = picked || auto;
  const sum = sumOf(stats, ids, month);
  const linked = ids.some((id) => findCampaign(stats, id));

  const states = nodes.map((x) => stateOf(x.data, checks[flow.id + ":" + x.id]));
  const count = (s: State) => states.filter((x) => x === s).length;
  const sel = nodes.find((x) => x.selected);
  const fullNode = full_ ? nodes.find((x) => x.id === full_) : null;
  const patch = (id: string, p: Partial<NodeData>) => setNodes((ns) => ns.map((x) => (x.id === id ? { ...x, data: { ...x.data, ...p } } : x)));
  const onConnect = useCallback((c: Connection) => setEdges((es) => addEdge(c, es)), [setEdges]);
  const pick = (id: string) => {
    setNodes((ns) => ns.map((x) => ({ ...x, selected: x.id === id })));
    rf.fitView({ nodes: [{ id }], duration: 400, maxZoom: 1, padding: 0.4 });
  };

  const test = async () => {
    setTesting(true);
    setTestErr("");
    try {
      const res = await fetch("/api/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ flow: { ...flow, nodes, edges } }) });
      if (!res.ok) throw new Error();
      onChecks((await res.json()).checks);
    } catch {
      setTestErr("Test się nie udał. Spróbuj jeszcze raz.");
    }
    setTesting(false);
  };
  const tidy = () => {
    setNodes((ns) => arrange(ns, edges));
    setTimeout(() => rf.fitView({ duration: 300, padding: 0.08 }), 100);
  };
  const add = (kind: string) => {
    const r = wrap.current!.getBoundingClientRect();
    const p = rf.screenToFlowPosition({ x: r.left + r.width / 2 - 145, y: r.top + r.height / 3 });
    setNodes((ns) => [...ns.map((x) => ({ ...x, selected: false })), { ...n(uid(), { kind, name: kind, form: kind === "Strona www" || undefined }), position: p, selected: true }]);
    setAdding(false);
  };
  const remove = (id: string) => {
    setNodes((ns) => ns.filter((x) => x.id !== id));
    setEdges((es) => es.filter((x) => x.source !== id && x.target !== id));
  };

  // Na liniach widać, ile osób przechodzi dalej.
  const shown = useMemo(
    () =>
      edges.map((x) => {
        if (x.animated) return x;
        const s = sumOf(stats, upstream(nodes, edges, x.source).filter((i) => findCampaign(stats, i)), month);
        const to = nodes.find((y) => y.id === x.target)?.data.kind;
        const from = nodes.find((y) => y.id === x.source)?.data.kind;
        const lead = to === "CRM" || to === "Mailing" || from === "CRM" || from === "Mailing";
        const v = lead ? s.leads : s.clicks;
        return { ...x, label: v ? num(v) + (lead ? " leadów" : " wejść") : undefined };
      }),
    [edges, nodes, stats, month],
  );
  const view: View = { flowId: flow.id, nodes, edges, checks, stats, month, testing, open: setFull };

  const tiles: [string, string, string][] = [
    ["Wydane", money(sum.spend, sum.currency), "Koszt podpiętych kampanii"],
    ["Wejścia", num(sum.clicks), "Kliknięcia w reklamy"],
    ["Leady", num(sum.leads), "Kontakty zgłoszone przez Meta i Google"],
    ["Konwersje", num(sum.conv), "Zakupy i domknięte leady zgłoszone przez Meta i Google"],
    ["Koszt leada", sum.leads ? money(sum.spend / sum.leads, sum.currency) : "–", "Wydane podzielone przez leady"],
    ["Wejście → lead", pct(sum.leads, sum.clicks), "Jaki procent wejść zostawia kontakt"],
  ];

  return (
    <Ctx.Provider value={view}>
      <div className="body">
        <div className="canvas">
          <div className="strip">
            {linked ? (
              <div className="tiles">
                {tiles.map(([k, v, t]) => (
                  <div className="tile" key={k} title={t}>
                    <span>{k}</span>
                    <b>{v}</b>
                  </div>
                ))}
              </div>
            ) : (
              <div className="tiles">
                <button className="btn" onClick={connect}>
                  Podłącz Meta i Google Ads
                </button>
                <span className="muted">Liczby pojawią się tu po podłączeniu kont i wybraniu kampanii w bloczku reklamy.</span>
              </div>
            )}
            <div className="row">
              <select className="sel" aria-label="Miesiąc" value={month} onChange={(ev) => setPicked(ev.target.value)}>
                {months.map((m) => (
                  <option key={m} value={m}>
                    {monthName(m)}
                  </option>
                ))}
              </select>
              <button className={"btn" + (edit ? " on" : "")} aria-pressed={edit} onClick={() => setEdit(!edit)}>
                {edit ? "Zakończ edycję" : "Edytuj"}
              </button>
              <button className="btn primary" onClick={test} disabled={testing || !nodes.length}>
                {testing ? "Testuję…" : "Testuj lejek"}
              </button>
            </div>
          </div>
          {flow.example ? (
            <div className="note">
              To przykład. Strona i film są prawdziwe, a <b>liczby są zmyślone</b>. Nowy lejek dodasz plusem w menu po lewej.
            </div>
          ) : null}
          {testErr ? (
            <div className="note bad" role="alert">
              {testErr}
            </div>
          ) : null}
          <div className={"flow" + (edit ? "" : " ro")} ref={wrap}>
            <ReactFlow
              nodes={nodes}
              edges={shown}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              forceColorMode="dark"
              fitView
              fitViewOptions={{ padding: 0.08 }}
              minZoom={0.15}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeDoubleClick={(_, x) => setFull(x.id)}
              zoomOnDoubleClick={false}
              nodesConnectable={edit}
              edgesFocusable={edit}
              deleteKeyCode={edit ? ["Backspace", "Delete"] : null}
            >
              <Background gap={20} color="#333" />
              <Controls position="bottom-left" showInteractive={false} />
              <MiniMap position="bottom-right" pannable zoomable nodeColor={(x) => COLOR[stateOf(x.data as NodeData, checks[flow.id + ":" + x.id])]} maskColor="#161616b0" bgColor="#1f1f1f" />
            </ReactFlow>
            {edit ? (
              <div className="adder">
                {adding ? (
                  <div className="kinds">
                    {KINDS.map((k) => (
                      <button key={k} className="btn" onClick={() => add(k)}>
                        {k}
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className="row">
                  <button className="btn primary" aria-expanded={adding} onClick={() => setAdding(!adding)}>
                    + Dodaj element
                  </button>
                  <button className="btn" onClick={tidy} disabled={!nodes.length}>
                    Uporządkuj
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
        <aside className="side">
          {sel ? (
            edit ? (
              <Edit key={sel.id} d={sel.data} stats={stats} month={month} find={find} setFind={setFind} patch={(p) => patch(sel.id, p)} remove={() => remove(sel.id)} connect={connect} />
            ) : (
              <Info d={sel.data} check={checks[flow.id + ":" + sel.id]} stats={stats} ids={sel.data.campaigns || []} up={upstream(nodes, edges, sel.id)} month={month} patch={(p) => patch(sel.id, p)} open={() => setFull(sel.id)} edit={() => setEdit(true)} />
            )
          ) : (
            <>
              <div className="lbl">Lejek</div>
              <h2>{flow.name}</h2>
              <div className="counts">
                {(["ok", "warn", "bad", "none"] as State[]).map((s) =>
                  count(s) ? (
                    <div key={s}>
                      <Badge state={s} /> <b>{count(s)}</b>
                    </div>
                  ) : null,
                )}
              </div>
              <div>
                {nodes.map((x, i) => (
                  <button className="line" key={x.id} onClick={() => pick(x.id)}>
                    <span>{x.data.name}</span>
                    <span style={{ color: COLOR[states[i]] }} title={STATUS[states[i]]}>
                      {SIGN[states[i]]} <span className="sr">{STATUS[states[i]]}</span>
                    </span>
                  </button>
                ))}
              </div>
              <p className="muted">{edit ? "Dodawaj elementy przyciskiem na dole i łącz je, przeciągając od kropki do kropki." : "Kliknij bloczek, żeby zobaczyć testy i liczby. Kliknięcie w stronę otwiera ją w dużym podglądzie."}</p>
            </>
          )}
        </aside>
        {fullNode ? <Preview d={fullNode.data} check={checks[flow.id + ":" + fullNode.id]} onClose={() => setFull(null)} /> : null}
      </div>
    </Ctx.Provider>
  );
}

function Info({ d, check, stats, ids, up, month, patch, open, edit }: { d: NodeData; check?: Check; stats: Stats; ids: string[]; up: string[]; month: string; patch: (p: Partial<NodeData>) => void; open: () => void; edit: () => void }) {
  const fresh = check && check.for === checkKey(d) ? check : undefined;
  const own = ids.filter((x) => findCampaign(stats, x));
  const use = own.length ? own : up.filter((x) => findCampaign(stats, x));
  const page = nodePage(d);
  const mark = (ok: boolean) => patch({ manual: { ok, at: new Date().toISOString() } });
  return (
    <>
      <div className="lbl">{d.kind}</div>
      <h2>{d.name}</h2>
      <Badge state={stateOf(d, check)} />
      {d.note ? <p className="muted pre">{d.note}</p> : null}
      <section>
        <div className="lbl">Testy{fresh ? " · " + when(fresh.at) : ""}</div>
        {fresh?.items.length ? (
          <ul className="tests">
            {fresh.items.map((x, i) => (
              <li key={i}>
                <span style={{ color: COLOR[x.state] }} aria-label={STATUS[x.state]}>
                  {SIGN[x.state]}
                </span>
                {x.text}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">{fresh ? "Tego elementu nie da się sprawdzić automatycznie. Przetestuj go sam i zaznacz wynik." : "Kliknij „Testuj lejek”, żeby sprawdzić ten element."}</p>
        )}
        <div className="grid2">
          <button className={"btn" + (d.manual?.ok ? " on" : "")} aria-pressed={!!d.manual?.ok} onClick={() => mark(true)}>
            ✓ Działa
          </button>
          <button className={"btn" + (d.manual && !d.manual.ok ? " on" : "")} aria-pressed={!!d.manual && !d.manual.ok} onClick={() => mark(false)}>
            ✕ Nie działa
          </button>
        </div>
        {d.manual ? (
          <p className="muted">
            Test ręczny: {d.manual.ok ? "działa" : "nie działa"}, {when(d.manual.at)}.{" "}
            <button className="link" onClick={() => patch({ manual: undefined })}>
              Wyczyść
            </button>
          </p>
        ) : null}
      </section>
      {use.length ? (
        <section>
          <div className="lbl">
            {own.length ? "Liczby" : "Z kampanii przed tym etapem"} · {monthName(month)}
          </div>
          <dl className="docv">
            {[...(own.length ? [["Wyświetlenia", num(sumOf(stats, use, month).views)] as [string, string]] : []), ...rowsOf(d.kind, !!own.length, sumOf(stats, use, month))].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {own.map((x) => (
            <p className="muted" key={x}>
              {findCampaign(stats, x)!.name} · {findCampaign(stats, x)!.account}
            </p>
          ))}
        </section>
      ) : null}
      {page || nodeVideo(d) ? (
        <button className="btn primary" onClick={open}>
          Otwórz duży podgląd
        </button>
      ) : null}
      {page || d.url || d.video ? (
        <a className="btn" href={page ? frameSrc(page) : full(d.url || d.video || "")} target="_blank" rel="noreferrer">
          Otwórz w nowej karcie ↗
        </a>
      ) : null}
      <button className="btn" onClick={edit}>
        Edytuj
      </button>
    </>
  );
}

function Edit({ d, stats, month, find, setFind, patch, remove, connect }: { d: NodeData; stats: Stats; month: string; find: string; setFind: (s: string) => void; patch: (p: Partial<NodeData>) => void; remove: () => void; connect: () => void }) {
  const chosen = d.campaigns || [];
  const src = d.kind === "Reklama Google" ? ["google"] : d.kind === "Reklama Meta" ? ["meta"] : [];
  const all = src.flatMap((s) => Object.entries(stats[s as "meta" | "google"]?.campaigns || {}).map(([id, c]) => ({ id: s + ":" + id, c })));
  const q = find.trim().toLowerCase();
  const spend = (x: (typeof all)[number]) => Object.values(x.c.months).reduce((a, m) => a + m.spend, 0);
  const list = all.filter((x) => chosen.includes(x.id) || !q || (x.c.name + " " + x.c.account).toLowerCase().includes(q)).sort((a, b) => Number(chosen.includes(b.id)) - Number(chosen.includes(a.id)) || spend(b) - spend(a));
  const isFilm = d.kind === "Film";
  return (
    <>
      <div className="lbl">{d.kind}</div>
      <label className="fld">
        <span className="lbl">Nazwa</span>
        <input className="inp" value={d.name} onChange={(ev) => patch({ name: ev.target.value })} />
      </label>
      <label className="fld">
        <span className="lbl">Po co jest w lejku</span>
        <textarea className="inp" rows={3} value={d.note || ""} placeholder="Np. pokazuje efekty i kieruje na formularz" onChange={(ev) => patch({ note: ev.target.value })} />
      </label>
      {isFilm ? null : (
        <label className="fld">
          <span className="lbl">{d.kind === "Wizytówka Google" ? "Nazwa firmy i miasto" : "Adres strony"}</span>
          <input className="inp" value={d.url || ""} placeholder={d.kind === "Wizytówka Google" ? "np. Agencja Skali Warszawa" : "https://…"} onChange={(ev) => patch({ url: ev.target.value })} />
        </label>
      )}
      <label className="fld">
        <span className="lbl">Link do filmu</span>
        <input className="inp" value={d.video || ""} placeholder="YouTube, Vimeo, TikTok, Instagram, Dysk, .mp4" onChange={(ev) => patch({ video: ev.target.value })} />
        {d.video && !nodeVideo({ ...d, url: "" }) ? <span className="err">Nie rozpoznaję tego linku jako filmu.</span> : null}
      </label>
      {d.kind === "Strona www" ? (
        <label className="chk">
          <input type="checkbox" checked={!!d.form} onChange={(ev) => patch({ form: ev.target.checked })} /> Ta strona ma zbierać kontakty
        </label>
      ) : null}
      {src.length ? (
        <section>
          <div className="lbl">Kampanie ({chosen.length})</div>
          {all.length ? (
            <>
              <input className="inp" aria-label="Szukaj kampanii" placeholder="Szukaj po nazwie lub koncie" value={find} onChange={(ev) => setFind(ev.target.value)} />
              <div className="camps">
                {list.slice(0, 60).map(({ id, c }) => (
                  <label key={id}>
                    <input type="checkbox" checked={chosen.includes(id)} onChange={(ev) => patch({ campaigns: ev.target.checked ? [...chosen, id] : chosen.filter((x) => x !== id) })} />
                    <span>
                      {c.name}
                      <small>
                        {c.account} · {money(c.months[month]?.spend || 0, c.currency)}
                      </small>
                    </span>
                  </label>
                ))}
                {list.length > 60 ? <small>Pokazuję 60 z {list.length}. Zawęź wyszukiwanie.</small> : null}
              </div>
            </>
          ) : (
            <button className="btn" onClick={connect}>
              Podłącz {src[0] === "meta" ? "Meta" : "Google Ads"}
            </button>
          )}
        </section>
      ) : null}
      <button className="btn danger" onClick={remove}>
        Usuń element
      </button>
    </>
  );
}
