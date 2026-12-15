import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DEMO_LINKS, cascadeOf, downstream, linksInFocus, narrative, pathToTop, sanitizeLinks, upstream, wouldCycle } from "./causal";
import { elementScopes, elements, laes, scopes } from "../demo/seed";

describe("relaciones causa-efecto", () => {
  it("cuenta la historia completa desde un KPI operativo hasta la MEGA", () => {
    expect(narrative(DEMO_LINKS, "e-rot", elements, laes)).toBe(
      "Rotación de personal operativo → Cumplimiento de entregas OTIF → NPS de clientes → Venta a nuevas cuentas → Margen EBITDA → Crecimiento rentable → MEGA",
    );
    expect(pathToTop(DEMO_LINKS, "e-wms").map((l) => l.to)).toEqual(["e-costlog", "e-ebitda"]);
    expect(pathToTop(DEMO_LINKS, "e-ebitda")).toEqual([]);
  });

  it("cada relación de ejemplo explica por qué", () => {
    for (const l of DEMO_LINKS) expect(l.why.length, l.id).toBeGreaterThan(20);
  });

  it("sabe qué impulsa a un resultado y a qué contribuye", () => {
    expect([...upstream(DEMO_LINKS, "e-nps")].sort()).toEqual(["e-otif", "e-portal", "e-rot", "e-wms"]);
    expect([...downstream(DEMO_LINKS, "e-otif")].sort()).toEqual(["e-ebitda", "e-newacc", "e-nps"]);
    const f = linksInFocus(DEMO_LINKS, "e-otif");
    expect(f.has("cl-rot-otif")).toBe(true);
    expect(f.has("cl-new-ebitda")).toBe(true);
    expect(f.has("cl-cost-ebitda")).toBe(false); // otra rama
  });

  it("no permite círculos ni relaciones rotas", () => {
    expect(wouldCycle(DEMO_LINKS, "e-ebitda", "e-rot")).toBe(true);
    expect(wouldCycle(DEMO_LINKS, "e-rot", "e-ebitda")).toBe(false);
    const clean = sanitizeLinks([
      { id: "a", from: "e-rot", to: "e-otif", why: " x " },
      { id: "b", from: "e-rot", to: "e-otif", why: "dup" },
      { id: "c", from: "e-rot", to: "e-rot", why: "self" },
      { id: "d", from: "e-rot", to: "e-borrado", why: "gone" },
      "basura",
    ], new Set(elements.map((e) => e.id)));
    expect(clean).toEqual([{ id: "a", from: "e-rot", to: "e-otif", why: "x" }]);
    expect(sanitizeLinks(undefined)).toEqual([]);
  });

  it("despliega un KPI por alcance: Nacional → Región Norte → CEDIS Saltillo", () => {
    const rows = cascadeOf("e-otif", elementScopes, scopes);
    expect(rows.map((r) => [r.scope.name, r.depth])).toEqual([["Nacional", 0], ["Región Norte", 1], ["CEDIS Saltillo", 2]]);
  });

  it("el mapa es interactivo y explica el porqué", () => {
    const page = readFileSync(join(__dirname, "..", "..", "app", "(app)", "mapa", "page.tsx"), "utf8");
    expect(page).toContain("Por qué importa");
    expect(page).toContain("Quién responde");
    expect(page).toContain("pathToTop(");
    expect(page).toContain("s.updateCausal(");
    expect(page).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
  });
});
