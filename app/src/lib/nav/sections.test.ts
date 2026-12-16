import { describe, expect, it } from "vitest";
import { SECTIONS, activeTab, sectionOf, visibleSections } from "./sections";

describe("navegación por secciones", () => {
  it("ubica cada ruta en su sección", () => {
    expect(sectionOf("/inicio")?.key).toBe("inicio");
    expect(sectionOf("/config/estrategia")?.key).toBe("estrategia");
    expect(sectionOf("/mapa")?.key).toBe("estrategia");
    expect(sectionOf("/carga")?.key).toBe("desempeno");
    expect(sectionOf("/sesiones/abc-123")?.key).toBe("ejecucion");
    expect(sectionOf("/decisiones")?.key).toBe("ejecucion");
    expect(sectionOf("/equipo/u-1")?.key).toBe("equipo");
    expect(sectionOf("/config/usuarios")?.key).toBe("config");
  });

  it("Academy y Consola no tienen sección", () => {
    expect(sectionOf("/academy")).toBeNull();
    expect(sectionOf("/academy/m1")).toBeNull();
    expect(sectionOf("/consola")).toBeNull();
  });

  it("la pestaña activa ignora query, hash y diagonal final", () => {
    expect(activeTab("/sesiones/x?y=1#decisiones")?.tab.href).toBe("/sesiones");
    expect(activeTab("/reportes/")?.tab.href).toBe("/reportes");
    expect(activeTab("/scorecardx")).toBeNull();
  });

  it("un colaborador sin equipo no ve Mi equipo ni Configuración", () => {
    const keys = visibleSections({ canConfig: false, hasTeam: false, cadence: true }).map((s) => s.key);
    expect(keys).toEqual(["inicio", "estrategia", "desempeno", "ejecucion"]);
  });

  it("quien tiene reportes ve Mi equipo; admin o líder ve Configuración", () => {
    expect(visibleSections({ canConfig: false, hasTeam: true, cadence: false }).map((s) => s.key)).toContain("equipo");
    expect(visibleSections({ canConfig: true, hasTeam: false, cadence: false }).map((s) => s.key)).toEqual(["inicio", "estrategia", "desempeno", "ejecucion", "equipo", "config"]);
  });

  it("Decisiones sólo aparece con la cadencia activa", () => {
    const tabs = (c: boolean) => visibleSections({ canConfig: true, hasTeam: true, cadence: c }).find((s) => s.key === "ejecucion")!.tabs.map((t) => t.href);
    expect(tabs(false)).not.toContain("/decisiones");
    expect(tabs(true)).toContain("/decisiones");
  });

  it("no hay rutas repetidas", () => {
    const all = SECTIONS.flatMap((s) => s.tabs.map((t) => t.href));
    expect(new Set(all).size).toBe(all.length);
  });
});
