/**
 * Proyectos · lógica pura (sin React) para poder probarla.
 *
 *  - Ficha del proyecto (migración 0042): objetivo SMART, alcance, fechas y mecanismos de gestión.
 *    Los mecanismos son SOLO reuniones: una sesión de la cadencia (WTW, WTM, RV, Strategic Review,
 *    Strategy Review) con el equipo de un líder, o una reunión propia con nombre, frecuencia y participantes.
 *  - Tareas: cada tarea es un compromiso de su responsable con `projectId` (y fecha de inicio y fin).
 *  - Avance: promedio de las tareas (cumplida = 100; con subcompromisos, la proporción hecha; si no, 0).
 *    Las canceladas no cuentan. Es la misma regla que calcula la base (metis.project_progress).
 *  - Quién edita: un administrador o el dueño del proyecto (Owner de cualquiera de sus alcances).
 */
import type { Commitment, CommitmentStep, Element, ElementScope, SessionKind, User } from "./types";
import { progressOf } from "../sessions/steps";

export type MeetingFreq = "weekly" | "biweekly" | "monthly" | "quarterly";
export const FREQ_LABEL: Record<MeetingFreq, string> = { weekly: "Semanal", biweekly: "Cada dos semanas", monthly: "Mensual", quarterly: "Trimestral" };

/** Mecanismo de gestión del proyecto. Solo reuniones (nunca correos u otros canales). */
export type Mechanism =
  | { id: string; kind: SessionKind; leaderId?: string | null; note?: string }
  | { id: string; kind: "meeting"; name: string; freq: MeetingFreq; participantIds: string[]; note?: string };

export const SESSION_MECH: Record<SessionKind, { label: string; text: string }> = {
  wtw: { label: "WTW", text: "Semanal con el equipo" },
  wtm: { label: "WTM", text: "Cierre de mes" },
  rv: { label: "Revisión Vertical", text: "1 a 1 con el jefe" },
  qsr: { label: "Strategic Review", text: "Trimestral" },
  asp: { label: "Strategy Review", text: "Anual" },
};
export const MECH_MAX = 8;

export interface ProjectDetails {
  id: string;
  elementId: string;
  /** Objetivo SMART: específico, medible, alcanzable, relevante y con fecha. */
  objective: string;
  /** Alcance: qué entra y qué no. */
  scope: string;
  startDate?: string | null;
  endDate?: string | null;
  mechanisms: Mechanism[];
  updatedBy?: string | null;
  updatedAt?: string;
}

export const OBJECTIVE_MAX = 1200;
export const SCOPE_MAX = 2000;

const KINDS = new Set(["wtw", "wtm", "rv", "qsr", "asp"]);
const FREQS = new Set(["weekly", "biweekly", "monthly", "quarterly"]);

/** Limpia los mecanismos que vengan de la base o del formulario: solo reuniones válidas, máximo MECH_MAX. */
export function sanitizeMechanisms(raw: unknown): Mechanism[] {
  if (!Array.isArray(raw)) return [];
  const out: Mechanism[] = [];
  for (const m of raw) {
    if (!m || typeof m !== "object") continue;
    const x = m as Record<string, unknown>;
    const id = typeof x.id === "string" && x.id ? x.id : `m-${out.length + 1}`;
    const note = typeof x.note === "string" && x.note.trim() ? x.note.trim().slice(0, 200) : undefined;
    if (typeof x.kind === "string" && KINDS.has(x.kind)) {
      out.push({ id, kind: x.kind as SessionKind, leaderId: typeof x.leaderId === "string" ? x.leaderId : null, ...(note ? { note } : {}) });
    } else if (x.kind === "meeting") {
      const name = typeof x.name === "string" ? x.name.replace(/\s+/g, " ").trim().slice(0, 80) : "";
      if (!name) continue;
      const freq = (typeof x.freq === "string" && FREQS.has(x.freq) ? x.freq : "weekly") as MeetingFreq;
      const participantIds = Array.isArray(x.participantIds) ? [...new Set(x.participantIds.filter((p): p is string => typeof p === "string"))] : [];
      out.push({ id, kind: "meeting", name, freq, participantIds, ...(note ? { note } : {}) });
    }
    if (out.length >= MECH_MAX) break;
  }
  return out;
}

