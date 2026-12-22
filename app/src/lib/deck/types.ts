/**
 * Motor de presentaciones mêtis · modelo de lámina.
 * Cada lámina es una PLANTILLA cerrada con sus textos; el diseño lo pone el motor (components/deck).
 * Las cifras nunca se escriben a mano: las builders las toman de la plataforma con reglas fijas.
 */
export type Lang = "es" | "en";
export type Photo = "cordillera-alba" | "cumbre-nevada" | "cumbre-noche" | "cumbres-rosa" | "monterrey-huasteca" | "monterrey-sierra";

interface Base { /** Nombre corto para la pastilla de navegación. */ label: string; /** Texto de fuente al pie. */ source?: string }

export type DeckSlide =
  | (Base & { t: "cover"; kicker: string; title: string; subtitle?: string; meta?: string; photo: Photo })
  | (Base & { t: "statement"; kicker: string; title: string; body?: string; tone?: "white" | "violet" })
  | (Base & { t: "columns"; kicker: string; title: string; items: { title: string; lead?: string; text?: string; bullets?: string[] }[] })
  | (Base & { t: "route"; kicker: string; title: string; steps: { name: string; text: string }[]; active: number[] })
  | (Base & { t: "index"; kicker: string; title: string; score: number; scoreLabel: string; level: string; reading?: string; dims: { name: string; pct: number; weak: boolean }[] })
  | (Base & { t: "grid"; kicker: string; title: string; items: { title: string; text: string }[] })
  | (Base & { t: "blocks"; kicker: string; title: string; blocks: { label: string; text: string }[] })
  | (Base & { t: "platform"; lang: Lang; kicker: string; title: string; body?: string; screens: { id: string; name: string; text: string }[]; also?: string })
  | (Base & { t: "gantt"; kicker: string; title: string; gantt: GanttData })
  | (Base & { t: "closing"; kicker: string; title: string; body?: string; signature: string; photo: Photo });

/** Gantt ya calculado (posiciones en % del ancho) para la lámina de proyecto. */
export interface GanttData {
  months: { label: string; left: number; width: number }[];
  /** Posición de hoy (%); nula si hoy queda fuera de la ventana. */
  today: number | null;
  bars: { id: string; title: string; sub?: string; left: number; width: number; pct: number; late: boolean; done: boolean; milestone: boolean }[];
}

export interface Deck {
  id: string;
  kind: "corporate" | "prospect" | "engagement" | "project";
  name: string;
  lang: Lang;
  /** Fecha de generación (ISO). Las láminas con datos llevan además la fecha de su propio corte. */
  cutoff: string;
  slides: DeckSlide[];
}
