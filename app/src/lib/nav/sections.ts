/**
 * Navegación de la plataforma por secciones.
 *
 * Cada sección es una pestaña de la barra superior. Al entrar, sus subpantallas se recorren con
 * pestañas (tab pill). Las rutas no cambian: sólo se agrupan. Los permisos los decide quien
 * llama (ver `visibleSections`).
 */
export type SectionKey = "inicio" | "estrategia" | "desempeno" | "ejecucion" | "compromisos" | "config";
export type BadgeKey = "carga" | "sesiones" | "compromisos";

export type NavTab = { href: string; label: string; badge?: BadgeKey; requiresCadence?: boolean; requiresTeam?: boolean; requiresConfig?: boolean };
export type NavSection = { key: SectionKey; label: string; tabs: NavTab[] };

export const SECTIONS: NavSection[] = [
  { key: "inicio", label: "Inicio", tabs: [{ href: "/inicio", label: "Inicio" }] },
  {
    key: "estrategia", label: "Estrategia", tabs: [
      // la versión editable del mapa: sólo admin y líderes (los demás ven el Mapa de alineación)
      { href: "/config/estrategia", label: "MEGA y LAE", requiresConfig: true },
      { href: "/mapa", label: "Mapa de alineación" },
      { href: "/indicadores", label: "Indicadores" },
      { href: "/proyectos", label: "Proyectos" },
    ],
  },
  {
    key: "desempeno", label: "Desempeño", tabs: [
      { href: "/scorecard", label: "Mi Scorecard", badge: "carga" },
      { href: "/equipo", label: "Mi equipo", requiresTeam: true },
      { href: "/reportes", label: "Reportes" },
    ],
  },
  {
    key: "ejecucion", label: "Ejecución", tabs: [
      // sesiones: la próxima, lo que sigue y el calendario con cómo prepararse
      { href: "/sesiones", label: "Ejecución", badge: "sesiones" },
    ],
  },
  // el seguimiento de compromisos tiene su propia sección en la barra superior
  { key: "compromisos", label: "Compromisos", tabs: [{ href: "/compromisos", label: "Compromisos", badge: "compromisos" }] },
  {
    key: "config", label: "Configuración", tabs: [
      { href: "/config/catalogo", label: "Catálogo de elementos" },
      { href: "/config/alcances", label: "Alcances" },
      { href: "/config/unidades", label: "Unidades de medida" },
      { href: "/config/usuarios", label: "Usuarios y roles" },
      { href: "/config/notificaciones", label: "Notificaciones" },
      { href: "/config/integraciones", label: "Integraciones" },
    ],
  },
];

const clean = (path: string) => (path || "/").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
const matches = (path: string, href: string) => path === href || path.startsWith(href + "/");

/** Secciones y pestañas que ve una persona. Mi equipo (en Desempeño): sólo con reportes directos; Configuración y MEGA y LAE: admin o líder. */
export function visibleSections(o: { canConfig: boolean; hasTeam: boolean; cadence: boolean }): NavSection[] {
  return SECTIONS
    .filter((s) => (s.key === "config" ? o.canConfig : true))
    .map((s) => ({ ...s, tabs: s.tabs.filter((t) => (!t.requiresCadence || o.cadence) && (!t.requiresTeam || o.hasTeam) && (!t.requiresConfig || o.canConfig)) }));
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
