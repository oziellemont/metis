import { describe, expect, it } from "vitest";
import { ACTIVITIES, ENGAGEMENTS, STAGES, findEngagement } from "./demo";

describe("espacio de consultoría · datos de demostración", () => {
  it("usa los cinco nombres de etapa en inglés, en orden", () => {
    expect(STAGES.map((s) => s.name)).toEqual(["Discover", "Design", "Align", "Execute", "Evolve"]);
  });
  it("cada etapa tiene actividades y criterios de aceptación", () => {
    for (const s of STAGES) {
      expect(ACTIVITIES.some((a) => a.stage === s.id)).toBe(true);
      expect(s.acceptance.length).toBeGreaterThan(0);
    }
  });
  it("los ids de actividad son únicos", () => {
    expect(new Set(ACTIVITIES.map((a) => a.id)).size).toBe(ACTIVITIES.length);
  });
  it("cada encargo apunta a actividades existentes y su etapa prioritaria está contratada", () => {
    const ids = new Set(ACTIVITIES.map((a) => a.id));
    for (const e of ENGAGEMENTS) {
      for (const k of Object.keys(e.work)) expect(ids.has(k)).toBe(true);
      expect(["not_contracted", "not_applicable"]).not.toContain(e.stages[e.focus]);
    }
  });
  it("no hay porcentajes de avance en los estados", () => {
    for (const e of ENGAGEMENTS) for (const v of Object.values(e.stages)) expect(v).not.toMatch(/%|\d/);
  });
  it("findEngagement regresa null si no existe", () => {
    expect(findEngagement("nada")).toBeNull();
    expect(findEngagement("andes-implementacion")?.company).toBe("Grupo Andes");
  });
});
