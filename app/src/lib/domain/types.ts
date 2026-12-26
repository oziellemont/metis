/**
 * Tipos del dominio mêtis.
 * Los valores internos están en inglés (estables para la base de datos);
 * las etiquetas visibles al usuario viven en `lib/labels.ts`.
 */

import type { CausalLink } from "../strategy/causal";

export type ElementType = "kpi" | "project";
export type Direction = "up" | "down"; // up = incremental (↑ más es mejor), down = decremental (↓ menos es mejor)
export type Period = "monthly" | "bimonthly" | "quarterly" | "annual";
/** owner = Owner (dueño del resultado, captura) · contributor = Contributor (participa sin capturar) */
export type Responsibility = "owner" | "contributor";
export type ScorecardStatus = "draft" | "submitted" | "approved" | "changes_requested" | "rejected";
export type Traffic = "outstanding" | "satisfactory" | "minimum" | "pending";

/**
 * MEGA · Meta Estratégica Grande y Ambiciosa: el faro de la empresa a 5–10 años.
 * Cada empresa tiene UNA MEGA (se guarda en la tabla `objectives`; el primer registro es la MEGA).
 */
export interface StrategicObjective {
  id: string;
  name: string;
  description?: string;
  horizon?: string; // año meta, ej. "2032"
}

/** LAE · Línea de Acción Estratégica: uno de los 3 a 5 pilares propios del negocio para lograr la MEGA (no hay lista fija). De cada LAE cuelgan sus KPIs y proyectos. */
export interface LAE {
  id: string;
  objectiveId: string; // la MEGA
  name: string;
  description?: string;
  color?: string;
}

export interface ScopeType {
  id: string;
  name: string; // Nacional, Región, Ciudad, Planta, CEDIS, Unidad de negocio, Canal
}

export interface Scope {
  id: string;
  typeId: string;
  name: string;
  parentId?: string | null;
}

/** Elemento del catálogo: un KPI o un proyecto */
export interface Element {
  id: string;
  /** Número del elemento dentro de la empresa (1, 2, 3…; uno solo para KPIs y proyectos). Migración 0041. */
  num?: number;
  type: ElementType;
  name: string;
  formula: string;
  unit: string; // símbolo de la unidad (denormalizado para lectura rápida)
  unitId?: string; // referencia al catálogo de unidades
  direction: Direction;
  laeId: string;
  allowedScopeTypeIds: string[];
}

/** Un elemento medido en un alcance concreto, con su dueño (DR) */
export interface ElementScope {
  id: string;
  elementId: string;
  scopeId: string;
  ownerUserId: string; // DR
}

export interface Targets {
  min: number;
  sat: number;
  out: number; // sobresaliente
}

export interface ScorecardItem {
  id: string;
  scorecardId: string;
  elementScopeId: string;
  responsibility: Responsibility;
  weight: number; // ponderación base (%), puede sobreescribirse por mes
  monthlyWeights?: Partial<Record<number, number>>; // mes 1..12 → peso
  targets: Targets;
  period: Period;
}

export interface Scorecard {
  id: string;
  userId: string;
  year: number;
  status: ScorecardStatus;
  approverId: string;
  history: { at: string; by: string; action: ScorecardStatus; note?: string }[];
}

export interface Result {
  id: string;
  elementScopeId: string;
  year: number;
  month: number; // 1..12
  value: number | null;
  log?: string; // bitácora
  evidenceUrl?: string;
  loadedBy?: string;
  loadedAt?: string;
}

/** Cambio auditado de un dato (biblioteca de métricas · etapa 1). */
export interface ResultChange {
  id: string;
  elementScopeId: string;
  year: number;
  month: number;
  oldValue: number | null;
  newValue: number | null;
  oldLog?: string;
  newLog?: string;
  source: "manual" | "sync" | "calc";
  changedBy?: string;
  changedAt: string;
}

/** Cierre o reapertura de un mes. El estado del mes es el de su último evento. */
export interface PeriodEvent {
  id: string;
  year: number;
  month: number;
  action: "close" | "reopen";
  reason?: string;
  actorId?: string;
  createdAt: string;
}

/** Operación de un indicador calculado (biblioteca de métricas · etapa 2). */
export type FormulaOp = "sum" | "avg" | "diff" | "ratio" | "pct";

/** Entrada de una fórmula. Sin `scopeId` se usa el mismo alcance del indicador calculado. */
export interface FormulaInput {
  elementId: string;
  scopeId?: string | null;
}

