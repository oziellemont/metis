import type { Lang } from "./types";

/** «Texto con **negritas**» → segmentos. Sólo se admite negrita; todo lo demás es texto plano. */
export function parseMarkup(s: string): { text: string; bold: boolean }[] {
  return s.split("**").map((text, i) => ({ text, bold: i % 2 === 1 })).filter((x) => x.text !== "");
}
export const stripMarkup = (s: string) => s.replace(/\*\*/g, "");

/** Recorta un texto escrito por una persona para que quepa en la lámina. Corta en espacio y agrega «…». */
export function fit(s: string | null | undefined, max: number): string {
  const t = (s ?? "").replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sp = cut.lastIndexOf(" ");
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.]+$/, "") + "…";
}

/** El texto del usuario nunca debe poder introducir negritas del motor. */
export const plain = (s: string) => s.replace(/\*\*/g, "");

const TZ = "America/Monterrey";
export function monthYear(d: Date, lang: Lang): string {
  const s = new Intl.DateTimeFormat(lang === "en" ? "en-US" : "es-MX", { month: "long", year: "numeric", timeZone: TZ }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function longDate(d: Date, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === "en" ? "en-US" : "es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: TZ }).format(d).replace(/\./g, "");
}
