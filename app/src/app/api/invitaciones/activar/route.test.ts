/** Activar invitación: quién puede crear una contraseña y quién no. Supabase simulado. */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => { process.env.SUPABASE_SERVICE_ROLE_KEY = "secreto-de-prueba"; });
type Fila = Record<string, unknown>;
const st: { inv: Fila | null; perfiles: { id: string }[]; auth: Record<string, { email: string; email_confirmed_at: string | null }>; creadas: Fila[]; cambiadas: [string, Fila][] } = { inv: null, perfiles: [], auth: {}, creadas: [], cambiadas: [] };
vi.mock("@/lib/supabase/server", () => ({
  supabaseAdmin: () => ({
    from: (t: string) => ({
      select: () => ({ eq: (_c: string, v: string) => ({
        maybeSingle: async () => ({ data: t === "invitations" ? (st.inv?.token === v ? st.inv : null) : { name: "Grupo Norte" }, error: null }),
        limit: async () => ({ data: st.perfiles, error: null }),
      }) }),
      update: () => ({ eq: async () => ({ error: null }) }),
    }),
    auth: { admin: {
      getUserById: async (id: string) => ({ data: { user: st.auth[id] ? { id, ...st.auth[id] } : null } }),
      createUser: async (d: Fila) => { st.creadas.push(d); return { data: { user: { id: "nuevo" } }, error: null }; },
      updateUserById: async (id: string, d: Fila) => { st.cambiadas.push([id, d]); return { data: { user: { id } }, error: null }; },
    } },
  }),
}));
const { POST } = await import("./route");
const { llaveDe } = await import("@/lib/invitations/llave");

const INV = { id: "i1", tenant_id: "t1", email: "ana@norte.mx", role: "member", title: null, full_name: "Ana", token: "tok", status: "pending", invited_by: null, expires_at: new Date(Date.now() + 1e8).toISOString() };
const llave = llaveDe(INV);
const llama = async (b: unknown) => { const r = await POST(new Request("http://x", { method: "POST", body: JSON.stringify(b) }) as never); return { status: r.status, j: await r.json() }; };
const alta = { token: "tok", llave, nombre: " Ana  Pérez ", password: "Montaña2026" };

beforeEach(() => { st.inv = { ...INV }; st.perfiles = []; st.auth = {}; st.creadas = []; st.cambiadas = []; });

describe("/api/invitaciones/activar", () => {
  it("muestra a quién corresponde sólo con la llave del correo", async () => {
    expect((await llama({ token: "tok", llave })).j).toMatchObject({ ok: true, email: "ana@norte.mx", empresa: "Grupo Norte", estado: "por_activar" });
    for (const k of ["", "mala", llaveDe({ ...INV, email: "otra@norte.mx" }), llaveDe({ ...INV, id: "i2" })]) expect((await llama({ token: "tok", llave: k })).status).toBe(404);
    expect((await llama({ token: "tok" })).status).toBe(400);
  });
  it("crea la cuenta con el correo invitado, aunque pidan otro", async () => {
    expect((await llama({ ...alta, email: "malo@x.mx" })).j).toMatchObject({ ok: true, email: "ana@norte.mx", tenantId: "t1" });
    expect(st.creadas).toEqual([{ email: "ana@norte.mx", password: "Montaña2026", email_confirm: true, user_metadata: { full_name: "Ana Pérez" } }]);
  });
  it("no crea nada con llave falsa, invitación vencida o revocada", async () => {
    expect((await llama({ ...alta, llave: "x" })).status).toBe(404);
    st.inv = { ...INV, status: "revoked" }; expect((await llama(alta)).status).toBe(404);
    st.inv = { ...INV, expires_at: new Date(Date.now() - 1).toISOString() }; expect((await llama(alta)).status).toBe(404);
    expect(st.creadas).toEqual([]);
  });
  it("nunca cambia la contraseña de una cuenta confirmada", async () => {
    st.perfiles = [{ id: "u1" }]; st.auth.u1 = { email: "ana@norte.mx", email_confirmed_at: "2026-01-01" };
    const r = await llama(alta);
    expect(r.status).toBe(409); expect(r.j.motivo).toBe("con_cuenta");
    expect(st.creadas).toEqual([]); expect(st.cambiadas).toEqual([]);
  });
  it("una cuenta sin confirmar sí se activa, y un perfil con correo falso no cuenta", async () => {
    st.perfiles = [{ id: "falso" }, { id: "u2" }];
    st.auth = { falso: { email: "otro@x.mx", email_confirmed_at: "2026-01-01" }, u2: { email: "ana@norte.mx", email_confirmed_at: null } };
    expect((await llama(alta)).status).toBe(200);
    expect(st.cambiadas.map((c) => c[0])).toEqual(["u2"]);
  });
  it("exige una contraseña válida y el nombre", async () => {
    for (const x of [{ password: "corta1" }, { password: "sololetras" }, { password: "" }, { nombre: " " }]) expect((await llama({ ...alta, ...x })).status).toBe(422);
    expect(st.creadas).toEqual([]);
  });
});
