import { describe, expect, it } from "vitest";
import type { Commitment, CommitmentStep, ElementScope } from "./types";
import {
  autoProjectEsIds, canAddTask, canEditProject, expectedProgress, ganttModel, newTask, paceOf, projectOwners, projectProgress, rangeLabel, sanitizeMechanisms, syncProjectResults, tasksOf,
} from "./projects";
import { buildProjectDeck } from "../deck/project";
import { canWrite } from "../sessions/board";

const T = new Date(2026, 5, 15); // 15 jun 2026
const task = (id: string, p: Partial<Commitment> = {}): Commitment => ({
  id, kind: "commitment", ownerId: "u1", title: id, status: "open", approved: true, createdAt: "2026-01-01T00:00:00Z", projectId: "p1", ...p,
});
const step = (id: string, cid: string, done: boolean, progress?: CommitmentStep["progress"]): CommitmentStep =>
  ({ id, commitmentId: cid, title: id, done, sortOrder: 0, createdAt: "2026-01-01T00:00:00Z", ...(progress ? { progress } : {}) });
const es: ElementScope[] = [
  { id: "es1", elementId: "p1", scopeId: "s1", ownerUserId: "own" },
  { id: "es2", elementId: "p1", scopeId: "s2", ownerUserId: "own2" },
  { id: "es3", elementId: "k1", scopeId: "s1", ownerUserId: "own" },
];

describe("avance del proyecto", () => {
  it("promedia tareas: cumplida 100, pasos por proporción, canceladas fuera", () => {
    const tasks = [task("a", { status: "done" }), task("b"), task("c", { status: "cancelled" }), task("d")];
    const steps = new Map([["b", [step("s1", "b", true), step("s2", "b", false), step("s3", "b", false, "cancelled")]]]);
    const p = projectProgress(tasks, steps, T);
    expect(p.total).toBe(3);
    expect(p.done).toBe(1);
    expect(p.pct).toBe(Math.round((100 + 50 + 0) / 3));
  });
  it("sin tareas vivas no hay avance automático", () => {
    expect(projectProgress([task("a", { status: "cancelled" })], new Map(), T).pct).toBeNull();
  });
  it("cuenta vencidas", () => {
    expect(projectProgress([task("a", { dueDate: "2026-06-01" }), task("b", { dueDate: "2026-07-01" })], new Map(), T).late).toBe(1);
  });
  it("tasksOf ignora borradores y otros proyectos", () => {
    const list = [task("a"), task("b", { approved: false }), task("c", { projectId: "p2" }), task("d", { projectId: null })];
    expect(tasksOf(list, "p1").map((c) => c.id)).toEqual(["a"]);
  });
  it("esperado y ritmo", () => {
    expect(expectedProgress("2026-06-01", "2026-06-29", T)).toBe(50);
    expect(expectedProgress(null, "2026-06-29", T)).toBeNull();
    expect(paceOf(70, 50)).toBe("ahead");
    expect(paceOf(45, 50)).toBe("on");
    expect(paceOf(30, 50)).toBe("behind");
    expect(paceOf(null, 50)).toBe("unknown");
  });
});

describe("mecanismos: solo reuniones", () => {
  it("acepta sesiones de la cadencia y reuniones con nombre; descarta lo demás", () => {
    const m = sanitizeMechanisms([
      { id: "1", kind: "wtw", leaderId: "u1" },
      { id: "2", kind: "email", name: "Correo semanal" },
      { id: "3", kind: "meeting", name: "  Comité   WMS ", freq: "biweekly", participantIds: ["a", "a", "b", 3] },
      { id: "4", kind: "meeting", name: "" },
      { id: "5", kind: "meeting", name: "Sin frecuencia", freq: "daily" },
    ]);
    expect(m.map((x) => x.id)).toEqual(["1", "3", "5"]);
    expect(m[1]).toMatchObject({ name: "Comité WMS", freq: "biweekly", participantIds: ["a", "b"] });
    expect(m[2]).toMatchObject({ freq: "weekly" });
  });
  it("máximo 8 y no-arreglo = vacío", () => {
    expect(sanitizeMechanisms(Array.from({ length: 12 }, (_, i) => ({ id: String(i), kind: "wtm" }))).length).toBe(8);
    expect(sanitizeMechanisms("x")).toEqual([]);
  });
});

