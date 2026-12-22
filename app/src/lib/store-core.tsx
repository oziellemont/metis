"use client";
/**
 * Contrato común del store de mêtis. Lo implementan dos proveedores:
 *  - DemoProvider (store.tsx): datos ficticios en memoria + localStorage.
 *  - SupabaseProvider (store-supabase.tsx): datos reales de la empresa activa,
 *    aislados por RLS en Supabase. Lo que guarda un usuario lo ven sus compañeros.
 * Las pantallas sólo conocen `useMetis()`, así que no cambian entre modos.
 */
import { createContext, useContext } from "react";
import type { DemoData } from "./demo/seed";
import type {
  Commitment, CommitmentEvent, CommitmentStep, MetricFormula, Session, Element, ElementScope, Invitation, LAE, ReminderSettings, RvSettings, Result, Scope, ScopeType, Scorecard, ScorecardItem,
  ScorecardStatus, StrategicObjective, Tenant, Unit, User,
} from "./domain/types";
import { REVIEW_MAX_ACTIONS, REVIEW_MAX_TAKEAWAYS } from "./domain/types";
import { attainment, findResult, traffic, weightFor, weightedAttainment, type ItemEvaluation } from "./domain/scoring";
import { fmtWithUnit } from "./labels";
import type { CausalLink } from "./strategy/causal";
import type { DeletionTarget } from "./domain/deletion";
import type { ProjectDetails } from "./domain/projects";

export type StoreData = DemoData;

export interface TenantOption { id: string; name: string; role: string; logoUrl?: string | null; brandColor?: string | null }

export interface OrgImportRow { email: string; name: string | null; title: string | null; employee_number: string | null; area: string | null; manager_email: string | null; role: "member" | "manager" | "admin" }
export interface OrgImportResult { ok: boolean; error?: string; invited: { email: string; invitationId: string }[]; updated: number }

export interface MetisStore extends StoreData {
  mode: "demo" | "supabase";
  /** Empresas a las que pertenece el usuario (portal activo = tenant). */
  tenants: TenantOption[];
  switchTenant: (tenantId: string) => void;
  isPlatformAdmin: boolean;
  /** Último error al guardar (se muestra en un aviso). */
  syncError: string | null;
  clearSyncError: () => void;
  saving: boolean;

