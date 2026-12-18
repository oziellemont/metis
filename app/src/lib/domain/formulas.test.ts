import { describe, expect, it } from "vitest";
import { calcValue, calculatedEsIds, computeValue, describeFormula, formulaError, recalcResults, wouldCycle } from "./formulas";
import type { ElementScope, MetricFormula, PeriodEvent, Result } from "./types";

const es = (id: string, elementId: string, scopeId = "nac"): ElementScope => ({ id, elementId, scopeId, ownerUserId: "u" });
const res = (esId: string, month: number, value: number | null): Result => ({ id: `${esId}-${month}`, elementScopeId: esId, year: 2026, month, value });
const pct: MetricFormula = { id: "f1", elementId: "margen", op: "pct", inputs: [{ elementId: "ebitda" }, { elementId: "venta" }] };
const scopes = [es("es-e", "ebitda"), es("es-v", "venta"), es("es-m", "margen")];
const closed = (month: number): PeriodEvent => ({ id: `pc${month}`, year: 2026, month, action: "close", createdAt: "2026-01-01T00:00:00Z" });

describe("computeValue", () => {
  it("opera las cinco formas", () => {
    expect(computeValue("sum", [1, 2, 3])).toBe(6);
    expect(computeValue("avg", [2, 4])).toBe(3);
    expect(computeValue("diff", [10, 3, 2])).toBe(5);
    expect(computeValue("ratio", [1, 4])).toBe(0.25);
    expect(computeValue("pct", [30, 200])).toBe(15);
  });
  it("una entrada faltante da null, nunca cero", () => {
    expect(computeValue("sum", [1, null])).toBeNull();
    expect(computeValue("avg", [undefined, 2])).toBeNull();
    expect(computeValue("sum", [])).toBeNull();
  });
  it("dividir entre cero da null, y un cero real sí cuenta", () => {
    expect(computeValue("ratio", [5, 0])).toBeNull();
    expect(computeValue("pct", [5, 0])).toBeNull();
    expect(computeValue("pct", [0, 5])).toBe(0);
    expect(computeValue("diff", [5, 5])).toBe(0);
  });
});

describe("formulaError y ciclos", () => {
  it("pide dos entradas, y exactamente dos para razón y porcentaje", () => {
    expect(formulaError("sum", [{ elementId: "a" }])).toMatch(/al menos dos/);
    expect(formulaError("ratio", [{ elementId: "a" }, { elementId: "b" }, { elementId: "c" }])).toMatch(/exactamente dos/);
    expect(formulaError("sum", [{ elementId: "a" }, { elementId: "b" }, { elementId: "c" }])).toBeNull();
    expect(formulaError("sum", [{ elementId: "a" }, { elementId: "x" }], "x")).toMatch(/sí mismo/);
  });
  it("detecta círculos directos e indirectos", () => {
    const fs: MetricFormula[] = [pct, { id: "f2", elementId: "x", op: "sum", inputs: [{ elementId: "margen" }, { elementId: "y" }] }];
    expect(wouldCycle(fs, "ebitda", "margen")).toBe(true);
    expect(wouldCycle(fs, "ebitda", "x")).toBe(true);
    expect(wouldCycle(fs, "ebitda", "venta")).toBe(false);
    expect(wouldCycle(fs, "a", "a")).toBe(true);
  });
});

describe("describeFormula y calculatedEsIds", () => {
  const names: Record<string, string> = { ebitda: "EBITDA", venta: "Venta neta", a: "A", b: "B", c: "C" };
  const n = (id: string) => names[id] ?? id;
  it("escribe la fórmula", () => {
    expect(describeFormula(pct, n)).toBe("EBITDA ÷ Venta neta × 100");
    expect(describeFormula({ op: "diff", inputs: [{ elementId: "a" }, { elementId: "b" }, { elementId: "c" }] }, n)).toBe("A − B − C");
    expect(describeFormula({ op: "avg", inputs: [{ elementId: "a" }, { elementId: "b" }] }, n)).toBe("Promedio de A, B");
  });
  it("marca los elemento-alcance calculados", () => {
    expect([...calculatedEsIds([pct], scopes)]).toEqual(["es-m"]);
  });
});

describe("recalcResults", () => {
  const base = { formulas: [pct], elementScopes: scopes, periodEvents: [] as PeriodEvent[] };
  it("calcula, y deja pendiente lo que no tiene todas las entradas", () => {
    const r = recalcResults({ ...base, results: [res("es-e", 1, 30), res("es-v", 1, 200), res("es-v", 2, 100)] }, "t");
    expect(r.results.find((x) => x.elementScopeId === "es-m" && x.month === 1)?.value).toBe(15);
    expect(r.results.some((x) => x.elementScopeId === "es-m" && x.month === 2)).toBe(false);
    expect(r.resultHistory).toHaveLength(1);
    expect(r.resultHistory[0]).toMatchObject({ source: "calc", oldValue: null, newValue: 15 });
  });
  it("se recalcula al cambiar una entrada y al borrarla", () => {
    let d = recalcResults({ ...base, results: [res("es-e", 1, 30), res("es-v", 1, 200)] }, "t");
    d = recalcResults({ ...base, results: d.results.map((x) => (x.elementScopeId === "es-v" ? { ...x, value: 300 } : x)) }, "t");
    expect(d.results.find((x) => x.elementScopeId === "es-m")?.value).toBe(10);
    d = recalcResults({ ...base, results: d.results.filter((x) => x.elementScopeId !== "es-e") }, "t");
    expect(d.results.some((x) => x.elementScopeId === "es-m")).toBe(false);
  });
  it("no repite cambios si nada cambió", () => {
    const a = recalcResults({ ...base, results: [res("es-e", 1, 30), res("es-v", 1, 200)] }, "t");
    const b = recalcResults({ ...base, results: a.results }, "t");
    expect(b.changed).toBe(false);
    expect(b.resultHistory).toHaveLength(0);
  });
  it("no recalcula un mes cerrado", () => {
    const r = recalcResults({ ...base, periodEvents: [closed(1)], results: [res("es-e", 1, 30), res("es-v", 1, 200)] }, "t");
    expect(r.results.some((x) => x.elementScopeId === "es-m")).toBe(false);
  });
  it("encadena calculados sobre calculados", () => {
    const f2: MetricFormula = { id: "f2", elementId: "doble", op: "sum", inputs: [{ elementId: "margen" }, { elementId: "margen" }] };
    const r = recalcResults({ formulas: [f2, pct], elementScopes: [...scopes, es("es-d", "doble")], periodEvents: [], results: [res("es-e", 1, 30), res("es-v", 1, 200)] }, "t");
    expect(r.results.find((x) => x.elementScopeId === "es-d")?.value).toBe(30);
  });
  it("usa un alcance fijo cuando la entrada lo indica", () => {
    const f: MetricFormula = { id: "f", elementId: "total", op: "sum", inputs: [{ elementId: "venta", scopeId: "norte" }, { elementId: "venta", scopeId: "sur" }] };
    const sc = [es("v-n", "venta", "norte"), es("v-s", "venta", "sur"), es("t", "total", "nac")];
    expect(calcValue(f, sc[2], sc, [res("v-n", 1, 40), res("v-s", 1, 60)], 2026, 1)).toBe(100);
    expect(calcValue(f, sc[2], sc, [res("v-n", 1, 40)], 2026, 1)).toBeNull();
  });
});
