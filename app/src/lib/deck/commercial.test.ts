import { describe, expect, it } from "vitest";
import {
  buildProposalDeck, cleanNotes, cleanProposal, commercialDeckOf, isMissing0038, isToken, linkUrl, pdError, suggestedStages,
} from "./commercial";
import type { ProspectLike } from "./build";

const p: ProspectLike = {
  id: "11111111-1111-1111-1111-111111111111", source: "indice", company: "Aceros del Norte", contact_name: "Ana", contact_title: "CEO",
  industry: "Manufactura", size: "201-500", city: "Monterrey", lang: "es",
  context: "Crecimos rápido y cada área jala para su lado.", needs: "Prioridades claras.", goals: "Duplicar ventas en 2030.",
  index_score: 48, index_dims: { claridad: 40, cascada: 55 }, index_version: "v1", index_at: "2027-01-10T00:00:00Z", index_retakes: 0, index_prev: null,
};
const now = new Date("2027-03-15T12:00:00Z");
const PRICE = /\$|MXN|USD|precio|price|honorario|fee/i;

describe("propuesta comercial (D4)", () => {
  it("limpia el alcance: etapas conocidas, sin repetir, en orden del método; pasos recortados", () => {
    const r = cleanProposal({ stages: ["align", "x" as never, "discover", "align"], steps: ["  uno  ", "", "a".repeat(300), "4", "5", "6", "7", "8"] });
    expect(r.stages).toEqual(["discover", "align"]);
    expect(r.steps!.length).toBe(6);
    expect(r.steps![0]).toBe("uno");
    expect(r.steps![1].length).toBe(200);
    expect(cleanProposal(null)).toEqual({});
  });
  it("sugiere etapas desde el Índice y ninguna si no lo contestó", () => {
    expect(suggestedStages(p).length).toBeGreaterThan(0);
    expect(suggestedStages({ ...p, index_score: null })).toEqual([]);
  });
  it("arma portada, alcance, etapas, pasos y cierre, sin precios", () => {
    const d = buildProposalDeck(p, { stages: ["discover", "design", "align", "execute"], steps: ["Sesión de arranque con el comité"] }, now);
    const ts = d.slides.map((s) => s.t);
    expect(ts[0]).toBe("cover");
    expect(ts[ts.length - 1]).toBe("closing");
    expect(ts.filter((t) => t === "blocks").length).toBe(3); // necesidades + etapas (3 + 1)
    const route = d.slides.find((s) => s.t === "route");
    expect(route?.t === "route" && route.active).toEqual([0, 1, 2, 3]);
    expect(JSON.stringify(d)).not.toMatch(PRICE);
    expect(JSON.stringify(d)).toContain("Sesión de arranque");
  });
  it("en inglés usa sus propios textos", () => {
    const d = buildProposalDeck({ ...p, lang: "en" }, { stages: ["discover"] }, now);
    expect(d.name).toContain("Proposal");
    expect(JSON.stringify(d)).toContain("Done when");
  });
  it("la versión guardada se arma desde su fotografía y aplica las ediciones", () => {
    const row = { id: "abc", kind: "proposal" as const, n: 2, snapshot: p, proposal: { stages: ["discover" as const] }, cutoff: now.toISOString(), title: "Propuesta · Aceros", edits: { text: { Portada: { title: "Nuevo título" } } } };
    const d = commercialDeckOf(row);
    expect(d.name).toBe("Propuesta · Aceros · v2");
    expect(d.slides[0].t === "cover" && d.slides[0].title).toBe("Nuevo título");
    const pitch = commercialDeckOf({ ...row, kind: "pitch", edits: {} });
    expect(pitch.slides.length).toBeGreaterThan(3);
    expect(JSON.stringify(pitch)).not.toContain("@");
  });
  it("notas: sólo claves existentes, recortadas, sin vacías", () => {
    expect(cleanNotes(["A", "B"], { A: " hola ", B: "  ", C: "x", D: 5 as never })).toEqual({ A: "hola" });
    expect(cleanNotes(["A"], { A: "z".repeat(2000) }).A.length).toBe(1000);
  });
  it("enlaces y mensajes de error", () => {
    const tk = "a".repeat(64);
    expect(isToken(tk)).toBe(true);
    expect(isToken("A".repeat(64))).toBe(false);
    expect(linkUrl("https://metisalign.mx/", tk)).toBe(`https://metisalign.mx/presentacion/${tk}`);
    expect(isMissing0038('relation "metis.prospect_decks" does not exist')).toBe(true);
    expect(isMissing0038("Could not find the function metis.pd_create")).toBe(true);
    expect(pdError("VALIDACION: Sólo borradores.")).toBe("Sólo borradores.");
    expect(pdError("IA_EN_CURSO: Ya hay una propuesta en curso.")).toBe("Ya hay una propuesta en curso.");
    expect(pdError("forbidden")).toMatch(/administrador/);
  });
});
