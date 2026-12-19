/**
 * Espacio de consultoría · Paquete de alineación (P1b, migración 0034).
 * Catálogo de indicadores, alcances con Owner y fuente del dato, y scorecards en borrador por persona.
 * Mismas reglas que metis.cw_alignment_errors para avisar antes de guardar o enviar.
 * La base es la autoridad: si cambia una regla allá, se cambia aquí y en su prueba.
 */

export type Direction = "up" | "down";
export type Period = "monthly" | "bimonthly" | "quarterly" | "semiannual" | "annual";
export type ElementType = "kpi" | "project" | "other";

export const PERIOD_LABEL: Record<Period, string> = { monthly: "Mensual", bimonthly: "Bimestral", quarterly: "Trimestral", semiannual: "Semestral", annual: "Anual" };
export const TYPE_LABEL: Record<ElementType, string> = { kpi: "KPI", project: "Proyecto", other: "Otro" };
export const DIR_LABEL: Record<Direction, string> = { up: "Sube", down: "Baja" };

/** «n:clave» para algo nuevo del paquete; el id (uuid) para algo vigente del portal. */
export type Ref = string;

export interface AlElement { key: Ref; name: string; lae_id: string; type: ElementType; unit: string; direction: Direction; period: Period; formula?: string; description?: string }
export interface AlScope { key: Ref; name: string; scope_type_id: string; parent?: Ref | null }
export interface AlOwner { element: Ref; scope: Ref; owner_id: string; source: string }
export interface AlItem { element: Ref; scope: Ref; weight: number | null; min: number | null; sat: number | null; out: number | null }
export interface AlScorecard { user_id: string; approver_id?: string | null; items: AlItem[] }
export interface Alignment { year: number | null; elements: AlElement[]; scopes: AlScope[]; owners: AlOwner[]; scorecards: AlScorecard[] }

export interface OfficialAlignment {
  year: number;
  laes: { id: string; name: string; code: string | null }[];
  units: { symbol: string; name: string }[];
  scope_types: { id: string; name: string; level: number }[];
  scopes: { id: string; name: string; scope_type_id: string; parent_id: string | null }[];
  elements: { id: string; name: string; lae_id: string; type: ElementType; unit: string | null; direction: Direction; period: Period; formula: string | null; description: string | null; active: boolean; allowed: string[] }[];
  owners: { id: string; element_id: string; scope_id: string; owner_id: string | null; active: boolean; source: string | null }[];
  people: { user_id: string; name: string | null; email: string | null; title: string | null; manager_id: string | null; role: string }[];
  scorecards: { user_id: string; status: string; approver_id: string | null; items: { element: string; scope: string; weight: number; min: number; sat: number; out: number }[] }[];
}

export interface AlignPlanOp { op: "create" | "update" | "same"; entity: "scope" | "element" | "owner" | "scorecard"; before?: string; after?: string; detail?: string }
export const ENTITY_LABEL: Record<AlignPlanOp["entity"], string> = { scope: "Alcance", element: "Indicador", owner: "Owner", scorecard: "Scorecard" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NKEY = /^n:[A-Za-z0-9_-]{1,40}$/;
export const isNew = (r: Ref) => r.startsWith("n:");
const ref = (r: string | null | undefined) => { const s = String(r ?? ""); return s.startsWith("n:") ? s : s.toLowerCase(); };
const isRef = (r: string) => NKEY.test(r) || UUID.test(r);
const low = (s: string) => s.trim().toLowerCase();
const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
/** Igual que la base: hasta 2 decimales, sin ceros sobrantes. */
export const fmtPct = (n: number) => String(Math.round(n * 100) / 100);

export function emptyAlignment(year: number | null = null): Alignment {
  return { year, elements: [], scopes: [], owners: [], scorecards: [] };
}

/** Lee el contenido guardado de una versión sin romperse con versiones vacías o viejas. */
export function asAlignment(c: unknown, year: number | null = null): Alignment {
  const o = (c && typeof c === "object" ? c : {}) as Partial<Alignment>;
  const arr = <T,>(x: unknown) => (Array.isArray(x) ? (x as T[]) : []);
  return { year: isNum(o.year) ? o.year : year, elements: arr(o.elements), scopes: arr(o.scopes), owners: arr(o.owners), scorecards: arr(o.scorecards) };
}

/** Clave nueva que no choque con las del paquete. */
export function newKey(base: string, taken: Ref[]): Ref {
  const slug = base.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30) || "x";
  let k = `n:${slug}`; let i = 2;
  while (taken.includes(k)) k = `n:${slug}-${i++}`;
  return k;
}