  year: number;
  month: number;
  currentUserId: string;
  setMonth: (m: number) => void;
  setCurrentUser: (id: string) => void;
  /** Guarda o actualiza el dato real de un elemento-alcance (lo hace el Owner). */
  saveResult: (elementScopeId: string, month: number, value: number, log?: string) => { affected: ScorecardItem[]; blocked?: string };
  /** Define cómo se calcula un indicador (sólo administrador). Los datos se recalculan solos. */
  saveFormula: (f: MetricFormula) => { ok: boolean; reason?: string };
  /** Quita la fórmula: el indicador vuelve a capturarse a mano. */
  removeFormula: (elementId: string) => void;
  /** Cierre de periodo (sólo admin): el mes queda congelado. */
  closePeriod: (month: number) => { ok: boolean; reason?: string };
  /** Reabrir un mes cerrado (sólo admin, con motivo). */
  reopenPeriod: (month: number, reason: string) => { ok: boolean; reason?: string };
  /** Cambia el estado de un scorecard registrando historial. */
  transition: (scorecardId: string, action: ScorecardStatus, byUserId: string, note?: string) => void;
  createScorecard: (userId: string) => void;
  updateItem: (item: ScorecardItem) => void;
  addItem: (item: ScorecardItem) => void;
  removeItem: (itemId: string) => void;
  upsertElement: (el: Element) => void;
  /** Medir un elemento en un alcance con su Owner. */
  upsertElementScope: (es: ElementScope) => void;
  addScope: (s: Scope) => void;
  addScopeType: (t: ScopeType) => void;
  /** Borra un KPI/proyecto del catálogo, un «medir aquí» o un alcance (con sus renglones de scorecard y datos). */
  removeCatalog: (t: DeletionTarget) => void;
  /** Borra un tipo de alcance si ningún alcance lo usa. */
  removeScopeType: (typeId: string) => { ok: boolean; reason?: string };
  upsertObjective: (o: StrategicObjective) => void;
  /** Borra un objetivo/MEGA. Si se indica `moveLaesTo`, sus LAE se pasan antes a esa MEGA (así no se pierde nada). */
  removeObjective: (id: string, moveLaesTo?: string) => void;
  upsertLae: (l: LAE) => void;
  /** Borra una LAE. Si tiene KPIs/proyectos, se mueven a `moveElementsTo` (obligatorio en ese caso). */
  removeLae: (id: string, moveElementsTo?: string) => { ok: boolean; reason?: string };
  /** Catálogo de unidades (editable por el cliente). */
  upsertUnit: (u: Unit) => void;
  removeUnit: (unitId: string) => { ok: boolean; reason?: string };
  unitOf: (el: Element) => Unit | undefined;
  /** Formatea un valor con la unidad del elemento (símbolo, posición y decimales del catálogo). */
  fmt: (v: number | null | undefined, el: Element) => string;
  /** Usuario por id; si no existe devuelve un marcador "Sin asignar" (nunca undefined). */
  userOf: (id: string | null | undefined) => User;
  /** Búsquedas seguras: nunca devuelven undefined (marcador si el registro ya no existe). */
  esOf: (id: string | null | undefined) => ElementScope;
  elementOf: (id: string | null | undefined) => Element;
  scopeOf: (id: string | null | undefined) => Scope;
  laeOf: (id: string | null | undefined) => LAE;
  scorecardOf: (id: string | null | undefined) => Scorecard;
  /** Acceso al círculo de la empresa. */
  invite: (inv: Omit<Invitation, "id" | "status" | "createdAt">) => Invitation;
  revokeInvitation: (id: string) => void;
  /** Importa un organigrama: invita a los nuevos y actualiza a quienes ya están. */
  importOrg: (rows: OrgImportRow[]) => Promise<OrgImportResult>;
  regenerateJoinCode: () => Promise<string>;
  updateMember: (userId: string, patch: { role?: User["role"]; managerId?: string | null; title?: string }) => void;
  updateReminders: (r: ReminderSettings) => void;
  /** Revisiones Verticales automáticas (1 a 1). */
  updateRv: (r: RvSettings) => void;
  /** Relaciones causa-efecto del mapa de alineación (sólo admin). */
  updateCausal: (links: CausalLink[]) => void;
  /** Sesiones WTW/WTM: crear o actualizar (agenda, estado, notas, resumen, focos). */
  upsertSession: (s: Session) => void;
  removeSession: (sessionId: string) => void;
  /** Compromisos y solicitudes de apoyo. */
  upsertCommitment: (c: Commitment) => void;
  removeCommitment: (id: string) => void;
  /** Comentario o enlace (adjunto por liga) en un compromiso. Requiere la migración 0027. */
  addCommitmentNote: (commitmentId: string, note: { kind: "comment" | "link"; body?: string; url?: string }) => void;
  removeCommitmentNote: (eventId: string) => void;
  /** Subcompromisos (pasos) de un compromiso. Requiere la migración 0039. */
  upsertStep: (x: CommitmentStep) => void;
  removeStep: (id: string) => void;
  /** Ficha del proyecto (objetivo SMART, alcance, fechas, mecanismos). Admin o dueño. Requiere la migración 0042. */
  upsertProjectDetails: (pd: ProjectDetails) => { ok: boolean; reason?: string };
  /** Key Takeaways / Key Actions de un indicador o proyecto en una sesión (migración 0028). */
  saveElementReview: (sessionId: string, elementScopeId: string, patch: { takeaways: string[]; actions: string[] }) => void;
  /** El líder aprueba la sesión: queda cerrada y sus borradores se vuelven tareas. */
  approveSession: (sessionId: string, summary?: string) => void;
  reset: () => void;
  // helpers derivados
  evaluate: (item: ScorecardItem, month?: number) => ItemEvaluation;
  scorecardAttainment: (scorecardId: string, month?: number) => ReturnType<typeof weightedAttainment>;
}

