import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { COPY, STAGES } from "./copy";
import { CONTENIDO } from "@/components/site/sitio/contenido";
import { buildCorporateDeck, buildProspectDeck, activeStages, levelOf, type ProspectLike } from "./build";
import { fit, plain, parseMarkup, monthYear, longDate } from "./text";
import { LEVELS } from "@/lib/indice/questions";
import type { DeckSlide } from "./types";

const raiz = join(__dirname, "..", "..");
const inicio = readFileSync(join(raiz, "components", "site", "sitio", "paginas", "Inicio.tsx"), "utf8")
  .replace(/<\/?strong[^>]*>/g, "").replace(/&rsquo;/g, "’");

const NOW = new Date("2025-06-15T12:00:00Z");
const DIMS = { Claridad: 80, Cascada: 40, "Dato único": 65, Ritmo: 70, Consecuencias: 55 };
const base: ProspectLike = {
  id: "p1", source: "indice", company: "Grupo Norte", contact_name: "Ana Pérez", contact_title: "Directora", industry: "Manufactura", size: "50 a 200",
  city: "Monterrey", lang: "es", context: null, needs: null, goals: null, index_score: 62, index_dims: DIMS, index_version: "2",
  index_at: "2025-06-10T15:00:00Z", index_retakes: 0, index_prev: null,
};
const kinds = (s: DeckSlide[]) => s.map((x) => x.t);
const all = (s: DeckSlide[]) => JSON.stringify(s);

describe("textos de la presentación = textos del sitio", () => {
  it("cada texto copiado de Inicio.tsx sigue idéntico en el sitio", () => {
    for (const lang of ["es", "en"] as const) {
      const c = COPY[lang];
      for (const k of ["hero", "heroText", "problema", "p1", "p2", "p3", "reto", "retoP1", "retoP2", "plataforma", "plataformaText", "indice", "indiceText", "cierre", "cierreText"] as const) {
        if (!(k in c)) continue;
        expect(inicio, `${lang}.${k}`).toContain(plain(c[k]));
      }
    }
  });
  it("la corporativa usa las áreas, el método, los retos y los módulos de contenido.ts", () => {
    for (const lang of ["es", "en"] as const) {
      const j = all(buildCorporateDeck(lang, NOW).slides);
      for (const a of CONTENIDO[lang].areas) expect(j).toContain(JSON.stringify(a.nombre).slice(1, -1));
      for (const [t] of CONTENIDO[lang].retos) expect(j).toContain(JSON.stringify(t).slice(1, -1));
      for (const m of CONTENIDO[lang].modulos) expect(j).toContain(JSON.stringify(m.nombre).slice(1, -1));
      for (const [t] of CONTENIDO[lang].crecimiento) expect(j).toContain(JSON.stringify(t).slice(1, -1));
    }
  });
});

describe("presentación corporativa", () => {
  it("tiene la misma secuencia en español e inglés y termina con cierre", () => {
    const es = buildCorporateDeck("es", NOW), en = buildCorporateDeck("en", NOW);
    expect(kinds(es.slides)).toEqual(kinds(en.slides));
    expect(es.slides[0].t).toBe("cover");
    expect(es.slides.at(-1)!.t).toBe("closing");
    expect(es.kind).toBe("corporate");
  });
  it("no lleva precios ni jerga interna", () => {
    for (const lang of ["es", "en"] as const) expect(all(buildCorporateDeck(lang, NOW).slides)).not.toMatch(/\$\d|MXN|Contributor|WTW|WTM/);
  });
  it("la ruta marca las cinco etapas", () => {
    const r = buildCorporateDeck("es", NOW).slides.find((s) => s.t === "route")!;
    expect(r.t === "route" && r.active).toEqual([0, 1, 2, 3, 4]);
    expect(r.t === "route" && r.steps.map((s) => s.name)).toEqual([...STAGES]);
  });
  it("es determinista", () => {
    expect(buildCorporateDeck("es", NOW)).toEqual(buildCorporateDeck("es", NOW));
  });
});

