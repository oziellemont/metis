/**
 * Relaciones causa-efecto entre KPIs y proyectos · lógica pura (sin React) para poder probarla.
 *
 * La idea del método: no basta con medir la estrategia, hay que entenderla. Cada relación dice
 * «si mejora A, mejora B» y, sobre todo, POR QUÉ (`why`). Con eso el mapa de alineación puede contar
 * la historia completa: Rotación ↓ → OTIF ↑ → NPS ↑ → Venta nueva ↑ → EBITDA ↑ → MEGA.
 *
 * Se guardan en la configuración de la empresa (`tenants.settings.causal`), sin tablas nuevas.
 */
import type { Element, ElementScope, LAE, Scope } from "../domain/types";

export interface CausalLink {
  id: string;
  /** Elemento que impulsa (causa). */
  from: string;
  /** Elemento impulsado (efecto). */
  to: string;
  /** Por qué A contribuye a B, en lenguaje de negocio. */
  why: string;
}

/** Limpia la lista guardada: sin duplicados, sin auto-relaciones y sin elementos que ya no existen. */
export function sanitizeLinks(raw: unknown, elementIds?: Set<string>): CausalLink[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: CausalLink[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const { id, from, to, why } = r as Partial<CausalLink>;
    if (typeof from !== "string" || typeof to !== "string" || from === to) continue;
    if (elementIds && (!elementIds.has(from) || !elementIds.has(to))) continue;
    const k = `${from}>${to}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ id: typeof id === "string" && id ? id : k, from, to, why: typeof why === "string" ? why.trim() : "" });
  }
  return out;
}

export const driversOf = (links: CausalLink[], elementId: string) => links.filter((l) => l.to === elementId);
export const effectsOf = (links: CausalLink[], elementId: string) => links.filter((l) => l.from === elementId);

/** ¿Agregar from → to crearía un ciclo? (B ya lleva, directa o indirectamente, a A). */
export function wouldCycle(links: CausalLink[], from: string, to: string): boolean {
  if (from === to) return true;
  const stack = [to];
  const seen = new Set<string>();
  while (stack.length) {
    const n = stack.pop()!;
    if (n === from) return true;
    if (seen.has(n)) continue;
    seen.add(n);
    for (const l of links) if (l.from === n) stack.push(l.to);
  }
  return false;
}

/**
 * Ruta más corta (en pasos) desde un elemento hasta uno que ya no impulsa a otro: ese es el que
 * aterriza en su línea de acción y en la MEGA. Devuelve los eslabones en orden.
 */
export function pathToTop(links: CausalLink[], elementId: string): CausalLink[] {
  const prev = new Map<string, CausalLink>();
  const seen = new Set([elementId]);
  let frontier = [elementId];
  while (frontier.length) {
    const next: string[] = [];
    for (const n of frontier) {
      const outs = effectsOf(links, n);
      if (outs.length === 0 && n !== elementId) return rebuild(prev, elementId, n);
      for (const l of outs) {
        if (seen.has(l.to)) continue;
        seen.add(l.to);
        prev.set(l.to, l);
        next.push(l.to);
      }
    }
    frontier = next;
  }
  // Todos los caminos terminan en ciclos: devuelve el eslabón más lejano alcanzado.
  const last = [...prev.keys()].pop();
  return last ? rebuild(prev, elementId, last) : [];
}

function rebuild(prev: Map<string, CausalLink>, start: string, end: string): CausalLink[] {
  const path: CausalLink[] = [];
  let cur = end;
  while (cur !== start) {
    const l = prev.get(cur);
    if (!l) break;
    path.unshift(l);
    cur = l.from;
  }
  return path;
}

/** Todo lo que está río arriba (lo que lo impulsa, directa o indirectamente). */
export function upstream(links: CausalLink[], elementId: string): Set<string> {
  const out = new Set<string>();
  const stack = [elementId];
  while (stack.length) {
    const n = stack.pop()!;
    for (const l of links) if (l.to === n && !out.has(l.from) && l.from !== elementId) { out.add(l.from); stack.push(l.from); }
  }
  return out;
}

/** Todo lo que está río abajo (a lo que contribuye, directa o indirectamente). */
export function downstream(links: CausalLink[], elementId: string): Set<string> {
  const out = new Set<string>();
  const stack = [elementId];
  while (stack.length) {
    const n = stack.pop()!;
    for (const l of links) if (l.from === n && !out.has(l.to) && l.to !== elementId) { out.add(l.to); stack.push(l.to); }
  }
  return out;
}

/** Ids de las relaciones que hay que iluminar al seleccionar un elemento: su cadena completa hacia arriba y hacia abajo. */
export function linksInFocus(links: CausalLink[], elementId: string): Set<string> {
  const up = upstream(links, elementId), down = downstream(links, elementId);
  const inUp = (id: string) => id === elementId || up.has(id);
  const inDown = (id: string) => id === elementId || down.has(id);
  return new Set(links.filter((l) => (inUp(l.from) && inUp(l.to)) || (inDown(l.from) && inDown(l.to))).map((l) => l.id));
}

/* ------------------------------------------------------------ Despliegue por alcance */

export interface CascadeRow { es: ElementScope; scope: Scope; depth: number }

/**
 * Cómo se despliega un elemento por alcances: Nacional → Región Norte → CEDIS Saltillo.
 * Un alcance cuelga del ancestro más cercano que también mide ese elemento.
 */
export function cascadeOf(elementId: string, elementScopes: ElementScope[], scopes: Scope[]): CascadeRow[] {
  const byId = new Map(scopes.map((s) => [s.id, s]));
  const mine = elementScopes.filter((es) => es.elementId === elementId && byId.has(es.scopeId));
  const scopeToEs = new Map(mine.map((es) => [es.scopeId, es]));
  const parentEs = (es: ElementScope): ElementScope | undefined => {
    let p = byId.get(es.scopeId)?.parentId;
    const guard = new Set<string>();
    while (p && !guard.has(p)) { guard.add(p); const hit = scopeToEs.get(p); if (hit) return hit; p = byId.get(p)?.parentId; }
    return undefined;
  };
  const children = new Map<string, ElementScope[]>();
  const roots: ElementScope[] = [];
  for (const es of mine) {
    const p = parentEs(es);
    if (p) children.set(p.id, [...(children.get(p.id) ?? []), es]);
    else roots.push(es);
  }
  const byName = (a: ElementScope, b: ElementScope) => byId.get(a.scopeId)!.name.localeCompare(byId.get(b.scopeId)!.name);
  const out: CascadeRow[] = [];
  const walk = (es: ElementScope, depth: number) => {
    out.push({ es, scope: byId.get(es.scopeId)!, depth });
    (children.get(es.id) ?? []).sort(byName).forEach((c) => walk(c, depth + 1));
  };
  roots.sort(byName).forEach((r) => walk(r, 0));
  return out;
}

/** Texto corto para el sentido de mejora: «sube» / «baja». */
export const verb = (el: Pick<Element, "direction">) => (el.direction === "down" ? "baja" : "sube");

/** Cadena legible completa (para pruebas y para lectores de pantalla). */
export function narrative(links: CausalLink[], elementId: string, elements: Element[], laes: LAE[]): string {
  const name = (id: string) => elements.find((e) => e.id === id)?.name ?? "—";
  const path = pathToTop(links, elementId);
  const last = path.length ? path[path.length - 1].to : elementId;
  const lae = laes.find((l) => l.id === elements.find((e) => e.id === last)?.laeId);
  const steps = [name(elementId), ...path.map((l) => name(l.to))];
  return `${steps.join(" → ")}${lae ? ` → ${lae.name}` : ""} → MEGA`;
}

/** Relaciones de ejemplo de Grupo Andes (modo demo). */
export const DEMO_LINKS: CausalLink[] = [
  { id: "cl-rot-otif", from: "e-rot", to: "e-otif", why: "Con gente estable y entrenada, los pedidos salen completos y a tiempo." },
  { id: "cl-wms-otif", from: "e-wms", to: "e-otif", why: "Con inventario exacto en el WMS se surte sin faltantes ni errores." },
  { id: "cl-wms-cost", from: "e-wms", to: "e-costlog", why: "Menos re-trabajo y mejor acomodo bajan el costo de cada entrega." },
  { id: "cl-otif-nps", from: "e-otif", to: "e-nps", why: "Un cliente que recibe completo y a tiempo nos recomienda." },
  { id: "cl-portal-nps", from: "e-portal", to: "e-nps", why: "El cliente consulta y pide sin llamar: menos fricción, mejor experiencia." },
  { id: "cl-nps-new", from: "e-nps", to: "e-newacc", why: "Los clientes que nos recomiendan nos abren la puerta a cuentas nuevas." },
  { id: "cl-new-ebitda", from: "e-newacc", to: "e-ebitda", why: "Más venta con margen sano es más EBITDA." },
  { id: "cl-cost-ebitda", from: "e-costlog", to: "e-ebitda", why: "Cada punto de costo logístico que bajamos se vuelve margen." },
];
