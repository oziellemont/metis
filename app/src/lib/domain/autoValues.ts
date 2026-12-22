/**
 * Valores que NO se capturan a mano: indicadores calculados con fórmula y proyectos cuyo
 * avance sale de sus tareas. Un solo lugar para que Scorecard, Inicio, Equipo y el menú coincidan.
 */
import type { Commitment, ElementScope, MetricFormula, Tenant } from "./types";
import { calculatedEsIds } from "./formulas";
import { autoProjectEsIds } from "./projects";

export function projectAutoIds(d: { tenant: Pick<Tenant, "features">; commitments: Commitment[]; elementScopes: ElementScope[] }): Set<string> {
  return d.tenant.features?.projects ? autoProjectEsIds(d.commitments, d.elementScopes) : new Set();
}

export function autoEsIds(d: { tenant: Pick<Tenant, "features">; formulas: MetricFormula[]; commitments: Commitment[]; elementScopes: ElementScope[] }): Set<string> {
  const out = calculatedEsIds(d.formulas, d.elementScopes);
  for (const id of projectAutoIds(d)) out.add(id);
  return out;
}
