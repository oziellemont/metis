import { describe, expect, it } from "vitest";
import type { Commitment } from "../domain/types";
import {
  applyBoardStatus, boardCounts, boardStatus, canWrite, complianceHistory, diffEvents, dueForGroup, filterBoard, groupBoard, groupOf, inView, monthGrid, validLink,
} from "./board";
import { compliance, commitmentState, bucketOf } from "./logic";
import { wtwPerson } from "./wtw";

// miércoles 14 oct 2026
const TODAY = new Date(2026, 9, 14, 10);
let n = 0;
const c = (p: Partial<Commitment>): Commitment => ({
  id: `c${++n}`, kind: "commitment", ownerId: "u1", title: "Algo", status: "open", approved: true, createdAt: "2026-10-01T10:00:00Z", ...p,
});
const names: Record<string, string> = { u1: "Ana", u2: "Beto", u3: "Carla" };
const nameOf = (id: string | null | undefined) => (id && names[id]) || "";

describe("estado del tablero", () => {
  it("En curso y Bloqueado siguen siendo abiertos para todo cálculo", () => {
    const x = c({ progress: "blocked", dueDate: "2026-10-10" });
    expect(boardStatus(x)).toBe("blocked");
    expect(commitmentState(x, TODAY)).toBe("late");
    expect(bucketOf(x, TODAY)).toBe("late");
    expect(compliance([x], { from: new Date(2026, 9, 1), to: TODAY, today: TODAY }).missed).toBe(1);
    const p = wtwPerson([{ ...x, progress: "in_progress" }], "u1", "2026-10-07");
    expect(p.active).toHaveLength(1);
  });
  it("cerrar limpia el avance y pone fecha de cierre; reabrir la quita", () => {
    const x = c({ progress: "in_progress" });
    const done = applyBoardStatus(x, "done", TODAY);
    expect(done.status).toBe("done");
    expect(done.progress).toBeNull();
    expect(done.doneAt).toBeTruthy();
    const back = applyBoardStatus(done, "blocked", TODAY);
    expect(back).toMatchObject({ status: "open", progress: "blocked", doneAt: null });
    expect(applyBoardStatus(back, "open", TODAY).progress).toBeNull();
  });
  it("un estado cerrado gana al avance guardado", () => {
    expect(boardStatus(c({ status: "missed", progress: "blocked" }))).toBe("missed");
  });
});

describe("grupos", () => {
  it("vencidos, esta semana, próximas y cerrados son excluyentes", () => {
    expect(groupOf(c({ dueDate: "2026-10-13" }), TODAY)).toBe("late");
    expect(groupOf(c({ dueDate: "2026-10-14" }), TODAY)).toBe("week");
    expect(groupOf(c({ dueDate: "2026-10-18" }), TODAY)).toBe("week");
    expect(groupOf(c({ dueDate: "2026-10-19" }), TODAY)).toBe("next");
    expect(groupOf(c({ dueDate: null }), TODAY)).toBe("next");
    expect(groupOf(c({ dueDate: "2026-10-01", status: "done" }), TODAY)).toBe("closed");
    const list = [c({ dueDate: "2026-10-13" }), c({ dueDate: "2026-10-16" }), c({ dueDate: "2026-11-02" }), c({ status: "cancelled" })];
    const g = groupBoard(list, TODAY);
    expect(g.late.length + g.week.length + g.next.length + g.closed.length).toBe(list.length);
  });
  it("fecha sugerida al crear desde un grupo", () => {
    expect(dueForGroup("week", TODAY)).toBe("2026-10-16");
    expect(dueForGroup("week", new Date(2026, 9, 17))).toBe("2026-10-17");
    expect(dueForGroup("next", TODAY)).toBe("2026-10-23");
    expect(dueForGroup("closed", TODAY)).toBeNull();
  });
});

