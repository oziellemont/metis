import { describe, expect, it } from "vitest";
import type { Commitment, Session } from "../domain/types";
import { wtwPerson, wtwSince, wtwSupports } from "./wtw";
import { CADENCE } from "./cadence";

const c = (p: Partial<Commitment>): Commitment => ({
  id: Math.random().toString(36), kind: "commitment", ownerId: "u-dp", title: "x", status: "open", approved: true, createdAt: "2026-10-01T00:00:00Z", ...p,
});
const s = (id: string, at: string, p: Partial<Session> = {}): Session => ({ id, kind: "wtw", leaderId: "u-mt", scheduledAt: at, status: "closed", ...p });

describe("WTW · Operational Review", () => {
  it("la semana cuenta desde la WTW anterior (o 7 días si es la primera)", () => {
    const a = s("a", "2026-10-05T09:00:00.000Z");
    const b = s("b", "2026-10-12T09:00:00.000Z", { status: "scheduled" });
    expect(wtwSince([a, b], b)).toBe(a.scheduledAt);
    expect(wtwSince([b], b)).toBe("2026-10-05T09:00:00.000Z");
  });

  it("por persona: activos, cerrados en la semana y apoyos (pidió / le pidieron)", () => {
    const since = "2026-10-05T09:00:00.000Z";
    const list = [
      c({ id: "act", ownerId: "u-dp", dueDate: "2026-10-09" }),
      c({ id: "act-otro", ownerId: "u-km" }),
      c({ id: "borrador", ownerId: "u-dp", approved: false }),
      c({ id: "hecho", ownerId: "u-dp", status: "done", doneAt: "2026-10-07T10:00:00.000Z" }),
      c({ id: "viejo", ownerId: "u-dp", status: "done", doneAt: "2026-09-20T10:00:00.000Z" }),
      c({ id: "nocumplido", ownerId: "u-dp", status: "missed", doneAt: "2026-10-08T10:00:00.000Z" }),
      c({ id: "pidio", kind: "support", ownerId: "u-km", requestedBy: "u-dp" }),
      c({ id: "debe", kind: "support", ownerId: "u-dp", requestedBy: "u-km" }),
    ];
    const p = wtwPerson(list, "u-dp", since);
    expect(p.active.map((x) => x.id)).toEqual(["act"]);
    expect(p.closed.map((x) => x.id)).toEqual(["nocumplido", "hecho"]);
    expect(p.asked.map((x) => x.id)).toEqual(["pidio"]);
    expect(p.owes.map((x) => x.id)).toEqual(["debe"]);
  });

  it("apoyos del equipo: sólo abiertos, aprobados y que involucran a alguien del equipo", () => {
    const list = [
      c({ id: "a", kind: "support", ownerId: "u-x", requestedBy: "u-dp" }),
      c({ id: "b", kind: "support", ownerId: "u-dp", requestedBy: "u-x" }),
      c({ id: "c", kind: "support", ownerId: "u-x", requestedBy: "u-y" }),
      c({ id: "d", kind: "support", ownerId: "u-dp", status: "done" }),
      c({ id: "e", kind: "support", ownerId: "u-dp", approved: false }),
    ];
    expect(wtwSupports(list, ["u-mt", "u-dp"]).map((x) => x.id).sort()).toEqual(["a", "b"]);
  });

  it("nombres: WTW = Operational Review · WTM = Business Performance Review", () => {
    expect(CADENCE.find((x) => x.kind === "wtw")?.long).toBe("Operational Review");
    expect(CADENCE.find((x) => x.kind === "wtm")?.long).toBe("Business Performance Review");
  });
});
