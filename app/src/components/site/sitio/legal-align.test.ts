import { describe, expect, it } from "vitest";
import { PRIVACIDAD_ALIGN, TERMINOS_ALIGN } from "./legal-align";

const texto = (d: typeof PRIVACIDAD_ALIGN) => d.sections.flatMap((s) => [s.title, ...s.body, ...(s.items ?? [])]).join(" ");

describe("legales de mêtis Align", () => {
  it("el aviso trae la declaración de Uso Limitado que pide Google", () => {
    const t = texto(PRIVACIDAD_ALIGN);
    expect(t).toContain("Google API Services User Data Policy, including the Limited Use requirements");
    expect(t).toContain("Uso Limitado");
  });

  it("explica el acceso solo a archivos elegidos, sin IA ni publicidad, y cómo desconectar", () => {
    const t = texto(PRIVACIDAD_ALIGN);
    expect(t).toMatch(/únicamente a los archivos que tú eliges/);
    expect(t).toMatch(/No se usan para entrenar modelos de inteligencia artificial/);
    expect(t).toMatch(/no se usan para publicidad/);
    expect(t).toMatch(/myaccount\.google\.com\/permissions/);
  });

  it("no habla de MÊTIS CEO", () => {
    expect(texto(PRIVACIDAD_ALIGN) + texto(TERMINOS_ALIGN)).not.toMatch(/CEO|simulador|ranking/);
  });

  it("ids de sección únicos", () => {
    for (const d of [PRIVACIDAD_ALIGN, TERMINOS_ALIGN]) {
      const ids = d.sections.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});
