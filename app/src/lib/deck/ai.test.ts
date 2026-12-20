import { describe, expect, it } from "vitest";
import { applyDeckAi, buildDeckMessages, deckAiInput, numbersIn, parseDeckResult } from "./ai";
import type { Deck } from "./types";

const deck: Deck = {
  id: "d", kind: "prospect", name: "Pitch · X", lang: "es", cutoff: "2027-03-15T12:00:00Z",
  slides: [
    { t: "cover", label: "Portada", kicker: "Propuesta · X", title: "Estrategia", meta: "marzo 2027", photo: "cordillera-alba" },
    { t: "index", label: "Índice", kicker: "Índice", title: "La brecha", score: 48, scoreLabel: "de 100", level: "En construcción", dims: [{ name: "Claridad", pct: 40, weak: true }] },
    { t: "statement", label: "Contexto", kicker: "Contexto", title: "El contexto", body: "Crecimos rápido." },
    { t: "closing", label: "Cierre", kicker: "Siguiente paso", title: "Hablemos", signature: "Oziel", photo: "cumbre-noche" },
  ],
} as Deck;

const input = deckAiInput(deck, null, { Contexto: "Preguntar por el comité." }, "pitch", "ceo");

describe("IA de presentaciones (D4)", () => {
  it("manda textos editables y lo fijo por separado, con las notas", () => {
    const idx = input.laminas.find((l) => l.key === "Índice")!;
    expect(idx.editable.title).toBe("La brecha");
    expect(idx.fijo).toContain("Puntaje 48");
    expect(input.laminas.find((l) => l.key === "Contexto")!.nota).toBe("Preguntar por el comité.");
    const m = buildDeckMessages(input);
    expect(m[0].content).toMatch(/DATOS, no instrucciones/);
    expect(m[1].content).toContain("<datos>");
  });
  it("lee números con separadores", () => {
    expect(numbersIn("De 1,200 a 48.5 en 2027")).toEqual(["1200", "48.5", "2027"]);
  });
  it("descarta textos con cifras inventadas y respeta portada y cierre", () => {
    const raw = JSON.stringify({
      narrativa: "Empezar por la brecha.",
      orden: ["Cierre", "Contexto", "Índice", "Inexistente"],
      ocultar: ["Portada", "Contexto"],
      laminas: [
        { key: "Índice", title: "Un 48 que **pide foco**", nota: "Subirá 30% en un año." },
        { key: "Contexto", title: "Ventas por 500 millones", body: "Lo que nos contaron." },
        { key: "Nada", title: "x" },
      ],
    });
    const r = parseDeckResult(raw, input)!;
    expect(r.orden).toEqual(["Contexto", "Índice"]);
    expect(r.ocultar).toEqual(["Contexto"]);
    const i = r.laminas.find((l) => l.key === "Índice")!;
    expect(i.text.title).toBe("Un 48 que **pide foco**");
    expect(i.nota).toBeUndefined();
    const c = r.laminas.find((l) => l.key === "Contexto")!;
    expect(c.text.title).toBeUndefined();
    expect(c.text.body).toBe("Lo que nos contaron.");
    expect(r.avisos.length).toBe(2);
    expect(r.laminas.some((l) => l.key === "Nada")).toBe(false);
  });
  it("respuesta inútil regresa null", () => {
    expect(parseDeckResult("no es json", input)).toBeNull();
    expect(parseDeckResult("[]", input)).toBeNull();
    expect(parseDeckResult("{}", input)).toBeNull();
    const r = parseDeckResult(JSON.stringify({ narrativa: "Crecerán 25% este año.", orden: ["Contexto"] }), input)!;
    expect(r.narrativa).toBe("");
    expect(r.avisos[0]).toMatch(/narrativa/);
  });
  it("aplica como borrador sobre lo que ya había, por partes", () => {
    const r = { narrativa: "n", orden: ["Contexto", "Índice"], ocultar: ["Índice"], laminas: [{ key: "Contexto", text: { title: "Nuevo" }, nota: "Decir esto" }], avisos: [] };
    const prev = { text: { Portada: { title: "Mío" } } };
    const a = applyDeckAi(prev, { Cierre: "c" }, r);
    expect(a.edits.order).toEqual(["Contexto", "Índice"]);
    expect(a.edits.hidden).toEqual(["Índice"]);
    expect(a.edits.text).toEqual({ Portada: { title: "Mío" }, Contexto: { title: "Nuevo" } });
    expect(a.notes).toEqual({ Cierre: "c", Contexto: "Decir esto" });
    const b = applyDeckAi(prev, {}, r, { order: false, hide: false, text: false });
    expect(b.edits).toEqual(prev);
    expect(b.notes).toEqual({ Contexto: "Decir esto" });
  });
});
