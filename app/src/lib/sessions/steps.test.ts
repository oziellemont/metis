import { describe, expect, it } from "vitest";
import type { Commitment, CommitmentStep } from "../domain/types";
import {
  STEP_TITLE_MAX, cleanStepTitle, groupSteps, nextOrder, overallProgress, progressOf, progressTone, readyToClose, stepsOf, toggleStep,
} from "./steps";

const c = (id: string, status: Commitment["status"] = "open"): Commitment => ({
  id, kind: "commitment", ownerId: "u1", title: id, status, approved: true, createdAt: "2025-01-01T00:00:00Z",
});
const st = (id: string, cid: string, done: boolean, sortOrder = 0): CommitmentStep => ({
  id, commitmentId: cid, title: id, done, doneAt: done ? "2025-01-02T00:00:00Z" : null, sortOrder, createdAt: "2025-01-01T00:00:00Z",
});

describe("subcompromisos", () => {
  it("ordena pasos por posición", () => {
    const all = [st("b", "c1", false, 2), st("a", "c1", false, 1), st("x", "c2", false, 0)];
    expect(stepsOf(all, "c1").map((x) => x.id)).toEqual(["a", "b"]);
    expect(groupSteps(all).get("c1")?.map((x) => x.id)).toEqual(["a", "b"]);
  });

  it("sin pasos: 0 abierto, 100 cumplido", () => {
    expect(progressOf(c("c1"), []).pct).toBe(0);
    expect(progressOf(c("c1", "done"), []).pct).toBe(100);
    expect(progressOf(c("c1"), []).fromSteps).toBe(false);
  });

  it("con pasos: proporción de hechos", () => {
    const p = progressOf(c("c1"), [st("a", "c1", true), st("b", "c1", false), st("c", "c1", false), st("d", "c1", true)]);
    expect(p).toEqual({ pct: 50, done: 2, total: 4, fromSteps: true });
    expect(progressOf(c("c1"), [st("a", "c1", true), st("b", "c1", false), st("c", "c1", false)]).pct).toBe(33);
  });

  it("cumplido cuenta 100 aunque falten pasos", () => {
    expect(progressOf(c("c1", "done"), [st("a", "c1", false)]).pct).toBe(100);
  });

  it("avance global: promedio simple sin cancelados", () => {
    const list = [c("c1"), c("c2", "done"), c("c3", "cancelled")];
    const by = groupSteps([st("a", "c1", true), st("b", "c1", false)]);
    expect(overallProgress(list, by)).toEqual({ pct: 75, count: 2 });
    expect(overallProgress([], by)).toEqual({ pct: 0, count: 0 });
  });

  it("sugiere cerrar solo si todo está hecho y sigue abierto", () => {
    expect(readyToClose(c("c1"), [st("a", "c1", true)])).toBe(true);
    expect(readyToClose(c("c1"), [st("a", "c1", true), st("b", "c1", false)])).toBe(false);
    expect(readyToClose(c("c1"), [])).toBe(false);
    expect(readyToClose(c("c1", "done"), [st("a", "c1", true)])).toBe(false);
  });

  it("utilidades", () => {
    expect(nextOrder([])).toBe(0);
    expect(nextOrder([st("a", "c1", false, 3), st("b", "c1", false, 1)])).toBe(4);
    expect(cleanStepTitle("  hola   mundo ")).toBe("hola mundo");
    expect(cleanStepTitle("x".repeat(300)).length).toBe(STEP_TITLE_MAX);
    const t = toggleStep(st("a", "c1", false), new Date("2025-03-01T00:00:00Z"));
    expect(t.done).toBe(true);
    expect(t.doneAt).toBe("2025-03-01T00:00:00.000Z");
    expect(toggleStep(t).doneAt).toBeNull();
    expect(progressTone({ pct: 0, done: 0, total: 0, fromSteps: false })).toBe("idle");
    expect(progressTone({ pct: 40, done: 2, total: 5, fromSteps: true })).toBe("moving");
    expect(progressTone({ pct: 100, done: 1, total: 1, fromSteps: true })).toBe("done");
  });
});
