/**
 * Idiomas del sitio público de mêtis align.
 * El español vive en la raíz; el inglés bajo «/en» con rutas en inglés.
 */
export type Idioma = "es" | "en";

export type Pagina = "inicio" | "soluciones" | "plataforma" | "indice" | "contacto";

export const RUTAS: Record<Pagina, Record<Idioma, string>> = {
  inicio: { es: "/", en: "/en" },
  soluciones: { es: "/soluciones", en: "/en/solutions" },
  plataforma: { es: "/plataforma", en: "/en/platform" },
  indice: { es: "/indice", en: "/en/alignment-index" },
  contacto: { es: "/contacto", en: "/en/contact" },
};

export const ruta = (idioma: Idioma, p: Pagina) => RUTAS[p][idioma];

export const idiomaDeRuta = (path: string | null | undefined): Idioma => (path === "/en" || (path ?? "").startsWith("/en/") ? "en" : "es");

/** La misma página en el otro idioma; si no existe, la portada de ese idioma. */
export function rutaEquivalente(path: string, destino: Idioma): string {
  const limpio = path.length > 1 ? path.replace(/\/+$/, "") : path;
  const origen = idiomaDeRuta(limpio);
  for (const p of Object.values(RUTAS)) if (p[origen] === limpio) return p[destino];
  return RUTAS.inicio[destino];
}

export const propuestaHref = (idioma: Idioma) => `${RUTAS.contacto[idioma]}?interes=propuesta`;
export const demoHref = (idioma: Idioma) => `${RUTAS.contacto[idioma]}?interes=demo`;

/** Metadatos de idioma alterno para buscadores. */
export function alternos(p: Pagina, idioma: Idioma) {
  return { canonical: RUTAS[p][idioma], languages: { "es-MX": RUTAS[p].es, en: RUTAS[p].en } };
}

/** Metadatos completos para la versión en inglés: evita que se cuelen el título, las palabras clave y la vista previa en español del layout raíz. */
export function metaEn(p: Pagina, titulo: string, descripcion: string, absoluto = false) {
  const t = absoluto ? titulo : `${titulo} · mêtis`;
  return {
    title: absoluto ? { absolute: titulo } : titulo,
    description: descripcion,
    keywords: ["strategy consulting", "strategic alignment", "strategy execution", "KPIs", "performance scorecards", "OKR", "growth", "Monterrey"],
    alternates: alternos(p, "en"),
    openGraph: { type: "website" as const, locale: "en_US", siteName: "mêtis", title: t, description: descripcion, url: RUTAS[p].en },
    twitter: { card: "summary_large_image" as const, title: t, description: descripcion },
  };
}
