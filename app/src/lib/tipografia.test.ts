import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Regla de diseño: ningún título ni párrafo deja una palabra sola en la última línea.
const css = readFileSync(join(__dirname, "../app/globals.css"), "utf8");

describe("tipografía sin huérfanos", () => {
  it("todos los títulos reparten sus líneas (text-wrap: balance)", () => {
    expect(css).toMatch(/h1, h2, h3, h4, h5, h6[^{]*\{ text-wrap: balance; \}/);
  });
  it("los textos corridos evitan la palabra suelta al final (text-wrap: pretty)", () => {
    expect(css).toMatch(/p, li[^{]*\{ text-wrap: pretty; \}/);
  });
});
