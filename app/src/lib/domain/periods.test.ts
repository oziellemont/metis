import { describe, expect, it } from "vitest";
import { canManagePeriods, changeFor, closedMonths, historyFor, periodLog, periodStatus, reopenReasonError } from "./periods";
import type { PeriodEvent, Result, ResultChange } from "./types";

const ev = (id: string, month: number, action: PeriodEvent["action"], at: string, reason?: string): PeriodEvent => ({ id, year: 2026, month, action, createdAt: at, reason });

describe("cierre de periodo", () => {
  it("sin eventos el mes está abierto", () => {
    expect(periodStatus([], 2026, 9).closed).toBe(false);
  });
  it("el estado lo decide el último evento", () => {
    const e = [ev("a", 8, "close", "2026-09-05T10:00:00Z"), ev("b", 8, "reopen", "2026-09-10T10:00:00Z", "Corrección de finanzas"), ev("c", 8, "close", "2026-09-12T10:00:00Z")];
    expect(periodStatus(e, 2026, 8).closed).toBe(true);
    expect(periodStatus(e.slice(0, 2), 2026, 8).closed).toBe(false);
    // el orden del arreglo no importa
    expect(periodStatus([e[2], e[0], e[1]], 2026, 8).last?.id).toBe("c");
  });
  it("no mezcla meses ni años", () => {
    const e = [ev("a", 8, "close", "2026-09-05T10:00:00Z"), { ...ev("x", 9, "close", "2026-10-05T10:00:00Z"), year: 2025 }];
    expect(periodStatus(e, 2026, 9).closed).toBe(false);
    expect(closedMonths(e, 2026)).toEqual([8]);
  });
  it("la bitácora va del más reciente al más antiguo", () => {
    const e = [ev("a", 8, "close", "2026-09-05T10:00:00Z"), ev("b", 8, "reopen", "2026-09-10T10:00:00Z", "Ajuste")];
    expect(periodLog(e, 2026, 8).map((x) => x.id)).toEqual(["b", "a"]);
  });
  it("reabrir exige motivo y sólo el admin cierra o reabre", () => {
    expect(reopenReasonError("")).toMatch(/motivo/);
    expect(reopenReasonError("   ok  ")).toMatch(/motivo/);
    expect(reopenReasonError("Corrección de la auditoría")).toBeNull();
    expect(canManagePeriods("admin")).toBe(true);
    expect(canManagePeriods("manager")).toBe(false);
    expect(canManagePeriods("collaborator")).toBe(false);
  });
});

describe("historial de la carga", () => {
  const next = (value: number | null, log?: string): Result => ({ id: "r", elementScopeId: "es1", year: 2026, month: 9, value, log });
  it("primera captura: de vacío al valor (nunca cero)", () => {
    const c = changeFor(undefined, next(96.1), "u1", "h1", "2026-10-01T00:00:00Z")!;
    expect(c.oldValue).toBeNull();
    expect(c.newValue).toBe(96.1);
    expect(c.source).toBe("manual");
  });
  it("sin cambios no registra nada; cambiar sólo la bitácora sí", () => {
    expect(changeFor({ value: 5, log: "a" }, next(5, "a"), "u1", "h")).toBeNull();
    expect(changeFor({ value: 5, log: undefined }, next(5, ""), "u1", "h")).toBeNull();
    const c = changeFor({ value: 5, log: "a" }, next(5, "b"), "u1", "h")!;
    expect(c.oldLog).toBe("a");
    expect(c.newLog).toBe("b");
  });
  it("corrección: guarda valor anterior y nuevo", () => {
    const c = changeFor({ value: 95.7, log: undefined }, next(96.1), "u1", "h")!;
    expect([c.oldValue, c.newValue]).toEqual([95.7, 96.1]);
  });
  it("historyFor filtra por dato y mes, más reciente primero", () => {
    const h: ResultChange[] = [
      { id: "1", elementScopeId: "es1", year: 2026, month: 9, oldValue: null, newValue: 1, source: "manual", changedAt: "2026-10-01T00:00:00Z" },
      { id: "2", elementScopeId: "es1", year: 2026, month: 9, oldValue: 1, newValue: 2, source: "manual", changedAt: "2026-10-02T00:00:00Z" },
      { id: "3", elementScopeId: "es2", year: 2026, month: 9, oldValue: null, newValue: 3, source: "manual", changedAt: "2026-10-03T00:00:00Z" },
      { id: "4", elementScopeId: "es1", year: 2026, month: 8, oldValue: null, newValue: 4, source: "manual", changedAt: "2026-10-04T00:00:00Z" },
    ];
    expect(historyFor(h, "es1", 2026, 9).map((x) => x.id)).toEqual(["2", "1"]);
  });
});
