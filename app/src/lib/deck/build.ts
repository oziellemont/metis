/**
 * Armado de presentaciones (D1). Sólo funciones puras: mismos datos → mismas láminas.
 *  · Corporativa: sale por completo de los textos oficiales del sitio (contenido.ts y copy.ts). No usa IA ni base de datos.
 *  · Prospecto: la misma base más lo que ya sabemos del prospecto (ficha + resultado del Índice). Las cifras salen de
 *    la ficha con el cálculo conocido del Índice; los textos escritos por el equipo se recortan y se muestran tal cual.
 */
import { CONTENIDO } from "@/components/site/sitio/contenido";
import { DIMENSIONS, LEVELS, GAP_ADVICE } from "@/lib/indice/questions";
import { DIMENSIONS_EN, LEVELS_EN, GAP_ADVICE_EN, SIZES_EN } from "@/lib/indice/questions.en";
import { COPY, STAGES } from "./copy";
import { fit, plain, monthYear, longDate } from "./text";
import type { Deck, DeckSlide, Lang } from "./types";

type Route = Extract<DeckSlide, { t: "route" }>;

export interface ProspectLike {
  id: string; source: "indice" | "manual"; company: string; contact_name: string | null; contact_title: string | null;
  industry: string | null; size: string | null; city: string | null; lang: Lang;
  context: string | null; needs: string | null; goals: string | null;
  index_score: number | null; index_dims: Record<string, number> | null; index_version: string | null; index_at: string | null;
  index_retakes: number; index_prev: number | null;
}

const T = {
  es: {
    corp: "Presentación corporativa", prop: "Propuesta", practicas: "Áreas de práctica", metodo: "Cómo trabajamos", crecimiento: "Growth",
    crecT: "Seis capacidades para **crecer con método.**", plat: "Plataforma mêtis", platKicker: "La plataforma",
    platT: "La estrategia, **viva en el día a día.**", retos: "Lo que vemos en empresas que crecen", retosT: "Tres retos que **se repiten.**",
    practT: "Tres prácticas que se refuerzan **entre sí.**", metodoT: "De la claridad a las decisiones. **De las decisiones a los resultados.**",
    indiceK: "Índice de Alineación", brecha: "La brecha está en **{d}.**", de100: "de 100", lectura: "Lo que sugiere el resultado",
    lecturaT: "Un punto de partida **claro.**", lect: "Lectura", primera: "Primera brecha a cerrar", fase: "Fase por la que conviene entrar",
    necesidades: "Lo que buscan", necesidadesT: "Lo que **{c}** quiere lograr.", nec: "Necesidades", obj: "Objetivos",
    contexto: "Lo que entendemos", contextoT: "El contexto de **{c}.**", siguiente: "Siguiente paso", colab: "colaboradores",
    autodx: "Autodiagnóstico respondido por {p} el {d}. Índice v{v}. Resultado de una sola persona, no un diagnóstico de la empresa.",
    anterior: "Resultado anterior: {n}.",
    glimpseT: "Todo en un solo lugar. **Y se mueve solo.**", platBody: "La estrategia, los scorecards, los datos y las sesiones conectados: capturas una vez y lo demás se actualiza.",
    tambien: "También: {m}.", ejemplo: "Pantallas con datos de ejemplo.",
  },
  en: {
    corp: "Corporate presentation", prop: "Proposal", practicas: "Practice areas", metodo: "How we work", crecimiento: "Growth",
    crecT: "Six capabilities to **grow with method.**", plat: "mêtis platform", platKicker: "The platform",
    platT: "Strategy, **alive every day.**", retos: "What we see in growing companies", retosT: "Three challenges that **keep repeating.**",
    practT: "Three practices that reinforce **one another.**", metodoT: "From clarity to decisions. **From decisions to results.**",
    indiceK: "Alignment Index", brecha: "The gap is in **{d}.**", de100: "out of 100", lectura: "What the result suggests",
    lecturaT: "A **clear** starting point.", lect: "Reading", primera: "First gap to close", fase: "Suggested entry phase",
    necesidades: "What they are looking for", necesidadesT: "What **{c}** wants to achieve.", nec: "Needs", obj: "Goals",
    contexto: "What we understand", contextoT: "The context at **{c}.**", siguiente: "Next step", colab: "employees",
    autodx: "Self-assessment answered by {p} on {d}. Index v{v}. One person’s view, not a diagnosis of the company.",
    anterior: "Previous result: {n}.",
    glimpseT: "Everything in one place. **And it runs itself.**", platBody: "Strategy, scorecards, data and reviews, connected: enter a number once and everything else updates.",
    tambien: "Also: {m}.", ejemplo: "Screens shown with sample data.",
  },
} as const;

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");