/** Nombre corto de un mecanismo. */
export function mechanismTitle(m: Mechanism): string {
  return m.kind === "meeting" ? m.name : SESSION_MECH[m.kind].label;
}
/** Subtítulo: frecuencia y con quién. */
export function mechanismSub(m: Mechanism, nameOf: (id: string) => string): string {
  if (m.kind === "meeting") {
    const who = m.participantIds.map((id) => nameOf(id).split(" ")[0]).filter(Boolean);
    return [FREQ_LABEL[m.freq], who.length ? who.join(", ") : ""].filter(Boolean).join(" · ");
  }
  const lead = m.leaderId ? nameOf(m.leaderId) : "";
  return [SESSION_MECH[m.kind].text, lead ? `equipo de ${lead.split(" ")[0]}` : ""].filter(Boolean).join(" · ");
}

// ------------------------------------------------------------------ tareas ---
/** Tareas del proyecto (compromisos aprobados ligados a él), por fecha de inicio y luego de fin. */
export function tasksOf(commitments: Commitment[], projectId: string): Commitment[] {
  return commitments
    .filter((c) => c.projectId === projectId && c.approved)
    .sort((a, b) => (a.startDate ?? a.dueDate ?? "9999").localeCompare(b.startDate ?? b.dueDate ?? "9999") || (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || a.createdAt.localeCompare(b.createdAt));
}

export interface ProjectProgress { pct: number | null; done: number; total: number; late: number }

/** Avance del proyecto. Sin tareas vivas: `pct` nulo (el dato se sigue capturando a mano). */
export function projectProgress(tasks: Commitment[], stepsById: Map<string, CommitmentStep[]>, today = new Date()): ProjectProgress {
  const live = tasks.filter((c) => c.status !== "cancelled");
  if (!live.length) return { pct: null, done: 0, total: 0, late: 0 };
  const sum = live.reduce((acc, c) => acc + progressOf(c, stepsById.get(c.id) ?? []).pct, 0);
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const late = live.filter((c) => c.status === "open" && c.dueDate && dayOf(c.dueDate) < t0).length;
  return { pct: Math.round(sum / live.length), done: live.filter((c) => c.status === "done").length, total: live.length, late };
}

/** Avance esperado a hoy según las fechas del proyecto (para comparar contra el real). */
export function expectedProgress(startDate: string | null | undefined, endDate: string | null | undefined, today = new Date()): number | null {
  if (!startDate || !endDate) return null;
  const a = dayOf(startDate), b = dayOf(endDate);
  if (b <= a) return null;
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  return Math.round(Math.min(1, Math.max(0, (t - a) / (b - a))) * 100);
}

/** ¿Va a tiempo? Real contra esperado (tolerancia de 10 puntos). */
export type Pace = "ahead" | "on" | "behind" | "unknown";
export function paceOf(real: number | null, expected: number | null): Pace {
  if (real === null || expected === null) return "unknown";
  if (real >= expected + 5) return "ahead";
  if (real >= expected - 10) return "on";
  return "behind";
}
export const PACE_LABEL: Record<Pace, string> = { ahead: "Adelantado", on: "A tiempo", behind: "Atrasado", unknown: "Sin fechas" };

/** Alcances del proyecto con avance automático (el proyecto tiene tareas vivas). */
export function autoProjectEsIds(commitments: Commitment[], elementScopes: ElementScope[]): Set<string> {
  const live = new Set(commitments.filter((c) => c.projectId && c.approved && c.status !== "cancelled").map((c) => c.projectId!));
  return new Set(elementScopes.filter((es) => live.has(es.elementId)).map((es) => es.id));
}

// ------------------------------------------------------------------ permisos ---
/** Dueño(s) del proyecto: Owners de sus alcances (sin repetir). */
export function projectOwners(elementScopes: ElementScope[], projectId: string): string[] {
  return [...new Set(elementScopes.filter((es) => es.elementId === projectId).map((es) => es.ownerUserId).filter(Boolean))];
}
/** Administrador o dueño del proyecto. */
export function canEditProject(me: Pick<User, "id" | "role">, el: Pick<Element, "id" | "type">, elementScopes: ElementScope[]): boolean {
  if (!me.id || el.type !== "project") return false;
  if (me.role === "admin") return true;
  return projectOwners(elementScopes, el.id).includes(me.id);
}

/**
 * ¿Puede agregar tareas al proyecto? Todos los que participan en él: el dueño, el administrador y quien tenga
 * a su cargo una tarea o un subcompromiso. La ficha y las tareas de otros siguen las reglas de siempre.
 */
export function canAddTask(
  me: Pick<User, "id" | "role">, el: Pick<Element, "id" | "type">, elementScopes: ElementScope[], commitments: Commitment[], steps: CommitmentStep[] = [],
): boolean {
  if (!me.id || el.type !== "project") return false;
  if (canEditProject(me, el, elementScopes)) return true;
  const live = commitments.filter((c) => c.projectId === el.id && c.approved && c.status !== "cancelled");
  if (live.some((c) => c.ownerId === me.id)) return true;
  const ids = new Set(live.map((c) => c.id));
  return steps.some((x) => x.ownerId === me.id && ids.has(x.commitmentId));
}

/** Tarea nueva de proyecto: un compromiso de su responsable, con inicio hoy (sin inicio si ya vencía: queda como hito). */
export function newTask(projectId: string, t: { id: string; title: string; ownerId: string; dueDate: string }, createdBy: string, now = new Date()): Commitment {
  const hoy = iso(now.getTime());
  return {
    id: t.id, kind: "commitment", sessionId: null, ownerId: t.ownerId, requestedBy: null, title: t.title.trim().slice(0, 200), dueDate: t.dueDate,
    startDate: t.dueDate >= hoy ? hoy : null, status: "open", elementScopeId: null, approved: true, createdBy, createdAt: now.toISOString(), projectId,
  };
}

// ------------------------------------------------------------------ Gantt ---
const DAY = 86_400_000;
export function dayOf(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1).getTime();
}
const iso = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export interface GanttBar { id: string; title: string; ownerId: string; start: string; end: string; left: number; width: number; pct: number; status: Commitment["status"]; late: boolean; milestone: boolean }
export interface GanttModel { from: string; to: string; months: { label: string; left: number; width: number }[]; today: number | null; bars: GanttBar[] }

