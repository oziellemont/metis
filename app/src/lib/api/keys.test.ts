import { describe, expect, it } from "vitest";
import { cleanError, errorCode, hashKey, isKeyFormat, keyFromHeaders, keyPrefix, newApiKey } from "./keys";

describe("llaves de la API", () => {
  it("genera llaves con formato válido y distintas", () => {
    const a = newApiKey(), b = newApiKey();
    expect(isKeyFormat(a)).toBe(true);
    expect(a).not.toBe(b);
    expect(keyPrefix(a)).toBe(a.slice(0, 8));
    expect(isKeyFormat("mts_123")).toBe(false);
    expect(isKeyFormat("abc_" + "0".repeat(40))).toBe(false);
  });
  it("la huella es sha256 en hexadecimal", async () => {
    expect(await hashKey("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
  it("lee la llave de Authorization o X-Api-Key", () => {
    expect(keyFromHeaders(new Headers({ authorization: "Bearer mts_x" }))).toBe("mts_x");
    expect(keyFromHeaders(new Headers({ "x-api-key": " mts_y " }))).toBe("mts_y");
    expect(keyFromHeaders(new Headers())).toBeNull();
  });
  it("traduce los errores de la base", () => {
    expect(cleanError("CALCULADO: este indicador se calcula solo; no se captura a mano.")).toBe("este indicador se calcula solo; no se captura a mano.");
    expect(errorCode("PERIODO_CERRADO: 4 / 2026 está cerrado.")).toBe("periodo_cerrado");
    expect(errorCode("otra cosa")).toBe("error");
  });
});
