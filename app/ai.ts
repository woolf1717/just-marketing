"use client";

import type { Flow } from "./lib";

// Opis lejka dla modelu: wybrany węzeł i wszystko, co jest z nim połączone (albo cały lejek).
export function flowContext(flow: Pick<Flow, "name">, nodes: any[], edges: any[], focusId?: string) {
  const name = (id: string) => nodes.find((x) => x.id === id)?.data?.name || id;
  const describe = (x: any) => {
    const d = x.data || {};
    const f = [
      ["typ", d.kind],
      ["nazwa", d.name],
      ["adres", d.url],
      ["notatka", d.note],
      ["UTM", d.utm],
      ["śledzenie", d.tracking],
      ["budżet zł/mies.", d.budget],
      ["wydane zł", d.spend],
      ["leady", d.leads],
      ["start", d.start],
      ["koniec", d.end],
      ["status", d.status],
    ].filter(([, v]) => v !== undefined && v !== "" && v !== null);
    return f.map(([k, v]) => `${k}: ${v}`).join("; ");
  };
  const focus = focusId ? nodes.find((x) => x.id === focusId) : null;
  if (!focus) {
    return [`Lejek: ${flow.name}`, "Elementy:", ...nodes.map((x) => "- " + describe(x)), "Połączenia:", ...edges.map((e) => `- ${name(e.source)} → ${name(e.target)}${e.animated ? " (pętla zwrotna)" : ""}`)].join("\n");
  }
  const ins = edges.filter((e) => e.target === focus.id).map((e) => nodes.find((x) => x.id === e.source)).filter(Boolean);
  const outs = edges.filter((e) => e.source === focus.id).map((e) => nodes.find((x) => x.id === e.target)).filter(Boolean);
  return [
    `Lejek: ${flow.name}`,
    `Wybrany element: ${describe(focus)}`,
    ins.length ? "Prowadzą do niego:\n" + ins.map((x) => "- " + describe(x)).join("\n") : "",
    outs.length ? "Prowadzi dalej do:\n" + outs.map((x) => "- " + describe(x)).join("\n") : "",
  ].filter(Boolean).join("\n");
}

// Wywołanie /api/ai i odczyt odpowiedzi kawałek po kawałku.
export async function streamAi(body: Record<string, unknown>, onText: (all: string) => void, signal?: AbortSignal) {
  const res = await fetch("/api/ai", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal });
  if (!res.ok || !res.body) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Nie udało się połączyć z modelem.");
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let all = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    all += dec.decode(value, { stream: true });
    onText(all);
  }
  return all;
}
