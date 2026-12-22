/**
 * Tablero de compromisos · lógica pura (sin React) para poder probarla.
 *
 *  - Estado visible: Abierto, En curso, Bloqueado, Cumplido, No cumplido, Cancelado.
 *    «En curso» y «Bloqueado» son avance de un compromiso ABIERTO (status sigue «open»), así
 *    cumplimiento, recordatorios, presentaciones y revisiones no cambian.
 *  - «Vencido» nunca se guarda: se calcula con la fecha (abierto y con fecha pasada).
 *  - Grupos automáticos y excluyentes: Vencidos, Esta semana, Próximas semanas, Cerrados.
 *  - Un mismo registro aparece una sola vez por vista aunque cumpla varios filtros.
 */
import type { Commitment, CommitmentEvent, ElementScope, Session, User } from "../domain/types";
import { commitmentState, compliance, isoDate, mondayOf, parseDate, startOfDay, withStatus, type Compliance } from "./logic";

const DAY = 86_400_000;

// ------------------------------------------------------------------ estado ---
export type BoardStatus = "open" | "in_progress" | "blocked" | "done" | "missed" | "cancelled";
export const BOARD_STATUSES: BoardStatus[] = ["open", "in_progress", "blocked", "done", "missed", "cancelled"];
/** Estados que existen sin la migración 0027. */
export const BASE_STATUSES: BoardStatus[] = ["open", "done", "missed", "cancelled"];

export function boardStatus(c: Pick<Commitment, "status" | "progress">): BoardStatus {
  if (c.status !== "open") return c.status;
  return c.progress ?? "open";
}
export const isClosed = (c: Pick<Commitment, "status">) => c.status !== "open";

/** Aplica un estado del tablero al compromiso (cierra con fecha, o cambia el avance si sigue abierto). */
export function applyBoardStatus(c: Commitment, st: BoardStatus, now = new Date()): Commitment {
  if (st === "open" || st === "in_progress" || st === "blocked") {
    const reopened = c.status === "open" ? c : withStatus(c, "open", now);
    if (st === "open") return reopened.progress ? { ...reopened, progress: null } : reopened;
    return { ...reopened, progress: st };
  }
  return withStatus(c, st, now);
}

// ------------------------------------------------------------------ grupos ---
export type BoardGroup = "late" | "week" | "next" | "closed";
export const BOARD_GROUPS: BoardGroup[] = ["late", "week", "next", "closed"];

/** Vencidos · Esta semana (hasta el domingo) · Próximas semanas (y sin fecha) · Cerrados. */
export function groupOf(c: Pick<Commitment, "status" | "dueDate">, today: Date): BoardGroup {
  const st = commitmentState(c, today);
  if (st === "late") return "late";
  if (st !== "open") return "closed";
  if (!c.dueDate) return "next";
  const sunday = mondayOf(today).getTime() + 6 * DAY;
  return parseDate(c.dueDate).getTime() <= sunday ? "week" : "next";
}

/** Fecha sugerida al crear desde un grupo: viernes de esta semana (o hoy si ya pasó) / viernes de la siguiente. */
export function dueForGroup(group: BoardGroup, today: Date): string | null {
  const mon = mondayOf(today).getTime();
  if (group === "week") {
    const fri = mon + 4 * DAY;
    return isoDate(new Date(Math.max(fri, startOfDay(today).getTime())));
  }
  if (group === "next") return isoDate(new Date(mon + 11 * DAY));
  return null;
}

// ----------------------------------------------------------------- vistas ---
export type BoardType = "all" | "commitments" | "asked" | "received";

/**
 * Qué registros ve un grupo de personas (yo, mi equipo o una persona del equipo):
 * compromisos de los que son responsables, apoyos que les pidieron y apoyos que pidieron.
 * Solo aprobados (los borradores viven en su sesión hasta que el líder la aprueba).
 */
export function inView(c: Commitment, people: Set<string>, type: BoardType, viaSteps?: Set<string>): boolean {
  if (!c.approved) return false;
  // también los compromisos con algún subcompromiso a cargo de estas personas (0040)
  const mine = people.has(c.ownerId) || !!viaSteps?.has(c.id);
  const asked = c.kind === "support" && !!c.requestedBy && people.has(c.requestedBy);
  switch (type) {
    case "commitments": return c.kind === "commitment" && mine;
    case "received": return c.kind === "support" && mine;
    case "asked": return asked;
    default: return mine || asked;
  }
}

export type BoardSort = "due" | "owner" | "status" | "recent" | "title";
export interface BoardFilter {
  people: Set<string>;
  type: BoardType;
  /** Compromisos con subcompromisos a cargo de estas personas (aparecen aunque no sean responsables). */
  viaSteps?: Set<string>;
  query?: string;
  status?: BoardStatus | "all";
  sort?: BoardSort;
}

const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Lista única (sin duplicados) con búsqueda, estado y orden. */
export function filterBoard(commitments: Commitment[], f: BoardFilter, nameOf: (id: string | null | undefined) => string): Commitment[] {
  const q = norm((f.query ?? "").trim());
  const seen = new Set<string>();
  const out = commitments.filter((c) => {
    if (seen.has(c.id)) return false;
    if (!inView(c, f.people, f.type, f.viaSteps)) return false;
    if (f.status && f.status !== "all" && boardStatus(c) !== f.status) return false;
    if (q && !norm(`${c.title} ${c.note ?? ""} ${nameOf(c.ownerId)} ${c.requestedBy ? nameOf(c.requestedBy) : ""}`).includes(q)) return false;
    seen.add(c.id);
    return true;
  });
  return out.sort(sorter(f.sort ?? "due", nameOf));
}

