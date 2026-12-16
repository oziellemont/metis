/**
 * Biblioteca de métricas · Etapa 1: cierre de periodo e historial de la carga manual.
 * Lógica pura (sin React) para probarla con Vitest. En Supabase las mismas reglas las
 * hace cumplir la base (migración 0026); aquí se usan para la demo y para avisar antes de guardar.
 */
import type { PeriodEvent, Result, ResultChange } from "./types";

/** Mínimo de caracteres del motivo para reabrir un mes (igual que la restricción de la base). */
export const REOPEN_REASON_MIN = 5;

export interface PeriodStatus {
  closed: boolean;
  /** Último evento del mes (cierre o reapertura), si lo hay. */
  last?: PeriodEvent;
}

const newer = (a: PeriodEvent, b: PeriodEvent) => (a.createdAt === b.createdAt ? (a.id > b.id ? a : b) : a.createdAt > b.createdAt ? a : b);

/** Estado de un mes: lo decide su último evento. Sin eventos, el mes está abierto. */
export function periodStatus(events: PeriodEvent[], year: number, month: number): PeriodStatus {
  let last: PeriodEvent | undefined;
  for (const e of events) if (e.year === year && e.month === month) last = last ? newer(last, e) : e;
  return { closed: last?.action === "close", last };
}

/** Eventos de un mes, del más reciente al más antiguo. */
export function periodLog(events: PeriodEvent[], year: number, month: number): PeriodEvent[] {
  return events.filter((e) => e.year === year && e.month === month).sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
}

/** Motivo válido para reabrir: devuelve el texto del error o null si está bien. */
export function reopenReasonError(reason: string | undefined | null): string | null {
  const r = (reason ?? "").trim();
  if (r.length < REOPEN_REASON_MIN) return `Escribe el motivo de la reapertura (al menos ${REOPEN_REASON_MIN} caracteres).`;
  return null;
}

/** ¿Se puede cerrar o reabrir? Sólo el administrador de la empresa. */
export function canManagePeriods(role: string | undefined): boolean {
  return role === "admin";
}

/**
 * Cambio a registrar al guardar un dato (espejo del trigger de la base).
 * Devuelve null si ni el valor ni la bitácora cambiaron. Un faltante sigue siendo null, nunca cero.
 */
export function changeFor(prev: Pick<Result, "value" | "log"> | undefined, next: Result, by: string, id: string, at = new Date().toISOString()): ResultChange | null {
  const oldValue = prev?.value ?? null;
  const oldLog = prev?.log ?? undefined;
  if (prev && oldValue === next.value && (oldLog ?? "") === (next.log ?? "")) return null;
  return {
    id, elementScopeId: next.elementScopeId, year: next.year, month: next.month,
    oldValue, newValue: next.value, oldLog, newLog: next.log, source: "manual", changedBy: by, changedAt: at,
  };
}

/** Cambios de un dato en un mes, del más reciente al más antiguo. */
export function historyFor(history: ResultChange[], esId: string, year: number, month: number): ResultChange[] {
  return history.filter((h) => h.elementScopeId === esId && h.year === year && h.month === month)
    .sort((a, b) => (a.changedAt < b.changedAt ? 1 : a.changedAt > b.changedAt ? -1 : 0));
}

/** Meses cerrados de un año (1..12), para mostrar el calendario de cierres. */
export function closedMonths(events: PeriodEvent[], year: number): number[] {
  return Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => periodStatus(events, year, m).closed);
}
