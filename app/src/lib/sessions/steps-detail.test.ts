import { describe, expect, it } from "vitest";
import type { Commitment, CommitmentStep } from "../domain/types";
import {
  applyStepStatus, commitmentsWithStepOwners, progressOf, readyToClose, stepAccess, stepAfterParent, stepLate, stepOwner, stepStatus, toggleStep,
} from "./steps";

const c = (over: Partial<Commitment> = {}): Commitment => ({
  id: "c1", kind: "commitment", ownerId: "u1", title: "c", status: "open", approved: true, createdAt: "2025-01-01T00:00:00Z", ...over,
});
const st = (over: Partial<CommitmentStep> = {}): CommitmentStep => ({
  id: "s1", commitmentId: "c1", title: "s", done: false, doneAt: null, sortOrder: 0, createdAt: "2025-01-01T00:00:00Z", ...over,
});
const today = new Date(2025, 2, 10); // 10 mar 2025

describe("subcompromisos con responsable, fecha y estado", () => {
  it("estado visible", () => {
    expect(stepStatus(st())).toBe("open");
    expect(stepStatus(st({ progress: "blocked" }))).toBe("blocked");
    expect(stepStatus(st({ done: true, progress: "in_progress" }))).toBe("done");
  });

  it("aplicar estado", () => {
    const now = new Date("2025-03-10T12:00:00Z");
    const d = applyStepStatus(st({ progress: "blocked" }), "done", now);
    expect(d).toMatchObject({ done: true, doneAt: now.toISOString(), progress: null });
    expect(applyStepStatus(d, "in_progress")).toMatchObject({ done: false, doneAt: null, progress: "in_progress" });
    expect(applyStepStatus(st({ progress: "blocked" }), "open").progress).toBeNull();
    expect(toggleStep(st({ progress: "blocked" })).progress).toBeNull();
  });

  it("responsable por omisión: el del compromiso", () => {
    expect(stepOwner(st(), c())).toBe("u1");
    expect(stepOwner(st({ ownerId: "u2" }), c())).toBe("u2");
  });

  it("vencido", () => {
    expect(stepLate(st({ dueDate: "2025-03-09" }), today)).toBe(true);
    expect(stepLate(st({ dueDate: "2025-03-10" }), today)).toBe(false);
    expect(stepLate(st({ dueDate: "2025-03-09", done: true }), today)).toBe(false);
    expect(stepLate(st({ dueDate: "2025-03-09", progress: "cancelled" }), today)).toBe(false);
    expect(stepLate(st(), today)).toBe(false);
  });

  it("fecha posterior a la del compromiso", () => {
    expect(stepAfterParent(st({ dueDate: "2025-03-12" }), c({ dueDate: "2025-03-11" }))).toBe(true);
    expect(stepAfterParent(st({ dueDate: "2025-03-11" }), c({ dueDate: "2025-03-11" }))).toBe(false);
    expect(stepAfterParent(st({ dueDate: "2025-03-12" }), c())).toBe(false);
  });

  it("permisos", () => {
    expect(stepAccess(true, st({ ownerId: "u9" }), "u2")).toBe("all");
    expect(stepAccess(false, st({ ownerId: "u2" }), "u2")).toBe("progress");
    expect(stepAccess(false, st({ ownerId: "u3" }), "u2")).toBe("none");
    expect(stepAccess(false, st(), "")).toBe("none");
  });

  it("los cancelados no cuentan para el avance ni para cerrar", () => {
    const list = [st({ id: "a", done: true }), st({ id: "b", progress: "cancelled" })];
    expect(progressOf(c(), list)).toMatchObject({ pct: 100, done: 1, total: 1 });
    expect(readyToClose(c(), list)).toBe(true);
    expect(readyToClose(c(), [st({ progress: "cancelled" })])).toBe(false);
  });

  it("compromisos con pasos a cargo de alguien", () => {
    const ids = commitmentsWithStepOwners([st({ commitmentId: "a", ownerId: "u2" }), st({ commitmentId: "b", ownerId: "u3" }), st({ commitmentId: "c" })], new Set(["u2"]));
    expect([...ids]).toEqual(["a"]);
  });
});