/** Fases sugeridas por el nivel del Índice → posiciones activas en la ruta (Discover…Evolve). */
export function activeStages(phase: string): number[] {
  return STAGES.map((s, i) => (phase.includes(s) ? i : -1)).filter((i) => i >= 0);
}

/** Nivel del Índice a partir del puntaje: mismas reglas que el sitio (LEVELS). */
export function levelOf(score: number) { return LEVELS.find((l) => score >= l.min)!; }

function baseSlides(lang: Lang): { practices: DeckSlide[]; route: Route; growth: DeckSlide; platform: DeckSlide; problems: DeckSlide[]; index: DeckSlide | null } {
  const c = CONTENIDO[lang], k = COPY[lang], t = T[lang];
  const problems: DeckSlide[] = [
    { t: "statement", label: lang === "en" ? "Challenge" : "Reto", kicker: t.retos, title: k.problema, body: k.p1 + " " + k.p2 + " " + k.p3 },
    { t: "columns", label: lang === "en" ? "Challenges" : "Retos", kicker: t.retos, title: t.retosT, items: c.retos.map(([title, text]) => ({ title, text })) },
  ];
  const practices: DeckSlide = {
    t: "columns", label: t.practicas, kicker: t.practicas, title: t.practT,
    items: c.areas.map((a) => ({ title: a.nombre, lead: a.titulo, bullets: a.servicios.slice(0, 3) })),
  };
  const route: Route = {
    t: "route", label: t.metodo, kicker: t.metodo, title: t.metodoT,
    steps: STAGES.map((s, i) => ({ name: s, text: c.enfoque[i][1] })), active: [],
  };
  const growth: DeckSlide = { t: "grid", label: t.crecimiento, kicker: t.crecimiento, title: t.crecT, items: c.crecimiento.map(([title, text]) => ({ title, text })) };
  const GLIMPSE = ["estrategia", "scorecards", "datos", "ritmo", "compensacion"];
  const shown = GLIMPSE.map((id) => c.modulos.find((m) => m.id === id)).filter((m): m is (typeof c.modulos)[number] => Boolean(m));
  const rest = c.modulos.filter((m) => !GLIMPSE.includes(m.id)).map((m) => m.nombre);
  const platform: DeckSlide = {
    t: "platform", lang, label: t.plat, kicker: t.platKicker, title: t.glimpseT, body: t.platBody,
    screens: shown.map((m) => ({ id: m.id, name: m.nombre, text: m.texto })),
    also: rest.length ? fill(t.tambien, { m: rest.join(" · ") }) : undefined, source: t.ejemplo,
  };
  return { practices: [practices], route, growth, platform, problems, index: null };
}

/** Presentación corporativa oficial: se arma siempre igual a partir de los textos del sitio. */
export function buildCorporateDeck(lang: Lang, now: Date = new Date()): Deck {
  const k = COPY[lang], t = T[lang];
  const b = baseSlides(lang);
  const slides: DeckSlide[] = [
    { t: "cover", label: lang === "en" ? "Cover" : "Portada", kicker: t.corp, title: k.hero, subtitle: k.heroText, meta: monthYear(now, lang), photo: "cumbres-rosa" },
    ...b.problems,
    ...b.practices,
    { ...b.route, active: [0, 1, 2, 3, 4] },
    b.growth,
    b.platform,
    { t: "statement", label: lang === "en" ? "Alignment Index" : "Índice", kicker: t.indiceK, title: k.indice, body: k.indiceText, tone: "violet", source: `${k.web}/${lang === "en" ? "en/alignment-index" : "indice"}` },
    { t: "closing", label: lang === "en" ? "Closing" : "Cierre", kicker: t.siguiente, title: k.cierre, body: k.cierreText, signature: k.firma, photo: "cumbre-noche" },
  ];
  return { id: `corporate-${lang}`, kind: "corporate", name: lang === "en" ? "Corporate presentation" : "Presentación corporativa", lang, cutoff: now.toISOString(), slides };
}

