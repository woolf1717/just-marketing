"use client";

import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, useEdges, useNodes, type EdgeProps } from "@xyflow/react";

const PALETTE = ["#7fb3ff", "#f0b45a", "#5bd6a0", "#f28fb1", "#b4b8f0", "#5fd3e0", "#e0d36a", "#c79bff"];

// Krawędź w kolorze z palety. Gdy cel leży na lewo od źródła (pętla zwrotna),
// linia obchodzi węzły od dołu zamiast przecinać canvas.
export default function Edge(p: EdgeProps) {
  const nodes = useNodes();
  const edges = useEdges();
  const color = PALETTE[Math.max(0, edges.findIndex((x) => x.id === p.id)) % PALETTE.length];
  const { sourceX: sx, sourceY: sy, targetX: tx, targetY: ty } = p;
  let path: string, lx: number, ly: number;
  if (tx < sx + 40) {
    const right = sx + 28;
    const left = tx - 28;
    let bottom = Math.max(sy, ty);
    for (const nd of nodes) {
      const w = nd.measured?.width ?? nd.width ?? 200;
      const h = nd.measured?.height ?? nd.height ?? 90;
      if (nd.position.x < right && nd.position.x + w > left) bottom = Math.max(bottom, nd.position.y + h);
    }
    const y = bottom + 36;
    path = `M${sx},${sy} H${right - 14} Q${right},${sy} ${right},${sy + 14} V${y - 14} Q${right},${y} ${right - 14},${y} H${left + 14} Q${left},${y} ${left},${y - 14} V${ty + 14} Q${left},${ty} ${left + 14},${ty} H${tx}`;
    lx = (right + left) / 2;
    ly = y;
  } else {
    [path, lx, ly] = getSmoothStepPath({ sourceX: sx, sourceY: sy, sourcePosition: p.sourcePosition, targetX: tx, targetY: ty, targetPosition: p.targetPosition, borderRadius: 14, offset: 24 });
  }
  return (
    <>
      <BaseEdge id={p.id} path={path} style={{ ...p.style, stroke: color, strokeWidth: p.selected ? 3 : 1.75 }} markerEnd={p.markerEnd} interactionWidth={20} />
      {p.label ? (
        <EdgeLabelRenderer>
          <div className="elabel" style={{ color, transform: `translate(-50%,-50%) translate(${lx}px,${ly}px)` }}>
            {p.label}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}
