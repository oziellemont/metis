/**
 * Presentaciones comerciales guardadas (D4, migración 0038): pitch y propuesta de un prospecto.
 * Cada versión es una fotografía de la ficha (sin correo ni notas internas) con su fecha de corte; se arma con las mismas
 * funciones puras que el pitch en vivo (build.ts) y encima van las ediciones de D3. Sin precios: la propuesta lleva el
 * alcance por etapas y los siguientes pasos (decisión 6 pendiente).
 */
import { CONTENIDO } from "@/components/site/sitio/contenido";
import { STAGES as METHOD } from "@/lib/consulting/demo";
import { LEVELS_EN } from "@/lib/indice/questions.en";
import { COPY, STAGES } from "./copy";
import { activeStages, buildProspectDeck, levelOf, type ProspectLike } from "./build";
import { applyEdits, type DeckEdits } from "./edits";
import { fit, plain, monthYear } from "./text";
import type { Deck, DeckSlide, Lang } from "./types";

export type CommercialKind = "pitch" | "proposal";
export type StageKey = "discover" | "design" | "align" | "execute" | "evolve";
export const STAGE_KEYS: StageKey[] = ["discover", "design", "align", "execute", "evolve"];
export type Audience = "board" | "ceo" | "managers";
export const AUDIENCES: { id: Audience; label: string; hint: string }[] = [
  { id: "board", label: "Consejo", hint: "Visión, riesgos y decisiones; poco detalle operativo." },
  { id: "ceo", label: "Director general", hint: "Prioridades, resultados y cómo se gobierna el cambio." },
  { id: "managers", label: "Mandos medios", hint: "Qué cambia en su día a día, quién hace qué y cómo se mide." },
];
export const AUDIENCE_LABEL: Record<Audience, string> = { board: "Consejo", ceo: "Director general", managers: "Mandos medios" };

export interface Proposal { stages?: StageKey[]; steps?: string[] }
export type Notes = Record<string, string>;
export const NOTE_MAX = 1000;
export const STEP_MAX = 200;
export const MAX_STEPS = 6;

export interface ProspectDeckRow {
  id: string; prospect_id: string; kind: CommercialKind; n: number; title: string; lang: Lang; cutoff: string;
  snapshot: ProspectLike; proposal: Proposal | null; edits: DeckEdits | null; notes: Notes | null; audience: Audience | null;
  status: "draft" | "ready"; created_at: string; created_by: string | null; edited_at: string | null; reviewed_at: string | null; reviewed_by: string | null;
}
export const PD_STATUS_LABEL = { draft: "Borrador", ready: "Revisada" } as const;
export const PD_KIND_LABEL: Record<CommercialKind, string> = { pitch: "Pitch", proposal: "Propuesta" };

const T = {
  es: {
    prop: "Propuesta", alcance: "Alcance propuesto", alcanceT: "Por dónde **empezamos.**", etapa: "Qué incluye cada etapa",
    etapaT: "Lo que se trabaja y **cómo se sabe que está listo.**", pasos: "Siguientes pasos", pasosT: "Cómo **arrancamos.**",
    paso: "Paso", listo: "Listo cuando", sugerida: "Etapas sugeridas por el resultado del Índice; se ajustan en la conversación.",
    elegida: "Alcance acordado con el equipo métis para esta propuesta.", colab: "colaboradores", contexto: "Lo que entendemos",
    contextoT: "El contexto de **{c}.**", necesidades: "Lo que buscan", necesidadesT: "Lo que **{c}** quiere lograr.", nec: "Necesidades", obj: "Objetivos",
    siguiente: "Siguiente paso", sinEtapas: "Sin etapas elegidas todavía.",
  },
  en: {
    prop: "Proposal", alcance: "Proposed scope", alcanceT: "Where we **start.**", etapa: "What each stage includes",
    etapaT: "What we work on and **how we know it is done.**", pasos: "Next steps", pasosT: "How we **get started.**",
    paso: "Step", listo: "Done when", sugerida: "Stages suggested by the Alignment Index result; to be confirmed together.",
    elegida: "Scope agreed with the mêtis team for this proposal.", colab: "employees", contexto: "What we understand",
    contextoT: "The context at **{c}.**", necesidades: "What they are looking for", necesidadesT: "What **{c}** wants to achieve.", nec: "Needs", obj: "Goals",
    siguiente: "Next step", sinEtapas: "No stages selected yet.",
  },
} as const;