/** Cómo se calcula un indicador a partir de otros. */
export interface MetricFormula {
  id: string;
  elementId: string;
  op: FormulaOp;
  inputs: FormulaInput[];
  updatedAt?: string;
}

export interface User {
  id: string;
  name: string;
  email?: string;
  title: string;
  initials: string;
  managerId?: string | null;
  role: "admin" | "manager" | "collaborator";
  /** Rol en la base de datos (owner/admin/manager/member/viewer). Sólo en modo real. */
  dbRole?: string;
  teamName?: string;
  /** Número de empleado (nómina) y área, del organigrama. */
  employeeNumber?: string;
  area?: string;
  /** Su jefe viene en el organigrama pero aún no entra a mêtis. */
  pendingManagerEmail?: string;
}

export interface Tenant {
  id: string;
  name: string;
  plan: string;
  slug?: string;
  /** Año del ejercicio que se está midiendo. */
  fiscalYear?: number;
  logoUrl?: string | null;
  brandColor?: string | null;
  /** Ajustes crudos (jsonb) para no perder llaves al guardar. */
  settings?: Record<string, unknown>;
  /** Retirado (0043): ya nadie entra con código. Sólo queda para el seed de la columna join_code. */
  joinCode?: string;
  /** Configuración de recordatorios de cierre de mes. */
  reminders?: ReminderSettings;
  /** Revisiones verticales automáticas (1 a 1). */
  rv?: RvSettings;
  /** Relaciones causa-efecto entre KPIs y proyectos («si mejora A, mejora B, porque…»). */
  causal?: CausalLink[];
  /** Funciones que dependen de migraciones (se detectan al cargar). */
  features?: { cadence?: boolean; periods?: boolean; commitmentBoard?: boolean; elementReviews?: boolean; calculated?: boolean; api?: boolean; commitmentSteps?: boolean; stepDetails?: boolean; elementNum?: boolean; projects?: boolean };
}

export interface RvSettings {
  /** El admin de la empresa lo activa. */
  enabled: boolean;
  /** Cada cuántas semanas: 6 (default) u 8 (bimestral). */
  cadenceWeeks: number;
}

/** Unidad de medida del catálogo editable por el cliente ($, %, ton, pzas, días…). */
export interface Unit {
  id: string;
  symbol: string;      // lo que se ve junto al número
  name: string;        // nombre largo
  decimals: number;    // decimales por defecto al mostrar
  position: "prefix" | "suffix"; // $1,200  vs  95.0 %
  system?: boolean;    // unidades base que trae mêtis (se pueden editar, no borrar si están en uso)
}

export interface ReminderSettings {
  enabled: boolean;
  /** Días del mes en que se envía el aviso (ej. [25, 1, 3]). 1..28 */
  days: number[];
  /** Hora local (0–23) del envío */
  hour: number;
  timezone: string;
  /** Avisar también al jefe cuando su equipo trae pendientes */
  escalateToManager: boolean;
  channels: { email: boolean; whatsapp: boolean };
}

export interface Invitation {
  id: string;
  email: string;
  role: User["role"];
  managerId?: string | null;
  title?: string;
  status: "pending" | "accepted" | "revoked";
  createdAt: string;
  /** Token secreto del enlace de invitación (modo real). */
  token?: string;
  /** Datos del organigrama (opcionales). */
  name?: string;
  employeeNumber?: string;
  area?: string;
  managerEmail?: string;
}

/* ------------------------------------------------------------------ Sesiones y compromisos */
/** WTW = semanal con el equipo natural · WTM = cierre de mes y enfoque del siguiente. */
/** wtw = semanal de equipo · wtm = cierre de mes · rv = revisión vertical 1 a 1 (jefe con un reporte directo). */
/** qsr = Strategic Review trimestral · asp = Strategy & Planning anual (requieren la migración 0025). */
export type SessionKind = "wtw" | "wtm" | "rv" | "qsr" | "asp";

/** Decisión registrada en una sesión: qué se decidió, por qué y quién la lleva. */
export interface Decision {
  id: string;
  text: string;
  why?: string;
  ownerId?: string | null;
  elementScopeId?: string | null;
  createdAt: string;
  createdBy?: string;
}
/** scheduled = agendada · live = en curso · review = terminada, esperando aprobación del líder · closed = aprobada */
export type SessionStatus = "scheduled" | "live" | "review" | "closed";