describe("vistas y filtros", () => {
  const me = new Set(["u1"]);
  const own = c({ ownerId: "u1" });
  const received = c({ kind: "support", ownerId: "u1", requestedBy: "u2" });
  const asked = c({ kind: "support", ownerId: "u2", requestedBy: "u1" });
  const other = c({ ownerId: "u3" });
  const draft = c({ ownerId: "u1", approved: false });
  const all = [own, received, asked, other, draft];

  it("separa compromisos, apoyos recibidos y solicitados; ignora borradores", () => {
    expect(all.filter((x) => inView(x, me, "commitments"))).toEqual([own]);
    expect(all.filter((x) => inView(x, me, "received"))).toEqual([received]);
    expect(all.filter((x) => inView(x, me, "asked"))).toEqual([asked]);
    expect(all.filter((x) => inView(x, me, "all"))).toEqual([own, received, asked]);
  });
  it("un apoyo entre dos personas del mismo equipo aparece una sola vez", () => {
    const team = new Set(["u1", "u2"]);
    const between = c({ kind: "support", ownerId: "u1", requestedBy: "u2" });
    expect(filterBoard([between, between], { people: team, type: "all" }, nameOf)).toHaveLength(1);
  });
  it("busca sin acentos por título, nota o persona y filtra por estado", () => {
    const a = c({ title: "Revisión de rutas", ownerId: "u1" });
    const b = c({ title: "Otro", note: "acordado con logística", ownerId: "u1", progress: "blocked" });
    expect(filterBoard([a, b], { people: me, type: "all", query: "revision" }, nameOf)).toEqual([a]);
    expect(filterBoard([a, b], { people: me, type: "all", query: "LOGISTICA" }, nameOf)).toEqual([b]);
    expect(filterBoard([a, b], { people: me, type: "all", query: "ana" }, nameOf)).toHaveLength(2);
    expect(filterBoard([a, b], { people: me, type: "all", status: "blocked" }, nameOf)).toEqual([b]);
  });
  it("ordena por fecha (sin fecha al final), responsable o estado", () => {
    const x = c({ dueDate: "2026-10-20", ownerId: "u2", title: "B" });
    const y = c({ dueDate: null, ownerId: "u1", title: "A" });
    const z = c({ dueDate: "2026-10-15", ownerId: "u3", progress: "blocked", title: "C" });
    const people = new Set(["u1", "u2", "u3"]);
    expect(filterBoard([x, y, z], { people, type: "all" }, nameOf).map((i) => i.title)).toEqual(["C", "B", "A"]);
    expect(filterBoard([x, y, z], { people, type: "all", sort: "owner" }, nameOf).map((i) => i.title)).toEqual(["A", "B", "C"]);
    expect(filterBoard([x, y, z], { people, type: "all", sort: "status" }, nameOf)[0].title).toBe("C");
  });
  it("conteos de las tarjetas", () => {
    const list = [c({ dueDate: "2026-10-10" }), c({ kind: "support", dueDate: "2026-10-20" }), c({ status: "done" })];
    expect(boardCounts(list, TODAY)).toEqual({ open: 2, late: 1, closed: 1, supports: 1 });
  });
});

describe("cumplimiento semanal", () => {
  it("una barra por semana y la suma cuadra con el cálculo de 4 semanas", () => {
    const list = [
      c({ dueDate: "2026-09-22", status: "done" }), c({ dueDate: "2026-09-30", status: "missed" }),
      c({ dueDate: "2026-10-06", status: "done" }), c({ dueDate: "2026-10-13" }), c({ dueDate: "2026-10-20" }),
    ];
    const h = complianceHistory(list, ["u1"], TODAY, 4);
    expect(h).toHaveLength(4);
    expect(h[3].from).toBe("2026-10-12");
    expect(h[3].to).toBe("2026-10-14");
    expect(h.map((w) => w.total)).toEqual([1, 1, 1, 1]);
    expect(h[3].pct).toBe(0);
  });
});

describe("permisos (espejo de RLS)", () => {
  const users = [{ id: "u1", managerId: "boss" }, { id: "u2", managerId: "boss" }, { id: "boss", managerId: null }];
  const sessions = [{ id: "s1", leaderId: "lead" }];
  it("responsable, creador, solicitante, jefe, líder de sesión o admin", () => {
    const x = c({ ownerId: "u1", createdBy: "u9", sessionId: "s1" });
    expect(canWrite(x, { id: "u1", role: "collaborator" }, users, sessions)).toBe(true);
    expect(canWrite(x, { id: "boss", role: "collaborator" }, users, sessions)).toBe(true);
    expect(canWrite(x, { id: "lead", role: "collaborator" }, users, sessions)).toBe(true);
    expect(canWrite(x, { id: "u9", role: "collaborator" }, users, sessions)).toBe(true);
    expect(canWrite(x, { id: "u2", role: "collaborator" }, users, sessions)).toBe(false);
    expect(canWrite(x, { id: "u2", role: "admin" }, users, sessions)).toBe(true);
    expect(canWrite(x, { id: "", role: "admin" }, users, sessions)).toBe(false);
  });
});

describe("historial", () => {
  it("registra los mismos campos que el trigger y no duplica avance al cerrar", () => {
    let k = 0;
    const id = () => `e${++k}`;
    const a = c({ title: "A", dueDate: "2026-10-16", progress: "in_progress", note: "x" });
    const b = { ...a, title: "B", dueDate: "2026-10-20", status: "done" as const, progress: null, note: "y" };
    const ev = diffEvents(a, b, "u1", "2026-10-14T10:00:00Z", id);
    expect(ev.map((e) => e.field)).toEqual(["title", "status", "dueDate", "note"]);
    expect(ev.find((e) => e.field === "note")?.newValue).toBeNull();
    expect(diffEvents(a, { ...a }, "u1", "", id)).toEqual([]);
  });
  it("solo ligas http(s)", () => {
    expect(validLink("https://drive.google.com/x")).toBe(true);
    expect(validLink("javascript:alert(1)")).toBe(false);
    expect(validLink("archivo.pdf")).toBe(false);
  });
});

describe("calendario", () => {
  it("semanas completas de lunes a domingo que cubren el mes", () => {
    const g = monthGrid(2026, 9); // octubre 2026: jueves 1 → sábado 31
    expect(g[0][0]).toBe("2026-09-28");
    expect(g[g.length - 1][6]).toBe("2026-11-01");
    expect(g.every((w) => w.length === 7)).toBe(true);
  });
});
