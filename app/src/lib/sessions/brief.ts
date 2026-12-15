/**
 * Reporte preparado de una sesión (lógica pura).
 *
 * mêtis arma automáticamente lo que el equipo necesita para conversar y decidir:
 * indicadores y su tendencia por línea de acción, desviaciones, iniciativas en riesgo,
 * compromisos vencidos y dependencias (qué otros objetivos se ven afectados por una desviación).
 *
 * Reglas:
 *  - Un dato faltante es «sin dato», nunca cero.
 *  - El semáforo usa la meta del Owner (la misma regla que el mapa de alineación).
 */
import type { Commitment, Element, ElementScope, LAE, Result, ScorecardItem, Scope, Traffic } from "../domain/types";
import { traffic as trafficOf } from "../domain/scoring";
import { downstream, type CausalLink } from "../strategy/causal";
import { commitmentState } from "./logic";

export type Trend = "up" | "down" | "flat" | "none";

export interface BriefRow {
  esId: string;
  element: Element;
  scopeName: string;
  ownerId: string;
  value: number | null;
  previous: number | null;
  traffic: Traffic;
  /** Tendencia contra el periodo anterior, ya en sentido de mejora (up = mejora). */
  trend: Trend;
  /** Meses con dato dentro del periodo revisado. */
  months: (number | null)[];
}

export interface BriefLae { lae: LAE; rows: BriefRow[]; onTarget: number; measured: number }

export interface SessionBrief {
  months: number[];
  laes: BriefLae[];
  deviations: BriefRow[];
  projectsAtRisk: BriefRow[];
  missing: BriefRow[];
  lateCommitments: Commitment[];
  /** Desviaciones con efecto en cadena: qué objetivos de arriba se ven afectados. */
  dependencies: { row: BriefRow; affects: Element[] }[];
  totals: { measured: number; onTarget: number; minimum: number; missing: number };
}

interface BriefInput {
  year: number;
  /** Meses que revisa la sesión (1-12); el último es el «actual». */
  months: number[];
  elements: Element[];
  elementScopes: ElementScope[];
  scopes: Scope[];
  laes: LAE[];
  results: Result[];
  scorecardItems: ScorecardItem[];
  commitments: Commitment[];
  links: CausalLink[];
  /** Solo los alcances (ids) que le tocan a la sesión; vacío = toda la empresa. */
  scopeIds?: Set<string>;
  /** Personas de la sesión (para los compromisos). */
  peopleIds?: Set<string>;
  today: Date;
}

const valueAt = (results: Result[], esId: string, year: number, month: number): number | null => {
  const r = results.find((x) => x.elementScopeId === esId && x.year === year && x.month === month);
  return r && typeof r.value === "number" && !Number.isNaN(r.value) ? r.value : null;
};

export function trendOf(current: number | null, previous: number | null, dir: Element["direction"]): Trend {
  if (current === null || previous === null) return "none";
  if (current === previous) return "flat";
  const better = dir === "down" ? current < previous : current > previous;
  return better ? "up" : "down";
}

export function buildBrief(input: BriefInput): SessionBrief {
  const { year, months, today } = input;
  const byScope = new Map(input.scopes.map((s) => [s.id, s]));
  const elementById = new Map(input.elements.map((e) => [e.id, e]));

  // Un renglón por elemento: el alcance más alto que mide ese elemento dentro de la sesión.
  const rows: BriefRow[] = [];
  for (const el of input.elements) {
    const candidates = input.elementScopes.filter((es) => es.elementId === el.id && (!input.scopeIds || input.scopeIds.size === 0 || input.scopeIds.has(es.scopeId)));
    if (!candidates.length) continue;
    const depth = (scopeId: string) => { let d = 0, p = byScope.get(scopeId)?.parentId; const seen = new Set<string>(); while (p && !seen.has(p)) { seen.add(p); d++; p = byScope.get(p)?.parentId; } return d; };
    const es = [...candidates].sort((a, b) => depth(a.scopeId) - depth(b.scopeId))[0];
    const items = input.scorecardItems.filter((i) => i.elementScopeId === es.id);
    const ownerItem = items.find((i) => i.responsibility === "owner") ?? items[0];
    const series = months.map((m) => valueAt(input.results, es.id, year, m));
    // valor actual: el último mes del periodo con dato
    let value: number | null = null, idx = -1;
    for (let k = series.length - 1; k >= 0; k--) if (series[k] !== null) { value = series[k]; idx = k; break; }
    let previous: number | null = null;
    if (idx > 0) { for (let k = idx - 1; k >= 0; k--) if (series[k] !== null) { previous = series[k]; break; } }
    else if (idx === 0 && months[0] > 1) previous = valueAt(input.results, es.id, year, months[0] - 1);
    const t: Traffic = ownerItem ? trafficOf(value, ownerItem.targets, el.direction) : "pending";
    rows.push({ esId: es.id, element: el, scopeName: byScope.get(es.scopeId)?.name ?? "", ownerId: es.ownerUserId, value, previous, traffic: t, trend: trendOf(value, previous, el.direction), months: series });
  }

  const laes: BriefLae[] = input.laes.map((lae) => {
    const r = rows.filter((x) => x.element.laeId === lae.id);
    const measured = r.filter((x) => x.traffic !== "pending").length;
    const onTarget = r.filter((x) => x.traffic === "outstanding" || x.traffic === "satisfactory").length;
    return { lae, rows: r, onTarget, measured };
  }).filter((l) => l.rows.length > 0);

  const deviations = rows.filter((r) => r.traffic === "minimum" && r.element.type === "kpi");
  const projectsAtRisk = rows.filter((r) => r.traffic === "minimum" && r.element.type === "project");
  const missing = rows.filter((r) => r.traffic === "pending");

  const lateCommitments = input.commitments
    .filter((c) => c.approved && c.kind === "commitment" && (!input.peopleIds || input.peopleIds.has(c.ownerId)) && commitmentState(c, today) === "late")
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));

  const dependencies = [...deviations, ...projectsAtRisk]
    .map((row) => ({ row, affects: [...downstream(input.links, row.element.id)].map((id) => elementById.get(id)).filter((e): e is Element => !!e) }))
    .filter((d) => d.affects.length > 0);

  const measured = rows.filter((r) => r.traffic !== "pending").length;
  return {
    months, laes, deviations, projectsAtRisk, missing, lateCommitments, dependencies,
    totals: { measured, onTarget: rows.filter((r) => r.traffic === "outstanding" || r.traffic === "satisfactory").length, minimum: deviations.length + projectsAtRisk.length, missing: missing.length },
  };
}
