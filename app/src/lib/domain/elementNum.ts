/**
 * Número de cada indicador y proyecto (migración 0041).
 * Un número corrido por empresa, el mismo para KPIs y proyectos. Se muestra como «#14».
 */
import type { Element } from "./types";

/** Siguiente número libre (para la demo; en modo real lo asigna la base). */
export const nextElementNum = (els: Pick<Element, "num">[]) => els.reduce((m, e) => Math.max(m, e.num ?? 0), 0) + 1;

/** «#14» o vacío si aún no tiene número. */
export const numLabel = (el: Pick<Element, "num"> | null | undefined) => (el?.num ? `#${el.num}` : "");

/** «#14 Rotación de inventario». */
export const withNum = (el: Pick<Element, "num" | "name">) => (el.num ? `#${el.num} ${el.name}` : el.name);

/**
 * ¿La búsqueda es un número de elemento? Acepta «14», «#14» y «# 14».
 * Devuelve el número o null.
 */
export function numQuery(q: string): number | null {
  const m = q.trim().match(/^#?\s*(\d{1,6})$/);
  return m ? Number(m[1]) : null;
}

/** ¿El elemento coincide con una búsqueda por número? */
export const matchesNum = (el: Pick<Element, "num">, q: string) => {
  const n = numQuery(q);
  return n !== null && el.num === n;
};
