import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { validaContacto, correoContacto, interesValido } from "./contacto";
import { AREAS, NAV, MODULOS, CONTENIDO } from "@/components/site/sitio/contenido";
import { RUTAS, idiomaDeRuta, rutaEquivalente } from "@/components/site/sitio/idioma";
import { QUESTIONS, LEVELS, DIMENSIONS, GAP_ADVICE, INDICE_VERSION, score } from "@/lib/indice/questions";
import { QUESTIONS_EN, LEVELS_EN, DIMENSIONS_EN, GAP_ADVICE_EN } from "@/lib/indice/questions.en";

const bueno = { nombre: "Ana Pérez", correo: "Ana@Empresa.MX ", empresa: "Grupo Norte", puesto: "Directora", tamano: "50 a 200", interes: "demo", mensaje: "Queremos alinear a 120 personas.", sitio: "" };

describe("formulario de contacto", () => {
  it("acepta un mensaje válido y limpia el correo", () => {
    const r = validaContacto(bueno);
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.datos.correo).toBe("ana@empresa.mx"); expect(r.datos.interes).toBe("demo"); }
  });
  it("marca cada campo obligatorio que falta", () => {
    const r = validaContacto({ nombre: "", correo: "no-es-correo", empresa: "", mensaje: "corto" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errores).sort()).toEqual(["correo", "empresa", "mensaje", "nombre"]);
  });
  it("detecta bots por la trampa oculta", () => {
    const r = validaContacto({ ...bueno, sitio: "http://spam" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.bot).toBe(true);
  });
  it("ignora intereses y tamaños inventados", () => {
    expect(interesValido("hackeo")).toBe("propuesta");
    const r = validaContacto({ ...bueno, tamano: "un millón" });
    expect(r.ok && r.datos.tamano).toBe("");
  });
  it("escapa el HTML del correo", () => {
    const r = validaContacto({ ...bueno, mensaje: "<script>alert(1)</script> hola equipo" });
    if (!r.ok) throw new Error("debía ser válido");
    const c = correoContacto(r.datos);
    expect(c.html).not.toContain("<script>");
    expect(c.html).toContain("&lt;script&gt;");
    expect(c.subject).toBe("Demo de la plataforma · Grupo Norte");
  });
});

describe("contenido del sitio mêtis align", () => {
  const raiz = join(__dirname, "..");
  const pagina = (p: string) => readFileSync(join(raiz, "components", "site", "sitio", "paginas", `${p}.tsx`), "utf8");

  it("tiene las tres áreas de práctica de consultoría", () => {
    expect(AREAS.map((a) => a.nombre)).toEqual(["Strategy", "Strategic Alignment", "Growth"]);
  });
  it("cada enlace del menú lleva a una página que existe", () => {
    for (const n of NAV) expect(existsSync(join(raiz, "app", n.href.slice(1), "page.tsx")), n.href).toBe(true);
  });
  it("la consultoría no muestra precios: se solicita una propuesta", () => {
    const s = pagina("Soluciones");
    expect(s).not.toMatch(/PRICE_TIERS|\$\d|MXN/);
    expect(s).toContain("Solicita una propuesta");
  });
  it("los precios de plataforma sólo viven en /plataforma", () => {
    expect(pagina("Plataforma")).toContain("PRICE_TIERS");
    expect(pagina("Inicio")).not.toContain("PRICE_TIERS");
  });
  it("la portada no usa jerga interna ni promete clientes", () => {
    const inicio = pagina("Inicio");
    // "owner" es inglés corporativo correcto (KPI owner); lo que no debe aparecer son los roles internos de la plataforma.
    expect(inicio).not.toMatch(/Contributor|WTW|WTM|conf[ií]an en nosotros|clientes que/i);
  });
  it("los módulos no usan jerga interna", () => {
    expect(JSON.stringify(MODULOS)).not.toMatch(/Owner|Contributor|WTW|WTM/);
  });
  it("todas las fotos que usa el sitio existen", () => {
    const fuentes = [pagina("Inicio"), pagina("Soluciones"), pagina("Plataforma"), pagina("Contacto"), readFileSync(join(raiz, "components", "indice", "IndiceWizard.tsx"), "utf8")].join("\n");
    const fotos = [...fuentes.matchAll(/\/sitio\/([\w-]+\.webp)/g)].map((m) => m[1]);
    expect(fotos.length).toBeGreaterThan(4);
    for (const f of fotos) expect(existsSync(join(raiz, "..", "public", "sitio", f)), f).toBe(true);
  });
});

