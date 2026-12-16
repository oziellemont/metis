/**
 * Mêtis Management Cadence · lógica pura (sin React).
 *
 * El ritmo completo de gestión:
 *   WTW  · semanal      · Operational Review: compromisos de cada quien y solicitudes de apoyo.
 *   WTM  · mensual      · Business Performance Review: indicadores, proyectos y acciones correctivas.
 *   RV   · configurable · conversación 1 a 1 de desarrollo (privada).
 *   QSR  · trimestral   · Strategic Review: prioridades, iniciativas y recursos.
 *   ASP  · anual        · Strategy Review: decisiones estratégicas, metas y presupuesto.
 *
 * Cada sesión deja decisiones y compromisos registrados. mêtis recuerda qué toca, arma la
 * información y genera el calendario; las personas llegan a conversar y decidir.
 */
import type { Decision, Session, SessionKind } from "../domain/types";
import { mondayOf, startOfDay, suggestDate } from "./logic";

const DAY = 86_400_000;

export interface CadenceDef {
  kind: SessionKind;
  /** Nombre del método (se conserva en inglés). */
  name: string;
  short: string;
  /** Nombre largo del método (WTW · Operational Review, WTM · Business Performance Review…). */
  long: string;
  frequency: string;
  purpose: string;
  duration: string;
  participants: string;
  /** Agenda sugerida (lo que guía el modo presentación). */
  agenda: string[];
  /** Preguntas de reflexión para la conversación. */
  questions: string[];
  /** Qué debe salir de la sesión. */
  expected: string;
}

export const CADENCE: CadenceDef[] = [
  {
    kind: "wtw", name: "WTW", short: "WTW", long: "Operational Review", frequency: "Semanal",
    purpose: "Revisar los compromisos de cada quien y qué apoyos hacen falta.",
    duration: "20 a 30 min", participants: "Líder y su equipo natural",
    agenda: ["Pulso del equipo", "Persona por persona", "Solicitudes de apoyo", "Nuevos compromisos"],
    questions: ["¿Qué avanzó y qué se atoró?", "¿Qué necesita cada quien para cumplir esta semana?"],
    expected: "Compromisos verificables con responsable y fecha.",
  },
  {
    kind: "wtm", name: "WTM", short: "WTM", long: "Business Performance Review", frequency: "Mensual",
    purpose: "Evaluar indicadores, proyectos, desviaciones y acciones correctivas.",
    duration: "60 a 90 min", participants: "Líder y su equipo natural",
    agenda: ["Cierre del mes", "Compromisos", "Debajo de la meta: causa y plan", "Focos del mes siguiente"],
    questions: ["¿Qué indicador se desvió y cuál es la causa raíz?", "¿Qué acción correctiva cambia el resultado el próximo mes?"],
    expected: "Acciones correctivas y 2 o 3 focos para el mes.",
  },
  {
    kind: "rv", name: "Revisión Vertical", short: "1:1", long: "Revisión Vertical 1 a 1", frequency: "Configurable",
    purpose: "Conversación 1 a 1 de desempeño y desarrollo entre jefe y colaborador.",
    duration: "30 min", participants: "Jefe directo y colaborador",
    agenda: ["Conecta", "Revisa su scorecard", "Destraba", "Desarrollo y feedback", "Compromisos"],
    questions: ["¿Qué te frena y qué necesitas de mí?", "¿En qué quieres crecer este periodo?"],
    expected: "1 a 3 compromisos de la persona y del jefe. La conversación es privada.",
  },
  {
    kind: "qsr", name: "Strategic Review", short: "Trimestral", long: "Strategic Review", frequency: "Trimestral",
    purpose: "Revisar prioridades, iniciativas y asignación de recursos.",
    duration: "2 a 3 horas", participants: "Equipo directivo",
    agenda: ["Panorama del trimestre por línea de acción", "Riesgos: indicadores y proyectos", "Compromisos del trimestre anterior", "Decisiones", "Prioridades del siguiente trimestre"],
    questions: ["¿Qué hipótesis de la estrategia se está cumpliendo y cuál no?", "¿Qué iniciativa debemos acelerar, pausar o detener?", "¿Dónde movemos personas o presupuesto?"],
    expected: "Decisiones sobre prioridades e iniciativas, y 2 o 3 prioridades del trimestre.",
  },
  {
    kind: "asp", name: "Strategy Review", short: "Anual", long: "Strategy Review", frequency: "Anual",
    purpose: "Revisar decisiones estratégicas, metas y presupuesto.",
    duration: "1 a 2 días", participants: "Dirección general y equipo directivo",
    agenda: ["Resultados del año por línea de acción", "Riesgos y aprendizajes", "Compromisos abiertos", "Decisiones estratégicas", "Apuestas del siguiente año"],
    questions: ["¿Seguimos compitiendo donde debemos?", "¿Qué metas y presupuesto necesita la estrategia el próximo año?", "¿Qué capacidades debemos construir?"],
    expected: "Decisiones estratégicas, metas del siguiente año y prioridades de presupuesto.",
  },
];

