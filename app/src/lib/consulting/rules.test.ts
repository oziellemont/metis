import { describe, expect, it } from "vitest";
import { QUESTIONS } from "@/lib/indice/questions";
import {
  blueprintErrors, blueprintFromOfficial, consolidateIndex, coverage, decisionBlockers, focusStage, friendlyError,
  ice, lift, rankOpportunities, reachedTarget, type Blueprint,
} from "./rules";

const bp = (o: Partial<Blueprint["mega"]> = {}, n = 3): Blueprint => ({
  mega: { name: "Duplicar ventas a 200 millones", horizon: "2030", ...o },
  laes: Array.from({ length: n }, (_, i) => ({ name: `LAE ${i + 1}` })),
});

describe("Blueprint (misma regla que la base)", () => {
  it("acepta MEGA con número y año, y de 3 a 5 LAE", () => {
    expect(blueprintErrors(bp())).toEqual([]);
    expect(blueprintErrors(bp({}, 5))).toEqual([]);
  });
  it("rechaza MEGA sin número, sin año o demasiado larga", () => {
    expect(blueprintErrors(bp({ name: "Ser líderes" }))).toContain("La MEGA debe tener un número medible");
    expect(blueprintErrors(bp({ horizon: "30" }))).toContain("La MEGA necesita un año objetivo");
    expect(blueprintErrors(bp({ name: "1" + "x".repeat(300) }))[0]).toMatch(/una frase/);
  });
  it("rechaza menos de 3, más de 5 y LAE repetidas", () => {
    expect(blueprintErrors(bp({}, 2))).toContain("Deben ser de 3 a 5 LAE");
    expect(blueprintErrors(bp({}, 6))).toContain("Deben ser de 3 a 5 LAE");
    const b = bp(); b.laes[2].name = " lae 1 ";
    expect(blueprintErrors(b).some((e) => e.startsWith("LAE repetida"))).toBe(true);
  });
  it("parte de la estrategia vigente con sus ids (para actualizar, no duplicar)", () => {
    const b = blueprintFromOfficial({
      objectives: [{ id: "o1", name: "Crecer 20%", horizon: 2028, description: null }],
      laes: [{ id: "l1", objective_id: "o1", name: "Clientes", description: null }, { id: "l9", objective_id: "otro", name: "Ajena", description: null }],
    });
    expect(b.mega).toMatchObject({ official_id: "o1", horizon: "2028" });
    expect(b.laes.map((l) => l.official_id)).toEqual(["l1"]);
    expect(blueprintFromOfficial(null).laes).toEqual([]);
  });
});

describe("Índice consolidado (mismas reglas que /indice)", () => {
  const all = (v: number) => Object.fromEntries(QUESTIONS.map((q) => [String(q.id), v]));
  it("promedia por dimensión, mide dispersión y omite respuestas incompletas", () => {
    const c = consolidateIndex([
      { id: "1", respondent: "A", role: null, answers: all(4), indice_version: "2" },
      { id: "2", respondent: "B", role: null, answers: all(0), indice_version: "2" },
      { id: "3", respondent: "C", role: null, answers: { "1": 2 }, indice_version: "2" },
    ])!;
    expect(c.n).toBe(2);
    expect(c.pending).toBe(1);
    expect(c.total).toBe(50);
    expect(c.dims.every((d) => d.spread === 100)).toBe(true);
  });
  it("sin respuestas completas no inventa resultado", () => {
    expect(consolidateIndex([])).toBeNull();
  });
  it("cobertura: 80 % del equipo directivo", () => {
    expect(coverage(4, 5)).toEqual({ pct: 80, ok: true });
    expect(coverage(3, 5).ok).toBe(false);
    expect(coverage(0, 0).ok).toBe(false);
  });
});

describe("Growth", () => {
  it("prioriza por ICE y manda al final lo adoptado o descartado", () => {
    const r = rankOpportunities([
      { title: "a", impact: 2, confidence: 2, ease: 2, status: "idea" as const },
      { title: "b", impact: 5, confidence: 5, ease: 5, status: "adopted" as const },
      { title: "c", impact: 4, confidence: 3, ease: 3, status: "prioritized" as const },
    ]);
    expect(r.map((x) => x.title)).toEqual(["c", "a", "b"]);
    expect(ice({ impact: 5, confidence: 5, ease: 5 })).toBe(125);
  });
  it("calcula el cambio contra la línea base y respeta la dirección de la meta", () => {
    expect(lift(100, 120)).toBe(20);
    expect(lift(0, 5)).toBeNull();
    expect(reachedTarget(100, 120, 125)).toBe(true);
    expect(reachedTarget(10, 8, 9)).toBe(false);
    expect(reachedTarget(10, 8, 7)).toBe(true);
  });
  it("no deja decidir sin experimento terminado, resultado y aprendizaje", () => {
    expect(decisionBlockers({ status: "running", result: null, learning: "" })).toHaveLength(3);
    expect(decisionBlockers({ status: "finished", result: 3, learning: "Funcionó en norte" })).toEqual([]);
  });
});

describe("etapas y mensajes", () => {
  it("abre en la etapa en curso o la primera pendiente", () => {
    expect(focusStage({ discover: "completed", design: "in_progress", align: "pending", execute: "pending", evolve: "not_contracted" })).toBe("design");
    expect(focusStage({ discover: "completed", design: "completed", align: "pending", execute: "pending", evolve: "pending" })).toBe("align");
  });
  it("traduce errores de la base sin códigos", () => {
    expect(friendlyError("forbidden")).toMatch(/permiso/);
    expect(friendlyError("CONFLICTO: la estrategia del portal cambió")).toBe("la estrategia del portal cambió");
    expect(friendlyError('new row violates check constraint "cw_interviews_consent"')).toMatch(/consentimiento/);
    expect(friendlyError("Could not find the function metis.cw_portfolio")).toMatch(/0032/);
  });
});
