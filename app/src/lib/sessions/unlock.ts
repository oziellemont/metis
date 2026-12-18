/**
 * Cuándo se puede abrir una sesión (preparar, presentar, capturar). Evita trabajar sesiones que
 * faltan semanas y que salgan como pendientes cuando todavía no importan.
 *
 *   WTW · solo la siguiente (la más próxima que aún no se cierra).
 *   WTM · 2 semanas antes.
 *   Strategic Review (qsr) · 2 semanas antes.
 *   Strategy Review (asp) · 1 mes antes.
 *   RV · siempre (la agenda y los recordatorios son automáticos).
 *
 * Lo cerrado siempre se puede consultar; lo que ya pasó o espera aprobación siempre se puede abrir
 * para terminarlo.
 */
import type { Session } from "../domain/types";
import { startOfDay } from "./logic";

const DAY = 86_400_000;

export interface Lock {
  locked: boolean;
  /** Día en que se desbloquea (para WTW: cuando se cierre la anterior, sin fecha fija). */
  opensAt: Date | null;
  /** Explicación para mostrar. */
  reason: string;
  /** Versión compacta (tablas). */
  short: string;
}

const OPEN: Lock = { locked: false, opensAt: null, reason: "", short: "" };

/** Día en que se abre una sesión de tipo con anticipación fija; null si no aplica. */
export function opensOn(x: Pick<Session, "kind" | "scheduledAt">): Date | null {
  const d = startOfDay(new Date(x.scheduledAt));
  if (x.kind === "wtm" || x.kind === "qsr") return new Date(d.getTime() - 14 * DAY);
  if (x.kind === "asp") return new Date(d.getFullYear(), d.getMonth() - 1, d.getDate());
  return null;
}

/** La WTW que toca: la más próxima del mismo líder que no está cerrada y cuya fecha no ha pasado. */
export function currentWtw(sessions: Session[], leaderId: string, now: Date): Session | null {
  const today = startOfDay(now).toISOString();
  return sessions
    .filter((s) => s.kind === "wtw" && s.leaderId === leaderId && s.status !== "closed" && s.scheduledAt >= today)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0] ?? null;
}

export function sessionLock(x: Session, sessions: Session[], now: Date): Lock {
  if (x.status === "closed" || x.status === "review" || x.kind === "rv") return OPEN;
  const today = startOfDay(now);
  if (x.scheduledAt < today.toISOString()) return OPEN; // ya pasó: hay que presentarla o cerrarla
  if (x.kind === "wtw") {
    const cur = currentWtw(sessions, x.leaderId, now);
    if (!cur || cur.id === x.id) return OPEN;
    return { locked: true, opensAt: null, reason: "Se abre cuando cierres la WTW anterior", short: "Tras la anterior" };
  }
  const at = opensOn(x);
  if (!at || at.getTime() <= today.getTime()) return OPEN;
  return { locked: true, opensAt: at, reason: `Se abre el ${shortDate(at)}`, short: `Abre ${shortDate(at)}` };
}

export const isLocked = (x: Session, sessions: Session[], now: Date) => sessionLock(x, sessions, now).locked;

/** ¿Necesita que el líder haga algo ya? (abierta, por aprobar o vencida, y desbloqueada). */
export function needsAttention(x: Session, sessions: Session[], now: Date): boolean {
  const today = startOfDay(now).toISOString();
  const pending = x.status === "live" || x.status === "review" || (x.status === "scheduled" && x.scheduledAt < today);
  return pending && !isLocked(x, sessions, now);
}

const DOW = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MON = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export function shortDate(d: Date): string {
  return `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`;
}
