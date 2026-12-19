import { describe, expect, it } from "vitest";
import {
  alignmentErrors, asAlignment, elementFromPortal, emptyAlignment, measurable, newKey, removeElement, removeScope,
  scorecardFromPortal, weightSum, type Alignment, type OfficialAlignment,
} from "./align";

const U = (n: number) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const LAE = U(10), LAE2 = U(11), T_EMP = U(20), T_REG = U(21), NAC = U(30), OTIF = U(40), ES_OTIF = U(41);
const ANA = U(1), OWN = U(2), BETO = U(3);

const off = (): OfficialAlignment => ({
  year: 2027,
  laes: [{ id: LAE, name: "Clientes", code: null }, { id: LAE2, name: "Operación", code: null }],
  units: [{ symbol: "%", name: "Porcentaje" }, { symbol: "$", name: "Pesos" }],
  scope_types: [{ id: T_EMP, name: "Empresa", level: 1 }, { id: T_REG, name: "Región", level: 2 }],
  scopes: [{ id: NAC, name: "Nacional", scope_type_id: T_EMP, parent_id: null }],
  elements: [{ id: OTIF, name: "OTIF", lae_id: LAE2, type: "kpi", unit: "%", direction: "up", period: "monthly", formula: null, description: null, active: true, allowed: [T_EMP] }],
  owners: [{ id: ES_OTIF, element_id: OTIF, scope_id: NAC, owner_id: ANA, active: true, source: null }],
  people: [
    { user_id: ANA, name: "Ana", email: "ana@x.mx", title: null, manager_id: OWN, role: "manager" },
    { user_id: OWN, name: "Dueña", email: "d@x.mx", title: null, manager_id: null, role: "owner" },
    { user_id: BETO, name: "Beto", email: "b@x.mx", title: null, manager_id: ANA, role: "manager" },
  ],
  scorecards: [{ user_id: BETO, status: "submitted", approver_id: ANA, items: [] }],
});

const pkg = (): Alignment => ({
  year: 2027,
  elements: [
    { key: "n:nps", name: "NPS de clientes", lae_id: LAE, type: "kpi", unit: "%", direction: "up", period: "monthly" },
    { key: "n:merma", name: "Merma", lae_id: LAE2, type: "kpi", unit: "%", direction: "down", period: "monthly" },
  ],
  scopes: [{ key: "n:norte", name: "Región Norte", scope_type_id: T_REG, parent: NAC }],
  owners: [
    { element: "n:nps", scope: NAC, owner_id: ANA, source: "Encuesta" },
    { element: "n:merma", scope: "n:norte", owner_id: ANA, source: "ERP" },
  ],
  scorecards: [{ user_id: ANA, approver_id: OWN, items: [
    { element: "n:nps", scope: NAC, weight: 40, min: 50, sat: 60, out: 70 },
    { element: "n:merma", scope: "n:norte", weight: 25, min: 3, sat: 2.5, out: 2 },
    { element: OTIF, scope: NAC, weight: 35, min: 92, sat: 95, out: 98 },
  ] }],
});

