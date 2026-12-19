/**
 * Espacio de consultoría · reglas puras (P1).
 * Las mismas reglas que valida la base (migración 0032) para avisar antes de guardar o enviar.
 * La base es la autoridad: si cambia una regla allá, se cambia aquí y en su prueba.
 */
import { DIMENSIONS, QUESTIONS, score, type Answers } from "@/lib/indice/questions";
import type { StageId, StageState } from "./demo";

export type VersionStatus = "draft" | "in_review" | "changes" | "approved" | "published" | "superseded";

export const VERSION_LABEL: Record<VersionStatus, string> = {
  draft: "Borrador", in_review: "En validación", changes: "Cambios solicitados", approved: "Aprobada (sin publicar)",
  published: "Publicada", superseded: "Sustituida",
};
export const VERSION_TONE: Record<VersionStatus, string> = {
  draft: "bg-slate-100 text-slate-600", in_review: "bg-sky-soft text-sky", changes: "bg-amber-soft text-amber-800",
  approved: "bg-indigo-soft text-indigo", published: "bg-mint-soft text-sob", superseded: "bg-slate-100 text-slate-400",
};

// ------------------------------------------------------------- Blueprint ---
export interface BlueprintLae { name: string; description?: string; official_id?: string | null }
export interface Blueprint {
  mega: { name: string; horizon: string; description?: string; official_id?: string | null };
  laes: BlueprintLae[];
  /** Lo que la empresa decide dejar de hacer (lista de renuncias). No se publica: queda en el entregable. */
  renuncias?: string[];
}

export function emptyBlueprint(): Blueprint {
  return { mega: { name: "", horizon: "" }, laes: [], renuncias: [] };
}

/** Misma regla que metis.cw_blueprint_errors (sin la parte de «ya no existe en el portal», que sólo sabe la base). */
export function blueprintErrors(b: Blueprint): string[] {
  const errs: string[] = [];
  const name = (b.mega?.name ?? "").trim();
  if (!name) errs.push("Falta el texto de la MEGA");
  else if (name.length > 300) errs.push("La MEGA debe caber en una frase (300 caracteres como máximo)");
  else if (!/[0-9]/.test(name)) errs.push("La MEGA debe tener un número medible");
  const hz = String(b.mega?.horizon ?? "");
  if (!/^[0-9]{4}$/.test(hz) || +hz < 2000 || +hz > 2100) errs.push("La MEGA necesita un año objetivo");
  const laes = b.laes ?? [];
  if (laes.length < 3 || laes.length > 5) errs.push("Deben ser de 3 a 5 LAE");
  const seen = new Set<string>();
  for (const l of laes) {
    const n = (l.name ?? "").trim().toLowerCase();
    if (!n) errs.push("Hay una LAE sin nombre");
    else if (n.length > 120) errs.push("El nombre de una LAE es demasiado largo");
    else if (seen.has(n)) errs.push(`LAE repetida: ${l.name}`);
    else seen.add(n);
  }
  return errs;
}

/** Blueprint inicial a partir de la estrategia vigente del portal (para no partir de cero ni duplicar). */
export function blueprintFromOfficial(s: OfficialStrategy | null): Blueprint {
  if (!s || s.objectives.length === 0) return emptyBlueprint();
  const o = s.objectives[0];
  return {
    mega: { name: o.name, horizon: o.horizon ? String(o.horizon) : "", description: o.description ?? "", official_id: o.id },
    laes: s.laes.filter((l) => l.objective_id === o.id).map((l) => ({ name: l.name, description: l.description ?? "", official_id: l.id })),
    renuncias: [],
  };
}

export interface OfficialStrategy {
  objectives: { id: string; name: string; horizon: number | null; description: string | null }[];
  laes: { id: string; objective_id: string | null; name: string; description: string | null }[];
}

export interface PlanOp { op: "create" | "update" | "same" | "keep"; entity: "mega" | "lae" | "scope" | "element" | "owner" | "scorecard"; id?: string; before?: string; after?: string; before_horizon?: number; after_horizon?: number; detail?: string }
export const PLAN_ENTITY: Record<PlanOp["entity"], string> = { mega: "MEGA", lae: "LAE", scope: "Alcance", element: "Indicador", owner: "Owner", scorecard: "Scorecard" };
export const OP_LABEL: Record<PlanOp["op"], string> = { create: "Se crea", update: "Se actualiza", same: "Sin cambio", keep: "Se conserva" };

// ----------------------------------------------------------------- Índice ---
export interface IndexResponse { id: string; respondent: string; role: string | null; answers: Record<string, number>; indice_version: string }

const toAnswers = (a: Record<string, number>): Answers =>
  Object.fromEntries(Object.entries(a).map(([k, v]) => [Number(String(k).replace(/^q/, "")), Number(v)])) as Answers;

export const isComplete = (a: Record<string, number>) => QUESTIONS.every((q) => Number.isFinite(toAnswers(a)[q.id]));

/**
 * Consolida las respuestas del equipo directivo con las MISMAS reglas del Índice público (score()):
 * cada persona se califica igual que en /indice y el encargo muestra el promedio por dimensión,
 * la dispersión (la mayor diferencia entre dos personas) y la dimensión más débil.
 */