/** La pregunta y el criterio de aceptación de cada etapa en inglés (en español salen del documento rector, demo.ts). */
const METHOD_EN: Record<StageKey, { question: string; done: string }> = {
  discover: { question: "Where are we and what is holding us back?", done: "Each gap is backed by evidence and the CEO approves the report." },
  design: { question: "Where are we going and what will we master?", done: "The BHAG fits in one sentence with a number and a date, and each strategic focus has an indicator and an owner." },
  align: { question: "Who moves what, and how is it measured?", done: "Every indicator has one owner and one source, and every scorecard adds up to 100% and is approved." },
  execute: { question: "Are we doing what we said?", done: "Data is loaded on time and every review ends with recorded commitments." },
  evolve: { question: "What do we adjust and where do we grow?", done: "Each initiative is accelerated, kept, paused or stopped, with an owner for each decision." },
};

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");

/** Etapas sugeridas por el Índice del prospecto (o ninguna si no lo contestó). */
export function suggestedStages(p: ProspectLike): StageKey[] {
  const score = p.index_score;
  if (score === null || score < 0 || score > 100) return [];
  const lvl = levelOf(score);
  const phase = p.lang === "en" ? LEVELS_EN[lvl.min].phase : lvl.phase;
  return activeStages(phase).map((i) => STAGE_KEYS[i]);
}

/** Alcance limpio: etapas conocidas, sin repetir y en el orden del método; pasos recortados (máximo 6). */
export function cleanProposal(p: Proposal | null | undefined): Proposal {
  const st = new Set((p?.stages ?? []).filter((s): s is StageKey => STAGE_KEYS.includes(s as StageKey)));
  const stages = STAGE_KEYS.filter((s) => st.has(s));
  const steps = (p?.steps ?? []).map((s) => String(s).replace(/\s+/g, " ").trim().slice(0, STEP_MAX)).filter(Boolean).slice(0, MAX_STEPS);
  const out: Proposal = {};
  if (stages.length) out.stages = stages;
  if (steps.length) out.steps = steps;
  return out;
}

/** Propuesta comercial: alcance por etapas y siguientes pasos. Sin precios, sin IA, sin inventar nada. */
export function buildProposalDeck(p: ProspectLike, proposal: Proposal | null | undefined, now: Date = new Date()): Deck {
  const lang = p.lang, k = COPY[lang], t = T[lang], c = CONTENIDO[lang];
  const company = plain(p.company).trim();
  const pr = cleanProposal(proposal);
  const chosen = pr.stages ?? suggestedStages(p);
  const meta = [p.industry ? plain(p.industry) : "", p.city ? plain(p.city) : ""].filter(Boolean).join(" · ");
  const slides: DeckSlide[] = [
    { t: "cover", label: lang === "en" ? "Cover" : "Portada", kicker: `${t.prop} · ${company}`, title: k.hero, subtitle: meta || undefined, meta: monthYear(now, lang), photo: "cordillera-alba" },
  ];
  const ctx = fit(p.context, 520);
  if (ctx) slides.push({ t: "statement", label: lang === "en" ? "Context" : "Contexto", kicker: t.contexto, title: fill(t.contextoT, { c: company }), body: plain(ctx) });
  const nec = fit(p.needs, 420), goals = fit(p.goals, 420);
  if (nec || goals) {
    const blocks: { label: string; text: string }[] = [];
    if (nec) blocks.push({ label: t.nec, text: plain(nec) });
    if (goals) blocks.push({ label: t.obj, text: plain(goals) });
    slides.push({ t: "blocks", label: t.necesidades, kicker: t.necesidades, title: fill(t.necesidadesT, { c: company }), blocks });
  }
  slides.push({
    t: "route", label: t.alcance, kicker: t.alcance, title: t.alcanceT,
    steps: STAGES.map((s, i) => ({ name: s, text: c.enfoque[i][1] })),
    active: chosen.map((s) => STAGE_KEYS.indexOf(s)),
    source: chosen.length ? (pr.stages ? t.elegida : t.sugerida) : t.sinEtapas,
  });
  if (chosen.length) {
    slides.push({
      t: "blocks", label: t.etapa, kicker: t.etapa, title: t.etapaT,
      blocks: chosen.slice(0, 3).map((s) => {
        const m = METHOD.find((x) => x.id === s)!;
        return lang === "en"
          ? { label: m.name, text: `${METHOD_EN[s].question}\n${t.listo}: ${METHOD_EN[s].done}` }
          : { label: m.name, text: `${m.question}\n${t.listo}: ${m.acceptance.slice(0, 2).join("; ").toLowerCase()}.` };
      }),
    });
    if (chosen.length > 3) {
      slides.push({
        t: "blocks", label: `${t.etapa} (2)`, kicker: t.etapa, title: t.etapaT,
        blocks: chosen.slice(3).map((s) => {
          const m = METHOD.find((x) => x.id === s)!;
          return lang === "en"
            ? { label: m.name, text: `${METHOD_EN[s].question}\n${t.listo}: ${METHOD_EN[s].done}` }
            : { label: m.name, text: `${m.question}\n${t.listo}: ${m.acceptance.slice(0, 2).join("; ").toLowerCase()}.` };
        }),
      });
    }
  }
  if (pr.steps?.length) {
    slides.push({ t: "grid", label: t.pasos, kicker: t.pasos, title: t.pasosT, items: pr.steps.map((s, i) => ({ title: `${t.paso} ${i + 1}`, text: plain(s) })) });
  }
  slides.push({ t: "closing", label: lang === "en" ? "Closing" : "Cierre", kicker: t.siguiente, title: k.cierre, body: k.cierreText, signature: k.firma, photo: "cumbre-noche" });
  return { id: `proposal-${p.id}`, kind: "prospect", name: `${t.prop} · ${company}`, lang, cutoff: now.toISOString(), slides };
}

