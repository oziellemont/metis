import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { validaContacto, correoContacto, interesValido } from "./contacto";
import { AREAS, NAV, MODULOS } from "@/components/site/sitio/contenido";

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
  const pagina = (p: string) => readFileSync(join(raiz, "app", p, "page.tsx"), "utf8");

  it("tiene las tres áreas de práctica de consultoría", () => {
    expect(AREAS.map((a) => a.nombre)).toEqual(["Strategy", "Strategic Alignment", "Growth"]);
  });
  it("cada enlace del menú lleva a una página que existe", () => {
    for (const n of NAV) expect(existsSync(join(raiz, "app", n.href.slice(1), "page.tsx")), n.href).toBe(true);
  });
  it("la consultoría no muestra precios: se solicita una propuesta", () => {
    const s = pagina("soluciones");
    expect(s).not.toMatch(/PRICE_TIERS|\$\d|MXN/);
    expect(s).toContain("Solicita una propuesta");
  });
  it("los precios de plataforma sólo viven en /plataforma", () => {
    expect(pagina("plataforma")).toContain("PRICE_TIERS");
    expect(readFileSync(join(raiz, "app", "page.tsx"), "utf8")).not.toContain("PRICE_TIERS");
  });
  it("la portada no usa jerga interna ni promete clientes", () => {
    const inicio = readFileSync(join(raiz, "app", "page.tsx"), "utf8");
    expect(inicio).not.toMatch(/Owner|Contributor|WTW|WTM|conf[ií]an en nosotros|clientes que/i);
  });
  it("los módulos no usan jerga interna", () => {
    expect(JSON.stringify(MODULOS)).not.toMatch(/Owner|Contributor|WTW|WTM/);
  });
  it("todas las fotos que usa el sitio existen", () => {
    const fuentes = ["page.tsx", "soluciones/page.tsx", "plataforma/page.tsx", "contacto/page.tsx"].map((f) => readFileSync(join(raiz, "app", f), "utf8")).join("\n");
    const fotos = [...fuentes.matchAll(/\/sitio\/([\w-]+\.webp)/g)].map((m) => m[1]);
    expect(fotos.length).toBeGreaterThan(4);
    for (const f of fotos) expect(existsSync(join(raiz, "..", "public", "sitio", f)), f).toBe(true);
  });
});