describe("versión en inglés del sitio", () => {
  const raiz = join(__dirname, "..");
  it("cada ruta en español e inglés tiene su página", () => {
    for (const p of Object.values(RUTAS)) for (const r of Object.values(p)) {
      expect(existsSync(join(raiz, "app", r.slice(1), "page.tsx")), r).toBe(true);
    }
  });
  it("detecta el idioma por la ruta", () => {
    expect(idiomaDeRuta("/en")).toBe("en");
    expect(idiomaDeRuta("/en/platform")).toBe("en");
    expect(idiomaDeRuta("/entrar")).toBe("es");
    expect(idiomaDeRuta("/")).toBe("es");
  });
  it("el botón de idioma lleva a la página equivalente", () => {
    expect(rutaEquivalente("/soluciones", "en")).toBe("/en/solutions");
    expect(rutaEquivalente("/en/contact", "es")).toBe("/contacto");
    expect(rutaEquivalente("/indice", "en")).toBe("/en/alignment-index");
    expect(rutaEquivalente("/", "en")).toBe("/en");
    expect(rutaEquivalente("/en", "es")).toBe("/");
    expect(rutaEquivalente("/no-existe", "en")).toBe("/en");
  });
  it("el contenido en inglés tiene la misma estructura que el español", () => {
    const { es, en } = CONTENIDO;
    expect(en.nav.length).toBe(es.nav.length);
    expect(en.areas.map((a) => a.id)).toEqual(es.areas.map((a) => a.id));
    expect(en.modulos.map((m) => m.id)).toEqual(es.modulos.map((m) => m.id));
    expect(en.intereses.map((i) => i.id)).toEqual(es.intereses.map((i) => i.id));
    expect(en.enfoque.length).toBe(es.enfoque.length);
    expect(en.retos.length).toBe(es.retos.length);
    for (const n of en.nav) expect(n.href.startsWith("/en/")).toBe(true);
    expect(JSON.stringify(en)).not.toMatch(/Contributor|WTW|WTM|Win the Week/i);
  });
  it("el diagnóstico está completo en inglés", () => {
    for (const q of QUESTIONS) {
      expect(QUESTIONS_EN[q.id], `pregunta ${q.id}`).toBeTruthy();
      expect(QUESTIONS_EN[q.id].options).toHaveLength(5);
    }
    for (const l of LEVELS) expect(LEVELS_EN[l.min], `nivel ${l.min}`).toBeTruthy();
    for (const l of LEVELS) expect(LEVELS_EN[l.min].phase, `fase ${l.min}`).toBe(l.phase);
    expect(LEVELS.map((l) => l.phase)).toEqual(["Evolve", "Align + Execute", "Discover + Design", "Discover + Design"]);
    for (const d of DIMENSIONS) expect(DIMENSIONS_EN[d.id], `dimensión ${d.id}`).toBeTruthy();
    expect(Object.keys(QUESTIONS_EN)).toHaveLength(QUESTIONS.length);
  });
  it("el Índice v2 agrega la pregunta 1 a 1 en Ritmo de gestión y guarda la versión", () => {
    expect(INDICE_VERSION).toBe("2");
    expect(QUESTIONS).toHaveLength(21);
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(21);
    const ritmo = QUESTIONS.filter((q) => q.dim === 4);
    expect(ritmo).toHaveLength(5);
    expect(ritmo.at(-1)!.text).toMatch(/1 a 1/);
    for (const d of DIMENSIONS) expect(QUESTIONS.filter((q) => q.dim === d.id).length, `dimensión ${d.id}`).toBeGreaterThanOrEqual(4);
    // Con todo en 4 da 100 y con todo en 0 da 0: la dimensión de 5 preguntas se normaliza igual que las demás.
    const all = (v: number) => Object.fromEntries(QUESTIONS.map((q) => [q.id, v]));
    expect(score(all(4)).total).toBe(100);
    expect(score(all(0)).total).toBe(0);
    expect(score({ ...all(2), 21: 4 }).dims.find((d) => d.dim.id === 4)!.pct).toBe(60);
    expect(readFileSync(join(raiz, "components", "indice", "IndiceWizard.tsx"), "utf8")).toContain("indice_version: INDICE_VERSION");
    for (const k of Object.keys(GAP_ADVICE)) expect(GAP_ADVICE_EN[Number(k)]).toHaveLength(2);
  });
  it("los correos del sitio en inglés llegan marcados con el idioma", () => {
    const r = validaContacto({ ...bueno, idioma: "en" });
    if (!r.ok) throw new Error("debía ser válido");
    expect(r.datos.idioma).toBe("en");
    expect(correoContacto(r.datos).html).toContain("Inglés");
    const r2 = validaContacto(bueno);
    expect(r2.ok && r2.datos.idioma).toBe("es");
    if (r2.ok) expect(correoContacto(r2.datos).html).not.toContain("Inglés");
  });
  it("la animación de la plataforma ya no usa jerga interna", () => {
    const h = readFileSync(join(raiz, "components", "site", "HeroStory.tsx"), "utf8");
    expect(h).not.toMatch(/Contributor|Win the Week|Revisión Vertical|MEGA/);
  });
});

