import { describe, it, expect, vi, beforeEach } from "vitest";

const inserts: Record<string, unknown>[] = [];
let rechazos: string[] = [];

vi.mock("./env", () => ({ SUPABASE_URL: "http://x", SUPABASE_ANON: "k" }));
vi.mock("@supabase/ssr", () => ({
  createBrowserClient: () => ({
    from: () => ({
      insert: async (row: Record<string, unknown>) => {
        inserts.push(row);
        const msg = rechazos.shift();
        return { error: msg ? { message: msg, details: "", hint: "" } : null };
      },
    }),
  }),
}));

import { saveLead } from "./client";

const lead = { name: "Ana", email: "a@b.mx", company: "Norte", score: 62, level: "x", dims: {}, answers: [], source: "indice-web", indice_version: "2" };

beforeEach(() => { inserts.length = 0; rechazos = []; });

describe("saveLead", () => {
  it("guarda el lead con el puntaje en la columna score", async () => {
    const r = await saveLead(lead);
    expect(r).toEqual({ ok: true, mode: "supabase" });
    expect(inserts[0].score).toBe(62);
    expect("total" in inserts[0]).toBe(false);
  });
  it("si falta la columna de versión, reintenta sin ella y conserva el resto", async () => {
    rechazos = ["Could not find the 'indice_version' column of 'leads' in the schema cache"];
    const r = await saveLead(lead);
    expect(r.mode).toBe("supabase");
    expect(inserts).toHaveLength(2);
    expect("indice_version" in inserts[1]).toBe(false);
    expect(inserts[1].score).toBe(62);
    expect(inserts[1].company).toBe("Norte");
  });
  it("nunca descarta score, correo ni empresa para salvar el guardado", async () => {
    rechazos = ["Could not find the 'score' column of 'leads' in the schema cache"];
    const r = await saveLead(lead);
    expect(r.mode).toBe("local");
    expect(inserts).toHaveLength(1);
  });
});
