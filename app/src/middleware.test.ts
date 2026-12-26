/**
 * Middleware: mêtis CEO exige sesión y tiene su propia entrada (/entrar). Supabase simulado.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

let currentUser: { id: string } | null = null;
let memberships: unknown[] = [];
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: { getUser: async () => ({ data: { user: currentUser } }) },
    schema: () => ({ from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ limit: async () => ({ data: memberships }) }) }) }) }) }),
  }),
}));

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://pruebas.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-de-prueba";
const { middleware } = await import("./middleware");

const call = (url: string) => middleware(new NextRequest(url, { headers: { host: new URL(url).host } }));
const loc = (r: Response) => { const l = r.headers.get("location"); return l ? new URL(l).pathname + new URL(l).search : null; };
const rewrittenTo = (r: Response) => { const h = r.headers.get("x-middleware-rewrite"); return h ? new URL(h).pathname : null; };

beforeEach(() => { currentUser = null; memberships = []; delete process.env.CEO_REQUIRE_LOGIN; delete process.env.VERCEL_ENV; process.env.CEO_ENABLED = "1"; });

describe("MÊTIS Assess vive aparte de CEO", () => {
  it("/assess no se reescribe a /ceo ni pide la sesión del simulador (el candidato entra con su enlace)", async () => {
    for (const u of ["https://metis.ceo/assess", "https://metis.ceo/assess/c/abc", "https://metis.ceo/assess/v/x"]) {
      const r = await call(u);
      expect(rewrittenTo(r), u).toBeNull();
      expect(loc(r), u).toBeNull();
    }
  });
});

describe("metis.ceo sin sesión", () => {
  it("la landing sigue pública", async () => {
    const r = await call("https://metis.ceo/");
    expect(rewrittenTo(r)).toBe("/simulador");
    expect(loc(r)).toBeNull();
  });
  it("la landing en inglés (/en) también es pública", async () => {
    const r = await call("https://metis.ceo/en");
    expect(rewrittenTo(r)).toBe("/simulador/en");
    expect(loc(r)).toBeNull();
  });
  it("legales y /entrar son públicos", async () => {
    expect(rewrittenTo(await call("https://metis.ceo/privacidad"))).toBe("/legal/privacidad");
    const r = await call("https://metis.ceo/entrar");
    expect(loc(r)).toBeNull();
  });
  it("el simulador manda a /entrar recordando a dónde iba", async () => {
    expect(loc(await call("https://metis.ceo/bandeja"))).toBe("/entrar?next=%2Fbandeja");
    expect(loc(await call("https://metis.ceo/ceo"))).toBe("/entrar");
    expect(loc(await call("https://metis.ceo/empezar"))).toBe("/entrar?next=%2Fempezar");
    expect(loc(await call("https://metis.ceo/caso/c1?x=1"))).toBe("/entrar?next=%2Fcaso%2Fc1%3Fx%3D1");
  });
  it("la entrada de Align no se usa en metis.ceo", async () => {
    expect(loc(await call("https://metis.ceo/login"))).toBe("/entrar");
    expect(loc(await call("https://metis.ceo/login?next=/ceo/bandeja"))).toBe("/entrar?next=%2Fceo%2Fbandeja");
    expect(loc(await call("https://metis.ceo/login?next=https://malo.com"))).toBe("/entrar");
  });
  it("en producción exige cuenta sin configurar nada", async () => {
    process.env.VERCEL_ENV = "production";
    expect(loc(await call("https://metis.ceo/bandeja"))).toBe("/entrar?next=%2Fbandeja");
    expect(loc(await call("https://www.metis.ceo/"))).toBeNull();
    expect(loc(await call("https://metis.ceo/entrar"))).toBeNull();
  });
  it("interruptor de emergencia CEO_REQUIRE_LOGIN=0 deja jugar sin cuenta", async () => {
    process.env.CEO_REQUIRE_LOGIN = "0";
    const r = await call("https://metis.ceo/bandeja");
    expect(loc(r)).toBeNull();
    expect(rewrittenTo(r)).toBe("/ceo/bandeja");
  });
});

describe("metis.ceo con sesión", () => {
  beforeEach(() => { currentUser = { id: "u1" }; });
  it("entra al simulador (reescrito a /ceo) sin pedir empresa de Align", async () => {
    const r = await call("https://metis.ceo/bandeja");
    expect(loc(r)).toBeNull();
    expect(rewrittenTo(r)).toBe("/ceo/bandeja");
  });
  it("/entrar lo manda a su carrera o al destino seguro", async () => {
    expect(loc(await call("https://metis.ceo/entrar"))).toBe("/ceo");
    expect(loc(await call("https://metis.ceo/entrar?next=/ceo/ranking"))).toBe("/ceo/ranking");
    expect(loc(await call("https://metis.ceo/entrar?next=//malo.com"))).toBe("/ceo");
  });
  it("puede abrir la pantalla de contraseña nueva", async () => {
    expect(loc(await call("https://metis.ceo/entrar/nueva-clave"))).toBeNull();
  });
});

describe("enlaces que regresan a la raíz", () => {
  it("en metis.ceo el código va al callback y luego a /ceo", async () => {
    expect(loc(await call("https://metis.ceo/?code=abc"))).toBe("/auth/callback?code=abc&next=%2Fceo");
  });
  it("en Align sigue yendo a /unirme", async () => {
    expect(loc(await call("https://app.metis.mx/?code=abc"))).toBe("/auth/callback?code=abc&next=%2Funirme");
  });
});

describe("mêtis Align no cambia", () => {
  it("sin sesión, su app manda a /login de Align", async () => {
    expect(loc(await call("https://app.metis.mx/inicio"))).toBe("/login?next=%2Finicio");
  });
  it("con sesión, /login sólo manda a rutas de este sitio", async () => {
    currentUser = { id: "u1" };
    const dest = async (q: string) => (await call(`https://app.metis.mx/login${q}`)).headers.get("location");
    expect(await dest("?next=/scorecard")).toBe("https://app.metis.mx/scorecard");
    for (const malo of ["//malo.com", "/\\\\malo.com", "https://malo.com", "/login"]) expect(await dest(`?next=${encodeURIComponent(malo)}`), malo).toBe("https://app.metis.mx/unirme");
    expect(await dest("?inv=abc")).toBe("https://app.metis.mx/unirme?inv=abc");
    expect(await dest("?inv=abc&k=llave")).toBeNull();
  });
  it("con sesión pero sin empresa, a /unirme", async () => {
    currentUser = { id: "u1" };
    expect(loc(await call("https://app.metis.mx/inicio"))).toBe("/unirme");
  });
  it("con empresa, pasa", async () => {
    currentUser = { id: "u1" }; memberships = [{ tenant_id: "t" }];
    expect(loc(await call("https://app.metis.mx/inicio"))).toBeNull();
  });
  it("/ceo en el dominio de Align también exige sesión y usa la entrada de CEO", async () => {
    expect(loc(await call("https://app.metis.mx/ceo/bandeja"))).toBe("/entrar?next=%2Fceo%2Fbandeja");
  });
});

describe("métis CEO apagado (sin CEO_ENABLED)", () => {
  beforeEach(() => { delete process.env.CEO_ENABLED; });
  it("metis.ceo y metisalign.app mandan a la página principal de metisalign.mx", async () => {
    for (const u of ["https://metis.ceo/", "https://www.metis.ceo/bandeja", "https://metis.ceo/en", "https://metis.ceo/entrar", "https://metisalign.app/", "https://metisalign.app/ceo/carrera"]) {
      const r = await call(u);
      expect(r.status, u).toBe(302);
      expect(r.headers.get("location"), u).toBe("https://www.metisalign.mx/");
    }
  });
  it("/ceo, /simulador, /entrar y /mudanza en metisalign.mx regresan a la portada", async () => {
    for (const u of ["https://www.metisalign.mx/ceo", "https://www.metisalign.mx/ceo/bandeja", "https://www.metisalign.mx/simulador", "https://www.metisalign.mx/entrar", "https://www.metisalign.mx/mudanza"]) {
      const r = await call(u);
      expect(r.status, u).toBe(302);
      expect(loc(r), u).toBe("/");
    }
  });
  it("la API del simulador responde 410", async () => {
    const r = await call("https://www.metisalign.mx/api/ceo/estado");
    expect(r.status).toBe(410);
  });
  it("los avisos legales y Assess siguen abiertos en metis.ceo", async () => {
    expect(rewrittenTo(await call("https://metis.ceo/privacidad"))).toBe("/legal/privacidad");
    expect(loc(await call("https://metis.ceo/legal/terminos"))).toBeNull();
    expect(loc(await call("https://metis.ceo/assess/c/abc"))).toBeNull();
  });
  it("métis Align no cambia", async () => {
    expect(loc(await call("https://www.metisalign.mx/"))).toBeNull();
    expect(loc(await call("https://www.metisalign.mx/inicio"))).toBe("/login?next=%2Finicio");
  });
});
