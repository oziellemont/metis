/**
 * Subcompromisos (pasos) · lógica pura, sin React.
 *
 *  - Cada compromiso puede tener hasta STEP_MAX pasos.
 *  - Su barra de avance = pasos cumplidos / pasos totales.
 *  - Sin pasos, la barra va de 0 a 100 cuando el compromiso completo se cumple.
 *  - Un compromiso «Cumplido» siempre cuenta como 100 aunque tenga pasos pendientes.
 *  - Los pasos NUNCA cambian el estado del compromiso: cuando todos están hechos,
 *    la pantalla sugiere marcarlo como cumplido (cumplimiento y recordatorios no cambian).
 */
import type { Commitment, CommitmentStep } from "../domain/types";

export const STEP_MAX = 12;
export const STEP_TITLE_MAX = 200;

export interface Progress { pct: number; done: number; total: number; fromSteps: boolean }

/** Pasos de un compromiso, en su orden. */
export function stepsOf(steps: CommitmentStep[], commitmentId: string): CommitmentStep[] {
  return steps
    .filter((x) => x.commitmentId === commitmentId)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));
}

/** Agrupa pasos por compromiso (ordenados). */
export function groupSteps(steps: CommitmentStep[]): Map<string, CommitmentStep[]> {
  const m = new Map<string, CommitmentStep[]>();
  for (const x of steps) {
    const a = m.get(x.commitmentId);
    if (a) a.push(x); else m.set(x.commitmentId, [x]);
  }
  for (const a of m.values()) a.sort((p, q) => p.sortOrder - q.sortOrder || p.createdAt.localeCompare(q.createdAt));
  return m;
}

export function progressOf(c: Pick<Commitment, "status">, steps: CommitmentStep[]): Progress {
  const total = steps.length;
  const done = steps.filter((x) => x.done).length;
  if (c.status === "done") return { pct: 100, done, total, fromSteps: total > 0 };
  if (!total) return { pct: 0, done: 0, total: 0, fromSteps: false };
  return { pct: Math.round((done / total) * 100), done, total, fromSteps: true };
}

/** Avance global: cada compromiso pesa igual; los cancelados no cuentan. */
export function overallProgress(list: Commitment[], byId: Map<string, CommitmentStep[]>): { pct: number; count: number } {
  const live = list.filter((c) => c.status !== "cancelled");
  if (!live.length) return { pct: 0, count: 0 };
  const sum = live.reduce((acc, c) => acc + progressOf(c, byId.get(c.id) ?? []).pct, 0);
  return { pct: Math.round(sum / live.length), count: live.length };
}

/** Siguiente posición al final de la lista. */
export function nextOrder(steps: CommitmentStep[]): number {
  return steps.reduce((m, x) => Math.max(m, x.sortOrder), -1) + 1;
}

/** Título limpio (espacios colapsados, máximo STEP_TITLE_MAX). Vacío = no válido. */
export function cleanStepTitle(t: string): string {
  return t.replace(/\s+/g, " ").trim().slice(0, STEP_TITLE_MAX);
}

export function toggleStep(x: CommitmentStep, now = new Date()): CommitmentStep {
  return x.done ? { ...x, done: false, doneAt: null } : { ...x, done: true, doneAt: now.toISOString() };
}

/** Todos los pasos hechos y el compromiso sigue abierto: sugerir cerrarlo. */
export function readyToClose(c: Pick<Commitment, "status">, steps: CommitmentStep[]): boolean {
  return c.status === "open" && steps.length > 0 && steps.every((x) => x.done);
}

export type ProgressTone = "done" | "moving" | "idle";
export function progressTone(p: Progress): ProgressTone {
  if (p.pct >= 100) return "done";
  return p.pct > 0 ? "moving" : "idle";
}