export function elName(a: Alignment, off: OfficialAlignment | null, r: Ref) {
  return a.elements.find((e) => e.key === r)?.name.trim() || off?.elements.find((e) => e.id === r)?.name || "indicador";
}
export function scName(a: Alignment, off: OfficialAlignment | null, r: Ref) {
  return a.scopes.find((s) => s.key === r)?.name.trim() || off?.scopes.find((s) => s.id === r)?.name || "alcance";
}
export function elDir(a: Alignment, off: OfficialAlignment | null, r: Ref): Direction {
  return a.elements.find((e) => e.key === r)?.direction ?? off?.elements.find((e) => e.id === r)?.direction ?? "up";
}
export function person(off: OfficialAlignment | null, id: string | null | undefined) {
  const p = off?.people.find((x) => x.user_id === id);
  return (p?.name?.trim() || p?.email || "persona");
}

/** Pares indicador·alcance que se pueden poner en un scorecard: los Owners del paquete y los vigentes del portal. */
export function measurable(a: Alignment, off: OfficialAlignment | null): { element: Ref; scope: Ref; label: string }[] {
  const seen = new Set<string>(); const out: { element: Ref; scope: Ref; label: string }[] = [];
  const add = (e: Ref, s: Ref) => { const k = `${e}|${s}`; if (seen.has(k)) return; seen.add(k); out.push({ element: e, scope: s, label: `${elName(a, off, e)} · ${scName(a, off, s)}` }); };
  a.owners.forEach((o) => o.element && o.scope && add(ref(o.element), ref(o.scope)));
  off?.owners.forEach((o) => add(o.element_id, o.scope_id));
  return out.sort((x, y) => x.label.localeCompare(y.label, "es"));
}

export const weightSum = (s: AlScorecard) => Math.round(s.items.reduce((t, i) => t + (isNum(i.weight) ? i.weight : 0), 0) * 100) / 100;

/** Agrega (o reemplaza) el scorecard de una persona con lo que ya tiene en el portal ese año. */
export function scorecardFromPortal(a: Alignment, off: OfficialAlignment, user: string): Alignment {
  const p = off.scorecards.find((s) => s.user_id === user);
  const m = off.people.find((x) => x.user_id === user);
  const sc: AlScorecard = {
    user_id: user,
    approver_id: p?.approver_id ?? m?.manager_id ?? null,
    items: (p?.items ?? []).map((i) => ({ element: i.element, scope: i.scope, weight: Number(i.weight), min: Number(i.min), sat: Number(i.sat), out: Number(i.out) })),
  };
  const rest = a.scorecards.filter((s) => s.user_id !== user);
  return { ...a, scorecards: [...rest, sc] };
}

/** Un indicador vigente del portal traído al paquete para ajustarlo (no crea otro). */
export function elementFromPortal(off: OfficialAlignment, id: string): AlElement | null {
  const e = off.elements.find((x) => x.id === id);
  if (!e) return null;
  return { key: e.id, name: e.name, lae_id: e.lae_id, type: e.type, unit: e.unit ?? "", direction: e.direction, period: e.period, formula: e.formula ?? "", description: e.description ?? "" };
}

/** Quitar un indicador o alcance del paquete también quita sus Owners y sus renglones de scorecard. */
export function removeElement(a: Alignment, key: Ref): Alignment {
  if (!isNew(key)) return { ...a, elements: a.elements.filter((e) => e.key !== key) };
  return {
    ...a, elements: a.elements.filter((e) => e.key !== key), owners: a.owners.filter((o) => o.element !== key),
    scorecards: a.scorecards.map((s) => ({ ...s, items: s.items.filter((i) => i.element !== key) })),
  };
}
export function removeScope(a: Alignment, key: Ref): Alignment {
  return {
    ...a, scopes: a.scopes.filter((s) => s.key !== key).map((s) => (s.parent === key ? { ...s, parent: null } : s)), owners: a.owners.filter((o) => o.scope !== key),
    scorecards: a.scorecards.map((s) => ({ ...s, items: s.items.filter((i) => i.scope !== key) })),
  };
}

/**
 * Misma regla que metis.cw_alignment_errors. Con `off` (lo vigente del portal) también revisa duplicados contra
 * el catálogo, Owners activos, alcances permitidos y scorecards ya enviados. La base vuelve a revisar todo al enviar.
 */