const MON = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

/**
 * Arma el Gantt: cada tarea es una barra de su inicio a su fin (sin inicio = hito en su fecha de fin).
 * Posiciones en % del ancho. La ventana va del inicio más temprano (o del proyecto) al fin más tardío,
 * redondeada a meses completos.
 */
export function ganttModel(tasks: Commitment[], stepsById: Map<string, CommitmentStep[]>, opts: { startDate?: string | null; endDate?: string | null; today?: Date } = {}): GanttModel | null {
  const dated = tasks.filter((c) => c.dueDate || c.startDate);
  const pts: number[] = [];
  for (const c of dated) { if (c.startDate) pts.push(dayOf(c.startDate)); if (c.dueDate) pts.push(dayOf(c.dueDate)); }
  if (opts.startDate) pts.push(dayOf(opts.startDate));
  if (opts.endDate) pts.push(dayOf(opts.endDate));
  if (!pts.length) return null;
  const a0 = new Date(Math.min(...pts)), b0 = new Date(Math.max(...pts));
  const from = new Date(a0.getFullYear(), a0.getMonth(), 1).getTime();
  const to = new Date(b0.getFullYear(), b0.getMonth() + 1, 1).getTime(); // exclusivo
  const span = to - from;
  const pos = (t: number) => ((t - from) / span) * 100;
  const months: GanttModel["months"] = [];
  for (let d = new Date(from); d.getTime() < to; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    const next = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
    months.push({ label: `${MON[d.getMonth()]}${d.getMonth() === 0 || months.length === 0 ? ` ${String(d.getFullYear()).slice(2)}` : ""}`, left: pos(d.getTime()), width: pos(next) - pos(d.getTime()) });
  }
  const today = opts.today ?? new Date();
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const bars = dated.map((c): GanttBar => {
    const e = c.dueDate ? dayOf(c.dueDate) : dayOf(c.startDate!);
    const s0 = c.startDate ? dayOf(c.startDate) : e;
    const s = Math.min(s0, e);
    const end = e + DAY; // el día de fin cuenta completo
    return {
      id: c.id, title: c.title, ownerId: c.ownerId, start: iso(s), end: iso(e),
      left: pos(s), width: Math.max(pos(end) - pos(s), 0.6), pct: progressOf(c, stepsById.get(c.id) ?? []).pct,
      status: c.status, late: c.status === "open" && e < t, milestone: !c.startDate || s0 === e,
    };
  });
  return { from: iso(from), to: iso(to - DAY), months, today: t >= from && t < to ? pos(t) : null, bars };
}

