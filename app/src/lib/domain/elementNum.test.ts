import { describe, expect, it } from "vitest";
import { matchesNum, nextElementNum, numLabel, numQuery, withNum } from "./elementNum";

describe("número de elemento", () => {
  it("el siguiente número es el mayor + 1 (no rellena huecos de borrados)", () => {
    expect(nextElementNum([])).toBe(1);
    expect(nextElementNum([{ num: 1 }, { num: 4 }, {}])).toBe(5);
  });
  it("se busca con o sin #", () => {
    expect(numQuery("14")).toBe(14);
    expect(numQuery(" #14 ")).toBe(14);
    expect(numQuery("# 7")).toBe(7);
    expect(numQuery("OTIF")).toBeNull();
    expect(numQuery("14 ventas")).toBeNull();
    expect(matchesNum({ num: 14 }, "#14")).toBe(true);
    expect(matchesNum({ num: 14 }, "1")).toBe(false);
    expect(matchesNum({}, "1")).toBe(false);
  });
  it("etiquetas", () => {
    expect(numLabel({ num: 3 })).toBe("#3");
    expect(numLabel({})).toBe("");
    expect(withNum({ num: 3, name: "OTIF" })).toBe("#3 OTIF");
    expect(withNum({ name: "OTIF" })).toBe("OTIF");
  });
});
