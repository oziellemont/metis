import { describe, it, expect } from "vitest";
import { buildEngagementDeck, type DeckRow, type Snapshot } from "./consulting";
import { consolidateIndex } from "@/lib/consulting/rules";
import { QUESTIONS } from "@/lib/indice/questions";

const full = (v: number) => Object.fromEntries(QUESTIONS.map((q) => [String(q.id), v]));
const STAGES = { discover: "completed", design: "in_progress", align: "pending", execute: "pending", evolve: "not_contracted" };

// Misma forma que regresa metis.cw_deck_snapshot (se comprobó contra la base local).
const snap: Snapshot = {
  v: 1, stage: "closing",
  engagement: { name: "Implementación A", tenant: "Empresa A", kind: "implementation", stages: STAGES },
  activities: [
    { template_id: "d1", stage: "discover", state: "done", criterion_met: true },
    { template_id: "d2", stage: "discover", state: "in_progress", criterion_met: false },
    { template_id: "s1", stage: "design", state: "done", criterion_met: true },
  ],
  decisions: [{ stage: "design", title: "Foco norte", decision: "Priorizar el norte", rationale: null, decided_by: "Patricia", decided_on: "2026-02-03" }],
  index: { team_size: 4, responses: [{ answers: full(2), version: "2" }, { answers: full(3), version: "2" }, { answers: { "1": 1 }, version: "2" }] },
  findings: [{ statement: "Cada CEDIS mide OTIF distinto", dimension: 3, kind: "backed_cause", impact: "high", priority: 1, uncertainty: null,
    evidence: [{ kind: "quote", title: "Cita compartida", body: "OTIF distinto por CEDIS", source: "Gerente de operaciones" }], private_evidence: 1 }],
  diagnosis: null,
  blueprint: { n: 2, status: "approved", approved_at: "2026-02-10T18:00:00Z", mega: { name: "**MEGA** 300", horizon: "2032", description: null },
    laes: [{ name: "Clientes", description: "x" }, { name: "Operación", description: null }, { name: "Talento", description: null }, { name: "Finanzas", description: null }], renuncias: ["Exportar"] },
  alignment: null,
  opportunities: [
    { title: "Baja", lever: "retention", impact: 1, confidence: 1, ease: 1, status: "idea", lae: null },
    { title: "Alta", lever: "acquisition", impact: 5, confidence: 4, ease: 3, status: "prioritized", lae: "Clientes" },
  ],
  experiments: [{ hypothesis: "Portal sube NPS", metric: "NPS", unit: "pts", baseline: 40, target: 50, result: 52, status: "finished", decision: "scale", learning: "ok", starts_on: null, ends_on: null, opportunity: "Alta" }],
};
const row = (stage: DeckRow["stage"], s: Partial<Snapshot> = {}): DeckRow => ({
  id: "d1", engagement_id: "e1", stage, n: 3, title: `${stage} · Implementación A`, cutoff: "2026-02-12T18:00:00Z",
  snapshot: { ...snap, stage, ...s }, created_at: "2026-02-12T18:00:00Z", created_by: null,
});
const j = (x: unknown) => JSON.stringify(x);

