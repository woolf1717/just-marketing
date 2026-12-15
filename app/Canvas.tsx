"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Background,
  Controls,
  Handle,
  NodeResizer,
  Position,
  ReactFlow,
  addEdge,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import "./node.css";
import Edge from "./Edge";
import Browser from "./Browser";
import { COLOR, KINDS, STATUS, TABS, frameSrc, isUrl, layers, n, placeName, totals, uid, zl, type Flow, type NodeData } from "./lib";
import { flowContext, streamAi } from "./ai";

function Channel({ data, selected }: NodeProps) {
  const d = data as NodeData;
  const st = d.status || "unknown";
  return (
    <div className={"node" + (selected ? " sel" : "")}>
      <NodeResizer isVisible={!!selected} minWidth={200} minHeight={86} color="#b4b8f0" />
      <Handle type="target" position={Position.Left} />
      <div className="k">
        <span>{d.kind}</span>
        <span className="dot" style={{ background: COLOR[st] }} title={STATUS[st]} />
      </div>
      <div className="n">{d.name}</div>
      {d.preview && d.url ? (
        <div className="frame">
          <iframe src={frameSrc(d.url)} title={"Podgląd: " + d.name} loading="lazy" sandbox="allow-scripts allow-same-origin" />
        </div>
      ) : null}
      <div className="m">{d.url || STATUS[st]}</div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

function Field({ label, v, on, placeholder, type = "text" }: { label: string; v?: string; on: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <label className="fld">
      <span className="lbl">{label}</span>
      <input className="inp" type={type} value={v || ""} placeholder={placeholder} onChange={(ev) => on(ev.target.value)} />
    </label>
  );
}

function Num({ label, v, on }: { label: string; v?: number; on: (v: number | undefined) => void }) {
  return (
    <label className="fld">
      <span className="lbl">{label}</span>
      <input className="inp" type="number" min={0} inputMode="decimal" value={v ?? ""} onChange={(ev) => on(ev.target.value === "" ? undefined : Number(ev.target.value))} />
    </label>
  );
}

function DocView({ d }: { d: NodeData }) {
  const rows: [string, string | number | undefined][] = [
    ["Kto prowadzi", d.owner],
    ["Dostępy", d.access],
    ["UTM", d.utm],
    ["Śledzenie", d.tracking],
    ["Okres", d.start || d.end ? (d.start || "…") + " – " + (d.end || "…") : undefined],
    ["Budżet / mies.", d.budget ? zl(d.budget) : undefined],
    ["Wydane", d.spend ? zl(d.spend) : undefined],
    ["Leady", d.leads],
  ];
  const list = rows.filter(([, v]) => v !== undefined && v !== "");
  if (!list.length) return null;
  return (
    <dl className="docv">
      {list.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

// Historia sprawdzeń: paski od najstarszego do najnowszego.
function Uptime({ list }: { list: { at: string; ok: boolean; status: number }[] }) {
  const ok = list.filter((x) => x.ok).length;
  return (
    <div>
      <div className="lbl">Historia sprawdzeń · {Math.round((100 * ok) / list.length)}% odpowiedzi</div>
      <div className="uptime">
        {list.slice(-40).map((x, i) => (
          <i key={i} className={x.ok ? "ok" : "bad"} title={new Date(x.at).toLocaleString("pl-PL") + " · " + (x.status || "brak odpowiedzi")} />
        ))}
      </div>
    </div>
  );
}

const nodeTypes = { channel: Channel };
const edgeTypes = { default: Edge };

export default function Canvas({ client, tab, onSave }: { client: Flow; tab: string; onSave: (nodes: any[], edges: any[]) => void }) {
  const [nodes, setNodes, onNodesChange] = useNodesState<any>(client.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<any>(client.edges);
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [checking, setChecking] = useState(false);
  const [full, setFull] = useState<string | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const rf = useReactFlow();
  const edit = tab === "editor";
  const [out, setOut] = useState("");
  const [busy, setBusy] = useState(false);
  const [hist, setHist] = useState<Record<string, { at: string; ok: boolean; status: number }[]>>({});

  useEffect(() => {
    onSave(nodes, edges);
  }, [nodes, edges]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cofanie i ponawianie zmian (Ctrl+Z, Ctrl+Shift+Z / Ctrl+Y). Zaznaczenie i ruch w trakcie przeciągania się nie liczą.
  const past = useRef<string[]>([]);
  const future = useRef<string[]>([]);
  const skip = useRef(false);
  const snap = () => JSON.stringify({ nodes: nodes.map(({ selected, dragging, measured, ...x }: any) => x), edges: edges.map(({ selected, ...x }: any) => x) });
  const [, tick] = useState(0);
  useEffect(() => {
    const cur = snap();
    if (skip.current) {
      skip.current = false;
      return;
    }
    if (nodes.some((x) => x.dragging)) return;
    const t = setTimeout(() => {
      if (past.current.at(-1) === cur) return;
      past.current = [...past.current, cur].slice(-80);
      future.current = [];
      tick((x) => x + 1);
    }, 350);
    return () => clearTimeout(t);
  }, [nodes, edges]); // eslint-disable-line react-hooks/exhaustive-deps
  const apply = (state: string) => {
    const d = JSON.parse(state);
    skip.current = true;
    setNodes(d.nodes);
    setEdges(d.edges);
    tick((x) => x + 1);
  };
  const undo = () => {
    if (past.current.length < 2) return;
    future.current.push(past.current.pop()!);
    apply(past.current.at(-1)!);
  };
  const redo = () => {
    const t = future.current.pop();
    if (!t) return;
    past.current.push(t);
    apply(t);
  };
  useEffect(() => {
    const k = (ev: KeyboardEvent) => {
      if (!(ev.ctrlKey || ev.metaKey)) return;
      const tag = (ev.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const key = ev.key.toLowerCase();
      if (key === "z" && !ev.shiftKey) (ev.preventDefault(), undo());
      else if ((key === "z" && ev.shiftKey) || key === "y") (ev.preventDefault(), redo());
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  useEffect(() => {
    if (tab !== "testing") return;
    fetch("/api/history?flowId=" + encodeURIComponent(client.id))
      .then((r) => r.json())
      .then((r) => setHist(r.byNode || {}))
      .catch(() => {});
  }, [tab, client.id, checking]);

  const generate = async () => {
    if (!prompt.trim() || busy) return;
    setBusy(true);
    setOut("");
    try {
      await streamAi({ mode: "creator", prompt, context: flowContext(client, nodes, edges, sel?.id), url: sel?.data.url && isUrl(sel.data.url) && !placeName(sel.data.url) ? sel.data.url : undefined }, setOut);
    } catch (err) {
      setOut(String((err as Error).message));
    }
    setBusy(false);
  };

  const sel = nodes.find((x) => x.selected);
  const fullNode = full ? nodes.find((x) => x.id === full) : null;
  const patch = (id: string, p: Partial<NodeData>) => setNodes((ns) => ns.map((x) => (x.id === id ? { ...x, data: { ...x.data, ...p } } : x)));
  const onConnect = useCallback((c: Connection) => setEdges((es) => addEdge(c, es)), [setEdges]);
  const hint = TABS.find((t) => t.id === tab)!.hint + " Dwuklik na bloczku otwiera go na cały ekran.";
  const withUrl = nodes.filter((x) => x.data.url && isUrl(x.data.url) && !placeName(x.data.url)).length;
  const sum = totals(nodes);

  const checkAll = async () => {
    setChecking(true);
    for (const x of nodes) {
      if (!x.data.url || !isUrl(x.data.url) || placeName(x.data.url)) continue;
      try {
        const r = await fetch("/api/check?url=" + encodeURIComponent(x.data.url) + "&key=" + encodeURIComponent(client.id + ":" + x.id)).then((r) => r.json());
        patch(x.id, { status: r.ok ? "live" : "down", checkedAt: r.checkedAt || new Date().toISOString() });
      } catch {
        patch(x.id, { status: "down", checkedAt: new Date().toISOString() });
      }
    }
    setChecking(false);
  };

  const tidy = () => {
    const depth = layers(nodes, edges);
    const cols: Record<number, string[]> = {};
    nodes.forEach((x) => (cols[depth[x.id] || 0] = cols[depth[x.id] || 0] || []).push(x.id));
    const tallest = Math.max(...Object.values(cols).map((c) => c.length));
    const pos: Record<string, { x: number; y: number }> = {};
    Object.entries(cols).forEach(([col, ids]) => ids.forEach((id, i) => (pos[id] = { x: 290 * Number(col), y: 150 * i + ((tallest - ids.length) * 150) / 2 })));
    setNodes((ns) => ns.map((x) => ({ ...x, position: pos[x.id] || x.position })));
    setTimeout(() => rf.fitView({ duration: 300, padding: "12%" }), 200);
  };

  const add = (kind: string) => {
    const r = wrap.current!.getBoundingClientRect();
    const p = rf.screenToFlowPosition({ x: r.left + r.width / 2 - 100, y: r.top + r.height / 2 - 60 });
    const id = uid();
    setNodes((ns) => [...ns.map((x) => ({ ...x, selected: false })), { ...n(id, p.x, p.y, { kind, name: kind }), selected: true }]);
    setOpen(false);
  };

  const remove = (id: string) => {
    setNodes((ns) => ns.filter((x) => x.id !== id));
    setEdges((es) => es.filter((x) => x.source !== id && x.target !== id));
  };

  return (
    <div className="body">
      <div className="canvas">
        <div className="hint">
          <span>{hint}</span>
          {tab === "testing" ? (
            <button className="btn primary" onClick={checkAll} disabled={checking || !withUrl}>
              {checking ? "Sprawdzam…" : "Sprawdź adresy (" + withUrl + ")"}
            </button>
          ) : null}
          {edit ? (
            <span className="row">
              <button className="btn" onClick={undo} disabled={past.current.length < 2} title="Ctrl+Z">
                ↶ Cofnij
              </button>
              <button className="btn" onClick={redo} disabled={!future.current.length} title="Ctrl+Shift+Z">
                ↷ Ponów
              </button>
              <button className="btn" onClick={tidy} disabled={!nodes.length}>
                Uporządkuj flow
              </button>
            </span>
          ) : null}
          {tab === "analytics" ? (
            <span className="kpis">
              <span>
                Budżet <b>{zl(sum.budget)}</b>
              </span>
              <span>
                Wydane <b>{zl(sum.spend)}</b>
              </span>
              <span>
                Leady <b>{sum.leads || "–"}</b>
              </span>
              <span>
                Koszt leada <b>{zl(sum.cpl)}</b>
              </span>
            </span>
          ) : null}
        </div>
        <div className={"flow" + (edit ? "" : " ro")} ref={wrap}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            forceColorMode="dark"
            fitView
            fitViewOptions={{ padding: "10%" }}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeDoubleClick={(_, nd) => setFull(nd.id)}
            nodesDraggable={edit}
            nodesConnectable={edit}
            deleteKeyCode={edit ? ["Backspace", "Delete"] : null}
          >
            <Background gap={20} color="#333" />
            <Controls position="bottom-left" showInteractive={false} />
          </ReactFlow>
          {edit ? (
            <>
              <div className={"veil" + (open ? " on" : "")} />
              <div className={"radial" + (open ? " open" : "")} onMouseLeave={() => setOpen(false)}>
                <div className="disc" />
                {KINDS.map((k, i) => {
                  const a = Math.PI - (i * Math.PI) / (KINDS.length - 1);
                  return (
                    <button key={k} className="it" tabIndex={open ? 0 : -1} style={{ left: 290 + 215 * Math.cos(a), top: 290 - 215 * Math.sin(a) }} onClick={() => add(k)}>
                      {k}
                    </button>
                  );
                })}
                <button className="fab" aria-label="Dodaj element lejka" aria-expanded={open} onMouseEnter={() => setOpen(true)} onClick={() => setOpen((x) => !x)}>
                  +
                </button>
              </div>
            </>
          ) : null}
          {fullNode ? (
            <Browser
              title={fullNode.data.name}
              url={fullNode.data.url || ""}
              context={flowContext(client, nodes, edges, fullNode.id)}
              onUrl={(u) => patch(fullNode.id, { url: u })}
              onClose={() => setFull(null)}
            />
          ) : null}
        </div>
      </div>
      <aside className="side">
        {tab === "creator" ? (
          <>
            <div className="lbl">Gen AI</div>
            <h2>{sel ? sel.data.name : "Wybierz węzeł"}</h2>
            <label className="lbl" htmlFor="pr">
              Co przygotować?
            </label>
            <textarea id="pr" className="inp" rows={5} value={prompt} onChange={(ev) => setPrompt(ev.target.value)} placeholder="Np. trzy warianty tekstu reklamy na podstawie tej strony" />
            <button className="btn primary" disabled={busy || !prompt.trim()} onClick={generate}>
              {busy ? "Generuję…" : "Generuj"}
            </button>
            <p className="muted">
              {sel ? "Kontekst: ten węzeł, wszystko, co jest z nim połączone" + (sel.data.url && isUrl(sel.data.url) ? ", i treść jego strony." : ".") : "Bez wybranego węzła kontekstem jest cały lejek."}
            </p>
            {out ? (
              <>
                <div className="aiout" aria-live="polite">
                  {out}
                </div>
                <div className="row">
                  <button className="btn" onClick={() => navigator.clipboard.writeText(out).catch(() => {})}>
                    Kopiuj
                  </button>
                  {sel && !busy ? (
                    <button className="btn" onClick={() => patch(sel.id, { note: (sel.data.note ? sel.data.note + "\n\n" : "") + out })}>
                      Dopisz do notatki węzła
                    </button>
                  ) : null}
                </div>
              </>
            ) : null}
          </>
        ) : sel ? (
          <>
            <div className="lbl">{sel.data.kind}</div>
            <h2>{sel.data.name}</h2>
            <div className="muted">
              <span className="dot" style={{ background: COLOR[(sel.data.status || "unknown") as keyof typeof COLOR] }} /> {STATUS[(sel.data.status || "unknown") as keyof typeof STATUS]}
              {sel.data.checkedAt ? " · sprawdzono " + new Date(sel.data.checkedAt).toLocaleString("pl-PL") : ""}
            </div>
            {edit ? (
              <>
                <label className="lbl" htmlFor="nm">
                  Nazwa
                </label>
                <input id="nm" className="inp" value={sel.data.name} onChange={(ev) => patch(sel.id, { name: ev.target.value })} />
                <label className="lbl" htmlFor="ur">
                  {sel.data.kind === "Wizytówka Google" ? "Nazwa firmy i miasto (jak w Mapach Google)" : "Adres (strona, film, profil)"}
                </label>
                <input
                  id="ur"
                  className="inp"
                  value={sel.data.url || ""}
                  placeholder={sel.data.kind === "Wizytówka Google" ? "np. Agencja Skali Warszawa" : "https://…"}
                  onChange={(ev) => patch(sel.id, { url: ev.target.value })}
                />
                <label className="lbl" htmlFor="nt">
                  Notatka
                </label>
                <textarea id="nt" className="inp" rows={3} value={sel.data.note || ""} onChange={(ev) => patch(sel.id, { note: ev.target.value })} />
                <details className="docs" open={!!(sel.data.owner || sel.data.utm || sel.data.budget)}>
                  <summary className="lbl">Dokumentacja</summary>
                  <Field label="Kto prowadzi" v={sel.data.owner} on={(v) => patch(sel.id, { owner: v })} />
                  <Field label="Gdzie są dostępy (bez haseł)" v={sel.data.access} on={(v) => patch(sel.id, { access: v })} placeholder="np. Business Manager klienta, konto reklamowe 123…" />
                  <Field label="Link z UTM" v={sel.data.utm} on={(v) => patch(sel.id, { utm: v })} placeholder="?utm_source=facebook&utm_medium=cpc…" />
                  <Field label="Śledzenie (piksel, konwersje, tagi)" v={sel.data.tracking} on={(v) => patch(sel.id, { tracking: v })} />
                  <div className="grid2">
                    <Field label="Start" type="date" v={sel.data.start} on={(v) => patch(sel.id, { start: v })} />
                    <Field label="Koniec" type="date" v={sel.data.end} on={(v) => patch(sel.id, { end: v })} />
                  </div>
                  <div className="grid3">
                    <Num label="Budżet" v={sel.data.budget} on={(v) => patch(sel.id, { budget: v })} />
                    <Num label="Wydane" v={sel.data.spend} on={(v) => patch(sel.id, { spend: v })} />
                    <Num label="Leady" v={sel.data.leads} on={(v) => patch(sel.id, { leads: v })} />
                  </div>
                </details>
              </>
            ) : (
              <>
                {sel.data.note ? <p className="muted">{sel.data.note}</p> : null}
                <DocView d={sel.data} />
              </>
            )}
            {tab === "testing" && hist[sel.id]?.length ? <Uptime list={hist[sel.id]} /> : null}
            {sel.data.url ? (
              <>
                <button className="btn primary" onClick={() => setFull(sel.id)}>
                  Otwórz w aplikacji
                </button>
                <button className="btn" onClick={() => patch(sel.id, { preview: !sel.data.preview })}>
                  {sel.data.preview ? "Ukryj okienko podglądu" : "Pokaż okienko podglądu"}
                </button>
                <a className="btn" href={frameSrc(sel.data.url)} target="_blank" rel="noreferrer">
                  Otwórz w nowej karcie ↗
                </a>
              </>
            ) : null}
            {edit ? (
              <button className="btn danger" onClick={() => remove(sel.id)}>
                Usuń węzeł
              </button>
            ) : null}
          </>
        ) : (
          <>
            <div className="lbl">Lejek</div>
            <h2>{client.name}</h2>
            <p className="muted">Kliknij węzeł, żeby zobaczyć szczegóły. W zakładce Editor dodasz nowe elementy kółkiem na dole canvasu.</p>
            {nodes.map((x) => (
              <div className="line" key={x.id}>
                <span>{x.data.name}</span>
                {tab === "analytics" && (x.data.spend || x.data.leads) ? (
                  <span className="muted nowrap">
                    {zl(Number(x.data.spend) || 0)} · {x.data.leads || 0} leadów
                  </span>
                ) : (
                  <span style={{ color: COLOR[(x.data.status || "unknown") as keyof typeof COLOR] }}>{STATUS[(x.data.status || "unknown") as keyof typeof STATUS]}</span>
                )}
              </div>
            ))}
            {tab === "analytics" ? <p className="muted">Budżet, wydatki i leady wpisujesz w Editorze, w sekcji Dokumentacja każdego węzła.</p> : null}
          </>
        )}
      </aside>
    </div>
  );
}
