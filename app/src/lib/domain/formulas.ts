/**
 * Indicadores calculados (biblioteca de métricas · etapa 2). Lógica pura, espejo de la migración 0029:
 * la base de datos calcula de verdad; esto sirve a la demo y a la vista inmediata mientras se guarda.
 *
 * Reglas: una entrada faltante o una división entre cero dan `null` («Pendiente»), nunca cero.
 * Un mes cerrado no se recalcula.
 */
import type { ElementScope, FormulaInput, FormulaOp, MetricFormula, PeriodEvent, Result, ResultChange } from "./types";
import { periodStatus } from "./periods";

export const FORMULA_OPS: Record<FormulaOp, { label: string; hint: string; exactly2: boolean; symbol: string }> = {
  sum: { label: "Suma", hint: "Suma todos los indicadores de entrada.", exactly2: false, symbol: "+" },
  avg: { label: "Promedio", hint: "Promedio simple de las entradas.", exactly2: false, symbol: "promedio" },
  diff: { label: "Resta", hint: "La primera entrada menos todas las demás.", exactly2: false, symbol: "−" },
  ratio: { label: "Razón", hint: "Primera entrada ÷ segunda entrada.", exactly2: true, symbol: "÷" },
  pct: { label: "Porcentaje", hint: "Primera entrada ÷ segunda entrada × 100.", exactly2: true, symbol: "÷ ×100" },
};
export const FORMULA_OP_LIST = Object.keys(FORMULA_OPS) as FormulaOp[];

/** Resultado de la operación o `null` si falta alguna entrada o la división es entre cero. */
export function computeValue(op: FormulaOp, values: (number | null | undefined)[]): number | null {
  if (values.length === 0) return null;
  if (values.some((v) => v === null || v === undefined || !Number.isFinite(v))) return null;
  const v = values as number[];
  switch (op) {
    case "sum": return v.reduce((a, b) => a + b, 0);
    case "avg": return v.reduce((a, b) => a + b, 0) / v.length;
    case "diff": return v.slice(1).reduce((a, b) => a - b, v[0]);
    case "ratio": return v.length === 2 && v[1] !== 0 ? v[0] / v[1] : null;
    case "pct": return v.length === 2 && v[1] !== 0 ? (v[0] / v[1]) * 100 : null;
  }
}

/** Mensaje si la fórmula no es válida, o `null` si está bien. */
export function formulaError(op: FormulaOp, inputs: FormulaInput[], elementId?: string): string | null {
  if (inputs.length < 2) return "Se necesitan al menos dos indicadores de entrada.";
  if (FORMULA_OPS[op].exactly2 && inputs.length !== 2) return "La razón y el porcentaje usan exactamente dos indicadores.";
  if (inputs.some((i) => !i.elementId)) return "Falta elegir un indicador de entrada.";
  if (elementId && inputs.some((i) => i.elementId === elementId)) return "Un indicador no puede calcularse a partir de sí mismo.";
  return null;
}

/** Elementos de los que depende (directa o indirectamente) un elemento. */
export function upstreamElements(formulas: MetricFormula[], elementId: string): Set<string> {
  const seen = new Set<string>();
  const stack = [elementId];
  while (stack.length) {
    const cur = stack.pop()!;
    const f = formulas.find((x) => x.elementId === cur);
    if (!f) continue;
    for (const i of f.inputs) if (!seen.has(i.elementId)) { seen.add(i.elementId); stack.push(i.elementId); }
  }
  return seen;
}

/** ¿Usar `inputElementId` como entrada de `elementId` crearía un círculo? */
export function wouldCycle(formulas: MetricFormula[], elementId: string, inputElementId: string): boolean {
  if (inputElementId === elementId) return true;
  return upstreamElements(formulas, inputElementId).has(elementId);
}

export const formulaOf = (formulas: MetricFormula[], elementId: string): MetricFormula | undefined =>
  formulas.find((f) => f.elementId === elementId);

/** Ids de los elemento-alcance cuyo indicador se calcula solo (nadie los captura). */
export function calculatedEsIds(formulas: MetricFormula[], elementScopes: ElementScope[]): Set<string> {
  const calc = new Set(formulas.map((f) => f.elementId));
  return new Set(elementScopes.filter((es) => calc.has(es.elementId)).map((es) => es.id));
}

