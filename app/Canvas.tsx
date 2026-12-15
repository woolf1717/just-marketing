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
import { COLOR, KINDS, STATUS, TABS, frameSrc, isUrl, layers, n, uid, type Flow, type NodeData } from "./lib";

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

  useEffect(() => {
    onSave(nodes, edges);
  }, [nodes, edges]); // eslint-disable-line react-hooks/exhaustive-deps

  const sel = nodes.find((x) => x.selected);
  const fullNode = full ? nodes.find((x) => x.id === full) : null;
  const patch = (id: string, p: Partial<NodeData>) => setNodes((ns) => ns.map((x) => (x.id === id ? { ...x, data: { ...x.data, ...p } } : x)));
  const onConnect = useCallback((c: Connection) => setEdges((es) => addEdge(c, es)), [setEdges]);
  const hint = TABS.find((t) => t.id === tab)!.hint + " Dwuklik na bloczku otwiera go na cały ekran.";
  const withUrl = nodes.filter((x) => x.data.url && isUrl(x.data.url)).length;

  const checkAll = async () => {
    setChecking(true);
    for (const x of nodes) {
      if (!x.data.url || !isUrl(x.data.url)) continue;
      try {
        const r = await fetch("/api/check?url=" + encodeURIComponent(x.data.url)).then((r) => r.json());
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
            <button className="btn" onClick={tidy} disabled={!nodes.length}>
              Uporządkuj flow
            </button>
          ) : null}
          {tab === "analytics" ? (
            <span>
              {nodes.length} elementów · {edges.length} połączeń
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
          {fullNode ? <Browser title={fullNode.data.name} url={fullNode.data.url || ""} onUrl={(u) => patch(fullNode.id, { url: u })} onClose={() => setFull(null)} /> : null}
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
            <button className="btn" disabled>
              Generuj (model jeszcze niepodłączony)
            </button>
            <p className="muted">Ten panel jest gotowy na podpięcie modelu. Kontekstem będzie wybrany węzeł i wszystko, co jest z nim połączone.</p>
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
              </>
            ) : sel.data.note ? (
              <p className="muted">{sel.data.note}</p>
            ) : null}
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
                <span style={{ color: COLOR[(x.data.status || "unknown") as keyof typeof COLOR] }}>{STATUS[(x.data.status || "unknown") as keyof typeof STATUS]}</span>
              </div>
            ))}
          </>
        )}
      </aside>
    </div>
  );
}