describe("permisos", () => {
  it("edita el administrador o el dueño de cualquier alcance", () => {
    const el = { id: "p1", type: "project" as const };
    expect(canEditProject({ id: "x", role: "admin" }, el, es)).toBe(true);
    expect(canEditProject({ id: "own2", role: "collaborator" }, el, es)).toBe(true);
    expect(canEditProject({ id: "x", role: "manager" }, el, es)).toBe(false);
    expect(canEditProject({ id: "own", role: "manager" }, { id: "k1", type: "kpi" }, es)).toBe(false);
    expect(projectOwners(es, "p1")).toEqual(["own", "own2"]);
  });
  it("el dueño del proyecto puede escribir sus tareas aunque no sean de su equipo", () => {
    const c = task("a", { ownerId: "zz", createdBy: "admin" });
    expect(canWrite(c, { id: "own", role: "collaborator" }, [], [], es)).toBe(true);
    expect(canWrite(c, { id: "own", role: "collaborator" }, [], [])).toBe(false);
    expect(canWrite({ ...c, projectId: null }, { id: "own", role: "collaborator" }, [], [], es)).toBe(false);
  });
  it("alcances con avance automático solo si hay tareas vivas", () => {
    expect([...autoProjectEsIds([task("a")], es)].sort()).toEqual(["es1", "es2"]);
    expect(autoProjectEsIds([task("a", { status: "cancelled" })], es).size).toBe(0);
  });
});

describe("avance al Scorecard", () => {
  type R = { id: string; elementScopeId: string; year: number; month: number; value: number | null };
  const none: R[] = [];
  const base = { commitments: [task("a", { status: "done" }), task("b")], commitmentSteps: [] as CommitmentStep[], elementScopes: es };
  let n = 0;
  const newId = () => `r${++n}`;
  it("escribe el avance del mes en todos los alcances", () => {
    const r = syncProjectResults({ ...base, results: none }, 2026, 6, { newId, now: "x" });
    expect(r.changed).toBe(true);
    expect(r.results.map((x) => [x.elementScopeId, x.value])).toEqual([["es1", 50], ["es2", 50]]);
  });
  it("no reescribe si ya está igual y respeta meses cerrados", () => {
    const first = syncProjectResults({ ...base, results: none }, 2026, 6, { newId });
    expect(syncProjectResults({ ...base, results: first.results }, 2026, 6, { newId }).changed).toBe(false);
    expect(syncProjectResults({ ...base, results: none }, 2026, 6, { newId, closed: true }).changed).toBe(false);
  });
  it("no toca otros meses", () => {
    const old: R[] = [{ id: "o", elementScopeId: "es1", year: 2026, month: 5, value: 10 }];
    const r = syncProjectResults({ ...base, results: old }, 2026, 6, { newId });
    expect(r.results.find((x) => x.month === 5)?.value).toBe(10);
  });
});

describe("Gantt", () => {
  it("barras, hitos, meses y hoy", () => {
    const g = ganttModel([
      task("a", { startDate: "2026-05-04", dueDate: "2026-05-29", status: "done" }),
      task("b", { startDate: "2026-06-01", dueDate: "2026-06-10" }),
      task("m", { dueDate: "2026-07-20" }),
      task("x"),
    ], new Map(), { today: T })!;
    expect(g.from).toBe("2026-05-01");
    expect(g.to).toBe("2026-07-31");
    expect(g.months.map((m) => m.label)).toEqual(["May 26", "Jun", "Jul"]);
    expect(g.bars.map((b) => b.id)).toEqual(["a", "b", "m"]);
    expect(g.bars[1].late).toBe(true);
    expect(g.bars[2].milestone).toBe(true);
    expect(g.today).toBeGreaterThan(30);
    expect(g.today).toBeLessThan(60);
    for (const b of g.bars) { expect(b.left).toBeGreaterThanOrEqual(0); expect(b.left + b.width).toBeLessThanOrEqual(100.01); }
  });
  it("sin fechas no hay Gantt", () => {
    expect(ganttModel([task("x")], new Map(), { today: T })).toBeNull();
  });
  it("rango en texto", () => {
    expect(rangeLabel("2026-03-03", "2026-06-15")).toBe("3 mar – 15 jun 2026");
    expect(rangeLabel(null, null)).toBe("Sin fechas");
  });
});

