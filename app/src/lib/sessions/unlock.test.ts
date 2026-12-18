import { describe, expect, it } from "vitest";
import type { Session } from "../domain/types";
import { currentWtw, needsAttention, opensOn, sessionLock } from "./unlock";

let n = 0;
const ses = (p: Partial<Session>): Session => ({ id: `s-${++n}`, kind: "wtw", leaderId: "L", scheduledAt: new Date(2026, 11, 21, 9).toISOString(), status: "scheduled", focus: [], ...p });
const now = new Date(2026, 11, 18, 10); // viernes 18 dic 2026

describe("desbloqueo de sesiones", () => {
  it("solo la siguiente WTW se puede abrir", () => {
    const a = ses({ scheduledAt: new Date(2026, 11, 21, 9).toISOString() });
    const b = ses({ scheduledAt: new Date(2026, 11, 28, 9).toISOString() });
    const all = [a, b];
    expect(currentWtw(all, "L", now)?.id).toBe(a.id);
    expect(sessionLock(a, all, now).locked).toBe(false);
    expect(sessionLock(b, all, now).locked).toBe(true);
    // al cerrar la primera, se abre la segunda
    const closed = [{ ...a, status: "closed" as const }, b];
    expect(sessionLock(b, closed, now).locked).toBe(false);
  });

  it("una WTW por aprobar sigue siendo la que toca y bloquea la siguiente aunque esta ya se haya abierto", () => {
    const a = ses({ scheduledAt: new Date(2027, 0, 4, 9).toISOString(), status: "review" });
    const b = ses({ scheduledAt: new Date(2027, 0, 11, 9).toISOString(), status: "live" });
    const all = [a, b];
    expect(sessionLock(a, all, now).locked).toBe(false);
    expect(sessionLock(b, all, now).locked).toBe(true);
    expect(needsAttention(a, all, now)).toBe(true);
    expect(needsAttention(b, all, now)).toBe(false);
  });

  it("WTM y Strategic Review se abren 2 semanas antes", () => {
    const wtm = ses({ kind: "wtm", scheduledAt: new Date(2027, 0, 1, 9).toISOString() });
    expect(opensOn(wtm)?.getDate()).toBe(18);
    expect(sessionLock(wtm, [wtm], now).locked).toBe(false);
    const qsr = ses({ kind: "qsr", scheduledAt: new Date(2027, 0, 4, 9).toISOString(), status: "live" });
    const lock = sessionLock(qsr, [qsr], now);
    expect(lock.locked).toBe(true);
    expect(lock.reason).toBe("Se abre el lun 21 dic");
    expect(needsAttention(qsr, [qsr], now)).toBe(false);
  });

  it("Strategy Review se abre un mes antes", () => {
    const asp = ses({ kind: "asp", scheduledAt: new Date(2027, 0, 15, 9).toISOString() });
    expect(sessionLock(asp, [asp], now).locked).toBe(false);
    const later = ses({ kind: "asp", scheduledAt: new Date(2027, 0, 25, 9).toISOString() });
    expect(sessionLock(later, [later], now).reason).toBe("Se abre el vie 25 dic");
  });

  it("lo vencido, lo cerrado y las 1 a 1 nunca se bloquean", () => {
    const past = ses({ kind: "wtm", scheduledAt: new Date(2026, 11, 10, 9).toISOString() });
    const future = ses({ scheduledAt: new Date(2026, 11, 21, 9).toISOString() });
    expect(sessionLock(past, [past], now).locked).toBe(false);
    expect(needsAttention(past, [past], now)).toBe(true);
    const oldWtw = ses({ scheduledAt: new Date(2026, 11, 14, 9).toISOString() });
    expect(sessionLock(oldWtw, [oldWtw, future], now).locked).toBe(false);
    expect(sessionLock(ses({ kind: "rv", scheduledAt: new Date(2027, 5, 1).toISOString() }), [], now).locked).toBe(false);
    expect(sessionLock(ses({ kind: "qsr", status: "closed", scheduledAt: new Date(2027, 5, 1).toISOString() }), [], now).locked).toBe(false);
  });
});
