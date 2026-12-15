/**
 * Estado del dato de un elemento-alcance en un mes (lógica pura).
 *
 * Distingue cuatro situaciones que antes se veían igual («—» o «Sin dato»):
 *  - loaded  · cargado: hay valor del mes.
 *  - pending · pendiente: le toca cargarse este mes y todavía no se carga.
 *  - stale   · desactualizado: le toca, no se cargó y tampoco el periodo anterior (el último dato es viejo).
 *  - na      · no aplica: su periodicidad no pide dato este mes (p. ej. trimestral en agosto).
 *  - empty   · sin resultado: un mes ya cerrado que se quedó sin dato.
 *
 * Regla: un dato faltante nunca se trata como cero.
 */
import type { Period, ReminderSettings, Result, ScorecardItem } from "./types";

export type DataState = "loaded" | "pending" | "stale" | "na" | "empty";

export const DATA_STATE_UI: Record<DataState, { label: string; tone: string; help: string }> = {
  loaded: { label: "Cargado", tone: "bg-mint-soft text-sob", help: "El dato del mes ya está cargado." },
  pending: { label: "Pendiente", tone: "bg-coral-soft text-coral", help: "Le toca cargarse este mes." },
  stale: { label: "Desactualizado", tone: "bg-amber-soft text-amber", help: "No se ha cargado en más de un periodo." },
  na: { label: "No aplica", tone: "bg-slate-100 text-slate-500", help: "Por su periodicidad, este mes no lleva dato." },
  empty: { label: "Sin resultado", tone: "bg-slate-100 text-slate-500", help: "El mes cerró sin dato." },
};

/** Meses (1-12) en que una periodicidad pide dato. */
export function isDueMonth(period: Period | undefined, month: number): boolean {
  switch (period) {
    case "bimonthly": return month % 2 === 0;
    case "quarterly": return month % 3 === 0;
    case "annual": return month === 12;
    default: return true;
  }
}

/** Mes anterior en que la periodicidad pedía dato (o null si no hay en el año). */
export function previousDueMonth(period: Period | undefined, month: number): number | null {
  for (let m = month - 1; m >= 1; m--) if (isDueMonth(period, m)) return m;
  return null;
}

const hasValue = (results: Result[], esId: string, year: number, month: number) =>
  results.some((r) => r.elementScopeId === esId && r.year === year && r.month === month && typeof r.value === "number" && !Number.isNaN(r.value));

/** Periodicidad de un elemento-alcance: la del scorecard del Owner (si no, la primera; si no, mensual). */
export function periodOfEs(items: ScorecardItem[], esId: string): Period {
  const mine = items.filter((i) => i.elementScopeId === esId);
  return (mine.find((i) => i.responsibility === "owner") ?? mine[0])?.period ?? "monthly";
}

/**
 * @param month   mes que se está viendo
 * @param current mes en curso del ejercicio (el que se está cargando). Los meses anteriores ya cerraron.
 */
export function dataState(results: Result[], esId: string, year: number, month: number, period: Period | undefined, current = month): DataState {
  if (hasValue(results, esId, year, month)) return "loaded";
  if (!isDueMonth(period, month)) return "na";
  if (month < current) return "empty";
  const prev = previousDueMonth(period, month);
  if (prev !== null && !hasValue(results, esId, year, prev)) {
    const anyBefore = results.some((r) => r.elementScopeId === esId && r.year === year && r.month < month && typeof r.value === "number");
    if (anyBefore) return "stale";
  }
  return "pending";
}

/** Elementos que de verdad hay que cargar este mes (pendientes o desactualizados). «No aplica» no cuenta. */
export function toLoad(results: Result[], items: ScorecardItem[], esIds: string[], year: number, month: number): string[] {
  return esIds.filter((id) => { const st = dataState(results, id, year, month, periodOfEs(items, id)); return st === "pending" || st === "stale"; });
}

/**
 * Fecha límite de carga del mes: el día de cierre configurado en los recordatorios.
 * Los días antes del 15 se entienden como del mes siguiente (p. ej. [25, 1, 3] → cierre el 3 del mes siguiente).
 */
export function loadDeadline(reminders: ReminderSettings | undefined, year: number, month: number): Date {
  const days = reminders?.days?.length ? reminders.days : [3];
  const early = days.filter((d) => d < 15);
  const day = early.length ? Math.max(...early) : Math.max(...days);
  const nextMonth = early.length > 0;
  return new Date(year, month - 1 + (nextMonth ? 1 : 0), day, 23, 59);
}

/** Días naturales que faltan para una fecha (negativo si ya pasó). */
export function daysUntil(deadline: Date, now: Date): number {
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const b = new Date(deadline.getFullYear(), deadline.getMonth(), deadline.getDate()).getTime();
  return Math.round((b - a) / 86_400_000);
}

/** «1 elemento» / «3 elementos». */
export function plural(n: number, one: string, many?: string): string {
  return `${n} ${n === 1 ? one : many ?? `${one}s`}`;
}