export const cadenceOf = (kind: SessionKind): CadenceDef => CADENCE.find((c) => c.kind === kind) ?? CADENCE[0];
export const isStrategic = (kind: SessionKind) => kind === "qsr" || kind === "asp";

/** Trimestre (1-4) de una fecha. */
export const quarterOfDate = (d: Date) => Math.floor(d.getMonth() / 3) + 1;

/**
 * Trimestre que revisa una Strategic Review: si se hace en los primeros 25 días del trimestre,
 * revisa el anterior; si no, el trimestre en curso.
 */
export function qsrPeriod(scheduledAt: string): { year: number; quarter: number } {
  const d = new Date(scheduledAt);
  const q = quarterOfDate(d);
  const start = new Date(d.getFullYear(), (q - 1) * 3, 1);
  if ((d.getTime() - start.getTime()) / DAY < 25) {
    return q === 1 ? { year: d.getFullYear() - 1, quarter: 4 } : { year: d.getFullYear(), quarter: q - 1 };
  }
  return { year: d.getFullYear(), quarter: q };
}

/** Año que planea una Strategy Review: de julio en adelante planea el año siguiente. */
export function aspPlanYear(scheduledAt: string): number {
  const d = new Date(scheduledAt);
  return d.getMonth() >= 6 ? d.getFullYear() + 1 : d.getFullYear();
}

/** Meses (1-12) que revisa una sesión trimestral. */
export const quarterMonths = (quarter: number) => [1, 2, 3].map((k) => (quarter - 1) * 3 + k);

function firstBusinessDay(y: number, m: number, hour: number) {
  const d = new Date(y, m, 1, hour);
  // fin de semana o 1 de enero (día feriado)
  while (d.getDay() === 0 || d.getDay() === 6 || (d.getMonth() === 0 && d.getDate() === 1)) d.setDate(d.getDate() + 1);
  return d;
}

/** Fecha sugerida: WTW y WTM como antes; trimestral el primer día hábil del siguiente trimestre; anual el primer día hábil de noviembre. */
export function suggestCadenceDate(kind: SessionKind, now: Date, hour = 9): Date {
  if (kind === "qsr") {
    const q = quarterOfDate(now);
    return firstBusinessDay(now.getFullYear(), q * 3, hour);
  }
  if (kind === "asp") {
    const nov = firstBusinessDay(now.getFullYear(), 10, hour);
    return nov.getTime() > now.getTime() ? nov : firstBusinessDay(now.getFullYear() + 1, 10, hour);
  }
  return suggestDate(kind, now, hour);
}

/** Datos de periodo que se guardan al crear una sesión trimestral o anual. */
export function periodFields(kind: SessionKind, scheduledAt: string): Partial<Session> {
  if (kind === "qsr") { const p = qsrPeriod(scheduledAt); return { periodYear: p.year, periodQuarter: p.quarter }; }
  if (kind === "asp") return { periodYear: aspPlanYear(scheduledAt) };
  return {};
}

export interface CadenceStatus {
  kind: SessionKind;
  /** Próxima sesión agendada (o null). */
  next: Session | null;
  /** Última sesión cerrada. */
  last: Session | null;
  /** ¿Toca agendar? (no hay ninguna agendada dentro de la ventana que corresponde). */
  due: boolean;
  /** Sesiones cuya fecha ya pasó sin presentarse o que esperan aprobación. */
  pending: Session[];
}

/** Ventana dentro de la cual debe existir la siguiente sesión de cada tipo. */
const WINDOW_DAYS: Record<SessionKind, number> = { wtw: 8, wtm: 35, rv: 0, qsr: 100, asp: 380 };

/**
 * Estado del ritmo de un líder: qué está agendado, qué falta agendar y qué quedó pendiente.
 * `kinds` permite pedir solo lo que le toca a esa persona (las estratégicas son para dirección).
 */
export function cadenceStatus(sessions: Session[], leaderId: string, now: Date, kinds: SessionKind[]): CadenceStatus[] {
  const today = startOfDay(now).toISOString();
  return kinds.map((kind) => {
    const mine = sessions.filter((x) => x.leaderId === leaderId && x.kind === kind).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
    const next = mine.find((x) => x.status === "scheduled" && x.scheduledAt >= today) ?? null;
    const closed = mine.filter((x) => x.status === "closed");
    const last = closed[closed.length - 1] ?? null;
    const pending = mine.filter((x) => (x.status === "scheduled" && x.scheduledAt < today) || x.status === "live" || x.status === "review");
    const limit = startOfDay(now).getTime() + WINDOW_DAYS[kind] * DAY;
    const due = WINDOW_DAYS[kind] > 0 && (!next || new Date(next.scheduledAt).getTime() > limit);
    return { kind, next, last, due, pending };
  });
}

