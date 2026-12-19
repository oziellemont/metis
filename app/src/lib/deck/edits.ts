/**
 * Ediciones de una presentación (D3). Se guardan aparte de la fotografía (migración 0036, cw_decks.edits):
 * textos de cada lámina (etiqueta, título, subtítulo y párrafo), orden y láminas ocultas.
 * Las cifras, listas, barras y el pie «Datos al…» no se editan: siguen saliendo de la fotografía.
 * Plantillas cerradas, sin lienzo libre. Función pura: misma presentación + mismas ediciones → mismas láminas.
 */
import type { Deck, DeckSlide } from "./types";

export type TextField = "kicker" | "title" | "subtitle" | "body";
export interface DeckEdits {
  order?: string[];
  hidden?: string[];
  text?: Record<string, Partial<Record<TextField, string>>>;
}
export const FIELD_LABEL: Record<TextField, string> = { kicker: "Etiqueta", title: "Título", subtitle: "Subtítulo", body: "Párrafo" };
export const FIELD_MAX: Record<TextField, number> = { kicker: 120, title: 300, subtitle: 600, body: 600 };

/** Qué textos admite cada plantilla. */
export function fieldsOf(s: DeckSlide): TextField[] {
  if (s.t === "cover") return ["kicker", "title", "subtitle"];
  if (s.t === "statement" || s.t === "platform" || s.t === "closing") return ["kicker", "title", "body"];
  return ["kicker", "title"];
}
/** La portada y el cierre no se ocultan. */
export const canHide = (s: DeckSlide) => s.t !== "cover" && s.t !== "closing";

/** Clave estable de cada lámina: su etiqueta y, si se repite, «#2», «#3»… */
export function slideKeys(slides: DeckSlide[]): string[] {
  const seen: Record<string, number> = {};
  return slides.map((s) => {
    const k = (seen[s.label] = (seen[s.label] ?? 0) + 1);
    return k === 1 ? s.label : `${s.label}#${k}`;
  });
}

/** Láminas con su clave, en el orden editado y con los textos editados. `withHidden` las incluye (para el editor). */
export function editedSlides(deck: Deck, e: DeckEdits | null | undefined, withHidden = false): { key: string; s: DeckSlide; hidden: boolean }[] {
  const keys = slideKeys(deck.slides);
  const base = deck.slides.map((s, i) => ({ key: keys[i], s, i }));
  const pos = new Map((e?.order ?? []).map((k, i) => [k, i]));
  const sorted = [...base].sort((a, b) => {
    // La portada siempre va primero y el cierre al final.
    const pin = (x: typeof a) => (x.s.t === "cover" ? -1 : x.s.t === "closing" ? 1 : 0);
    if (pin(a) !== pin(b)) return pin(a) - pin(b);
    const pa = pos.get(a.key), pb = pos.get(b.key);
    if (pa != null && pb != null) return pa - pb;
    if (pa != null) return -1;
    if (pb != null) return 1;
    return a.i - b.i;
  });
  const hide = new Set(e?.hidden ?? []);
  const out = sorted.map(({ key, s }) => {
    const t = e?.text?.[key];
    let x = s;
    if (t) {
      const patch: Record<string, string> = {};
      for (const f of fieldsOf(s)) {
        const v = t[f];
        if (typeof v !== "string") continue;
        const clean = v.replace(/\r/g, "").trim().slice(0, FIELD_MAX[f]);
        if (f === "title" && !clean) continue;
        patch[f] = clean;
      }
      x = { ...s, ...patch } as DeckSlide;
      // Un subtítulo o párrafo vacío se quita.
      for (const f of ["subtitle", "body"] as const) if (patch[f] === "") delete (x as unknown as Record<string, unknown>)[f];
    }
    return { key, s: x, hidden: hide.has(key) && canHide(s) };
  });
  return withHidden ? out : out.filter((x) => !x.hidden);
}

/** La presentación tal como se presenta y se imprime. */
export function applyEdits(deck: Deck, e: DeckEdits | null | undefined): Deck {
  return { ...deck, slides: editedSlides(deck, e).map((x) => x.s) };
}

/** Deja las ediciones mínimas: sin textos iguales al original, sin claves que ya no existen. */
export function cleanEdits(deck: Deck, e: DeckEdits): DeckEdits {
  const keys = slideKeys(deck.slides);
  const byKey = new Map(keys.map((k, i) => [k, deck.slides[i]]));
  const text: DeckEdits["text"] = {};
  for (const [k, t] of Object.entries(e.text ?? {})) {
    const s = byKey.get(k);
    if (!s) continue;
    const keep: Partial<Record<TextField, string>> = {};
    for (const f of fieldsOf(s)) {
      const v = t[f];
      if (typeof v !== "string") continue;
      const orig = (s as unknown as Record<string, string | undefined>)[f] ?? "";
      const clean = v.replace(/\r/g, "").trim().slice(0, FIELD_MAX[f]);
      if (clean !== orig && !(f === "title" && !clean)) keep[f] = clean;
    }
    if (Object.keys(keep).length) text[k] = keep;
  }
  const out: DeckEdits = {};
  const order = (e.order ?? []).filter((k) => byKey.has(k));
  if (order.length && order.some((k, i) => k !== keys.filter((x) => order.includes(x))[i])) out.order = order;
  const hidden = (e.hidden ?? []).filter((k) => byKey.has(k) && canHide(byKey.get(k)!));
  if (hidden.length) out.hidden = hidden;
  if (Object.keys(text).length) out.text = text;
  return out;
}

export const editCount = (e: DeckEdits | null | undefined) =>
  Object.values(e?.text ?? {}).reduce((a, t) => a + Object.keys(t).length, 0) + (e?.hidden?.length ?? 0) + (e?.order?.length ? 1 : 0);