/** Presentación para un prospecto: parte de lo que se sabe de él y de su resultado del Índice. Sin IA, sin inventar nada. */
export function buildProspectDeck(p: ProspectLike, now: Date = new Date()): Deck {
  const lang = p.lang, k = COPY[lang], t = T[lang];
  const company = plain(p.company).trim();
  const b = baseSlides(lang);
  const size = p.size ? `${lang === "en" ? SIZES_EN[p.size] ?? p.size : p.size} ${t.colab}` : "";
  const meta = [p.industry ? plain(p.industry) : "", p.city ? plain(p.city) : "", size].filter(Boolean).join(" · ");
  const slides: DeckSlide[] = [
    { t: "cover", label: lang === "en" ? "Cover" : "Portada", kicker: `${t.prop} · ${company}`, title: k.hero, subtitle: meta || undefined, meta: monthYear(now, lang), photo: "cumbres-rosa" },
  ];

  const ctx = fit(p.context, 520);
  if (ctx) slides.push({ t: "statement", label: lang === "en" ? "Context" : "Contexto", kicker: t.contexto, title: fill(t.contextoT, { c: company }), body: plain(ctx) });

  let phase = "";
  const score = p.index_score;
  if (score !== null && score >= 0 && score <= 100) {
    const lvl = levelOf(score);
    const lvlName = lang === "en" ? LEVELS_EN[lvl.min].name : lvl.name;
    const raw = p.index_dims ?? {};
    const dims = DIMENSIONS.map((d) => ({ id: d.id, name: lang === "en" ? DIMENSIONS_EN[d.id].name : d.name, pct: Number.isFinite(Number(raw[d.short])) ? Math.max(0, Math.min(100, Math.round(Number(raw[d.short])))) : null }));
    const known = dims.filter((d): d is typeof d & { pct: number } => d.pct !== null);
    if (known.length === DIMENSIONS.length) {
      const weakest = [...known].sort((x, y) => x.pct - y.pct)[0];
      const when = p.index_at ? longDate(new Date(p.index_at), lang) : "";
      let src = fill(t.autodx, { p: plain(p.contact_name ?? "—"), d: when, v: p.index_version ?? "" });
      if (p.index_retakes > 0 && p.index_prev !== null) src += " " + fill(t.anterior, { n: String(p.index_prev) });
      slides.push({
        t: "index", label: t.indiceK, kicker: t.indiceK, title: fill(t.brecha, { d: weakest.name.toLowerCase() }), score, scoreLabel: t.de100, level: lvlName,
        dims: known.map((d) => ({ name: d.name, pct: d.pct, weak: d.id === weakest.id })), source: src,
      });
      const advice = (lang === "en" ? GAP_ADVICE_EN : GAP_ADVICE)[weakest.id];
      const L = lang === "en" ? LEVELS_EN[lvl.min] : lvl;
      phase = L.phase;
      slides.push({
        t: "blocks", label: t.lectura, kicker: t.lectura, title: t.lecturaT, source: lang === "en" ? "Based on the five dimensions of the Alignment Index." : "Con base en las cinco dimensiones del Índice de Alineación.",
        blocks: [{ label: t.lect, text: L.reading }, { label: t.primera, text: advice[0] }, { label: t.fase, text: L.phase }],
      });
    }
  }

  const nec = fit(p.needs, 420), goals = fit(p.goals, 420);
  if (nec || goals) {
    const blocks: { label: string; text: string }[] = [];
    if (nec) blocks.push({ label: t.nec, text: plain(nec) });
    if (goals) blocks.push({ label: t.obj, text: plain(goals) });
    slides.push({ t: "blocks", label: t.necesidades, kicker: t.necesidades, title: fill(t.necesidadesT, { c: company }), blocks });
  }

  slides.push(...b.practices, { ...b.route, active: activeStages(phase) }, b.platform, b.growth);
  slides.push({ t: "closing", label: lang === "en" ? "Closing" : "Cierre", kicker: t.siguiente, title: k.cierre, body: k.cierreText, signature: k.firma, photo: "cumbre-noche" });
  return { id: `prospect-${p.id}`, kind: "prospect", name: `${t.prop} · ${company}`, lang, cutoff: now.toISOString(), slides };
}
