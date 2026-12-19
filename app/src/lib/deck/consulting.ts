/**
 * Presentaciones de consultoría por etapa (D2). Función pura: misma fotografía → mismas láminas.
 * La fotografía la arma la base (migración 0035, cw_deck_snapshot) con su fecha de corte y ya viene sin lo privado:
 * sin notas, entrevistas, transcripciones, evidencia privada ni nombres de quien respondió el Índice.
 * Aquí sólo se acomoda en láminas; nada se inventa. Si falta un dato, la lámina lo dice.
 */
import { DIMENSIONS } from "@/lib/indice/questions";
import { ACTIVITIES, STAGES, type StageId } from "@/lib/consulting/demo";
import { consolidateIndex, ice, lift, reachedTarget, rankOpportunities, DECISION_LABEL, LEVER_LABEL, OPP_LABEL, type ExpDecision, type Lever, type OppStatus } from "@/lib/consulting/rules";
import { COPY } from "./copy";
import { levelOf } from "./build";
import { fit, plain, longDate } from "./text";
import type { Deck, DeckSlide } from "./types";
import { applyEdits, type DeckEdits } from "./edits";

export type DeckStage = StageId | "closing";
export const DECK_STAGES: DeckStage[] = ["discover", "design", "align", "execute", "evolve", "closing"];
export const DECK_STAGE_LABEL: Record<DeckStage, string> = {
  discover: "Discover", design: "Design", align: "Align", execute: "Execute", evolve: "Evolve", closing: "Cierre del encargo",
};

type Str = string | null | undefined;
export interface Snapshot {
  v: number;
  stage: DeckStage;
  engagement: { name: string; tenant: string; kind?: string; stages?: Record<string, string> };
  activities?: { template_id: string; stage: StageId; state: string; criterion_met: boolean }[];
  decisions?: { stage: StageId; title: string; decision: string; rationale: Str; decided_by: Str; decided_on: Str }[];
  index?: { team_size: number | null; responses: { answers: Record<string, number>; version: Str }[] };
  findings?: { statement: string; dimension: number | null; kind: string; impact: string; priority: number; uncertainty: Str;
    evidence: { kind: string; title: string; body: Str; source: Str }[]; private_evidence: number }[];
  diagnosis?: { n: number; status: string; title: string; approved_at: Str } | null;
  blueprint?: { n: number; status: string; approved_at: Str; mega: { name: Str; horizon: Str; description: Str }; laes: { name: Str; description: Str }[]; renuncias: unknown[] } | null;
  alignment?: { n: number; status: string; approved_at: Str; year: unknown;
    elements: { name: Str; type: Str; unit: Str; direction: Str; period: Str; new: boolean; lae: Str }[];
    owners: { element: Str; scope: Str; owner: Str; source: Str }[];
    scorecards: { person: Str; items: { element: Str; scope: Str; weight: unknown }[] }[] } | null;
  opportunities?: { title: string; lever: Lever; impact: number; confidence: number; ease: number; status: OppStatus; lae: Str }[];
  experiments?: { hypothesis: string; metric: string; unit: Str; baseline: number | null; target: number | null; result: number | null;
    status: string; decision: ExpDecision | null; learning: Str; starts_on: Str; ends_on: Str; opportunity: Str }[];
}

/** Estados de una versión (D3, migración 0036). Sin 0036 todas son borradores. */
export type DeckStatus = "draft" | "in_review" | "changes" | "approved";
export const DECK_STATUS_LABEL: Record<DeckStatus, string> = { draft: "Borrador", in_review: "En validación", changes: "Cambios solicitados", approved: "Aprobada" };
export const DECK_STATUS_TONE: Record<DeckStatus, string> = {
  draft: "bg-slate-100 text-slate-600", in_review: "bg-sky-soft text-sky", changes: "bg-amber-soft text-amber-800", approved: "bg-mint-soft text-sob",
};

export interface DeckRow {
  id: string; engagement_id: string; stage: DeckStage; n: number; title: string; cutoff: string; snapshot: Snapshot; created_at: string; created_by: string | null;
  /** D3: textos, orden y láminas ocultas. Las cifras siguen saliendo de la fotografía. */
  edits?: DeckEdits | null; status?: DeckStatus; submitted_at?: string | null; approved_at?: string | null;
}

const ORDER: StageId[] = ["discover", "design", "align", "execute", "evolve"];
const KIND: Record<string, string> = { symptom: "Síntoma", problem: "Problema", hypothesis: "Hipótesis", backed_cause: "Causa respaldada" };
const IMPACT: Record<string, string> = { high: "impacto alto", medium: "impacto medio", low: "impacto bajo" };
const PERIOD: Record<string, string> = { monthly: "mensual", bimonthly: "bimestral", quarterly: "trimestral", semiannual: "semestral", annual: "anual" };
const MAX = 6;