/**
 * Estándar editorial en inglés (docs/align/METIS_ALIGN_LANGUAGE_GUIDELINES.md).
 * Revisa sólo los bloques en inglés: el bloque `en: {` de cada página y los archivos de texto en inglés.
 */
describe("inglés con estándar editorial", () => {
  const raiz = join(__dirname, "..");
  const lee = (...p: string[]) => readFileSync(join(raiz, ...p), "utf8");
  const bloqueEn = (src: string) => {
    const out: string[] = [];
    let i = 0;
    while ((i = src.indexOf("\n  en: ", i)) !== -1) {
      const fin = src.indexOf("\n  },", i);
      out.push(src.slice(i, fin === -1 ? undefined : fin));
      i += 6;
    }
    return out.join("\n");
  };
  const ingles = [
    ...["Inicio", "Soluciones", "Plataforma", "Contacto"].map((p) => bloqueEn(lee("components", "site", "sitio", "paginas", `${p}.tsx`))),
    bloqueEn(lee("components", "site", "sitio", "Encabezado.tsx")),
    bloqueEn(lee("components", "site", "sitio", "Pie.tsx")),
    bloqueEn(lee("components", "site", "sitio", "FormularioContacto.tsx")),
    bloqueEn(lee("components", "indice", "IndiceWizard.tsx")),
    bloqueEn(lee("components", "site", "HeroStory.tsx")),
    lee("components", "site", "RutaImplementacion.tsx").split("STEPS_EN")[1] ?? "",
    JSON.stringify(CONTENIDO.en),
    JSON.stringify({ QUESTIONS_EN, LEVELS_EN, DIMENSIONS_EN, GAP_ADVICE_EN }),
  ].join("\n");

  it("no usa traducciones literales del glosario de expresiones a evitar", () => {
    const evitar = [
      /strategic accompaniment/i, /follow-up sessions?/i, /strategy deployment/i, /monthly clos(e|ing)/i, /fulfill?ment of objectives/i,
      /\bcollaborators?\b/i, /direct (boss|manager)/i, /responsible of/i, /areas of the company/i, /capture (the )?(information|data)/i,
      /take decisions/i, /make a follow-up/i, /persons responsible/i, /compromise date/i, /actualization/i, /\bevidences\b/i,
      /capacitation/i, /personalized proposal/i, /give continuity/i, /realize an assessment/i, /\bbig goal\b/i, /lines of action/i,
      /management rhythm/i, /outstanding goals?/i, /variable pay/i, /accountable person/i, /\bMEGA\b/,
    ];
    for (const r of evitar) expect(ingles, String(r)).not.toMatch(r);
  });
  it("los encabezados prioritarios están como se aprobaron", () => {
    const inicio = bloqueEn(lee("components", "site", "sitio", "paginas", "Inicio.tsx"));
    expect(inicio).toContain("Turning strategy into <strong");
    expect(inicio).toContain("We work with you to define your strategy, embed it across your organization, and establish the management cadence that turns it into measurable results.");
    expect(inicio).toContain('mide: "Measure your alignment"');
    const plat = bloqueEn(lee("components", "site", "sitio", "paginas", "Plataforma.tsx"));
    expect(plat).toContain('The operating system for strategy, <strong className="font-semibold">people, and growth.</strong>');
    expect(plat).toContain("We combine strategic advisory, organizational alignment, and technology to turn strategic intent into measurable, sustainable business results.");
    expect(plat).toContain('verPrecios: "View pricing"');
  });
  it("las páginas en inglés tienen metadatos propios en inglés (sin el título raíz en español)", () => {
    for (const p of ["Inicio", "Soluciones", "Plataforma", "Contacto"]) expect(lee("components", "site", "sitio", "paginas", `${p}.tsx`), p).toMatch(/en: metaEn\(/);
    expect(lee("app", "en", "alignment-index", "page.tsx")).toContain("metaEn(");
  });
  it("los nombres de los planes en inglés son los oficiales y los precios no cambian", () => {
    const plat = lee("components", "site", "sitio", "paginas", "Plataforma.tsx");
    expect(plat).toContain('{ arranca: "Starter", crece: "Growth", escala: "Scale", corporativo: "Enterprise" }');
    expect(plat).toContain("PRICE_TIERS");
    expect(plat).toContain("Mexican pesos (MXN)");
  });
  it("la guía editorial y el glosario existen en el repositorio", () => {
    expect(existsSync(join(raiz, "..", "..", "docs", "align", "METIS_ALIGN_LANGUAGE_GUIDELINES.md"))).toBe(true);
    expect(existsSync(join(raiz, "..", "..", "docs", "align", "METIS_ALIGN_TERMINOLOGY.md"))).toBe(true);
    expect(existsSync(join(raiz, "..", "..", "docs", "align", "AUDITORIA_INGLES_2026-12.md"))).toBe(true);
  });
  it("el pie de página muestra el lema en inglés en ambos idiomas, sin la descripción ni la línea repetida", () => {
    const pie = readFileSync(join(__dirname, "..", "components", "site", "sitio", "Pie.tsx"), "utf8");
    const en = pie.slice(pie.indexOf("  en: {"));
    const es = pie.slice(pie.indexOf("  es: {"), pie.indexOf("  en: {"));
    expect(en).toContain("Strategy by design. Alignment by people. Growth by execution.");
    expect(es).toContain("Strategy by design. Alignment by people. Growth by execution.");
    expect(pie).not.toContain("Crecimiento con ejecución");
    expect(pie).not.toContain("t.texto");
    expect(pie).not.toContain("Strategy · Alignment · Growth");
  });
  it("la plataforma usa el lenguaje visual del sitio y tiene menú en celular", () => {
    const comp = (...r: string[]) => readFileSync(join(__dirname, "..", ...r), "utf8");
    const shell = comp("components", "app", "Shell.tsx");
    expect(shell).toContain('className="plataforma min-h-screen"');
    expect(shell).toContain('id="metis-layer"');
    // barra lateral de vidrio con la cápsula morada en la sección activa y el modo nocturno
    expect(shell).toContain("<aside");
    expect(shell).toContain("<BarraLateral");
    const barra = comp("components", "app", "BarraLateral.tsx");
    expect(barra).toContain("vidrio-barra");
    expect(barra).toContain("capsula pointer-events-none");
    // la opción activa lleva los tonos del logo en un degradado continuo
    expect(comp("app", "globals.css")).toMatch(/\.capsula \{ background: linear-gradient\([^;]*#8B7FF8[^;]*#6455F0[^;]*#3E2FC2/);
    expect(barra).toContain('aria-label="Modo nocturno"');
    expect(shell).toContain('aria-label="Abrir menú"');
    expect(shell).toContain("setMenu(false); }, [path]");
    const css = comp("app", "globals.css");
    expect(css).toContain(".plataforma .btn-primary { @apply bg-ink text-white hover:bg-indigo; }");
    // el modo nocturno sólo vive en pantalla (los PDF salen en blanco) y no toca métis CEO ni el sitio
    expect(css).toMatch(/@media screen \{\s+html\[data-noche\]/);
    expect(comp("app", "(app)", "layout.tsx")).toContain("GUION_TEMA");
    expect(comp("app", "layout.tsx")).not.toContain("GUION_TEMA");
    expect(css).toContain(".plataforma main .grid > * { min-width: 0; }");
    const ui = comp("components", "ui", "primitives.tsx");
    expect(ui).toContain("font-light tracking-tight text-ink [&_strong]:font-semibold");
    const inicio = comp("app", "(app)", "inicio", "page.tsx");
    expect(inicio).toContain("/sitio/cordillera-alba.webp");
    expect(inicio).not.toContain("🎉");
  });
  it("las pantallas de acceso usan el mismo lenguaje visual del sitio", () => {
    for (const r of ["login", "login/nueva-contrasena", "unirme"]) {
      const f = readFileSync(join(__dirname, "..", "app", r, "page.tsx"), "utf8");
      expect(f).toContain("<MarcoAcceso>");
      expect(f).toContain("<VidrioAhumado");
      expect(f).not.toContain('className="card');
      expect(f).not.toMatch(/joinWithCode|código de empresa/i);
    }
  });
  it("el acceso muestra sólo el símbolo y la tarjeta al centro; el carrusel queda guardado y oculto", () => {
    const marco = readFileSync(join(__dirname, "..", "components", "acceso", "MarcoAcceso.tsx"), "utf8");
    expect(marco).toContain('<Logo variant="icon" height={44}');
    expect(marco).not.toContain('variant="light"');
    expect(marco).not.toContain("<CarruselAcceso");
    expect(marco).not.toContain("grid-cols");
    expect(marco).not.toContain("Plataforma mêtis");
    expect(marco).not.toContain("Sin contraseñas");
    const car = readFileSync(join(__dirname, "..", "components", "acceso", "CarruselAcceso.tsx"), "utf8");
    expect((car.match(/titulo: </g) ?? []).length).toBe(3);
    expect(car).toContain('aria-roledescription="carrusel"');
    expect(car).toContain("prefers-reduced-motion");
  });
});
