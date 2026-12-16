/**
 * Navegación de la plataforma por secciones.
 *
 * Cada sección es un solo botón del menú lateral. Al entrar, sus subpantallas se recorren con
 * pestañas (tab pill). Las rutas no cambian: sólo se agrupan. Los permisos los decide quien
 * llama (ver `visibleSections`).
 */
export type SectionKey = "inicio" | "estrategia" | "desempeno" | "ejecucion" | "equipo" | "config";
export type BadgeKey = "carga" | "sesiones" | "compromisos";

export type NavTab = { href: string; label: string; badge?: BadgeKey; requiresCadence?: boolean };
export type NavSection = { key: SectionKey; label: string; tabs: NavTab[] };

export const SECTIONS: NavSection[] = [
  { key: "inicio", label: "Inicio", tabs: [{ href: "/inicio", label: "Inicio" }] },
  {
    key: "estrategia", label: "Estrategia", tabs: [
      { href: "/config/estrategia", label: "MEGA y LAE" },
      { href: "/mapa", label: "Mapa de alineación" },
      { href: "/indicadores", label: "Indicadores" },
    ],
  },
  {
    key: "desempeno", label: "Desempeño", tabs: [
      { href: "/scorecard", label: "Mi Scorecard" },
      { href: "/carga", label: "Carga mensual", badge: "carga" },
      { href: "/reportes", label: "Reportes" },
    ],
  },
  {
    key: "ejecucion", label: "Ejecución", tabs: [
      { href: "/sesiones", label: "Sesiones", badge: "sesiones" },
      { href: "/compromisos", label: "Compromisos", badge: "compromisos" },
      { href: "/proyectos", label: "Proyectos" },
      { href: "/decisiones", label: "Decisiones", requiresCadence: true },
    ],
  },
  { key: "equipo", label: "Mi equipo", tabs: [{ href: "/equipo", label: "Mi equipo" }] },
  {
    key: "config", label: "Configuración", tabs: [
      { href: "/config/catalogo", label: "Catálogo de elementos" },
      { href: "/config/alcances", label: "Alcances" },
      { href: "/config/unidades", label: "Unidades de medida" },
      { href: "/config/usuarios", label: "Usuarios y roles" },
      { href: "/config/notificaciones", label: "Notificaciones" },
    ],
  },
];

const clean = (path: string) => (path || "/").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
const matches = (path: string, href: string) => path === href || path.startsWith(href + "/");

/** Secciones y pestañas que ve una persona. Mi equipo: si tiene reportes o configura; Configuración: admin o líder. */
export function visibleSections(o: { canConfig: boolean; hasTeam: boolean; cadence: boolean }): NavSection[] {
  return SECTIONS
    .filter((s) => (s.key === "equipo" ? o.hasTeam || o.canConfig : s.key === "config" ? o.canConfig : true))
    .map((s) => ({ ...s, tabs: s.tabs.filter((t) => !t.requiresCadence || o.cadence) }));
}

/** Pestaña activa para una ruta (gana la coincidencia más larga; /sesiones/123 → Sesiones). */
export function activeTab(path: string, sections: NavSection[] = SECTIONS): { section: NavSection; tab: NavTab } | null {
  const p = clean(path);
  let best: { section: NavSection; tab: NavTab } | null = null;
  for (const section of sections) {
    for (const tab of section.tabs) {
      if (matches(p, tab.href) && (!best || tab.href.length > best.tab.href.length)) best = { section, tab };
    }
  }
  return best;
}

/** Sección activa para una ruta, o null (Academy, Consola). */
export function sectionOf(path: string, sections: NavSection[] = SECTIONS): NavSection | null {
  return activeTab(path, sections)?.section ?? null;
}
