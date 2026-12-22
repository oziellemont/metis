/**
 * Capa de datos del portal real: lee la empresa activa de Supabase y convierte filas ↔ tipos de la UI.
 * Sin React, para poder probarla contra una base real (ver portal.it.test.ts).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_REMINDERS } from "./domain/reminders";
import { DEFAULT_RV } from "./sessions/rv";
import { sanitizeLinks } from "./strategy/causal";
import { sanitizeDecisions } from "./sessions/cadence";
import type {
  Commitment, CommitmentEvent, CommitmentStep, ElementReview, FormulaOp, MetricFormula, Session, Element, ElementScope, Invitation, LAE, Period, PeriodEvent, ReminderSettings, RvSettings, Result, ResultChange, Scope, ScopeType, Scorecard, ScorecardItem,
  ScorecardStatus, StrategicObjective, Tenant, Unit, User,
} from "./domain/types";
import { initialsOf, type StoreData, type TenantOption } from "./store-core";
import { sanitizeMechanisms, type ProjectDetails } from "./domain/projects";

export const REALTIME_TABLES = [
  "tenants", "memberships", "objectives", "laes", "scope_types", "scopes", "units", "elements",
  "element_allowed_scope_types", "element_scopes", "scorecards", "scorecard_items", "scorecard_events", "results", "invitations",
  "sessions", "commitments", "period_closes", "result_history", "commitment_events", "session_element_reviews", "metric_formulas",
  "commitment_steps", "project_details",
];

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export const EMPTY: StoreData = {
  tenant: { id: "", name: "", plan: "crece" }, units: [], users: [], objectives: [], laes: [], scopeTypes: [], scopes: [],
  elements: [], elementScopes: [], scorecards: [], scorecardItems: [], results: [], invitations: [], sessions: [], commitments: [],
  periodEvents: [], resultHistory: [], commitmentEvents: [], elementReviews: [], formulas: [], commitmentSteps: [], projectDetails: [],
};

// ---------------------------------------------------------------- mapeos DB ↔ UI
const uiRole = (r: string): User["role"] => (r === "owner" || r === "admin" ? "admin" : r === "manager" ? "manager" : "collaborator");
export const dbRoleFor = (r: User["role"], prev?: string) => (r === "admin" ? (prev === "owner" ? "owner" : "admin") : r === "manager" ? "manager" : "member");
const PERIODS: Period[] = ["monthly", "bimonthly", "quarterly", "annual"];
const uiPeriod = (p: string): Period => (PERIODS.includes(p as Period) ? (p as Period) : "monthly");
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

function weightsToArray(item: ScorecardItem): number[] | null {
  const mw = item.monthlyWeights;
  if (!mw || Object.keys(mw).length === 0) return null;
  return Array.from({ length: 12 }, (_, i) => Number(mw[i + 1] ?? item.weight));
}
function weightsFromArray(arr: unknown, base: number): ScorecardItem["monthlyWeights"] {
  if (!Array.isArray(arr) || arr.length !== 12) return undefined;
  const out: Record<number, number> = {};
  arr.forEach((v, i) => { if (v !== null && Number(v) !== base) out[i + 1] = Number(v); });
  return Object.keys(out).length ? out : undefined;
}
export function randomToken() {
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}
export function friendlyDbError(msg: string): string {
  if (/CALCULADO/.test(msg)) return "Este indicador se calcula solo; no se captura a mano.";
  if (/FORMULA:/.test(msg)) return msg.replace(/^.*FORMULA:\s*/, "").replace(/\s*\n.*$/s, "");
  if (/PERIODO_CERRADO/.test(msg)) return "Ese mes ya está cerrado. Pide al administrador que lo reabra (con un motivo) para corregir el dato.";
  if (/period_closes_reason_check/.test(msg)) return "Para reabrir un mes hay que escribir el motivo.";
  if (/PROYECTO:/.test(msg)) return msg.replace(/^.*PROYECTO:\s*/, "").replace(/\s*\n.*$/s, "");
  if (/project_details_dates_check/.test(msg)) return "La fecha de fin no puede ser antes de la de inicio.";
  if (/cross_tenant/i.test(msg)) return "Ese dato pertenece a otra empresa y no se puede mezclar con este portal.";
  if (/row-level security|permission denied|42501/i.test(msg)) return "No tienes permiso para hacer este cambio en esta empresa.";
  if (/duplicate key/i.test(msg)) return "Ya existe un registro con ese nombre o código.";
  if (/violates foreign key|restrict/i.test(msg)) return "No se puede borrar: otros registros dependen de éste.";
  return msg;
}

