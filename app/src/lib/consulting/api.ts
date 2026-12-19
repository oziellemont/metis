/**
 * Espacio de consultoría · acceso a datos (P1, migración 0032).
 * Todo pasa por Supabase con la sesión de la persona: la base decide qué puede ver y hacer (RLS y funciones).
 * Aquí no hay permisos: si la base dice que no, se muestra el mensaje y no se cambia nada.
 */
import { supabaseBrowser } from "@/lib/supabase/client";
import { friendlyError } from "./rules";
import type { StageId, StageState } from "./demo";

export type Sb = NonNullable<ReturnType<typeof supabaseBrowser>>;
export const db = (sb: Sb) => sb.schema("metis");

export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function run<T>(p: PromiseLike<{ data: any; error: { message: string } | null }>): Promise<Result<T>> {
  const r = await p;
  if (r.error) return { ok: false, error: friendlyError(r.error.message) };
  return { ok: true, data: r.data as T };
}

export interface PortfolioRow {
  engagement_id: string; tenant_id: string; tenant_name: string; name: string; kind: string; status: "active" | "paused" | "closed";
  stages: Record<StageId, StageState>; lead_id: string | null; lead_name: string | null; my_role: "lead" | "collaborator" | "admin" | null;
  in_review: number; changes: number; last_move: string | null;
}

export interface EngagementRow {
  id: string; tenant_id: string; name: string; kind: string; status: "active" | "paused" | "closed";
  stages: Record<StageId, StageState>; starts_on: string | null; ends_on: string | null; exec_team_size: number | null;
}

export interface People {
  tenant_name: string;
  team: { user_id: string; name: string | null; email: string | null; role: "lead" | "collaborator"; can_publish: boolean; active: boolean }[];
  members: { user_id: string; name: string | null; email: string | null; role: string; title: string | null }[];
  approvers: { id: string; user_id: string; name: string | null; deliverable_id: string | null }[];
  me: { lead: boolean; can_publish: boolean; platform_admin: boolean };
}

export interface Activity { id: string; template_id: string; stage: StageId; state: "pending" | "in_progress" | "done" | "not_applicable"; owner_id: string | null; due_on: string | null; criterion_met: boolean; updated_at: string }
export interface Evidence { id: string; activity_id: string | null; kind: "document" | "quote" | "data" | "observation" | "link"; title: string; body: string | null; source: string | null; url: string | null; visibility: "private" | "shared"; created_at: string }
export interface Note { id: string; activity_id: string | null; body: string; author_id: string | null; created_at: string }
export interface InfoRequest { id: string; title: string; holder: string | null; due_on: string | null; status: "requested" | "received" | "reviewed" | "missing"; evidence_id: string | null }
export interface Interview { id: string; person: string; role: string | null; held_on: string | null; status: "planned" | "done" | "cancelled"; notes: string | null; consent_transcript: boolean; consent_note: string | null; transcript: string | null }
export interface Finding { id: string; statement: string; dimension: number | null; kind: "symptom" | "problem" | "hypothesis" | "backed_cause"; impact: "high" | "medium" | "low"; priority: number; uncertainty: string | null; included: boolean; created_at: string }
export interface Decision { id: string; stage: StageId; title: string; decision: string; rationale: string | null; decided_by: string | null; decided_on: string | null; created_at: string }
export interface Deliverable { id: string; stage: StageId; kind: "diagnosis" | "blueprint" | "generic" | "alignment"; title: string; published_version: number | null }
export interface Version { id: string; deliverable_id: string; n: number; content: Record<string, unknown>; status: import("./rules").VersionStatus; submitted_at: string | null; submitted_by: string | null; updated_at: string }
export interface Review { id: string; version_id: string; reviewer_id: string | null; decision: "approved" | "changes"; comment: string | null; created_at: string }
export interface Opportunity { id: string; title: string; description: string | null; lever: import("./rules").Lever; segment: string | null; impact: number; confidence: number; ease: number; status: import("./rules").OppStatus; lae_id: string | null }
export interface Experiment { id: string; opportunity_id: string; hypothesis: string; metric: string; unit: string | null; baseline: number | null; target: number | null; result: number | null; owner: string | null; starts_on: string | null; ends_on: string | null; status: "designed" | "running" | "finished"; decision: import("./rules").ExpDecision | null; learning: string | null }

export interface MyReview { version_id: string; n: number; status: import("./rules").VersionStatus; deliverable_id: string; title: string; kind: string; engagement_id: string; engagement_name: string; tenant_name: string; submitted_at: string | null }

/** Lee todas las filas de una tabla del encargo (la base filtra por permiso). */
export function rows<T>(sb: Sb, table: string, eng: string, order = "created_at") {
  return run<T[]>(db(sb).from(table).select("*").eq("engagement_id", eng).order(order, { ascending: true }));
}
