import { describe, expect, it } from "vitest";
import type { Result, ScorecardItem } from "./types";
import { dataState, daysUntil, isDueMonth, loadDeadline, plural, toLoad } from "./dataState";

const r = (esId: string, month: number, value: number | null = 1): Result => ({ id: `${esId}-${month}`, elementScopeId: esId, year: 2026, month, value });
const item = (esId: string, period: ScorecardItem["period"]): ScorecardItem => ({ id: `i-${esId}`, scorecardId: "sc", elementScopeId: esId, responsibility: "owner", weight: 100, targets: { min: 0, sat: 1, out: 2 }, period });

describe("estado del dato", () => {
  it("distingue cargado, pendiente, desactualizado, no aplica y sin resultado", () => {
    const res = [r("a", 7), r("a", 9), r("b", 6)];
    expect(dataState(res, "a", 2026, 9, "monthly")).toBe("loaded");
    expect(dataState(res, "a", 2026, 10, "monthly")).toBe("pending");
    expect(dataState(res, "b", 2026, 9, "monthly")).toBe("stale");
    expect(dataState(res, "a", 2026, 8, "monthly", 9)).toBe("empty");
    expect(dataState(res, "q", 2026, 8, "quarterly")).toBe("na");
    expect(dataState(res, "q", 2026, 9, "quarterly")).toBe("pending");
  });

  it("un valor nulo no cuenta como cargado (nunca es cero)", () => {
    expect(dataState([r("a", 9, null)], "a", 2026, 9, "monthly")).toBe("pending");
  });

  it("solo pide cargar lo que de verdad toca este mes", () => {
    const items = [item("m", "monthly"), item("q", "quarterly"), item("x", "annual")];
    expect(toLoad([], items, ["m", "q", "x"], 2026, 8)).toEqual(["m"]);
    expect(toLoad([r("m", 8)], items, ["m", "q", "x"], 2026, 8)).toEqual([]);
    expect(isDueMonth("bimonthly", 4)).toBe(true);
    expect(isDueMonth("bimonthly", 5)).toBe(false);
  });

  it("calcula el cierre de carga con los recordatorios", () => {
    const d = loadDeadline({ enabled: true, days: [25, 1, 3], hour: 9, timezone: "America/Monterrey", escalateToManager: false, channels: { email: true, whatsapp: false } }, 2026, 9);
    expect([d.getMonth(), d.getDate()]).toEqual([9, 3]);
    expect(daysUntil(d, new Date(2026, 9, 1, 15))).toBe(2);
    expect(daysUntil(d, new Date(2026, 9, 5))).toBe(-2);
  });

  it("singular y plural", () => {
    expect(plural(1, "elemento")).toBe("1 elemento");
    expect(plural(3, "elemento")).toBe("3 elementos");
    expect(plural(0, "persona")).toBe("0 personas");
  });
});