/** Texto corto de un rango de fechas: «3 mar – 15 jun 2026». */
export function rangeLabel(a?: string | null, b?: string | null): string {
  const f = (x: string, year: boolean) => { const d = new Date(dayOf(x)); return `${d.getDate()} ${MON[d.getMonth()].toLowerCase()}${year ? ` ${d.getFullYear()}` : ""}`; };
  if (a && b) return `${f(a, a.slice(0, 4) !== b.slice(0, 4))} – ${f(b, true)}`;
  if (a) return `Desde ${f(a, true)}`;
  if (b) return `Hasta ${f(b, true)}`;
  return "Sin fechas";
}

// ------------------------------------------------- avance automático (demo y reflejo inmediato) ---
/**
 * Lo mismo que hace la base (metis.sync_project_progress): escribe el avance de cada proyecto con tareas
 * como dato del mes indicado en todos sus alcances. No toca meses cerrados ni proyectos sin tareas vivas.
 * `only` limita a ciertos proyectos (los que cambiaron).
 */
export function syncProjectResults<R extends { id: string; elementScopeId: string; year: number; month: number; value: number | null; loadedBy?: string; loadedAt?: string; log?: string }>(
  d: { commitments: Commitment[]; commitmentSteps?: CommitmentStep[]; elementScopes: ElementScope[]; results: R[] },
  year: number, month: number, opts: { only?: Iterable<string | null | undefined>; closed?: boolean; now?: string; newId: () => string },
): { results: R[]; changed: boolean } {
  if (opts.closed) return { results: d.results, changed: false };
  const only = opts.only ? new Set([...opts.only].filter(Boolean) as string[]) : null;
  const projects = new Set(d.commitments.filter((c) => c.projectId && (!only || only.has(c.projectId))).map((c) => c.projectId!));
  if (!projects.size) return { results: d.results, changed: false };
  const byId = new Map<string, CommitmentStep[]>();
  for (const x of d.commitmentSteps ?? []) { const a = byId.get(x.commitmentId); if (a) a.push(x); else byId.set(x.commitmentId, [x]); }
  let results = d.results;
  let changed = false;
  for (const p of projects) {
    const pct = projectProgress(tasksOf(d.commitments, p), byId).pct;
    if (pct === null) continue;
    for (const es of d.elementScopes.filter((x) => x.elementId === p)) {
      const i = results.findIndex((r) => r.elementScopeId === es.id && r.year === year && r.month === month);
      if (i >= 0 && results[i].value === pct) continue;
      const row = { ...(i >= 0 ? results[i] : { id: opts.newId(), elementScopeId: es.id, year, month }), value: pct, loadedBy: undefined, loadedAt: opts.now ?? new Date().toISOString() } as R;
      results = i >= 0 ? results.map((r, k) => (k === i ? row : r)) : [...results, row];
      changed = true;
    }
  }
  return { results, changed };
}