const STATUS_ORDER: Record<BoardStatus, number> = { blocked: 0, in_progress: 1, open: 2, done: 3, missed: 4, cancelled: 5 };
function sorter(sort: BoardSort, nameOf: (id: string) => string) {
  const due = (a: Commitment, b: Commitment) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || a.createdAt.localeCompare(b.createdAt);
  return (a: Commitment, b: Commitment): number => {
    switch (sort) {
      case "owner": return nameOf(a.ownerId).localeCompare(nameOf(b.ownerId), "es") || due(a, b);
      case "status": return STATUS_ORDER[boardStatus(a)] - STATUS_ORDER[boardStatus(b)] || due(a, b);
      case "recent": return b.createdAt.localeCompare(a.createdAt);
      case "title": return a.title.localeCompare(b.title, "es");
      default: return due(a, b);
    }
  };
}

/** Reparte una lista en los cuatro grupos (cada registro en exactamente uno). Cerrados: lo más reciente primero. */
export function groupBoard(list: Commitment[], today: Date): Record<BoardGroup, Commitment[]> {
  const g: Record<BoardGroup, Commitment[]> = { late: [], week: [], next: [], closed: [] };
  list.forEach((c) => g[groupOf(c, today)].push(c));
  g.closed.sort((a, b) => (b.doneAt ?? b.createdAt).localeCompare(a.doneAt ?? a.createdAt));
  return g;
}

export interface BoardCounts { open: number; late: number; closed: number; supports: number }
export function boardCounts(list: Commitment[], today: Date): BoardCounts {
  let open = 0, late = 0, closed = 0, supports = 0;
  for (const c of list) {
    if (isClosed(c)) { closed++; continue; }
    open++;
    if (c.kind === "support") supports++;
    if (commitmentState(c, today) === "late") late++;
  }
  return { open, late, closed, supports };
}

// ------------------------------------------------------- cumplimiento ---
export interface WeekCompliance extends Compliance { from: string; to: string }

/** Cumplimiento semana por semana (lunes a domingo), de la más antigua a la actual. */
export function complianceHistory(commitments: Commitment[], ownerIds: string[], today: Date, weeks = 8): WeekCompliance[] {
  const mon = mondayOf(today).getTime();
  return Array.from({ length: weeks }, (_, i) => {
    const from = new Date(mon - (weeks - 1 - i) * 7 * DAY);
    const to = new Date(Math.min(from.getTime() + 6 * DAY, startOfDay(today).getTime()));
    return { ...compliance(commitments, { from, to, today, ownerIds }), from: isoDate(from), to: isoDate(to) };
  });
}

// ------------------------------------------------------------- permisos ---
/**
 * ¿Puede `me` guardar este compromiso tal como queda? Espejo de la política commitments_people_write:
 * responsable, quien lo creó, quien lo pidió, líder de la sesión, jefe directo del responsable o admin.
 */
export function canWrite(
  c: Pick<Commitment, "ownerId" | "createdBy" | "requestedBy" | "sessionId"> & { projectId?: string | null },
  me: Pick<User, "id" | "role">, users: Pick<User, "id" | "managerId">[], sessions: Pick<Session, "id" | "leaderId">[],
  elementScopes: Pick<ElementScope, "elementId" | "ownerUserId">[] = [],
): boolean {
  if (!me.id) return false;
  if (me.role === "admin") return true;
  if (c.ownerId === me.id || c.createdBy === me.id || c.requestedBy === me.id) return true;
  if (users.find((u) => u.id === c.ownerId)?.managerId === me.id) return true;
  // tarea de proyecto: el dueño del proyecto también la administra (igual que la RLS de la 0042)
  if (c.projectId && elementScopes.some((es) => es.elementId === c.projectId && es.ownerUserId === me.id)) return true;
  return !!c.sessionId && sessions.find((s) => s.id === c.sessionId)?.leaderId === me.id;
}

// ------------------------------------------------------------ historial ---
const AUDITED: (keyof Commitment)[] = ["title", "status", "progress", "ownerId", "requestedBy", "dueDate", "elementScopeId", "sessionId", "note", "approved"];

/** Los mismos cambios que registra el trigger commitments_audit (para el modo demo y el reflejo inmediato). */
export function diffEvents(prev: Commitment, next: Commitment, actorId: string | null, at: string, newId: () => string): CommitmentEvent[] {
  const out: CommitmentEvent[] = [];
  const s = (v: unknown) => (v === undefined || v === null || v === "" ? null : String(v));
  for (const f of AUDITED) {
    const a = s(prev[f]), b = s(next[f]);
    if (a === b) continue;
    if (f === "progress" && next.status !== "open") continue;
    if (f === "approved" && !(b === "true" && a !== "true")) continue;
    out.push({ id: newId(), commitmentId: next.id, actorId, kind: "change", field: f, oldValue: f === "note" ? null : a, newValue: f === "note" ? null : b, createdAt: at });
  }
  return out;
}

/** ¿Es una liga válida para adjuntar? (solo http/https) */
export function validLink(url: string): boolean {
  return /^https?:\/\/[^\s]+\.[^\s]+/i.test(url.trim());
}

// ------------------------------------------------------------ calendario ---
/** Semanas (lunes a domingo) que cubren el mes; cada día como YYYY-MM-DD. */
export function monthGrid(year: number, month0: number): string[][] {
  const last = new Date(year, month0 + 1, 0).getTime();
  const weeks: string[][] = [];
  let d = mondayOf(new Date(year, month0, 1));
  while (d.getTime() <= last) {
    const w: string[] = [];
    for (let i = 0; i < 7; i++) { w.push(isoDate(d)); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); }
    weeks.push(w);
  }
  return weeks;
}
