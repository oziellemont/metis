import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { validaContacto, correoContacto, interesValido } from "./contacto";
import { AREAS, NAV, MODULOS, CONTENIDO } from "@/components/site/sitio/contenido";
import { RUTAS, idiomaDeRuta, rutaEquivalente } from "@/components/site/sitio/idioma";
import { QUESTIONS, LEVELS, DIMENSIONS, GAP_ADVICE } from "@/lib/indice/questions";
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
    expect(inicio).not.toMatch(/Owner|Contributor|WTW|WTM|conf[ií]an en nosotros|clientes que/i);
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
    expect(JSON.stringify(en)).not.toMatch(/Owner|Contributor|WTW|WTM|Win the Week/i);
  });
  it("el diagnóstico está completo en inglés", () => {
    for (const q of QUESTIONS) {
      expect(QUESTIONS_EN[q.id], `pregunta ${q.id}`).toBeTruthy();
      expect(QUESTIONS_EN[q.id].options).toHaveLength(5);
    }
    for (const l of LEVELS) expect(LEVELS_EN[l.min], `nivel ${l.min}`).toBeTruthy();
    for (const d of DIMENSIONS) expect(DIMENSIONS_EN[d.id], `dimensión ${d.id}`).toBeTruthy();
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