/**
 * Calendario del resto del año: WTW cada semana (mismo día y hora que la sugerida), WTM cada mes,
 * Strategic Review cada trimestre y una Strategy Review. No duplica lo que ya existe en la misma semana,
 * mes, trimestre o año.
 */
export function planCadence(
  existing: Session[],
  leaderId: string,
  now: Date,
  opts: { weeks?: number; kinds: SessionKind[]; location?: string; createdBy?: string; newId: () => string },
): Session[] {
  const mine = existing.filter((x) => x.leaderId === leaderId);
  const has = (kind: SessionKind, test: (d: Date) => boolean) => mine.some((x) => x.kind === kind && test(new Date(x.scheduledAt)));
  const out: Session[] = [];
  const make = (kind: SessionKind, at: Date): Session => ({
    id: opts.newId(), kind, leaderId, scheduledAt: at.toISOString(), status: "scheduled", createdBy: opts.createdBy,
    location: opts.location, focus: [], ...(kind === "wtm" ? wtmFields(at) : periodFields(kind, at.toISOString())),
  });
  const end = new Date(now.getFullYear(), 11, 31, 23, 59);

  if (opts.kinds.includes("wtw")) {
    const weeks = opts.weeks ?? 12;
    const first = suggestDate("wtw", now);
    for (let i = 0; i < weeks; i++) {
      const at = new Date(first.getTime() + i * 7 * DAY);
      const mon = mondayOf(at).getTime();
      if (!has("wtw", (d) => mondayOf(d).getTime() === mon)) out.push(make("wtw", at));
    }
  }
  if (opts.kinds.includes("wtm")) {
    let at = suggestDate("wtm", now, 11);
    for (let i = 0; i < 12 && at.getTime() <= end.getTime() + 31 * DAY; i++) {
      const y = at.getFullYear(), m = at.getMonth();
      if (!has("wtm", (d) => d.getFullYear() === y && d.getMonth() === m)) out.push(make("wtm", at));
      at = firstBusinessDay(y, m + 1, 11);
      if (at.getFullYear() > now.getFullYear()) break;
    }
  }
  if (opts.kinds.includes("qsr")) {
    let at = suggestCadenceDate("qsr", now);
    for (let i = 0; i < 4; i++) {
      const y = at.getFullYear(), q = quarterOfDate(at);
      if (!has("qsr", (d) => d.getFullYear() === y && quarterOfDate(d) === q)) out.push(make("qsr", at));
      at = firstBusinessDay(y, q * 3, 9);
      if (at.getFullYear() > now.getFullYear()) break;
    }
  }
  if (opts.kinds.includes("asp")) {
    const at = suggestCadenceDate("asp", now);
    if (!has("asp", (d) => aspPlanYear(d.toISOString()) === aspPlanYear(at.toISOString()))) out.push(make("asp", at));
  }
  return out;
}

function wtmFields(at: Date): Partial<Session> {
  const d = at.getDate() <= 10 ? new Date(at.getFullYear(), at.getMonth() - 1, 1) : at;
  return { periodYear: d.getFullYear(), periodMonth: d.getMonth() + 1 };
}

/** Decisiones de todas las sesiones de una lista, de la más reciente a la más antigua. */
export function decisionLog(sessions: Session[]): { decision: Decision; session: Session }[] {
  return sessions
    .flatMap((session) => (session.decisions ?? []).map((decision) => ({ decision, session })))
    .sort((a, b) => b.decision.createdAt.localeCompare(a.decision.createdAt));
}

/** Limpia decisiones leídas de la base (jsonb): descarta lo que no tenga texto. */
export function sanitizeDecisions(raw: unknown): Decision[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((d): d is Record<string, unknown> => !!d && typeof d === "object" && typeof (d as Record<string, unknown>).text === "string" && !!String((d as Record<string, unknown>).text).trim())
    .map((d, i) => ({
      id: typeof d.id === "string" ? d.id : `dec-${i}`,
      text: String(d.text).trim(),
      why: typeof d.why === "string" && d.why.trim() ? d.why.trim() : undefined,
      ownerId: typeof d.ownerId === "string" ? d.ownerId : null,
      elementScopeId: typeof d.elementScopeId === "string" ? d.elementScopeId : null,
      createdAt: typeof d.createdAt === "string" ? d.createdAt : new Date(0).toISOString(),
      createdBy: typeof d.createdBy === "string" ? d.createdBy : undefined,
    }));
}