describe("Paquete de alineación (misma regla que la base)", () => {
  it("acepta el paquete completo", () => {
    expect(alignmentErrors(pkg(), off())).toEqual([]);
    expect(alignmentErrors(pkg(), null)).toEqual([]);
  });
  it("vacío o sin año", () => {
    expect(alignmentErrors(emptyAlignment(2027), off())).toEqual(["El paquete está vacío"]);
    expect(alignmentErrors({ ...pkg(), year: null }, off())).toContain("Falta el año de los scorecards");
  });
  it("no duplica el catálogo, salvo que el paquete renombre el vigente", () => {
    const a = pkg(); a.elements[0].name = "otif ";
    expect(alignmentErrors(a, off())).toContain("Ya existe en el catálogo: OTIF");
    a.elements.push({ ...elementFromPortal(off(), OTIF)!, name: "OTIF (a tiempo)" });
    expect(alignmentErrors(a, off()).filter((e) => e.startsWith("Ya existe"))).toEqual([]);
    const b = pkg(); b.elements[1].name = "nps de clientes";
    expect(alignmentErrors(b, off())).toContain("Indicador duplicado en el paquete: nps de clientes");
  });
  it("pide LAE, unidad y dirección del portal", () => {
    const a = pkg(); a.elements[0].lae_id = U(99); a.elements[0].unit = "kg"; a.elements[0].direction = "" as never;
    const e = alignmentErrors(a, off());
    expect(e).toContain("Elige la LAE de: NPS de clientes");
    expect(e).toContain("Elige una unidad del portal para: NPS de clientes");
    expect(e).toContain("Indica si sube o baja: NPS de clientes");
  });
  it("alcances: nombre único y superior antes", () => {
    const a = pkg(); a.scopes[0].name = "nacional";
    expect(alignmentErrors(a, off())).toContain("Ya existe un alcance llamado: nacional");
    const b = pkg(); b.scopes.unshift({ key: "n:sur", name: "Sur", scope_type_id: T_REG, parent: "n:norte" });
    expect(alignmentErrors(b, off())).toContain("El alcance superior de Sur debe ir antes en la lista");
  });
  it("cada indicador nuevo con alcance, Owner y fuente", () => {
    const a = pkg(); a.owners[0].source = "  "; a.owners[1].owner_id = U(98);
    const e = alignmentErrors(a, off());
    expect(e).toContain("Falta la fuente del dato de NPS de clientes en Nacional");
    expect(e).toContain("Falta el Owner de Merma en Región Norte");
    const b = pkg(); b.owners = b.owners.slice(0, 1); b.scorecards = [];
    expect(alignmentErrors(b, off())).toContain("Falta asignar alcance y Owner a: Merma");
    const c = pkg(); c.owners.push({ ...c.owners[0] });
    expect(alignmentErrors(c, off())).toContain("Indicador repetido en el mismo alcance: NPS de clientes");
  });
  it("respeta el tipo de alcance permitido de un indicador vigente", () => {
    const a = pkg(); a.owners.push({ element: OTIF, scope: "n:norte", owner_id: ANA, source: "WMS" });
    expect(alignmentErrors(a, off())).toContain("OTIF no se puede medir en Región Norte (tipo de alcance no permitido)");
  });
  it("scorecards: suma 100 %, metas en orden según dirección, sin aprobarse a sí mismo", () => {
    const a = pkg(); a.scorecards[0].items[0].weight = 30;
    expect(alignmentErrors(a, off())).toContain("El scorecard de Ana suma 90 % (debe sumar 100 %)");
    const b = pkg(); b.scorecards[0].items[1] = { ...b.scorecards[0].items[1], min: 2, out: 3 };
    expect(alignmentErrors(b, off())).toContain("Metas de Merma (Ana): en un indicador que baja, mínimo ≥ satisfactorio ≥ sobresaliente");
    const c = pkg(); c.scorecards[0].items[0] = { ...c.scorecards[0].items[0], min: 70, out: 50 };
    expect(alignmentErrors(c, off())).toContain("Metas de NPS de clientes (Ana): mínimo ≤ satisfactorio ≤ sobresaliente");
    const d = pkg(); d.scorecards[0].approver_id = ANA;
    expect(alignmentErrors(d, off())).toContain("Nadie aprueba su propio scorecard: Ana");
    const e = pkg(); e.scorecards[0].items[0].weight = 40.001;
    expect(alignmentErrors(e, off())).toContain("Peso inválido de NPS de clientes en el scorecard de Ana");
    const f = pkg(); f.scorecards[0].items[2].min = null;
    expect(alignmentErrors(f, off())).toContain("Faltan las tres metas de OTIF en el scorecard de Ana");
  });
  it("no toca scorecards ya enviados y no borra lo que el borrador del portal ya tiene", () => {
    const a = pkg(); a.scorecards.push({ user_id: BETO, items: [{ element: OTIF, scope: NAC, weight: 100, min: 1, sat: 2, out: 3 }] });
    expect(alignmentErrors(a, off())).toContain("El scorecard 2027 de Beto ya fue enviado o aprobado en el portal; quítalo del paquete");
    const o = off(); o.scorecards.push({ user_id: ANA, status: "draft", approver_id: OWN, items: [{ element: OTIF, scope: NAC, weight: 100, min: 1, sat: 2, out: 3 }] });
    const b = pkg(); b.scorecards[0].items.splice(2, 1); b.scorecards[0].items[0].weight = 75;
    expect(alignmentErrors(b, o)).toContain("El scorecard de Ana en el portal ya tiene «OTIF» y no viene en el paquete; usa «Partir del portal»");
  });
  it("un renglón de scorecard necesita alcance y Owner", () => {
    const a = pkg(); a.scorecards[0].items[2].scope = "n:norte";
    expect(alignmentErrors(a, off())).toContain("En el scorecard de Ana, OTIF no tiene alcance ni Owner");
  });
});

describe("ayudas del editor", () => {
  it("claves nuevas sin choques ni acentos", () => {
    expect(newKey("Región Norte", [])).toBe("n:region-norte");
    expect(newKey("Región Norte", ["n:region-norte"])).toBe("n:region-norte-2");
    expect(newKey("¿?", [])).toBe("n:x");
  });
  it("partir del portal trae metas, pesos y aprobador (o el jefe)", () => {
    const o = off(); o.scorecards.push({ user_id: ANA, status: "draft", approver_id: null, items: [{ element: OTIF, scope: NAC, weight: 100, min: 1, sat: 2, out: 3 }] });
    const a = scorecardFromPortal(emptyAlignment(2027), o, ANA);
    expect(a.scorecards[0]).toEqual({ user_id: ANA, approver_id: OWN, items: [{ element: OTIF, scope: NAC, weight: 100, min: 1, sat: 2, out: 3 }] });
    expect(weightSum(a.scorecards[0])).toBe(100);
  });
  it("lo medible junta Owners del paquete y del portal sin repetir", () => {
    const m = measurable(pkg(), off());
    expect(m.map((x) => x.label)).toEqual(["Merma · Región Norte", "NPS de clientes · Nacional", "OTIF · Nacional"]);
  });
  it("quitar algo nuevo limpia sus Owners y renglones; quitar un vigente sólo deja de ajustarlo", () => {
    const a = removeElement(pkg(), "n:merma");
    expect(a.owners).toHaveLength(1);
    expect(a.scorecards[0].items).toHaveLength(2);
    const b = removeScope(pkg(), "n:norte");
    expect(b.owners.some((o) => o.scope === "n:norte")).toBe(false);
    const c = { ...pkg(), elements: [...pkg().elements, elementFromPortal(off(), OTIF)!] };
    expect(removeElement(c, OTIF).scorecards[0].items).toHaveLength(3);
  });
  it("lee contenido vacío o viejo sin romperse", () => {
    expect(asAlignment(null, 2027)).toEqual(emptyAlignment(2027));
    expect(asAlignment({ year: 2026, elements: "x" }).elements).toEqual([]);
  });
});