describe("presentación del prospecto", () => {
  it("con resultado del Índice incluye lámina de Índice y lectura", () => {
    const d = buildProspectDeck(base, NOW);
    expect(kinds(d.slides)).toContain("index");
    const idx = d.slides.find((s) => s.t === "index")!;
    expect(idx.t === "index" && idx.score).toBe(62);
    expect(idx.t === "index" && idx.dims.filter((x) => x.weak).map((x) => x.name)).toEqual(["Cascada y responsables"]);
    expect(d.slides[0].t === "cover" && d.slides[0].kicker).toContain("Grupo Norte");
    expect(d.name).toContain("Grupo Norte");
    expect(d.kind).toBe("prospect");
  });
  it("la lámina del Índice dice que es una sola persona y quién lo respondió", () => {
    const idx = buildProspectDeck(base, NOW).slides.find((s) => s.t === "index")!;
    expect(idx.source).toMatch(/Ana Pérez/);
    expect(idx.source).toMatch(/una sola persona/);
  });
  it("sin Índice (alta manual) no inventa cifras", () => {
    const d = buildProspectDeck({ ...base, source: "manual", index_score: null, index_dims: null, index_version: null, index_at: null }, NOW);
    expect(kinds(d.slides)).not.toContain("index");
    expect(all(d.slides)).not.toMatch(/\/100|de 100/);
  });
  it("con dimensiones incompletas o inválidas no muestra el Índice", () => {
    for (const dims of [null, {}, { Claridad: 50 }, { ...DIMS, Ritmo: "x" as unknown as number }]) {
      const d = buildProspectDeck({ ...base, index_dims: dims as ProspectLike["index_dims"] }, NOW);
      expect(kinds(d.slides)).not.toContain("index");
    }
  });
  it("puntajes fuera de rango no muestran el Índice", () => {
    for (const n of [-1, 101]) expect(kinds(buildProspectDeck({ ...base, index_score: n }, NOW).slides)).not.toContain("index");
  });
  it("si lo repitió, menciona el resultado anterior", () => {
    const idx = buildProspectDeck({ ...base, index_retakes: 1, index_prev: 48 }, NOW).slides.find((s) => s.t === "index")!;
    expect(idx.source).toContain("48");
  });
  it("las notas internas nunca salen", () => {
    const p = { ...base, internal_notes: "SECRETO-INTERNO", context: "Contexto visible" } as ProspectLike;
    const j = all(buildProspectDeck(p, NOW).slides);
    expect(j).not.toContain("SECRETO-INTERNO");
    expect(j).toContain("Contexto visible");
  });
  it("el texto del usuario se recorta y no puede inyectar negritas", () => {
    const largo = "palabra ".repeat(300);
    const d = buildProspectDeck({ ...base, context: largo, needs: "**hola** mundo", company: "**Evil** SA" }, NOW);
    const ctx = d.slides.find((s) => s.t === "statement")!;
    expect(ctx.t === "statement" && (ctx.body ?? "").length).toBeLessThanOrEqual(521);
    expect(all(d.slides)).not.toContain("**Evil**");
    expect(all(d.slides)).not.toContain("**hola**");
    expect(all(d.slides)).toContain("**Evil SA.**"); // la negrita es del motor, no del texto del usuario
    expect(all(d.slides)).toContain("Evil SA");
    expect(all(d.slides)).toContain("hola mundo");
  });
  it("sin precios", () => {
    expect(all(buildProspectDeck(base, NOW).slides)).not.toMatch(/\$\d|MXN/);
  });
  it("en inglés usa etiquetas y niveles en inglés", () => {
    const d = buildProspectDeck({ ...base, lang: "en", size: "50 a 200" }, NOW);
    const idx = d.slides.find((s) => s.t === "index")!;
    expect(idx.t === "index" && idx.scoreLabel).toBe("out of 100");
    expect(all(d.slides)).not.toMatch(/Propuesta|Lo que sugiere/);
    expect(d.slides[0].t === "cover" && d.slides[0].kicker).toMatch(/^Proposal/);
  });
  it("la ruta activa depende del nivel del Índice", () => {
    for (const l of LEVELS) {
      const d = buildProspectDeck({ ...base, index_score: l.min }, NOW);
      const r = d.slides.find((s) => s.t === "route")!;
      expect(r.t === "route" && r.active).toEqual(activeStages(l.phase));
    }
  });
  it("lleva portada primero y cierre al final", () => {
    const d = buildProspectDeck(base, NOW);
    expect(d.slides[0].t).toBe("cover");
    expect(d.slides.at(-1)!.t).toBe("closing");
  });
});

