/** Ruta de IA para presentaciones (D4) con Supabase y OpenAI simulados (sin red). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SNAP = {
  id: "p1", source: "indice", company: "Aceros del Norte", contact_name: "Ana", contact_title: "CEO", industry: "Manufactura", size: "201-500",
  city: "Monterrey", lang: "es", context: "Crecimos rápido.", needs: "Prioridades.", goals: "Crecer.", index_score: 48,
  index_dims: { claridad: 40 }, index_version: "v1", index_at: "2027-01-10T00:00:00Z", index_retakes: 0, index_prev: null,
};
const ROW = { id: "22222222-2222-2222-2222-222222222222", prospect_id: "p1", kind: "pitch", n: 1, title: "Pitch · Aceros", lang: "es", cutoff: "2027-03-15T12:00:00Z", snapshot: SNAP, proposal: {}, edits: {}, notes: {}, status: "draft" };

const state: {
  user: { id: string } | null; row: unknown; rowErr: { message: string } | null;
  begin: { data: unknown; error: { message: string } | null }; beginArgs: unknown[]; finish: unknown[]; tables: string[];
} = { user: { id: "u1" }, row: ROW, rowErr: null, begin: { data: null, error: null }, beginArgs: [], finish: [], tables: [] };

vi.mock("@/lib/supabase/server", () => ({
  supabaseServer: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    schema: () => ({
      from: (t: string) => {
        state.tables.push(t);
        const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: state.rowErr ? null : state.row, error: state.rowErr }) };
        return q;
      },
      rpc: async (_n: string, args: unknown) => { state.beginArgs.push(args); return state.begin; },
    }),
  }),
  supabaseAdmin: () => ({ rpc: async (_n: string, args: unknown) => { state.finish.push(args); return { error: null }; } }),
}));

const req = (body: unknown) => new Request("http://x/api/presentaciones/ia", { method: "POST", body: JSON.stringify(body) });
const ok = { type: "prospect", deck: ROW.id, audience: "ceo" };

describe("/api/presentaciones/ia", () => {
  beforeEach(() => {
    vi.stubEnv("METIS_AI_ENABLED", "1");
    vi.stubEnv("METIS_AI_OPENAI_KEY", "k");
    state.user = { id: "u1" }; state.row = ROW; state.rowErr = null;
    state.begin = { data: { run_id: "r1", model: "gpt-4.1-mini", max_output_tokens: 3000 }, error: null };
    state.beginArgs = []; state.finish = []; state.tables = [];
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("sin configurar responde 503 y no llama a nadie", async () => {
    vi.stubEnv("METIS_AI_OPENAI_KEY", "");
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    const { POST, GET } = await import("./route");
    expect((await POST(req(ok))).status).toBe(503);
    expect(await (await GET()).json()).toEqual({ ok: true, configured: false });
    expect(f).not.toHaveBeenCalled();
  });

  it("sin sesión 401; solicitud mal formada 400", async () => {
    const { POST } = await import("./route");
    state.user = null;
    expect((await POST(req(ok))).status).toBe(401);
    state.user = { id: "u1" };
    expect((await POST(req({ ...ok, audience: "todos" }))).status).toBe(400);
    expect((await POST(req({ ...ok, deck: "x" }))).status).toBe(400);
    expect((await POST(req({ ...ok, type: "otro" }))).status).toBe(400);
  });

  it("si la base no deja ver la presentación, 404 sin gastar", async () => {
    state.row = null;
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    const { POST } = await import("./route");
    expect((await POST(req(ok))).status).toBe(404);
    expect(state.beginArgs).toHaveLength(0);
    expect(f).not.toHaveBeenCalled();
  });

  it("los candados de la base se explican (IA apagada para pitches)", async () => {
    state.begin = { data: null, error: { message: "IA_NO_AUTORIZADA: La IA para pitches está apagada." } };
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    const { POST } = await import("./route");
    const r = await POST(req(ok));
    expect(r.status).toBe(409);
    expect((await r.json()).error).toBe("La IA para pitches está apagada.");
    expect(f).not.toHaveBeenCalled();
    expect(state.finish).toHaveLength(0);
  });

  it("consulta correcta: lee la versión con la sesión, filtra cifras inventadas y cierra la bitácora", async () => {
    const content = JSON.stringify({ narrativa: "Empezar por la brecha.", orden: [], ocultar: [], laminas: [{ key: "Portada", title: "Crecer con **método**", nota: "Llegará a 900 millones." }] });
    const f = vi.fn(async (_u: string, init: { body: string }) => {
      const b = JSON.parse(init.body);
      expect(b.messages[1].content).toContain("<datos>");
      expect(b.messages[1].content).not.toContain("@");
      return new Response(JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 2000, completion_tokens: 400 } }), { status: 200 });
    });
    vi.stubGlobal("fetch", f);
    const { POST } = await import("./route");
    const r = await POST(req(ok));
    const j = await r.json();
    expect(r.status).toBe(200);
    expect(state.tables).toEqual(["prospect_decks"]);
    expect(state.beginArgs[0]).toMatchObject({ p_type: "prospect", p_deck: ROW.id, p_audience: "ceo" });
    expect(j.result.laminas[0].text.title).toBe("Crecer con **método**");
    expect(j.result.laminas[0].nota).toBeUndefined();
    expect(j.result.avisos.length).toBe(1);
    expect(state.finish[0]).toMatchObject({ p_run: "r1", p_status: "ok", p_input_tokens: 2000, p_output_tokens: 400, p_prompt_version: "deck@1" });
  });

  it("si el proveedor falla, cierra como error y responde 502", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { message: "rate" } }), { status: 429 })));
    const { POST } = await import("./route");
    const r = await POST(req(ok));
    expect(r.status).toBe(502);
    expect(state.finish[0]).toMatchObject({ p_status: "error", p_result: null });
  });
});