describe("presentaciones por etapa (D2)", () => {
  it("todas las láminas con datos llevan la fecha de corte; portada con versión", () => {
    const d = buildEngagementDeck(row("closing"));
    expect(d.kind).toBe("engagement");
    expect(d.name).toBe("closing · Implementación A · v3");
    const cover = d.slides[0];
    expect(cover.t).toBe("cover");
    expect(cover.t === "cover" && cover.meta).toBe("Versión 3 · Datos al 12 feb 2026");
    for (const s of d.slides) if (!["cover", "closing", "route"].includes(s.t)) expect(s.source, s.label).toContain("Datos al 12 feb 2026");
    expect(d.slides.at(-1)!.t).toBe("closing");
  });

  it("el Índice usa la misma consolidación del encargo (incompletas no cuentan)", () => {
    const d = buildEngagementDeck(row("discover"));
    const idx = d.slides.find((s) => s.t === "index");
    const c = consolidateIndex(snap.index!.responses.map((r, i) => ({ id: String(i), respondent: "", role: null, answers: r.answers, indice_version: "2" })))!;
    expect(idx && idx.t === "index" && idx.score).toBe(c.total);
    expect(idx!.source).toContain("2 de 4 directivos");
    expect(idx!.source).toContain("anónimas");
  });

  it("Discover no mezcla otras etapas; Design no muestra Discover", () => {
    const dis = j(buildEngagementDeck(row("discover")).slides);
    expect(dis).toContain("Cada CEDIS mide OTIF distinto");
    expect(dis).not.toContain("MEGA");
    const des = buildEngagementDeck(row("design", { index: undefined, findings: undefined, opportunities: undefined, experiments: undefined }));
    expect(j(des.slides)).not.toContain("OTIF");
    expect(des.slides.map((s) => s.label)).toEqual(expect.arrayContaining(["MEGA", "LAE", "Renuncias"]));
  });

  it("sin Blueprint o sin paquete aprobado lo dice, no inventa", () => {
    const d = buildEngagementDeck(row("design", { blueprint: null }));
    expect(j(d.slides)).toContain("no está aprobado");
    const a = buildEngagementDeck(row("align", { alignment: null }));
    expect(j(a.slides)).toContain("paquete de alineación todavía");
  });

  it("el texto escrito por personas no mete negritas del motor", () => {
    const d = buildEngagementDeck(row("design"));
    const mega = d.slides.find((s) => s.label === "MEGA");
    expect(mega && mega.t === "statement" && mega.title).toBe("MEGA 300");
  });

  it("4 LAE van en cuadrícula; oportunidades ordenadas por ICE; experimentos con resultado y decisión", () => {
    const d = buildEngagementDeck(row("closing"));
    expect(d.slides.find((s) => s.label === "LAE")!.t).toBe("grid");
    const o = d.slides.find((s) => s.label === "Oportunidades");
    expect(o && o.t === "grid" && o.items.map((x) => x.title)).toEqual(["Alta", "Baja"]);
    expect(o && o.t === "grid" && o.items[0].text).toContain("prioridad 60 de 125");
    const e = d.slides.find((s) => s.label === "Experimentos");
    expect(e && e.t === "grid" && e.items[0].text).toContain("+30 %");
    expect(e && e.t === "grid" && e.items[0].text).toContain("meta alcanzada");
    expect(e && e.t === "grid" && e.items[0].text).toContain("Escalar");
  });

  it("ruta: etapa activa y no contratadas marcadas; siguiente paso = siguiente etapa contratada", () => {
    const d = buildEngagementDeck(row("align"));
    const r = d.slides.find((s) => s.t === "route");
    expect(r && r.t === "route" && r.active).toEqual([2]);
    expect(j(r)).toContain("No forma parte de este encargo.");
    const c = d.slides.at(-1)!;
    expect(c.t === "closing" && c.title).toContain("Execute");
    const cl = buildEngagementDeck(row("closing"));
    const rc = cl.slides.find((s) => s.t === "route");
    expect(rc && rc.t === "route" && rc.active).toEqual([0, 1, 2, 3]);
  });

  it("avance de la etapa con lo que sigue", () => {
    const d = buildEngagementDeck(row("discover", { activities: snap.activities!.filter((a) => a.stage === "discover") }));
    const a = d.slides.find((s) => s.label === "Avance");
    expect(j(a)).toContain("1 de 2 terminadas");
    expect(j(a)).toContain("Entrevistas a dirección");
  });

  it("listas largas se recortan y lo avisan", () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ ...snap.findings![0], statement: `Hallazgo ${i}`, evidence: [] }));
    const d = buildEngagementDeck(row("discover", { findings: many }));
    const g = d.slides.find((s) => s.label === "Hallazgos");
    expect(g && g.t === "grid" && g.items.length).toBe(6);
    expect(g!.source).toContain("Se muestran 6 de 9");
  });

  it("misma fotografía → mismas láminas", () => {
    expect(j(buildEngagementDeck(row("closing")))).toBe(j(buildEngagementDeck(row("closing"))));
  });
});
