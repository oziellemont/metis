/**
 * Textos oficiales del sitio que usan las presentaciones y que viven dentro de componentes de página
 * (Inicio.tsx). Una prueba (deck.test.ts) verifica que sigan idénticos a los del sitio.
 * Los demás (áreas, enfoque, retos, Growth, módulos) se leen directo de components/site/sitio/contenido.ts.
 */
import type { Lang } from "./types";

export const COPY: Record<Lang, {
  hero: string; heroText: string; problema: string; p1: string; p2: string; p3: string;
  reto: string; retoP1: string; retoP2: string; plataforma: string; plataformaText: string;
  indice: string; indiceText: string; cierre: string; cierreText: string; firma: string; web: string;
}> = {
  es: {
    hero: "Estrategia que se convierte en **crecimiento.**",
    heroText: "Diseñamos contigo la estrategia, la llevamos al trabajo de cada persona y sostenemos el ritmo que la convierte en resultados, mes a mes.",
    problema: "Una empresa que crece sin una estrategia compartida **termina empujando hacia lados distintos.**",
    p1: "La dirección tiene clara la visión, pero no llega con la misma fuerza a cada área.",
    p2: "Los indicadores se multiplican y cada equipo mide el éxito a su manera.",
    p3: "Las reuniones discuten el dato, no la decisión, y el plan anual se queda en el cajón.",
    reto: "La estrategia existe. **El problema es que no baja.**",
    retoP1: "Cuando una empresa crece, la visión del consejo y lo que hace cada colaborador el lunes por la mañana se separan.",
    retoP2: "mêtis existe para cerrar esa distancia: elegir con claridad, traducirla en compromisos concretos y medir si de verdad está pasando.",
    plataforma: "La estrategia, viva en el día a día",
    plataformaText: "Objetivos, indicadores, scorecards por persona y sesiones de seguimiento en un solo lugar, con un dato y un dueño para cada cifra.",
    indice: "¿Qué tan alineada está tu empresa **con su estrategia?**",
    indiceText: "Responde en seis minutos y recibe en PDF dónde está la brecha entre tu estrategia y tu operación, y qué hacer primero. Es gratis.",
    cierre: "Hablemos de hacia dónde **quieres llevar tu empresa.**",
    cierreText: "Te escuchamos, entendemos tu contexto y te enviamos una propuesta a la medida.",
    firma: "Strategy by design. Alignment by people. Growth by execution.",
    web: "metisalign.mx",
  },
  en: {
    hero: "Turning strategy into **growth.**",
    heroText: "We work with you to define your strategy, embed it across your organization, and establish the management cadence that turns it into measurable results.",
    problema: "When a company grows without a shared strategy, **its teams end up pulling in different directions.**",
    p1: "Leadership has a clear vision, but it loses strength on its way to every department.",
    p2: "Metrics multiply, and every team defines success on its own terms.",
    p3: "Meetings debate the numbers instead of making decisions, and the annual plan ends up on a shelf.",
    reto: "The strategy is there. **The challenge is execution.**",
    retoP1: "As a company grows, the gap widens between the board’s vision and what each team member does on Monday morning.",
    retoP2: "mêtis exists to close that gap: make clear choices, translate them into concrete commitments, and measure whether they are actually happening.",
    plataforma: "Bringing strategy to life every day",
    plataformaText: "Objectives, KPIs, individual scorecards, and performance reviews in one platform, with a single source of truth and one owner for every metric.",
    indice: "How aligned is your organization **with its strategy?**",
    indiceText: "In six minutes, get a PDF that shows where your strategy and your operations diverge, and what to address first. It’s free.",
    cierre: "Let’s talk about where **you want to take your business.**",
    cierreText: "We listen, understand your context, and send you a tailored proposal.",
    firma: "Strategy by design. Alignment by people. Growth by execution.",
    web: "metisalign.mx",
  },
};

/** Las cinco etapas del método llevan su nombre oficial en inglés en los dos idiomas. */
export const STAGES = ["Discover", "Design", "Align", "Execute", "Evolve"] as const;