export function consolidateIndex(rows: IndexResponse[]) {
  const done = rows.filter((r) => isComplete(r.answers));
  if (done.length === 0) return null;
  const each = done.map((r) => ({ id: r.id, respondent: r.respondent, s: score(toAnswers(r.answers)) }));
  const dims = DIMENSIONS.map((d, i) => {
    const vals = each.map((e) => e.s.dims[i].pct);
    const avg = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
    return { dim: d, avg, min: Math.min(...vals), max: Math.max(...vals), spread: Math.max(...vals) - Math.min(...vals) };
  });
  const total = Math.round(dims.reduce((a, d) => a + d.avg, 0) / dims.length);
  const weakest = [...dims].sort((a, b) => a.avg - b.avg)[0];
  const widest = [...dims].sort((a, b) => b.spread - a.spread)[0];
  return { n: done.length, pending: rows.length - done.length, total, dims, weakest, widest, each };
}

/** Criterio de aceptación de Discover: al menos el 80 % del equipo directivo respondió. */
export function coverage(responded: number, team: number) {
  if (team <= 0) return { pct: 0, ok: false };
  const pct = Math.round((responded / team) * 100);
  return { pct, ok: pct >= 80 };
}

// --------------------------------------------------------------- Growth ---
export type Lever = "acquisition" | "activation" | "retention" | "monetization" | "referral" | "efficiency";
export const LEVER_LABEL: Record<Lever, string> = {
  acquisition: "Adquisición", activation: "Activación", retention: "Retención", monetization: "Monetización", referral: "Recomendación", efficiency: "Eficiencia comercial",
};
export type OppStatus = "idea" | "prioritized" | "testing" | "adopted" | "discarded";
export const OPP_LABEL: Record<OppStatus, string> = { idea: "Idea", prioritized: "Priorizada", testing: "En prueba", adopted: "Adoptada", discarded: "Descartada" };

/** Prioridad ICE (impacto × confianza × facilidad, cada uno de 1 a 5): de 1 a 125. */
export const ice = (o: { impact: number; confidence: number; ease: number }) => o.impact * o.confidence * o.ease;

export function rankOpportunities<T extends { impact: number; confidence: number; ease: number; status: OppStatus; title: string }>(rows: T[]): T[] {
  const closed = (s: OppStatus) => s === "adopted" || s === "discarded";
  return [...rows].sort((a, b) => Number(closed(a.status)) - Number(closed(b.status)) || ice(b) - ice(a) || a.title.localeCompare(b.title));
}

export type ExpDecision = "scale" | "iterate" | "pause" | "discard";
export const DECISION_LABEL: Record<ExpDecision, string> = { scale: "Escalar", iterate: "Iterar", pause: "Pausar", discard: "Descartar" };

/** Cambio del resultado contra la línea base, en % (null si no se puede calcular). */
export function lift(baseline: number | null, result: number | null): number | null {
  if (baseline == null || result == null || !Number.isFinite(baseline) || !Number.isFinite(result) || baseline === 0) return null;
  return Math.round(((result - baseline) / Math.abs(baseline)) * 1000) / 10;
}

/** ¿Alcanzó la meta? Respeta la dirección (si la meta está debajo de la base, se busca bajar). */
export function reachedTarget(baseline: number | null, target: number | null, result: number | null): boolean | null {
  if (baseline == null || target == null || result == null) return null;
  return target >= baseline ? result >= target : result <= target;
}

/** Misma regla que la base: decidir exige experimento terminado, resultado y aprendizaje escrito. */
export function decisionBlockers(e: { status: string; result: number | null; learning: string | null }): string[] {
  const b: string[] = [];
  if (e.status !== "finished") b.push("Marca el experimento como terminado");
  if (e.result == null) b.push("Captura el resultado");
  if ((e.learning ?? "").trim().length < 5) b.push("Escribe el aprendizaje");
  return b;
}

// --------------------------------------------------------------- etapas ---
const ORDER: StageId[] = ["discover", "design", "align", "execute", "evolve"];

/** Etapa en la que conviene abrir el encargo: la primera en curso; si no, la primera pendiente contratada. */
export function focusStage(stages: Record<StageId, StageState>): StageId {
  return ORDER.find((s) => stages[s] === "in_progress") ?? ORDER.find((s) => stages[s] === "pending") ?? "discover";
}

/** Convierte los errores de la base en frases para la persona (sin códigos). */
export function friendlyError(msg: string | undefined | null): string {
  const m = String(msg ?? "");
  if (/forbidden|42501|row-level security|permission denied/i.test(m)) return "No tienes permiso para hacer esto en este encargo.";
  const known = m.match(/(?:VALIDACION|VERSION|CONFLICTO|CW|NO_CUENTA|IA_[A-Z_]+|SIN_CONTEXTO): ?(.*)$/s);
  if (known) return known[1].trim().replace(/ · /g, " · ");
  if (/cw_interviews_consent/.test(m)) return "Para guardar una transcripción hace falta el consentimiento y anotar cómo se obtuvo.";
  if (/cw_experiments_decision/.test(m)) return "Para decidir, el experimento debe estar terminado, con resultado y aprendizaje.";
  if (/cw_assignments_one_lead/.test(m)) return "Este encargo ya tiene un consultor líder.";
  if (/duplicate key|unique/i.test(m)) return "Ese registro ya existe.";
  if (/cw_official_alignment|cw_deliverables_kind_check/.test(m)) return "Falta correr la migración 0034 en Supabase.";
  if (/PGRST202|could not find the function|does not exist/i.test(m)) return "Falta correr la migración 0032 en Supabase.";
  return m || "No se pudo guardar.";
}