export function alignmentErrors(a: Alignment, off: OfficialAlignment | null): string[] {
  const errs: string[] = [];
  const n = a.elements.length + a.scopes.length + a.owners.length + a.scorecards.length;
  if (n === 0) return ["El paquete está vacío"];
  const yr = a.year;
  if (!isNum(yr) || !/^[0-9]{4}$/.test(String(yr)) || yr < 2000 || yr > 2100) errs.push("Falta el año de los scorecards");
  const member = (id: string | null | undefined) => !off || off.people.some((p) => p.user_id === id);
  const who = (id: string) => person(off, id);

  // Catálogo
  const keys: string[] = []; const names: string[] = [];
  for (const x of a.elements) {
    const k = ref(x.key); const nm = (x.name ?? "").trim();
    if (!isRef(k)) { errs.push(`Indicador con clave inválida: ${nm}`); continue; }
    if (keys.includes(k)) { errs.push(`Indicador repetido en el paquete: ${nm}`); continue; }
    keys.push(k);
    if (off && !isNew(k) && !off.elements.some((e) => e.id === k)) errs.push(`El indicador ya no existe en el portal: ${nm}`);
    if (!nm) errs.push("Hay un indicador sin nombre");
    else if (nm.length > 200) errs.push(`Nombre de indicador demasiado largo: ${nm.slice(0, 40)}`);
    else if (names.includes(low(nm))) errs.push(`Indicador duplicado en el paquete: ${nm}`);
    else names.push(low(nm));
    if (!x.lae_id || (off && !off.laes.some((l) => l.id === x.lae_id))) errs.push(`Elige la LAE de: ${nm}`);
    if (!["kpi", "project", "other"].includes(x.type ?? "kpi")) errs.push(`Tipo inválido en: ${nm}`);
    if (!["up", "down"].includes(x.direction ?? "")) errs.push(`Indica si sube o baja: ${nm}`);
    if (!["monthly", "bimonthly", "quarterly", "semiannual", "annual"].includes(x.period ?? "monthly")) errs.push(`Periodicidad inválida en: ${nm}`);
    if (!x.unit || (off && !off.units.some((u) => u.symbol === x.unit))) errs.push(`Elige una unidad del portal para: ${nm}`);
    if ((x.formula ?? "").length > 500 || (x.description ?? "").length > 2000) errs.push(`Texto demasiado largo en: ${nm}`);
  }
  off?.elements.filter((e) => !keys.includes(e.id) && names.includes(low(e.name))).forEach((e) => errs.push(`Ya existe en el catálogo: ${e.name}`));

  // Alcances nuevos
  const skeys: string[] = []; const snames: string[] = [];
  for (const x of a.scopes) {
    const k = x.key ?? ""; const nm = (x.name ?? "").trim();
    if (!NKEY.test(k)) { errs.push(`Alcance con clave inválida: ${nm}`); continue; }
    if (skeys.includes(k)) { errs.push(`Alcance repetido en el paquete: ${nm}`); continue; }
    if (!nm) errs.push("Hay un alcance sin nombre");
    else if (nm.length > 120) errs.push(`Nombre de alcance demasiado largo: ${nm.slice(0, 40)}`);
    else if (snames.includes(low(nm)) || off?.scopes.some((s) => low(s.name) === low(nm))) errs.push(`Ya existe un alcance llamado: ${nm}`);
    else snames.push(low(nm));
    if (!x.scope_type_id || (off && !off.scope_types.some((t) => t.id === x.scope_type_id))) errs.push(`Elige el tipo del alcance: ${nm}`);
    if (x.parent) {
      if (isNew(x.parent)) { if (!skeys.includes(x.parent)) errs.push(`El alcance superior de ${nm} debe ir antes en la lista`); }
      else if (off && !off.scopes.some((s) => s.id === x.parent)) errs.push(`El alcance superior de ${nm} no existe`);
    }
    skeys.push(k);
  }

  // Alcances y Owners
  const pairs: string[] = []; const used: string[] = [];
  for (const x of a.owners) {
    const ek = ref(x.element); const sk = ref(x.scope); const en = elName(a, off, ek);
    if (isNew(ek)) { if (!keys.includes(ek)) { errs.push("Hay un Owner de un indicador que no está en el paquete"); continue; } }
    else if (!UUID.test(ek) || (off && !off.elements.some((e) => e.id === ek))) { errs.push("Hay un Owner de un indicador que no existe en el portal"); continue; }
    let stype: string | undefined;
    if (isNew(sk)) { if (!skeys.includes(sk)) { errs.push(`Elige el alcance de: ${en}`); continue; } stype = a.scopes.find((s) => s.key === sk)?.scope_type_id; }
    else {
      if (!UUID.test(sk)) { errs.push(`Elige el alcance de: ${en}`); continue; }
      if (off) { stype = off.scopes.find((s) => s.id === sk)?.scope_type_id; if (!stype) { errs.push(`Elige el alcance de: ${en}`); continue; } }
    }
    const pr = `${ek}|${sk}`;
    if (pairs.includes(pr)) { errs.push(`Indicador repetido en el mismo alcance: ${en}`); continue; }
    pairs.push(pr); used.push(ek);
    if (!x.owner_id || !member(x.owner_id)) errs.push(`Falta el Owner de ${en} en ${scName(a, off, sk)}`);
    if (!(x.source ?? "").trim()) errs.push(`Falta la fuente del dato de ${en} en ${scName(a, off, sk)}`);
    else if (x.source.length > 300) errs.push(`Fuente demasiado larga en: ${en}`);
    if (off && !isNew(ek) && stype) {
      const allowed = off.elements.find((e) => e.id === ek)?.allowed ?? [];
      if (allowed.length > 0 && !allowed.includes(stype)) errs.push(`${en} no se puede medir en ${scName(a, off, sk)} (tipo de alcance no permitido)`);
    }
  }
  keys.filter((k) => isNew(k) && !used.includes(k)).forEach((k) => errs.push(`Falta asignar alcance y Owner a: ${elName(a, off, k)}`));

  // Scorecards
  const users: string[] = [];
  for (const x of a.scorecards) {
    if (!x.user_id || !member(x.user_id)) { errs.push("Hay un scorecard de alguien que no está en la empresa"); continue; }
    const w0 = who(x.user_id);
    if (users.includes(x.user_id)) { errs.push(`Hay dos scorecards para ${w0}`); continue; }
    users.push(x.user_id);
    if (x.approver_id) {
      if (!member(x.approver_id)) errs.push(`Quien aprueba el scorecard de ${w0} no está en la empresa`);
      else if (x.approver_id === x.user_id) errs.push(`Nadie aprueba su propio scorecard: ${w0}`);
    }
    const portal = off && off.year === yr ? off.scorecards.find((s) => s.user_id === x.user_id) : undefined;
    if (portal && !["draft", "changes_requested"].includes(portal.status)) errs.push(`El scorecard ${yr} de ${w0} ya fue enviado o aprobado en el portal; quítalo del paquete`);
    if (!Array.isArray(x.items) || x.items.length === 0) { errs.push(`El scorecard de ${w0} no tiene indicadores`); continue; }
    let tot = 0; const ipairs: string[] = [];
    for (const y of x.items) {
      const ek = ref(y.element); const sk = ref(y.scope); const en = elName(a, off, ek); const pr = `${ek}|${sk}`;
      const known = pairs.includes(pr) || !off || off.owners.some((o) => o.element_id === ek && o.scope_id === sk);
      if (!known || !y.element || !y.scope) { errs.push(`En el scorecard de ${w0}, ${en} no tiene alcance ni Owner`); continue; }
      if (ipairs.includes(pr)) { errs.push(`En el scorecard de ${w0} se repite: ${en}`); continue; }
      ipairs.push(pr);
      const w = y.weight;
      if (!isNum(w) || w <= 0 || w > 100 || Math.round(w * 100) / 100 !== w) errs.push(`Peso inválido de ${en} en el scorecard de ${w0}`);
      else tot += w;
      if (!isNum(y.min) || !isNum(y.sat) || !isNum(y.out)) errs.push(`Faltan las tres metas de ${en} en el scorecard de ${w0}`);
      else if (elDir(a, off, ek) === "down" ? !(y.min >= y.sat && y.sat >= y.out) : false) errs.push(`Metas de ${en} (${w0}): en un indicador que baja, mínimo ≥ satisfactorio ≥ sobresaliente`);
      else if (elDir(a, off, ek) !== "down" && !(y.min <= y.sat && y.sat <= y.out)) errs.push(`Metas de ${en} (${w0}): mínimo ≤ satisfactorio ≤ sobresaliente`);
    }
    if (Math.abs(tot - 100) >= 0.001) errs.push(`El scorecard de ${w0} suma ${fmtPct(tot)} % (debe sumar 100 %)`);
    portal?.items.filter((i) => !ipairs.includes(`${i.element}|${i.scope}`))
      .forEach((i) => errs.push(`El scorecard de ${w0} en el portal ya tiene «${elName(a, off, i.element)}» y no viene en el paquete; usa «Partir del portal»`));
  }
  return errs;
}