describe("presentación del proyecto", () => {
  const input = {
    element: { id: "p1", name: "Implementación WMS", num: 9 }, laeName: "Operación",
    details: { id: "d", elementId: "p1", objective: "Operar al 100%", scope: "CEDIS MTY", startDate: "2026-05-01", endDate: "2026-07-31", mechanisms: sanitizeMechanisms([{ id: "1", kind: "wtw", leaderId: "own" }]) },
    commitments: [task("a", { status: "done", startDate: "2026-05-04", dueDate: "2026-05-29" }), task("b", { startDate: "2026-06-01", dueDate: "2026-06-30" })],
    steps: [], users: [{ id: "u1", name: "Ana López" }, { id: "own", name: "Mario Torres" }], ownerIds: ["own"], now: T,
  };
  it("incluye la lámina Gantt y abre y cierra con portada y cierre", () => {
    const d = buildProjectDeck(input);
    expect(d.kind).toBe("project");
    expect(d.slides.map((s) => s.t)).toEqual(["cover", "statement", "index", "gantt", "blocks", "grid", "closing"]);
    const g = d.slides.find((s) => s.t === "gantt");
    expect(g && g.t === "gantt" && g.gantt.bars.length).toBe(2);
  });
  it("sin ficha ni tareas sigue siendo una presentación válida", () => {
    const d = buildProjectDeck({ ...input, details: null, commitments: [] });
    expect(d.slides.map((s) => s.t)).toEqual(["cover", "statement", "statement", "closing"]);
  });
});

describe("agregar tareas al proyecto", () => {
  const p1 = { id: "p1", type: "project" as const };
  const quien = (id: string, role: "collaborator" | "admin" = "collaborator") => ({ id, role }) as Parameters<typeof canAddTask>[0];
  it("puede cualquiera que participe: dueño, responsable de una tarea o de un subcompromiso, y el administrador", () => {
    const paso = { ...step("s1", "a", false), ownerId: "u2" };
    expect(canAddTask(quien("own2"), p1, es, [])).toBe(true);
    expect(canAddTask(quien("u1"), p1, es, [task("a")])).toBe(true);
    expect(canAddTask(quien("u2"), p1, es, [task("a")], [paso])).toBe(true);
    expect(canAddTask(quien("jefa", "admin"), p1, es, [])).toBe(true);
  });
  it("no puede quien no participa, ni quien sólo tuvo una tarea cancelada o de otro proyecto", () => {
    expect(canAddTask(quien("x"), p1, es, [task("a")])).toBe(false);
    expect(canAddTask(quien("u1"), p1, es, [task("a", { status: "cancelled" }), task("b", { projectId: "p2" })])).toBe(false);
    expect(canAddTask(quien("own"), { id: "k1", type: "kpi" }, es, [])).toBe(false);
  });
  it("la tarea nueva cuenta para el proyecto y la puede guardar quien la crea, aunque sea para otra persona", () => {
    const t = newTask("p1", { id: "n", title: "  Cotizar  ", ownerId: "u9", dueDate: "2026-06-26" }, "u1", T);
    expect(t).toMatchObject({ title: "Cotizar", ownerId: "u9", createdBy: "u1", projectId: "p1", status: "open", approved: true, startDate: "2026-06-15" });
    expect(tasksOf([t], "p1")).toHaveLength(1);
    expect(newTask("p1", { id: "n", title: "x", ownerId: "u9", dueDate: "2026-06-01" }, "u1", T).startDate).toBeNull();
  });
});
