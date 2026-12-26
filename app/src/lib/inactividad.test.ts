import { describe, expect, it } from "vitest";
import { AVISO_MS, INACTIVIDAD_MS, estadoDe, loginPorInactividad, reloj, segundosRestantes } from "./inactividad";

const T = 1_800_000_000_000;
describe("cierre por inactividad", () => {
  it("avisa 2 minutos antes y vence a los 30", () => {
    expect(INACTIVIDAD_MS).toBe(30 * 60_000);
    expect(estadoDe(T, T)).toBe("activa");
    expect(estadoDe(T, T + INACTIVIDAD_MS - AVISO_MS - 1)).toBe("activa");
    expect(estadoDe(T, T + INACTIVIDAD_MS - AVISO_MS)).toBe("aviso");
    expect(estadoDe(T, T + INACTIVIDAD_MS - 1)).toBe("aviso");
    expect(estadoDe(T, T + INACTIVIDAD_MS)).toBe("vencida");
    expect(estadoDe(T, T + 10 * INACTIVIDAD_MS)).toBe("vencida");
  });
  it("sin registro, o con uno ilegible o del futuro, no saca a nadie", () => {
    for (const u of [null, NaN, T + 5000]) expect(estadoDe(u, T)).toBe("activa");
  });
  it("cuenta regresiva y regreso a la misma pantalla", () => {
    expect(segundosRestantes(T, T + INACTIVIDAD_MS - AVISO_MS)).toBe(120);
    expect(segundosRestantes(T, T + 2 * INACTIVIDAD_MS)).toBe(0);
    expect(reloj(120)).toBe("2:00");
    expect(reloj(9)).toBe("0:09");
    expect(new URL("https://x.mx" + loginPorInactividad("/sesiones/1?a=b&c=d")).searchParams.get("next")).toBe("/sesiones/1?a=b&c=d");
  });
});