const s = (x: Str, max = 200) => plain(fit(x ?? "", max));
const more = (total: number, shown: number) => (total > shown ? ` Se muestran ${shown} de ${total}.` : "");
const num = (v: number | null, unit: Str) => (v == null ? "—" : `${v.toLocaleString("es-MX")}${unit ? ` ${plain(unit)}` : ""}`);

/** Arma la presentación de una etapa (o la de cierre) a partir de su fotografía. */
export function buildEngagementDeck(row: DeckRow): Deck {
  const snap = row.snapshot;
  const stage = row.stage;
  const closing = stage === "closing";
  const cut = longDate(new Date(row.cutoff), "es");
  const src = `Datos al ${cut}.`;
  const eng = s(snap.engagement?.name, 120) || "Encargo";
  const tenant = s(snap.engagement?.tenant, 80);
  const has = (st: StageId) => closing || stage === st;
  const contracted = (st: StageId) => !["not_contracted", "not_applicable"].includes(snap.engagement?.stages?.[st] ?? "pending");
  const info = closing ? null : STAGES.find((x) => x.id === stage)!;

  const slides: DeckSlide[] = [{
    t: "cover", label: "Portada", photo: closing ? "cumbre-nevada" : "cordillera-alba",
    kicker: [tenant, DECK_STAGE_LABEL[stage]].filter(Boolean).join(" · "),
    title: closing ? `${eng}: **lo que logramos.**` : `${info!.name}. **${info!.question}**`,
    subtitle: closing ? "Cierre del encargo: diagnóstico, estrategia, alineación, ejecución y crecimiento." : eng,
    meta: `Versión ${row.n} · Datos al ${cut}`,
  }];

  slides.push({
    t: "route", label: "Ruta", kicker: "Dónde estamos", title: closing ? "El recorrido **completo.**" : `Esta etapa: **${info!.name}.**`,
    steps: STAGES.map((x) => ({ name: x.name, text: contracted(x.id) ? x.question : "No forma parte de este encargo." })),
    active: closing ? ORDER.map((x, i) => (contracted(x) ? i : -1)).filter((i) => i >= 0) : [ORDER.indexOf(stage as StageId)],
  });

  // ---------------------------------------------------------------- Discover ---
  if (has("discover") && snap.index) {
    const resp = snap.index.responses ?? [];
    const c = consolidateIndex(resp.map((r, i) => ({ id: String(i), respondent: "", role: null, answers: r.answers ?? {}, indice_version: r.version ?? "" })));
    if (c) {
      const team = snap.index.team_size;
      const who = team ? `${c.n} de ${team} directivos` : `${c.n} ${c.n === 1 ? "directivo" : "directivos"}`;
      slides.push({
        t: "index", label: "Índice", kicker: "Índice de Alineación del equipo directivo",
        title: `La brecha está en **${c.weakest.dim.name.toLowerCase()}.**`, score: c.total, scoreLabel: "de 100", level: levelOf(c.total).name,
        dims: c.dims.map((d) => ({ name: d.dim.name, pct: d.avg, weak: d.dim.id === c.weakest.dim.id })),
        source: `Promedio de ${who}, con las mismas reglas del Índice público. Respuestas anónimas. Mayor diferencia de opinión: ${c.widest.dim.name} (${c.widest.spread} puntos). ${src}`,
      });
    }
  }
  if (has("discover") && snap.findings) {
    const f = snap.findings;
    if (f.length === 0) {
      slides.push({ t: "statement", label: "Hallazgos", kicker: "Hallazgos", title: "Todavía no hay hallazgos **incluidos en el diagnóstico.**", source: src });
    } else {
      const dim = (d: number | null) => DIMENSIONS.find((x) => x.id === d)?.name;
      slides.push({
        t: "grid", label: "Hallazgos", kicker: "Lo que encontramos", title: `${f.length} ${f.length === 1 ? "hallazgo" : "hallazgos"} **con evidencia.**`,
        items: f.slice(0, MAX).map((x) => ({ title: s(x.statement, 110), text: [KIND[x.kind] ?? "", IMPACT[x.impact] ?? "", dim(x.dimension) ?? ""].filter(Boolean).join(" · ") })),
        source: src + more(f.length, MAX),
      });
      const backed = f.filter((x) => x.evidence.length > 0).slice(0, 3);
      if (backed.length) {
        slides.push({
          t: "blocks", label: "Evidencia", kicker: "La evidencia", title: "Lo que **lo respalda.**",
          blocks: backed.map((x) => {
            const e = x.evidence[0];
            const body = s(e.body || e.title, 220);
            return { label: s(x.statement, 60), text: `«${body}»${e.source ? `\n— ${s(e.source, 60)}` : ""}` };
          }),
          source: `Sólo evidencia compartida con el cliente. ${src}`,
        });
      }
    }
  }

  // ------------------------------------------------------------------ Design ---
  if (has("design") && "blueprint" in snap) {
    const b = snap.blueprint;
    if (!b) {
      slides.push({ t: "statement", label: "Blueprint", kicker: "Strategy Blueprint", title: "El Blueprint todavía **no está aprobado.**", body: "Esta presentación sólo muestra versiones aprobadas por el cliente. Cuando se apruebe, crea una versión nueva de la presentación.", source: src });
    } else {
      const approved = b.approved_at ? ` Aprobado el ${longDate(new Date(b.approved_at), "es")}.` : "";
      slides.push({ t: "statement", label: "MEGA", tone: "violet", kicker: `MEGA${b.mega.horizon ? ` · ${s(b.mega.horizon, 8)}` : ""}`, title: s(b.mega.name, 300), body: s(b.mega.description, 400) || undefined, source: `Strategy Blueprint, versión ${b.n}.${approved} ${src}` });
      const laes = b.laes.filter((l) => l.name);
      if (laes.length) {
        const items = laes.slice(0, MAX).map((l) => ({ title: s(l.name, 80), text: s(l.description, 180) || "—" }));
        slides.push(laes.length <= 3
          ? { t: "columns", label: "LAE", kicker: "Líneas de Acción Estratégica", title: `Lo que vamos a **dominar.**`, items, source: src }
          : { t: "grid", label: "LAE", kicker: "Líneas de Acción Estratégica", title: `${laes.length} líneas que vamos a **dominar.**`, items, source: src + more(laes.length, MAX) });
      }
      const ren = (b.renuncias ?? []).map((r) => s(typeof r === "string" ? r : String(r ?? ""), 120)).filter(Boolean);
      if (ren.length) slides.push({ t: "statement", label: "Renuncias", kicker: "Lo que dejamos de hacer", title: "Elegir también es **renunciar.**", body: ren.slice(0, 8).join(" · "), source: src });
    }
  }

  // ------------------------------------------------------------------- Align ---
  if (has("align") && "alignment" in snap) {
    const a = snap.alignment;
    if (!a) {
      slides.push({ t: "statement", label: "Alineación", kicker: "Catálogo, Owners y scorecards", title: "El paquete de alineación todavía **no está aprobado.**", body: "Esta presentación sólo muestra versiones aprobadas por el cliente. Cuando se apruebe, crea una versión nueva de la presentación.", source: src });
    } else {
      const withOwner = a.owners.filter((o) => o.owner).length;
      slides.push({
        t: "blocks", label: "Alineación", kicker: `Alineación${a.year ? ` ${s(String(a.year), 6)}` : ""}`, title: "Quién mueve qué **y cómo se mide.**",
        blocks: [
          { label: "Indicadores", text: `${a.elements.length} en el catálogo${a.elements.some((e) => e.new) ? `, ${a.elements.filter((e) => e.new).length} nuevos` : ""}.` },
          { label: "Owners", text: `${withOwner} ${withOwner === 1 ? "asignación" : "asignaciones"} de un solo dueño por indicador y alcance.` },
          { label: "Scorecards", text: `${a.scorecards.length} ${a.scorecards.length === 1 ? "persona" : "personas"} con scorecard.` },
        ],
        source: `Paquete de alineación, versión ${a.n}. ${src}`,
      });
      if (a.elements.length) slides.push({
        t: "grid", label: "Catálogo", kicker: "Catálogo de indicadores", title: "Un dato, **una fuente.**",
        items: a.elements.slice(0, MAX).map((e) => ({ title: s(e.name, 80), text: [s(e.lae, 60), e.unit ? s(e.unit, 20) : "", e.direction === "down" ? "baja es mejor" : "sube es mejor", PERIOD[e.period ?? ""] ?? ""].filter(Boolean).join(" · ") })),
        source: src + more(a.elements.length, MAX),
      });
      if (a.scorecards.length) slides.push({
        t: "grid", label: "Scorecards", kicker: "Scorecards", title: "Cada persona sabe **a qué contribuye.**",
        items: a.scorecards.slice(0, MAX).map((c) => ({
          title: s(c.person, 60) || "Persona",
          text: c.items.slice(0, 4).map((i) => `${s(i.element, 40)} ${Number(i.weight) || 0} %`).join(" · ") + (c.items.length > 4 ? ` · y ${c.items.length - 4} más` : ""),
        })),
        source: src + more(a.scorecards.length, MAX),
      });
    }
  }

  // ----------------------------------------------------------------- Evolve ---
  if (has("evolve") && snap.opportunities) {
    const o = rankOpportunities(snap.opportunities);
    if (o.length) slides.push({
      t: "grid", label: "Oportunidades", kicker: "Oportunidades de crecimiento", title: "Dónde conviene **crecer primero.**",
      items: o.slice(0, MAX).map((x) => ({ title: s(x.title, 90), text: `${LEVER_LABEL[x.lever] ?? x.lever} · prioridad ${ice(x)} de 125 · ${OPP_LABEL[x.status] ?? x.status}` })),
      source: `Prioridad = impacto × confianza × facilidad. ${src}` + more(o.length, MAX),
    });
    const ex = snap.experiments ?? [];
    if (ex.length) slides.push({
      t: "grid", label: "Experimentos", kicker: "Experimentos", title: "Lo que probamos **y lo que aprendimos.**",
      items: ex.slice(0, MAX).map((x) => {
        const l = lift(x.baseline, x.result), ok = reachedTarget(x.baseline, x.target, x.result);
        const res = x.result == null ? "sin resultado aún" : `resultado ${num(x.result, x.unit)}${l != null ? ` (${l > 0 ? "+" : ""}${l} %)` : ""}${ok == null ? "" : ok ? ", meta alcanzada" : ", meta no alcanzada"}`;
        return { title: s(x.hypothesis, 90), text: `${s(x.metric, 40)}: base ${num(x.baseline, x.unit)} → meta ${num(x.target, x.unit)}; ${res}.${x.decision ? ` Decisión: ${DECISION_LABEL[x.decision]}.` : ""}` };
      }),
      source: src + more(ex.length, MAX),
    });
    if (!o.length && !ex.length) slides.push({ t: "statement", label: "Growth", kicker: "Growth", title: "Todavía no hay oportunidades **ni experimentos.**", source: src });
  }

  // ------------------------------------------------- Avance y decisiones ---
  const acts = snap.activities ?? [];
  if (acts.length) {
    const count = (st?: StageId) => {
      const a = acts.filter((x) => !st || x.stage === st).filter((x) => x.state !== "not_applicable");
      return { total: a.length, done: a.filter((x) => x.state === "done").length, met: a.filter((x) => x.criterion_met).length };
    };
    const blocks = closing
      ? ORDER.filter(contracted).map((st) => { const c = count(st); return { label: STAGES.find((x) => x.id === st)!.name, text: c.total ? `${c.done} de ${c.total} actividades terminadas.` : "Sin actividades registradas." }; }).slice(0, 5)
      : (() => {
          const c = count();
          const open = acts.filter((x) => x.state !== "done" && x.state !== "not_applicable").map((x) => ACTIVITIES.find((t) => t.id === x.template_id)?.name).filter(Boolean) as string[];
          return [
            { label: "Actividades", text: `${c.done} de ${c.total} terminadas.` },
            { label: "Criterios cumplidos", text: `${c.met} de ${c.total}.` },
            { label: "Lo que sigue", text: open.length ? open.slice(0, 3).join("\n") : "Todas las actividades de la etapa están terminadas." },
          ];
        })();
    slides.push({ t: "blocks", label: "Avance", kicker: "Avance", title: closing ? "Cómo quedó **cada etapa.**" : "Dónde va **la etapa.**", blocks, source: src });
  }
  const dec = snap.decisions ?? [];
  if (dec.length) slides.push({
    t: "grid", label: "Decisiones", kicker: "Decisiones", title: `${dec.length} ${dec.length === 1 ? "decisión tomada" : "decisiones tomadas"} **y su porqué.**`,
    items: dec.slice(-MAX).map((d) => ({ title: s(d.title, 80), text: [s(d.decision, 140), d.decided_by ? s(d.decided_by, 40) : "", d.decided_on ? longDate(new Date(d.decided_on + "T12:00:00"), "es") : ""].filter(Boolean).join(" · ") })),
    source: src + more(dec.length, MAX),
  });

  // ------------------------------------------------------------- Cierre ---
  const next = closing ? null : ORDER.slice(ORDER.indexOf(stage as StageId) + 1).find(contracted);
  const nextInfo = next ? STAGES.find((x) => x.id === next)! : null;
  slides.push({
    t: "closing", label: "Cierre", photo: "cumbre-noche", signature: COPY.es.firma,
    kicker: closing ? "Lo que sigue" : "Siguiente paso",
    title: nextInfo ? `${nextInfo.name}: **${nextInfo.question}**` : closing ? "La estrategia ya **camina sola.**" : "Seguimos **en ritmo.**",
    body: nextInfo ? nextInfo.purpose : closing ? "El sistema queda en la plataforma: estrategia, indicadores, scorecards y sesiones de gestión." : undefined,
  });

  return { id: `engagement-${row.id}`, kind: "engagement", name: `${plain(row.title)} · v${row.n}`, lang: "es", cutoff: row.cutoff, slides };
}

/** La presentación tal como se presenta y se imprime: la fotografía armada más las ediciones de D3. */
export function deckOf(row: DeckRow): Deck {
  return applyEdits(buildEngagementDeck(row), row.edits);
}
