import { describe, expect, it } from "vitest";
import type { Session } from "../domain/types";
import { aspPlanYear, cadenceStatus, decisionLog, periodFields, planCadence, qsrPeriod, sanitizeDecisions, suggestCadenceDate } from "./cadence";
import { sessionTitle } from "./logic";
import { buildBrief, trendOf } from "./brief";
import { DEMO_LINKS } from "../strategy/causal";
import * as seed from "../demo/seed";

let n = 0;
const newId = () => `t-${++n}`;
const ses = (p: Partial<Session>): Session => ({ id: newId(), kind: "wtw", leaderId: "L", scheduledAt: new Date(2026, 8, 7, 9).toISOString(), status: "scheduled", focus: [], ...p });

describe("cadencia de gestión", () => {
  it("la Strategic Review revisa el trimestre que acaba de cerrar si se hace al inicio del siguiente", () => {
    expect(qsrPeriod(new Date(2026, 9, 2, 9).toISOString())).toEqual({ year: 2026, quarter: 3 });
    expect(qsrPeriod(new Date(2026, 0, 5, 9).toISOString())).toEqual({ year: 2025, quarter: 4 });
    expect(qsrPeriod(new Date(2026, 4, 20, 9).toISOString())).toEqual({ year: 2026, quarter: 2 });
  });

  it("la Strategy Review de la segunda mitad del año planea el siguiente", () => {
    expect(aspPlanYear(new Date(2026, 10, 2).toISOString())).toBe(2027);
    expect(aspPlanYear(new Date(2026, 1, 2).toISOString())).toBe(2026);
    expect(periodFields("asp", new Date(2026, 10, 2).toISOString())).toEqual({ periodYear: 2027 });
  });

  it("sugiere fechas en día hábil", () => {
    const q = suggestCadenceDate("qsr", new Date(2026, 8, 7));
    expect(q.getMonth()).toBe(9);
    expect([0, 6]).not.toContain(q.getDay());
    const a = suggestCadenceDate("asp", new Date(2026, 8, 7));
    expect(a.getMonth()).toBe(10);
    expect([0, 6]).not.toContain(a.getDay());
  });

  it("titula las sesiones estratégicas con su periodo", () => {
    expect(sessionTitle(ses({ kind: "qsr", periodYear: 2026, periodQuarter: 3 }))).toBe("Strategic Review · T3 2026");
    expect(sessionTitle(ses({ kind: "asp", periodYear: 2027 }))).toBe("Strategy Review · 2027");
  });

  it("genera el calendario sin duplicar lo que ya existe", () => {
    const now = new Date(2026, 8, 7, 8);
    const first = planCadence([], "L", now, { kinds: ["wtw", "wtm", "qsr", "asp"], weeks: 4, newId });
    expect(first.filter((x) => x.kind === "wtw")).toHaveLength(4);
    expect(first.filter((x) => x.kind === "qsr").length).toBeGreaterThanOrEqual(1);
    expect(first.filter((x) => x.kind === "asp")).toHaveLength(1);
    expect(first.every((x) => x.status === "scheduled" && x.leaderId === "L")).toBe(true);
    const again = planCadence(first, "L", now, { kinds: ["wtw", "wtm", "qsr", "asp"], weeks: 4, newId });
    expect(again).toEqual([]);
    // otro líder no se ve afectado
    expect(planCadence(first, "OTRO", now, { kinds: ["asp"], newId })).toHaveLength(1);
  });

  it("avisa qué falta agendar y qué quedó pendiente", () => {
    const now = new Date(2026, 8, 7, 8);
    const st = cadenceStatus([ses({ kind: "wtw", scheduledAt: new Date(2026, 8, 9, 9).toISOString() }), ses({ kind: "wtm", scheduledAt: new Date(2026, 7, 3, 9).toISOString() })], "L", now, ["wtw", "wtm", "qsr"]);
    expect(st.find((x) => x.kind === "wtw")!.due).toBe(false);
    expect(st.find((x) => x.kind === "wtm")!.due).toBe(true);
    expect(st.find((x) => x.kind === "wtm")!.pending).toHaveLength(1);
    expect(st.find((x) => x.kind === "qsr")!.due).toBe(true);
  });

  it("limpia las decisiones leídas de la base y las ordena", () => {
    const clean = sanitizeDecisions([{ id: "a", text: "  Sí ", why: " ", createdAt: "2026-09-01" }, { text: "" }, "x", null, { text: "B", createdAt: "2026-09-05" }]);
    expect(clean.map((d) => d.text)).toEqual(["Sí", "B"]);
    expect(clean[0].why).toBeUndefined();
    expect(sanitizeDecisions(undefined)).toEqual([]);
    const log = decisionLog([ses({ decisions: [clean[0]] }), ses({ decisions: [clean[1]] })]);
    expect(log.map((x) => x.decision.text)).toEqual(["B", "Sí"]);
  });
});

describe("reporte preparado", () => {
  const base = { year: seed.YEAR, elements: seed.elements, elementScopes: seed.elementScopes, scopes: seed.scopes, laes: seed.laes, scorecardItems: seed.scorecardItems, commitments: seed.commitments, links: DEMO_LINKS, today: new Date(seed.YEAR, seed.CURRENT_MONTH - 1, 15) };

  it("la tendencia respeta el sentido de mejora y sin dato no hay tendencia", () => {
    expect(trendOf(10, 8, "up")).toBe("up");
    expect(trendOf(10, 8, "down")).toBe("down");
    expect(trendOf(null, 8, "up")).toBe("none");
  });

  it("un dato faltante queda como «sin dato», nunca como cero", () => {
    const b = buildBrief({ ...base, months: [7, 8, 9], results: [] });
    expect(b.totals.measured).toBe(0);
    expect(b.missing.length).toBeGreaterThan(0);
    expect(b.missing.every((r) => r.value === null && r.traffic === "pending")).toBe(true);
    expect(b.deviations).toEqual([]);
  });

  it("detecta el efecto en cadena de una desviación", () => {
    const b = buildBrief({ ...base, months: [7, 8, 9], results: seed.results });
    for (const d of b.dependencies) {
      expect(d.row.traffic).toBe("minimum");
      expect(d.affects.length).toBeGreaterThan(0);
    }
    expect(b.totals.measured + b.totals.missing).toBe(b.laes.reduce((s, l) => s + l.rows.length, 0));
  });
});