/** Conversión UI → fila de la base (la usan el proveedor y las pruebas de integración). */
export const toDb = {
  period: (T: string, e: PeriodEvent) => ({ id: e.id, tenant_id: T, year: e.year, month: e.month, action: e.action, reason: e.reason ?? null, actor_id: e.actorId ?? null, created_at: e.createdAt }),
  result: (T: string, r: Result) => ({ id: r.id, tenant_id: T, element_scope_id: r.elementScopeId, year: r.year, month: r.month, value: r.value, log: r.log ?? null, loaded_by: r.loadedBy ?? null, loaded_at: r.loadedAt ?? new Date().toISOString() }),
  scorecard: (T: string, sc: Scorecard) => ({ id: sc.id, tenant_id: T, user_id: sc.userId, year: sc.year, status: sc.status, approver_id: sc.approverId || null }),
  event: (T: string, scorecardId: string, actor: string, from: ScorecardStatus | null, to: ScorecardStatus, note?: string) => ({ tenant_id: T, scorecard_id: scorecardId, actor_id: actor, from_status: from, to_status: to, comment: note ?? null }),
  item: (T: string, i: ScorecardItem) => ({
    id: i.id, tenant_id: T, scorecard_id: i.scorecardId, element_scope_id: i.elementScopeId, responsibility: i.responsibility,
    weight: i.weight, monthly_weights: weightsToArray(i), target_min: i.targets.min, target_sat: i.targets.sat, target_out: i.targets.out, period: i.period,
  }),
  element: (T: string, el: Element) => ({ id: el.id, tenant_id: T, lae_id: el.laeId, type: el.type, name: el.name, formula: el.formula || null, unit_id: el.unitId ?? null, unit: el.unit || "%", direction: el.direction }),
  formula: (T: string, f: MetricFormula) => ({ id: f.id, tenant_id: T, element_id: f.elementId, op: f.op, inputs: f.inputs.map((i) => ({ element_id: i.elementId, scope_id: i.scopeId ?? null })) }),
  elementScope: (T: string, es: ElementScope) => ({ id: es.id, tenant_id: T, element_id: es.elementId, scope_id: es.scopeId, owner_user_id: es.ownerUserId || null }),
  scope: (T: string, sc: Scope) => ({ id: sc.id, tenant_id: T, scope_type_id: sc.typeId, parent_id: sc.parentId ?? null, name: sc.name }),
  scopeType: (T: string, t: ScopeType, level: number) => ({ id: t.id, tenant_id: T, name: t.name, level }),
  objective: (T: string, o: StrategicObjective) => { const h = o.horizon ? parseInt(o.horizon, 10) : NaN; return { id: o.id, tenant_id: T, name: o.name, description: o.description ?? null, horizon: Number.isFinite(h) ? h : null }; },
  lae: (T: string, l: LAE) => ({ id: l.id, tenant_id: T, objective_id: l.objectiveId, name: l.name, description: l.description ?? null, color: l.color ?? null }),
  unit: (T: string, u: Unit) => ({ id: u.id, tenant_id: T, symbol: u.symbol, name: u.name, decimals: u.decimals, position: u.position, is_system: !!u.system }),
  session: (T: string, x: Session) => ({
    id: x.id, tenant_id: T, kind: x.kind, leader_id: x.leaderId, scheduled_at: x.scheduledAt, status: x.status, location: x.location ?? null,
    notes: x.notes ?? null, summary: x.summary ?? null, focus: x.focus ?? [], period_year: x.periodYear ?? null, period_month: x.periodMonth ?? null,
    closed_at: x.closedAt ?? null, created_by: x.createdBy ?? null,
    // solo las RV mandan estas columnas (así WTW/WTM siguen funcionando aunque falte la migración 0011)
    ...(x.kind === "rv" ? { participant_id: x.participantId ?? null, auto: !!x.auto } : {}),
    // decisiones y trimestre solo existen con la migración 0025 (sin ella, se omiten y todo sigue igual)
    ...(x.decisions !== undefined ? { decisions: x.decisions } : {}),
    ...(x.periodQuarter !== undefined ? { period_quarter: x.periodQuarter } : {}),
  }),
  commitment: (T: string, c: Commitment, projects = false) => ({
    id: c.id, tenant_id: T, kind: c.kind, session_id: c.sessionId ?? null, owner_id: c.ownerId || null, requested_by: c.requestedBy ?? null,
    title: c.title, due_date: c.dueDate ?? null, status: c.status, element_scope_id: c.elementScopeId ?? null, approved: c.approved,
    note: c.note ?? null, created_by: c.createdBy ?? null, done_at: c.doneAt ?? null,
    // tarea de proyecto e inicio (Gantt) solo existen con la migración 0042
    ...(projects ? { project_id: c.projectId ?? null, start_date: c.startDate ?? null } : {}),
    // avance (En curso / Bloqueado) solo existe con la migración 0027: sin valor, no se manda la columna
    ...(c.progress !== undefined ? { progress: c.progress } : {}),
  }),
  projectDetails: (T: string, x: ProjectDetails, by: string) => ({
    id: x.id, tenant_id: T, element_id: x.elementId, objective: x.objective ?? "", scope_text: x.scope ?? "",
    start_date: x.startDate || null, end_date: x.endDate || null, mechanisms: sanitizeMechanisms(x.mechanisms), updated_by: by || null,
  }),
  commitmentEvent: (T: string, e: CommitmentEvent) => ({
    id: e.id, tenant_id: T, commitment_id: e.commitmentId, actor_id: e.actorId ?? null, kind: e.kind, body: e.body ?? null, url: e.url ?? null,
  }),
  /** `details` = la migración 0040 ya corrió (responsable, fecha, avance y nota). */
  commitmentStep: (T: string, x: CommitmentStep, details = false) => ({
    id: x.id, tenant_id: T, commitment_id: x.commitmentId, title: x.title, done: x.done, done_at: x.done ? x.doneAt ?? new Date().toISOString() : null,
    sort_order: x.sortOrder, created_by: x.createdBy ?? null,
    ...(details ? { owner_id: x.ownerId ?? null, due_date: x.dueDate || null, progress: x.done ? null : x.progress ?? null, note: x.note?.trim() ? x.note.trim().slice(0, 2000) : null } : {}),
  }),
  elementReview: (T: string, r: ElementReview) => ({
    id: r.id, tenant_id: T, session_id: r.sessionId, element_scope_id: r.elementScopeId, takeaways: r.takeaways, actions: r.actions,
    updated_by: r.updatedBy ?? null, updated_at: r.updatedAt ?? new Date().toISOString(),
  }),
  invitation: (T: string, inv: Invitation, invitedBy: string) => ({ id: inv.id, tenant_id: T, email: inv.email.toLowerCase(), role: dbRoleFor(inv.role), title: inv.title ?? null, manager_id: inv.managerId ?? null, token: inv.token, invited_by: invitedBy }),
};