/** Elemento-alcance de una entrada: el alcance fijo o, si no hay, el del indicador calculado. */
export function resolveInput(input: FormulaInput, targetScopeId: string, elementScopes: ElementScope[]): ElementScope | undefined {
  const scope = input.scopeId || targetScopeId;
  return elementScopes.find((es) => es.elementId === input.elementId && es.scopeId === scope);
}

/** Valores de entrada de un elemento-alcance calculado en un mes (null = sin dato). */
export function readInputs(f: MetricFormula, target: ElementScope, elementScopes: ElementScope[], results: Result[], year: number, month: number): { input: FormulaInput; es?: ElementScope; value: number | null }[] {
  return f.inputs.map((input) => {
    const es = resolveInput(input, target.scopeId, elementScopes);
    const value = es ? results.find((r) => r.elementScopeId === es.id && r.year === year && r.month === month)?.value ?? null : null;
    return { input, es, value };
  });
}

export function calcValue(f: MetricFormula, target: ElementScope, elementScopes: ElementScope[], results: Result[], year: number, month: number): number | null {
  return computeValue(f.op, readInputs(f, target, elementScopes, results, year, month).map((x) => x.value));
}

/** Texto legible de la fórmula, p. ej. «EBITDA ÷ Venta neta × 100». */
export function describeFormula(f: Pick<MetricFormula, "op" | "inputs">, nameOf: (elementId: string) => string): string {
  const names = f.inputs.map((i) => nameOf(i.elementId));
  switch (f.op) {
    case "sum": return names.join(" + ");
    case "avg": return `Promedio de ${names.join(", ")}`;
    case "diff": return names.join(" − ");
    case "ratio": return `${names[0]} ÷ ${names[1]}`;
    case "pct": return `${names[0]} ÷ ${names[1]} × 100`;
  }
}

/** Orden en que se calculan los elementos: primero los que no dependen de otro calculado. */
function topoOrder(formulas: MetricFormula[]): MetricFormula[] {
  const byEl = new Map(formulas.map((f) => [f.elementId, f]));
  const out: MetricFormula[] = [];
  const state = new Map<string, 1 | 2>();
  const visit = (f: MetricFormula) => {
    if (state.get(f.elementId)) return; // 1 = en proceso (ciclo: se corta), 2 = listo
    state.set(f.elementId, 1);
    for (const i of f.inputs) { const dep = byEl.get(i.elementId); if (dep) visit(dep); }
    state.set(f.elementId, 2);
    out.push(f);
  };
  formulas.forEach(visit);
  return out;
}

export interface RecalcInput {
  formulas: MetricFormula[];
  elementScopes: ElementScope[];
  results: Result[];
  periodEvents: PeriodEvent[];
}

/**
 * Recalcula todos los indicadores calculados en todos los meses con datos de entrada.
 * No toca los meses cerrados y no crea filas cuando falta un dato (queda «Pendiente»).
 * Devuelve los resultados nuevos, los cambios para el historial (origen «calc») y si algo cambió.
 */
export function recalcResults(d: RecalcInput, now: string = new Date().toISOString(), newId: () => string = () => `calc-${Math.random().toString(36).slice(2, 10)}`): { results: Result[]; resultHistory: ResultChange[]; changed: boolean } {
  let results = d.results;
  const history: ResultChange[] = [];
  if (d.formulas.length === 0) return { results, resultHistory: history, changed: false };
  const months = new Set<string>();
  for (const r of results) months.add(`${r.year}-${r.month}`);
  for (const f of topoOrder(d.formulas)) {
    const targets = d.elementScopes.filter((es) => es.elementId === f.elementId);
    for (const t of targets) {
      for (const key of months) {
        const [year, month] = key.split("-").map(Number);
        if (periodStatus(d.periodEvents, year, month).closed) continue;
        const next = calcValue(f, t, d.elementScopes, results, year, month);
        const cur = results.find((r) => r.elementScopeId === t.id && r.year === year && r.month === month);
        const curVal = cur?.value ?? null;
        if (next === curVal && (next !== null || !cur)) continue;
        if (next === null) {
          results = results.filter((r) => r !== cur);
        } else if (cur) {
          results = results.map((r) => (r === cur ? { ...r, value: next, loadedBy: undefined, loadedAt: now } : r));
        } else {
          results = [...results, { id: newId(), elementScopeId: t.id, year, month, value: next, loadedAt: now }];
        }
        history.push({ id: newId(), elementScopeId: t.id, year, month, oldValue: curVal, newValue: next, source: "calc", changedAt: now });
      }
    }
  }
  return { results, resultHistory: history, changed: history.length > 0 };
}
