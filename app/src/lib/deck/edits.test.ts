import { describe, expect, it } from "vitest";
import { applyEdits, cleanEdits, editCount, editedSlides, slideKeys } from "./edits";
import type { Deck } from "./types";

const deck: Deck = {
  id: "d", kind: "engagement", name: "Discover · v1", lang: "es", cutoff: "2027-03-15T12:00:00Z",
  slides: [
    { t: "cover", label: "Portada", kicker: "A · Discover", title: "Discover. **¿Dónde estamos?**", meta: "Versión 1", photo: "cordillera-alba" },
    { t: "route", label: "Ruta", kicker: "Dónde estamos", title: "Esta etapa", steps: [{ name: "Discover", text: "x" }], active: [0] },
    { t: "grid", label: "Hallazgos", kicker: "Lo que encontramos", title: "3 hallazgos", items: [{ title: "OTIF", text: "Cada CEDIS" }], source: "Datos al 15 mar 2027." },
    { t: "statement", label: "Hallazgos", kicker: "Hallazgos", title: "Segundo", body: "Apoyo" },
    { t: "closing", label: "Cierre", kicker: "Siguiente paso", title: "Design", signature: "Oziel", photo: "cumbre-nevada" },
  ],
};

describe("ediciones de presentación (D3)", () => {
  it("claves estables aunque se repita la etiqueta", () => {
    expect(slideKeys(deck.slides)).toEqual(["Portada", "Ruta", "Hallazgos", "Hallazgos#2", "Cierre"]);
  });
  it("sin ediciones queda igual", () => {
    expect(applyEdits(deck, null).slides).toEqual(deck.slides);
    expect(applyEdits(deck, {}).slides).toEqual(deck.slides);
  });
  it("cambia textos pero nunca cifras, listas ni el pie de datos", () => {
    const e = { text: { Hallazgos: { title: "Lo **principal**", items: "x", source: "falso" } as never } };
    const s = applyEdits(deck, e).slides[2];
    expect(s.t === "grid" && s.title).toBe("Lo **principal**");
    expect(s.t === "grid" && s.items).toEqual([{ title: "OTIF", text: "Cada CEDIS" }]);
    expect(s.source).toBe("Datos al 15 mar 2027.");
  });
  it("un título vacío no borra el original; un párrafo vacío se quita", () => {
    const d = applyEdits(deck, { text: { "Hallazgos#2": { title: "  ", body: "" } } });
    const s = d.slides[3];
    expect(s.t === "statement" && s.title).toBe("Segundo");
    expect(s.t === "statement" && s.body).toBeUndefined();
  });
  it("ordena y oculta, con portada primero y cierre al final", () => {
    const d = applyEdits(deck, { order: ["Cierre", "Hallazgos#2", "Ruta", "Portada", "Hallazgos"], hidden: ["Ruta", "Portada", "Cierre"] });
    expect(d.slides.map((s) => s.label + ":" + s.title)).toEqual(["Portada:Discover. **¿Dónde estamos?**", "Hallazgos:Segundo", "Hallazgos:3 hallazgos", "Cierre:Design"]);
  });
  it("el editor ve las ocultas marcadas", () => {
    const x = editedSlides(deck, { hidden: ["Ruta"] }, true);
    expect(x.find((y) => y.key === "Ruta")?.hidden).toBe(true);
    expect(x).toHaveLength(5);
  });
  it("limpia: quita textos iguales, claves que no existen y un orden igual al original", () => {
    const e = cleanEdits(deck, {
      order: ["Ruta", "Hallazgos", "Hallazgos#2"], hidden: ["Nada", "Portada", "Ruta"],
      text: { Ruta: { title: "Esta etapa", kicker: "Nuevo" }, Fantasma: { title: "x" } },
    });
    expect(e).toEqual({ hidden: ["Ruta"], text: { Ruta: { kicker: "Nuevo" } } });
    expect(editCount(e)).toBe(2);
    expect(cleanEdits(deck, { order: ["Hallazgos", "Ruta"] }).order).toEqual(["Hallazgos", "Ruta"]);
  });
  it("recorta textos largos al máximo de la plantilla", () => {
    const s = applyEdits(deck, { text: { Ruta: { kicker: "x".repeat(500) } } }).slides[1];
    expect(s.t === "route" && s.kicker.length).toBe(120);
  });
});