describe("lámina de plataforma", () => {
  it("aparece una sola vez en la corporativa y en la del prospecto, en su idioma", () => {
    for (const d of [buildCorporateDeck("es", NOW), buildCorporateDeck("en", NOW), buildProspectDeck(base, NOW), buildProspectDeck({ ...base, lang: "en" }, NOW)]) {
      const ps = d.slides.filter((s) => s.t === "platform");
      expect(ps).toHaveLength(1);
      expect(ps[0].t === "platform" && ps[0].lang).toBe(d.lang);
    }
  });
  it("muestra cinco pantallas con los nombres y textos oficiales del sitio y menciona el resto", () => {
    for (const lang of ["es", "en"] as const) {
      const p = buildCorporateDeck(lang, NOW).slides.find((s) => s.t === "platform")!;
      if (p.t !== "platform") throw new Error();
      expect(p.screens.map((x) => x.id)).toEqual(["estrategia", "scorecards", "datos", "ritmo", "compensacion"]);
      for (const sc of p.screens) {
        const m = CONTENIDO[lang].modulos.find((x) => x.id === sc.id)!;
        expect(sc.name).toBe(m.nombre);
        expect(sc.text).toBe(m.texto);
      }
      for (const m of CONTENIDO[lang].modulos.filter((x) => !p.screens.some((s) => s.id === x.id))) expect(p.also).toContain(m.nombre);
      expect(p.source).toMatch(lang === "es" ? /ejemplo/ : /sample/);
    }
  });
  it("en la del prospecto va después del método", () => {
    const k = kinds(buildProspectDeck(base, NOW).slides);
    expect(k.indexOf("platform")).toBe(k.indexOf("route") + 1);
  });
});

describe("auxiliares", () => {
  it("activeStages encuentra las etapas por nombre", () => {
    expect(activeStages("Discover y Design")).toEqual([0, 1]);
    expect(activeStages("")).toEqual([]);
  });
  it("levelOf respeta los umbrales de los niveles", () => {
    for (const l of LEVELS) expect(levelOf(l.min).min).toBe(l.min);
    expect(levelOf(0)).toBeTruthy();
    expect(levelOf(100)).toBeTruthy();
  });
  it("fit recorta en espacio y deja textos cortos intactos", () => {
    expect(fit("hola  mundo", 50)).toBe("hola mundo");
    expect(fit(null, 5)).toBe("");
    const r = fit("uno dos tres cuatro cinco seis", 16);
    expect(r.endsWith("…")).toBe(true);
    expect(r.length).toBeLessThanOrEqual(17);
  });
  it("parseMarkup sólo reconoce negritas", () => {
    expect(parseMarkup("a **b** c")).toEqual([{ text: "a ", bold: false }, { text: "b", bold: true }, { text: " c", bold: false }]);
    expect(parseMarkup("<b>x</b>")).toEqual([{ text: "<b>x</b>", bold: false }]);
  });
  it("fechas en zona de Monterrey", () => {
    expect(monthYear(NOW, "es")).toBe("Junio de 2025");
    expect(longDate(new Date("2025-06-10T15:00:00Z"), "en")).toBe("Jun 10, 2025");
  });
});