export async function loadTenant(sb: SupabaseClient, tenantId: string): Promise<StoreData> {
  const db = sb.schema("metis");
  const q = (t: string, cols = "*") => db.from(t).select(cols).eq("tenant_id", tenantId);
  const [tenantR, memR, unitsR, objR, laeR, stR, scR, elR, esR, scdR, itR, evR, resR, invR, sesR, comR] = await Promise.all([
    db.from("tenants").select("*").eq("id", tenantId).maybeSingle(),
    q("memberships"),
    q("units"),
    q("objectives").order("sort_order").order("created_at"),
    q("laes").order("sort_order").order("created_at"),
    q("scope_types").order("level").order("name"),
    q("scopes").order("name"),
    q("elements").order("created_at"),
    q("element_scopes"),
    q("scorecards"),
    q("scorecard_items").order("sort_order"),
    q("scorecard_events").order("created_at"),
    q("results"),
    q("invitations").order("created_at", { ascending: false }),
    q("sessions").order("scheduled_at"),
    q("commitments").order("created_at"),
  ]);
  const firstErr = [tenantR, memR, unitsR, objR, laeR, stR, scR, elR, esR, scdR, itR, evR, resR].find((r) => r.error)?.error;
  if (firstErr) throw new Error(firstErr.message);
  if (!tenantR.data) throw new Error("No tienes acceso a esta empresa.");

  const elementIds = (elR.data ?? []).map((e: Row) => e.id);
  const eastR = elementIds.length
    ? await db.from("element_allowed_scope_types").select("element_id, scope_type_id").in("element_id", elementIds)
    : { data: [] as Row[], error: null };
  const memberIds = (memR.data ?? []).map((m: Row) => m.user_id);
  const profR = memberIds.length
    ? await db.from("profiles").select("id, full_name, email").in("id", memberIds)
    : { data: [] as Row[], error: null };

  // ¿Ya corrió la migración 0025 (Strategic Review, Strategy Review y registro de decisiones)?
  const cadR = await db.from("sessions").select("decisions, period_quarter").limit(1);
  // ¿Ya corrió la 0026 (cierre de periodo e historial de la carga)? Si no, las tablas no existen y se sigue igual que antes.
  // ¿Y la 0027 (tablero de compromisos: avance, comentarios e historial)?
  // ¿Y la 0028 (Key Takeaways / Key Actions por indicador en las sesiones)?
  // ¿Y la 0029 (indicadores calculados)?
  // ¿Y la 0030 (llaves de la API de resultados)? Sólo se consulta si existe la tabla; la RLS deja ver sólo a admins.
  // ¿Y la 0039 (subcompromisos)?
  // ¿Y la 0040 (subcompromisos con responsable, fecha, avance y nota)?
  const [pcR, rhR, ceR, erR, mfR, akR, csR, sdR] = await Promise.all([
    q("period_closes").order("created_at"),
    q("result_history").order("changed_at", { ascending: false }).limit(2000),
    q("commitment_events").order("created_at", { ascending: false }).limit(5000),
    q("session_element_reviews").limit(5000),
    q("metric_formulas"),
    q("api_keys", "id").limit(1),
    q("commitment_steps").order("sort_order").limit(10000),
    q("commitment_steps", "owner_id").limit(1),
  ]);
  // ¿Y la 0041 (número de cada indicador y proyecto)? ¿Y la 0042 (ficha y tareas de proyecto)?
  const [numR, pdR] = await Promise.all([q("elements", "num").limit(1), q("project_details")]);

  const t = tenantR.data as Row;
  const settings = (t.settings ?? {}) as Record<string, unknown>;
  const tenant: Tenant = {
    id: t.id, name: t.name, plan: t.plan, slug: t.slug, logoUrl: t.logo_url ?? null, brandColor: t.brand_color ?? null,
    joinCode: t.join_code ?? undefined, settings, fiscalYear: t.fiscal_year ?? undefined,
    reminders: { ...DEFAULT_REMINDERS, ...((settings.reminders as Partial<ReminderSettings>) ?? {}) },
    rv: { ...DEFAULT_RV, ...((settings.rv as Partial<RvSettings>) ?? {}) },
    causal: sanitizeLinks(settings.causal),
    features: { cadence: !cadR.error, periods: !pcR.error, commitmentBoard: !ceR.error, elementReviews: !erR.error, calculated: !mfR.error, api: !akR.error, commitmentSteps: !csR.error, stepDetails: !csR.error && !sdR.error, elementNum: !numR.error, projects: !pdR.error },
  };

  const profiles = new Map<string, Row>((profR.data ?? []).map((p: Row) => [p.id, p]));
  const users: User[] = (memR.data ?? []).filter((m: Row) => m.active !== false).map((m: Row) => {
    const p = profiles.get(m.user_id);
    const name = p?.full_name || nameFromEmail(p?.email) || "Colaborador";
    return {
      id: m.user_id, name, email: p?.email, title: m.title ?? "", initials: initialsOf(name),
      managerId: m.manager_id ?? null, role: uiRole(m.role), dbRole: m.role,
      employeeNumber: m.employee_number ?? undefined, area: m.area ?? undefined, pendingManagerEmail: m.pending_manager_email ?? undefined,
    };
  });

  const allowed = new Map<string, string[]>();
  (eastR.data ?? []).forEach((r: Row) => allowed.set(r.element_id, [...(allowed.get(r.element_id) ?? []), r.scope_type_id]));

  const events = new Map<string, Scorecard["history"]>();
  (evR.data ?? []).forEach((e: Row) => {
    events.set(e.scorecard_id, [...(events.get(e.scorecard_id) ?? []), { at: e.created_at, by: e.actor_id ?? "", action: e.to_status, note: e.comment ?? undefined }]);
  });

  return {
    tenant,
    users,
    units: (unitsR.data ?? []).map((u: Row): Unit => ({ id: u.id, symbol: u.symbol, name: u.name, decimals: u.decimals, position: u.position ?? "suffix", system: !!u.is_system })),
    objectives: (objR.data ?? []).map((o: Row): StrategicObjective => ({ id: o.id, name: o.name, description: o.description ?? undefined, horizon: o.horizon ? String(o.horizon) : undefined })),
    laes: (laeR.data ?? []).map((l: Row): LAE => ({ id: l.id, objectiveId: l.objective_id, name: l.name, description: l.description ?? undefined, color: l.color ?? undefined })),
    scopeTypes: (stR.data ?? []).map((s: Row): ScopeType => ({ id: s.id, name: s.name })),
    scopes: (scR.data ?? []).map((s: Row): Scope => ({ id: s.id, typeId: s.scope_type_id, name: s.name, parentId: s.parent_id ?? null })),
    elements: (elR.data ?? []).filter((e: Row) => e.active !== false).map((e: Row): Element => ({
      id: e.id, num: typeof e.num === "number" ? e.num : undefined, type: e.type === "project" ? "project" : "kpi", name: e.name, formula: e.formula ?? "", unit: e.unit ?? "",
      unitId: e.unit_id ?? undefined, direction: e.direction, laeId: e.lae_id, allowedScopeTypeIds: allowed.get(e.id) ?? [],
    })),
    elementScopes: (esR.data ?? []).filter((x: Row) => x.active !== false).map((x: Row): ElementScope => ({ id: x.id, elementId: x.element_id, scopeId: x.scope_id, ownerUserId: x.owner_user_id ?? "" })),
    scorecards: (scdR.data ?? []).map((s: Row): Scorecard => ({ id: s.id, userId: s.user_id, year: s.year, status: s.status, approverId: s.approver_id ?? "", history: events.get(s.id) ?? [] })),
    scorecardItems: (itR.data ?? []).map((i: Row): ScorecardItem => {
      const weight = Number(i.weight);
      return {
        id: i.id, scorecardId: i.scorecard_id, elementScopeId: i.element_scope_id, responsibility: i.responsibility, weight,
        monthlyWeights: weightsFromArray(i.monthly_weights, weight),
        targets: { min: Number(i.target_min), sat: Number(i.target_sat), out: Number(i.target_out) }, period: uiPeriod(i.period),
      };
    }),
    periodEvents: (pcR.error ? [] : pcR.data ?? []).map((e: Row): PeriodEvent => ({
      id: e.id, year: e.year, month: e.month, action: e.action === "reopen" ? "reopen" : "close", reason: e.reason ?? undefined, actorId: e.actor_id ?? undefined, createdAt: e.created_at,
    })),
    resultHistory: (rhR.error ? [] : rhR.data ?? []).map((h: Row): ResultChange => ({
      id: h.id, elementScopeId: h.element_scope_id, year: h.year, month: h.month, oldValue: num(h.old_value), newValue: num(h.new_value),
      oldLog: h.old_log ?? undefined, newLog: h.new_log ?? undefined, source: h.source === "sync" || h.source === "calc" ? h.source : "manual",
      changedBy: h.changed_by ?? undefined, changedAt: h.changed_at,
    })),
    commitmentEvents: (ceR.error ? [] : ceR.data ?? []).map((e: Row): CommitmentEvent => ({
      id: e.id, commitmentId: e.commitment_id, actorId: e.actor_id ?? null, kind: e.kind === "comment" || e.kind === "link" ? e.kind : "change",
      body: e.body ?? null, url: e.url ?? null, field: e.field ?? null, oldValue: e.old_value ?? null, newValue: e.new_value ?? null, createdAt: e.created_at,
    })),
    commitmentSteps: (csR.error ? [] : csR.data ?? []).map((x: Row): CommitmentStep => ({
      id: x.id, commitmentId: x.commitment_id, title: x.title ?? "", done: !!x.done, doneAt: x.done_at ?? null,
      sortOrder: Number(x.sort_order) || 0, createdBy: x.created_by ?? null, createdAt: x.created_at,
      ownerId: x.owner_id ?? null, dueDate: x.due_date ?? null, note: x.note ?? null,
      progress: !x.done && ["in_progress", "blocked", "cancelled"].includes(x.progress) ? x.progress : null,
    })),
    formulas: (mfR.error ? [] : mfR.data ?? []).map((f: Row): MetricFormula => ({
      id: f.id, elementId: f.element_id, op: (["sum", "avg", "diff", "ratio", "pct"].includes(f.op) ? f.op : "sum") as FormulaOp,
      inputs: (Array.isArray(f.inputs) ? f.inputs : []).map((i: Row) => ({ elementId: String(i.element_id), scopeId: i.scope_id ?? null })),
      updatedAt: f.updated_at ?? undefined,
    })),
    elementReviews: (erR.error ? [] : erR.data ?? []).map((r: Row): ElementReview => ({
      id: r.id, sessionId: r.session_id, elementScopeId: r.element_scope_id,
      takeaways: Array.isArray(r.takeaways) ? r.takeaways.filter((x: unknown) => typeof x === "string") : [],
      actions: Array.isArray(r.actions) ? r.actions.filter((x: unknown) => typeof x === "string") : [],
      updatedBy: r.updated_by ?? null, updatedAt: r.updated_at ?? undefined,
    })),
    results: (resR.data ?? []).map((r: Row): Result => ({
      id: r.id, elementScopeId: r.element_scope_id, year: r.year, month: r.month, value: num(r.value), log: r.log ?? undefined,
      evidenceUrl: r.evidence_url ?? undefined, loadedBy: r.loaded_by ?? undefined, loadedAt: r.loaded_at ?? undefined,
    })),
    invitations: (invR.data ?? []).map((i: Row): Invitation => ({
      id: i.id, email: i.email, role: uiRole(i.role), managerId: i.manager_id ?? null, title: i.title ?? undefined,
      status: i.status === "pending" && new Date(i.expires_at) < new Date() ? "revoked" : i.status === "accepted" ? "accepted" : i.status === "pending" ? "pending" : "revoked",
      createdAt: i.created_at, token: i.token,
      name: i.full_name ?? undefined, employeeNumber: i.employee_number ?? undefined, area: i.area ?? undefined, managerEmail: i.manager_email ?? undefined,
    })),
    // Si aún no corre la migración 0008, las tablas existen pero vacías: no se rompe nada.
    sessions: (sesR.error ? [] : sesR.data ?? []).map((x: Row): Session => ({
      id: x.id, kind: (["wtm", "rv", "qsr", "asp"].includes(x.kind) ? x.kind : "wtw") as Session["kind"],
      decisions: x.decisions === undefined ? undefined : sanitizeDecisions(x.decisions), periodQuarter: x.period_quarter ?? undefined, participantId: x.participant_id ?? null, auto: !!x.auto, leaderId: x.leader_id ?? x.created_by ?? "", scheduledAt: x.scheduled_at,
      status: (["scheduled", "live", "review", "closed"].includes(x.status) ? x.status : "scheduled") as Session["status"],
      location: x.location ?? undefined, notes: x.notes ?? undefined, summary: x.summary ?? undefined,
      focus: Array.isArray(x.focus) ? x.focus.map(String) : [], periodYear: x.period_year ?? undefined, periodMonth: x.period_month ?? undefined,
      closedAt: x.closed_at ?? undefined, createdBy: x.created_by ?? undefined,
    })),
    commitments: (comR.error ? [] : comR.data ?? []).map((c: Row): Commitment => ({
      id: c.id, kind: c.kind === "support" ? "support" : "commitment", sessionId: c.session_id ?? null, ownerId: c.owner_id ?? "",
      requestedBy: c.requested_by ?? null, title: c.title, dueDate: c.due_date ?? null,
      status: (["open", "done", "missed", "cancelled"].includes(c.status) ? c.status : "open") as Commitment["status"],
      ...(c.progress === "in_progress" || c.progress === "blocked" ? { progress: c.status === "open" ? c.progress : null } : c.progress === null ? { progress: null } : {}),
      elementScopeId: c.element_scope_id ?? null, approved: c.approved !== false, note: c.note ?? undefined,
      createdBy: c.created_by ?? undefined, createdAt: c.created_at, doneAt: c.done_at ?? null,
      ...(c.project_id !== undefined ? { projectId: c.project_id ?? null, startDate: c.start_date ?? null } : {}),
    })),
    projectDetails: (pdR.error ? [] : pdR.data ?? []).map((x: Row): ProjectDetails => ({
      id: x.id, elementId: x.element_id, objective: x.objective ?? "", scope: x.scope_text ?? "", startDate: x.start_date ?? null, endDate: x.end_date ?? null,
      mechanisms: sanitizeMechanisms(x.mechanisms), updatedBy: x.updated_by ?? null, updatedAt: x.updated_at ?? undefined,
    })),
  } as StoreData;
}

export async function loadTenantList(sb: SupabaseClient, userId: string): Promise<TenantOption[]> {
  const db = sb.schema("metis");
  const r = await db.rpc("my_tenants");
  if (!r.error && Array.isArray(r.data)) {
    return (r.data as Row[]).map((t) => ({ id: t.tenant_id, name: t.name, role: t.role, logoUrl: t.logo_url, brandColor: t.brand_color }));
  }
  // Respaldo si aún no corre la migración 0005.
  const m = await db.from("memberships").select("tenant_id, role, tenants:tenants(name)").eq("user_id", userId).eq("active", true);
  return (m.data ?? []).map((x: Row) => {
    const t = Array.isArray(x.tenants) ? x.tenants[0] : x.tenants;
    return { id: x.tenant_id, name: t?.name ?? "Empresa", role: x.role };
  });
}


/** "oziel.lemont@x.mx" → "Oziel Lemont" (cuando la persona aún no pone su nombre). */
export function nameFromEmail(email?: string | null): string {
  const local = (email ?? "").split("@")[0].replace(/[0-9]+$/g, "");
  return local.split(/[._\-+]+/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ");
}