export interface Session {
  id: string;
  kind: SessionKind;
  /** Jefe directo que conduce la sesión (su equipo natural = quienes le reportan). */
  leaderId: string;
  /** Fecha y hora (ISO). */
  scheduledAt: string;
  status: SessionStatus;
  /** Lugar o liga de Teams/Meet/Zoom. */
  location?: string;
  /** Notas libres de la sesión. */
  notes?: string;
  /** Resumen final (lo escribe el líder o, en la fase 2, el agente). */
  summary?: string;
  /** WTM: focos del mes siguiente (2–3). */
  focus?: string[];
  /** WTM: mes que se cierra. */
  periodYear?: number;
  periodMonth?: number;
  closedAt?: string;
  createdBy?: string;
  /** RV: el colaborador con quien es la revisión 1 a 1. */
  participantId?: string | null;
  /** RV: la agendó mêtis automáticamente. */
  auto?: boolean;
  /** Strategic Review: trimestre que revisa (1-4). */
  periodQuarter?: number;
  /** Decisiones tomadas en la sesión. */
  decisions?: Decision[];
}

export type CommitmentKind = "commitment" | "support";
/** open = abierto · done = cumplido · missed = no cumplido · cancelled = ya no aplica. «Vencido» se calcula (abierto con fecha pasada). */
export type CommitmentStatus = "open" | "done" | "missed" | "cancelled";
/** Avance de un compromiso abierto (migración 0027). No cambia el estado: sigue «abierto» para todo cálculo. */
export type CommitmentProgress = "in_progress" | "blocked";

/** Comentario, enlace (adjunto por liga) o cambio registrado de un compromiso (migración 0027). */
/**
 * Revisión de un indicador/proyecto en una sesión WTM, Strategic o Strategy Review (migración 0028).
 * La escribe el Owner del elemento (o el líder de la sesión mientras presenta).
 *  - takeaways: lo que sucedió (máximo 5).
 *  - actions: lo que se hará diferente el siguiente periodo (máximo 5).
 */
export interface ElementReview {
  id: string;
  sessionId: string;
  elementScopeId: string;
  takeaways: string[];
  actions: string[];
  updatedBy?: string | null;
  updatedAt?: string;
}
export const REVIEW_MAX_TAKEAWAYS = 5;
export const REVIEW_MAX_ACTIONS = 5;

export interface CommitmentEvent {
  id: string;
  commitmentId: string;
  actorId?: string | null;
  kind: "comment" | "link" | "change";
  body?: string | null;
  url?: string | null;
  /** Para «change»: title · status · progress · ownerId · requestedBy · dueDate · elementScopeId · sessionId · note · approved */
  field?: string | null;
  oldValue?: string | null;
  newValue?: string | null;
  createdAt: string;
}

export interface Commitment {
  id: string;
  kind: CommitmentKind;
  /** Sesión donde nació (vacío si se creó suelto). */
  sessionId?: string | null;
  /** Responsable de cumplirlo. En un apoyo, quien debe dar el apoyo. */
  ownerId: string;
  /** Apoyo: quien lo pidió. */
  requestedBy?: string | null;
  title: string;
  /** YYYY-MM-DD */
  dueDate?: string | null;
  status: CommitmentStatus;
  /** En curso / Bloqueado (solo con status «open»). */
  progress?: CommitmentProgress | null;
  /** Indicador relacionado (opcional). */
  elementScopeId?: string | null;
  /** false = borrador de una sesión en revisión; el líder lo aprueba antes de que llegue como tarea. */
  approved: boolean;
  note?: string;
  createdBy?: string;
  createdAt: string;
  doneAt?: string | null;
  /** Migración 0042: tarea de un proyecto (id del elemento tipo «project») y su fecha de inicio (Gantt). */
  projectId?: string | null;
  startDate?: string | null;
}

/** Subcompromiso (paso) de un compromiso. Su avance llena la barra del compromiso. Migración 0039. */
export interface CommitmentStep {
  id: string;
  commitmentId: string;
  title: string;
  done: boolean;
  doneAt?: string | null;
  sortOrder: number;
  createdBy?: string | null;
  createdAt: string;
  /** Migración 0040: responsable (por omisión, el del compromiso), fecha límite, avance y nota. */
  ownerId?: string | null;
  dueDate?: string | null;
  /** Avance mientras no está hecho (vacío = Abierto). «Cumplido» es done = true. */
  progress?: "in_progress" | "blocked" | "cancelled" | null;
  note?: string | null;
}