export const MetisCtx = createContext<MetisStore | null>(null);

export function useMetis(): MetisStore {
  const s = useContext(MetisCtx);
  if (!s) throw new Error("useMetis debe usarse dentro de <MetisProvider>");
  return s;
}

/** Identificador único para registros nuevos (válido como uuid en Postgres). */
export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Limpia una revisión: quita renglones vacíos y respeta los máximos (5 takeaways, 5 acciones). */
export function cleanReview(p: { takeaways: string[]; actions: string[] }): { takeaways: string[]; actions: string[] } {
  const tidy = (a: string[], max: number) => a.map((x) => x.trim()).filter(Boolean).slice(0, max).map((x) => x.slice(0, 400));
  return { takeaways: tidy(p.takeaways, REVIEW_MAX_TAKEAWAYS), actions: tidy(p.actions, REVIEW_MAX_ACTIONS) };
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return ((parts[0][0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : parts[0][1] ?? "")).toUpperCase();
}

export const UNKNOWN_USER: User = { id: "", name: "Sin asignar", title: "", initials: "?", role: "collaborator" };
export const MISSING_ES: ElementScope = { id: "", elementId: "", scopeId: "", ownerUserId: "" };
export const MISSING_ELEMENT: Element = { id: "", type: "kpi", name: "(elemento eliminado)", formula: "", unit: "", direction: "up", laeId: "", allowedScopeTypeIds: [] };
export const MISSING_SCOPE: Scope = { id: "", typeId: "", name: "—" };
export const MISSING_LAE: LAE = { id: "", objectiveId: "", name: "Sin LAE", color: "#94A3B8" };
export const MISSING_SCORECARD: Scorecard = { id: "", userId: "", year: 0, status: "draft", approverId: "", history: [] };

/** Helpers derivados que no dependen de dónde vienen los datos. */
export function deriveHelpers(data: Pick<StoreData, "elementScopes" | "elements" | "results" | "scorecardItems" | "units" | "users" | "scopes" | "laes" | "scorecards">, year: number, month: number) {
  const elementOf = (esId: string): Element | undefined => {
    const es = data.elementScopes.find((x) => x.id === esId);
    return es ? data.elements.find((e) => e.id === es.elementId) : undefined;
  };
  const evaluate = (item: ScorecardItem, m = month): ItemEvaluation => {
    const el = elementOf(item.elementScopeId);
    const r = findResult(data.results, item.elementScopeId, year, m);
    const v = r?.value ?? null;
    const dir = el?.direction ?? "up";
    return { item, value: v, traffic: traffic(v, item.targets, dir), attainment: attainment(v, item.targets, dir), weight: weightFor(item, m) };
  };
  const scorecardAttainment = (scId: string, m = month) =>
    weightedAttainment(data.scorecardItems.filter((i) => i.scorecardId === scId).map((i) => evaluate(i, m)));
  const unitOf = (el: Element) => data.units.find((u) => u.id === el.unitId) ?? data.units.find((u) => u.symbol === el.unit);
  const fmt = (v: number | null | undefined, el: Element) => fmtWithUnit(v, unitOf(el), el.unit);
  const userOf = (id: string | null | undefined): User => (id && data.users.find((u) => u.id === id)) || UNKNOWN_USER;
  const esOf = (id: string | null | undefined) => (id && data.elementScopes.find((x) => x.id === id)) || MISSING_ES;
  const elementById = (id: string | null | undefined) => (id && data.elements.find((x) => x.id === id)) || MISSING_ELEMENT;
  const scopeOf = (id: string | null | undefined) => (id && data.scopes.find((x) => x.id === id)) || MISSING_SCOPE;
  const laeOf = (id: string | null | undefined) => (id && data.laes.find((x) => x.id === id)) || MISSING_LAE;
  const scorecardOf = (id: string | null | undefined) => (id && data.scorecards.find((x) => x.id === id)) || MISSING_SCORECARD;
  return { evaluate, scorecardAttainment, unitOf, fmt, userOf, esOf, elementOf: elementById, scopeOf, laeOf, scorecardOf };
}

export type { Tenant, Result, Scorecard };
