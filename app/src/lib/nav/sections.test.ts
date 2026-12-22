import { describe, expect, it } from "vitest";
import { SECTIONS, activeTab, sectionOf, visibleSections } from "./sections";

describe("navegación por secciones", () => {
  it("ubica cada ruta en su sección", () => {
    expect(sectionOf("/inicio")?.key).toBe("inicio");
    expect(sectionOf("/config/estrategia")?.key).toBe("estrategia");
    expect(sectionOf("/mapa")?.key).toBe("estrategia");
    expect(sectionOf("/scorecard")?.key).toBe("desempeno");
    expect(sectionOf("/sesiones/abc-123")?.key).toBe("ejecucion");
    expect(sectionOf("/proyectos")?.key).toBe("estrategia");
    expect(sectionOf("/decisiones")).toBeNull();
    expect(sectionOf("/equipo/u-1")?.key).toBe("desempeno");
    expect(activeTab("/equipo/u-1")?.tab.href).toBe("/equipo");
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
    const secs = visibleSections({ canConfig: false, hasTeam: false, cadence: true });
    expect(secs.map((s) => s.key)).toEqual(["inicio", "estrategia", "desempeno", "ejecucion", "compromisos"]);
    expect(secs.find((s) => s.key === "desempeno")!.tabs.map((t) => t.href)).toEqual(["/scorecard", "/reportes"]);
  });

  it("quien tiene reportes ve Mi equipo junto a Mi Scorecard; admin o líder ve Configuración", () => {
    const desempeno = (o: { canConfig: boolean; hasTeam: boolean }) =>
      visibleSections({ ...o, cadence: false }).find((s) => s.key === "desempeno")!.tabs.map((t) => t.href);
    expect(desempeno({ canConfig: false, hasTeam: true })).toEqual(["/scorecard", "/equipo", "/reportes"]);
    expect(desempeno({ canConfig: true, hasTeam: false })).not.toContain("/equipo");
    expect(visibleSections({ canConfig: true, hasTeam: false, cadence: false }).map((s) => s.key)).toEqual(["inicio", "estrategia", "desempeno", "ejecucion", "compromisos", "config"]);
  });

  it("Ejecución es una sola página (sesiones y compromisos juntos); Proyectos vive en Estrategia junto a Indicadores", () => {
    const tabs = (k: string) => visibleSections({ canConfig: true, hasTeam: true, cadence: true }).find((s) => s.key === k)!.tabs.map((t) => t.href);
    expect(tabs("ejecucion")).toEqual(["/sesiones"]);
    expect(tabs("compromisos")).toEqual(["/compromisos"]);
    expect(sectionOf("/compromisos")?.key).toBe("compromisos");
    expect(tabs("estrategia")).toEqual(["/config/estrategia", "/mapa", "/indicadores", "/proyectos"]);
  });

  it("MEGA y LAE (la versión editable) sólo la ven admin y líderes; los demás entran directo al Mapa", () => {
    const est = (canConfig: boolean) => visibleSections({ canConfig, hasTeam: false, cadence: false }).find((s) => s.key === "estrategia")!.tabs.map((t) => t.href);
    expect(est(false)).toEqual(["/mapa", "/indicadores", "/proyectos"]);
    expect(est(true)[0]).toBe("/config/estrategia");
  });

  it("no hay rutas repetidas", () => {
    const all = SECTIONS.flatMap((s) => s.tabs.map((t) => t.href));
    expect(new Set(all).size).toBe(all.length);
  });
});
