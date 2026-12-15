"use client";

import { DESC, STATUS, layers, totals, zl, type Flow, type Folder } from "./lib";

// Dokumentacja folderu do druku / zapisu jako PDF (widoczna tylko przy drukowaniu).
export default function PrintDoc({ folder, flows }: { folder: Folder; flows: Flow[] }) {
  return (
    <div className="printdoc">
      <h1>{folder.name}: dokumentacja marketingu</h1>
      <p className="pmeta">Stan na {new Date().toLocaleDateString("pl-PL")} · {flows.length} lejków</p>
      {flows.map((f) => {
        const depth = layers(f.nodes, f.edges);
        const nodes = [...f.nodes].sort((a, b) => (depth[a.id] || 0) - (depth[b.id] || 0));
        const t = totals(f.nodes);
        const name = (id: string) => f.nodes.find((x) => x.id === id)?.data?.name || id;
        return (
          <section key={f.id}>
            <h2>{f.name}</h2>
            {t.budget || t.spend || t.leads ? (
              <p>
                Budżet: {zl(t.budget)} · wydane: {zl(t.spend)} · leady: {t.leads || "–"} · koszt leada: {zl(t.cpl)}
              </p>
            ) : null}
            <table>
              <thead>
                <tr>
                  <th>Krok</th>
                  <th>Element</th>
                  <th>Adres i śledzenie</th>
                  <th>Kto / dostępy</th>
                  <th>Liczby</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {nodes.map((x) => {
                  const d = x.data || {};
                  return (
                    <tr key={x.id}>
                      <td>{(depth[x.id] || 0) + 1}</td>
                      <td>
                        <b>{d.name}</b>
                        <br />
                        <small>{d.kind}</small>
                        {d.note ? <p>{d.note}</p> : <p className="pmeta">{DESC[d.kind] || ""}</p>}
                      </td>
                      <td>
                        {d.url || "–"}
                        {d.utm ? <><br />UTM: {d.utm}</> : null}
                        {d.tracking ? <><br />Śledzenie: {d.tracking}</> : null}
                      </td>
                      <td>
                        {d.owner || "–"}
                        {d.access ? <><br />{d.access}</> : null}
                      </td>
                      <td>
                        {d.budget ? <>Budżet {zl(d.budget)}<br /></> : null}
                        {d.spend ? <>Wydane {zl(d.spend)}<br /></> : null}
                        {d.leads ? <>Leady {d.leads}<br /></> : null}
                        {d.start || d.end ? (d.start || "…") + " – " + (d.end || "…") : null}
                      </td>
                      <td>{STATUS[(d.status || "unknown") as keyof typeof STATUS]}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {f.edges.length ? (
              <p className="pmeta">
                Połączenia: {f.edges.map((e) => name(e.source) + " → " + name(e.target) + (e.animated ? " (pętla)" : "")).join(" · ")}
              </p>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