/** La versión armada desde su fotografía, sin ediciones (para el editor). */
export function baseDeckOf(row: Pick<ProspectDeckRow, "id" | "kind" | "n" | "snapshot" | "proposal" | "cutoff" | "title">): Deck {
  const now = new Date(row.cutoff);
  const d = row.kind === "proposal" ? buildProposalDeck(row.snapshot, row.proposal, now) : buildProspectDeck(row.snapshot, now);
  return { ...d, id: `pd-${row.id}`, name: `${plain(row.title)} · v${row.n}` };
}

/** Tal como se presenta, se imprime y se ve por enlace. */
export function commercialDeckOf(row: Pick<ProspectDeckRow, "id" | "kind" | "n" | "snapshot" | "proposal" | "cutoff" | "title" | "edits">): Deck {
  return applyEdits(baseDeckOf(row), row.edits);
}

/** Notas limpias: sólo claves que existen, texto recortado, sin vacías. */
export function cleanNotes(keys: string[], n: Notes | null | undefined): Notes {
  const ok = new Set(keys);
  const out: Notes = {};
  for (const [k, v] of Object.entries(n ?? {})) {
    if (!ok.has(k) || typeof v !== "string") continue;
    const t = v.replace(/\r/g, "").trim().slice(0, NOTE_MAX);
    if (t) out[k] = t;
  }
  return out;
}

/** Enlace público de una versión. */
export const linkUrl = (origin: string, token: string) => `${origin.replace(/\/$/, "")}/presentacion/${token}`;
export const isToken = (s: string) => /^[0-9a-f]{64}$/.test(s);

/** Mensajes de la base en palabras. */
export function pdError(msg: string | null | undefined): string {
  const m = String(msg ?? "");
  if (/prospect_decks|deck_ai|pd_[a-z_]+|cw_deck_notes|PGRST202|PGRST205|42P01|could not find the function|schema cache/i.test(m) && !/VALIDACION|VERSION|IA_/.test(m)) {
    return "Falta correr la migración 0038 en Supabase.";
  }
  if (/forbidden|42501|row-level|permission denied/i.test(m)) return "Sólo el administrador de mêtis puede hacer esto.";
  const known = m.match(/(?:VALIDACION|VERSION|IA_[A-Z_]+|SIN_CONTEXTO|CW): ?(.*)$/s);
  if (known) return known[1].trim();
  return m || "No se pudo guardar.";
}
export const isMissing0038 = (m: string | null | undefined) => pdError(m) === "Falta correr la migración 0038 en Supabase.";
