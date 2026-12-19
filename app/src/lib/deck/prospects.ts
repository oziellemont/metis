/** Prospectos de la Consola (migración 0033). Sólo administrador mêtis: la base lo decide; aquí no hay permisos. */
import type { Lang } from "./types";
import type { ProspectLike } from "./build";
import type { Sb } from "@/lib/consulting/api";

export const STATUSES = ["new", "contacted", "in_conversation", "proposal", "won", "lost"] as const;
export type ProspectStatus = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<ProspectStatus, string> = {
  new: "Nuevo", contacted: "Contactado", in_conversation: "En conversación", proposal: "Propuesta", won: "Ganado", lost: "Perdido",
};

export interface ProspectRow extends ProspectLike {
  status: ProspectStatus; contact_email: string | null; consent: boolean; internal_notes: string | null;
  created_at: string; updated_at: string;
}

const COLS = "id,source,status,company,contact_name,contact_email,contact_title,industry,size,city,consent,lang,context,needs,goals,internal_notes,index_score,index_dims,index_version,index_at,index_retakes,index_prev,created_at,updated_at";

export type Out<T> = { ok: true; data: T } | { ok: false; error: string; missing?: boolean };

const fail = (m: string): { ok: false; error: string; missing?: boolean } =>
  /prospects|PGRST205|42P01|does not exist|schema cache/i.test(m)
    ? { ok: false, error: "Para ver los prospectos falta correr la migración 0033 en Supabase.", missing: true }
    : { ok: false, error: /permission|42501|row-level/i.test(m) ? "Sólo el administrador de mêtis puede hacer esto." : m };

export async function listProspects(sb: Sb): Promise<Out<ProspectRow[]>> {
  const r = await sb.schema("metis").from("prospects").select(COLS).order("created_at", { ascending: false }).limit(500);
  return r.error ? fail(r.error.message) : { ok: true, data: (r.data ?? []) as unknown as ProspectRow[] };
}

export async function getProspect(sb: Sb, id: string): Promise<Out<ProspectRow | null>> {
  const r = await sb.schema("metis").from("prospects").select(COLS).eq("id", id).maybeSingle();
  return r.error ? fail(r.error.message) : { ok: true, data: (r.data as unknown as ProspectRow) ?? null };
}

export interface ProspectEdit {
  status: ProspectStatus; lang: Lang; company: string; contact_name: string; contact_email: string; contact_title: string;
  industry: string; size: string; city: string; context: string; needs: string; goals: string; internal_notes: string;
}
const nn = (s: string) => (s.trim() === "" ? null : s.trim());

export async function saveProspect(sb: Sb, id: string, e: ProspectEdit): Promise<Out<null>> {
  const r = await sb.schema("metis").from("prospects").update({
    status: e.status, lang: e.lang, company: e.company.trim(), contact_name: nn(e.contact_name), contact_email: nn(e.contact_email), contact_title: nn(e.contact_title),
    industry: nn(e.industry), size: nn(e.size), city: nn(e.city), context: nn(e.context), needs: nn(e.needs), goals: nn(e.goals), internal_notes: nn(e.internal_notes),
  }).eq("id", id);
  return r.error ? fail(r.error.message) : { ok: true, data: null };
}

export async function createManualProspect(sb: Sb, e: Pick<ProspectEdit, "company" | "contact_name" | "contact_email" | "industry" | "lang">, userId: string | null): Promise<Out<string>> {
  const r = await sb.schema("metis").from("prospects").insert({
    source: "manual", company: e.company.trim(), contact_name: nn(e.contact_name), contact_email: nn(e.contact_email), industry: nn(e.industry), lang: e.lang, created_by: userId,
  }).select("id").single();
  return r.error ? fail(r.error.message) : { ok: true, data: (r.data as { id: string }).id };
}

export async function setStatus(sb: Sb, id: string, status: ProspectStatus): Promise<Out<null>> {
  const r = await sb.schema("metis").from("prospects").update({ status }).eq("id", id);
  return r.error ? fail(r.error.message) : { ok: true, data: null };
}

export async function deleteProspect(sb: Sb, id: string): Promise<Out<null>> {
  const r = await sb.schema("metis").from("prospects").delete().eq("id", id);
  return r.error ? fail(r.error.message) : { ok: true, data: null };
}
