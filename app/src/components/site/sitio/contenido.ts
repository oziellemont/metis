/**
 * Textos del sitio público de mêtis align (metisalign.mx), en español e inglés.
 * La consultoría (Strategy, Strategic Alignment & Growth) se presenta primero; la plataforma es su herramienta.
 * Regla: la consultoría no muestra precios (se solicita una propuesta); la plataforma sí, desde PRICE_TIERS.
 */
import { RUTAS, propuestaHref, demoHref, type Idioma } from "./idioma";

export interface Area { id: string; nombre: string; titulo: string; resumen: string; servicios: string[] }
export interface Modulo { id: string; nombre: string; texto: string; puntos: string[] }
export type InteresId = "propuesta" | "demo" | "indice" | "otro";

interface Contenido {
  nav: { href: string; label: string }[];
  areas: Area[];
  enfoque: [string, string][];
  retos: [string, string][];
  modulos: Modulo[];
  intereses: { id: InteresId; label: string }[];
}

const navDe = (i: Idioma, labels: [string, string, string, string]) => [
  { href: RUTAS.soluciones[i], label: labels[0] },
  { href: RUTAS.plataforma[i], label: labels[1] },
  { href: RUTAS.indice[i], label: labels[2] },
  { href: RUTAS.contacto[i], label: labels[3] },
];

const ES: Contenido = {
  nav: navDe("es", ["Soluciones", "Plataforma", "Índice de Alineación", "Contacto"]),
  areas: [
    {
      id: "strategy",
      nombre: "Strategy",
      titulo: "Una estrategia clara, elegida y escrita.",
      resumen: "Definimos con la dirección hacia dónde va la empresa, qué va a dejar de hacer y cómo se va a medir el avance.",
      servicios: [
        "Diagnóstico estratégico y de alineación",
        "Gran meta de largo plazo (MEGA) y propósito",
        "Arquitectura estratégica: líneas de acción, objetivos e iniciativas",
        "Planeación anual conectada al presupuesto",
        "Sesiones de trabajo con consejo y dirección",
      ],
    },
    {
      id: "alignment",
      nombre: "Strategic Alignment",
      titulo: "La estrategia, en el trabajo de cada persona.",
      resumen: "Bajamos la estrategia a cada área y cada puesto, con indicadores que tienen un solo dueño y una sola fuente.",
      servicios: [
        "Despliegue de objetivos por área y por persona",
        "Diseño de indicadores con dueño y fuente única",
        "Scorecards con metas mínima, satisfactoria y sobresaliente",
        "Compensación variable ligada a la estrategia",
        "Gobierno de indicadores y del cierre mensual",
      ],
    },
    {
      id: "growth",
      nombre: "Growth",
      titulo: "Crecimiento que se sostiene mes a mes.",
      resumen: "Instalamos el ritmo de gestión que convierte el plan en resultados y lo ajusta cuando el mercado cambia.",
      servicios: [
        "Growth Sprints de 90 días",
        "Estratega fraccional en tu mesa de dirección",
        "Ritmo de gestión: sesiones semanales y mensuales",
        "Revisión trimestral de la estrategia",
        "Talleres para que tu equipo domine el método",
      ],
    },
  ],
  enfoque: [
    ["Entender", "El negocio, el mercado, los números y lo que hoy frena a la organización."],
    ["Decidir", "Hacia dónde ir, qué priorizar y qué dejar de hacer."],
    ["Alinear", "Objetivos, indicadores y responsables para cada área y persona."],
    ["Ejecutar", "Un ritmo de gestión que convierte el plan en compromisos cumplidos."],
    ["Crecer", "Revisión periódica para ajustar y acelerar lo que funciona."],
  ],
  retos: [
    ["Metas desconectadas", "Cada área define sus objetivos por su lado y nadie puede explicar cómo su trabajo mueve el resultado de la compañía."],
    ["Un dato, cinco versiones", "El mismo indicador se reporta distinto en cada región o unidad de negocio, y no hay un dueño claro del dato."],
    ["Desempeño por percepción", "Cierres tardíos, archivos por correo y bonos que se deciden sin conexión con la estrategia."],
  ],
  modulos: [
    { id: "estrategia", nombre: "Estrategia y despliegue", texto: "La gran meta, sus líneas de acción, objetivos, indicadores y proyectos, conectados en un mapa vivo.", puntos: ["Mapa de la estrategia de punta a punta", "Indicadores y proyectos por área", "Sabes qué se afecta si algo cambia"] },
    { id: "scorecards", nombre: "Scorecards por persona", texto: "Cada colaborador ve a qué contribuye su trabajo y cómo va contra su meta.", puntos: ["Metas mínima, satisfactoria y sobresaliente", "Aprobación del jefe directo", "Cumplimiento ponderado por persona"] },
    { id: "datos", nombre: "Un dato, un dueño", texto: "Quien es responsable del resultado lo captura una vez y todos los que dependen de él se actualizan.", puntos: ["Sin capturas duplicadas", "Carga mensual con recordatorios", "Historial de cada cifra"] },
    { id: "ritmo", nombre: "Ritmo de gestión", texto: "Sesiones semanales y mensuales con la información lista antes de entrar a la reunión.", puntos: ["Presentación automática de la sesión", "Comentarios previos del equipo", "Compromisos con responsable y fecha"] },
    { id: "proyectos", nombre: "Proyectos e iniciativas", texto: "Las iniciativas estratégicas con avance, responsables y relación con los indicadores que mueven.", puntos: ["Avance visible por área", "Ligados a líneas de acción", "Alertas de rezago"] },
    { id: "compensacion", nombre: "Compensación conectada", texto: "La base objetiva para el bono variable, calculada con los mismos datos de la estrategia.", puntos: ["Cumplimiento por persona", "Criterios aprobados por la dirección", "Reportes para cierre de periodo"] },
    { id: "academia", nombre: "Academia mêtis", texto: "Lecciones cortas dentro de la plataforma para que cada persona entienda el método.", puntos: ["Para dirección y colaboradores", "A su propio ritmo", "Ligada a su trabajo real"] },
  ],
  intereses: [
    { id: "propuesta", label: "Propuesta de consultoría" },
    { id: "demo", label: "Demo de la plataforma" },
    { id: "indice", label: "Resultados de mi Índice de Alineación" },
    { id: "otro", label: "Otro tema" },
  ],
};

const EN: Contenido = {
  nav: navDe("en", ["Solutions", "Platform", "Alignment Index", "Contact"]),
  areas: [
    {
      id: "strategy",
      nombre: "Strategy",
      titulo: "A clear strategy, chosen and written down.",
      resumen: "Together with leadership we define where the company is going, what it will stop doing and how progress will be measured.",
      servicios: [
        "Strategy and alignment assessment",
        "Long-term big goal and purpose",
        "Strategic architecture: lines of action, objectives and initiatives",
        "Annual planning connected to the budget",
        "Working sessions with the board and leadership team",
      ],
    },
    {
      id: "alignment",
      nombre: "Strategic Alignment",
      titulo: "Strategy, in every person’s work.",
      resumen: "We cascade the strategy to every area and every role, with metrics that have a single accountable person and a single source.",
      servicios: [
        "Objectives cascaded by area and by person",
        "Metric design with one accountable person and one source",
        "Scorecards with minimum, target and outstanding goals",
        "Variable pay linked to the strategy",
        "Governance of metrics and the monthly close",
      ],
    },
    {
      id: "growth",
      nombre: "Growth",
      titulo: "Growth that holds month after month.",
      resumen: "We install the management rhythm that turns the plan into results and adjusts it when the market changes.",
      servicios: [
        "90-day Growth Sprints",
        "A fractional strategist at your leadership table",
        "Management rhythm: weekly and monthly sessions",
        "Quarterly strategy review",
        "Workshops so your team masters the method",
      ],
    },
  ],
  enfoque: [
    ["Understand", "The business, the market, the numbers and what is holding the organization back today."],
    ["Decide", "Where to go, what to prioritize and what to stop doing."],
    ["Align", "Objectives, metrics and accountable people for every area and every person."],
    ["Execute", "A management rhythm that turns the plan into commitments delivered."],
    ["Grow", "Regular reviews to adjust and accelerate what works."],
  ],
  retos: [
    ["Disconnected goals", "Each area sets its objectives on its own, and no one can explain how their work moves the company’s results."],
    ["One number, five versions", "The same metric is reported differently in each region or business unit, and no one is clearly accountable for the data."],
    ["Performance by perception", "Late closes, spreadsheets by email and bonuses decided with no link to the strategy."],
  ],
  modulos: [
    { id: "estrategia", nombre: "Strategy and cascade", texto: "The big goal, its lines of action, objectives, metrics and projects, connected in a living map.", puntos: ["End-to-end strategy map", "Metrics and projects by area", "See what is affected when something changes"] },
    { id: "scorecards", nombre: "Individual scorecards", texto: "Every employee sees what their work contributes to and how they are tracking against their goal.", puntos: ["Minimum, target and outstanding goals", "Approval by the direct manager", "Weighted achievement per person"] },
    { id: "datos", nombre: "One number, one source", texto: "The person accountable for a result enters it once, and everything that depends on it updates.", puntos: ["No duplicate data entry", "Monthly upload with reminders", "History of every figure"] },
    { id: "ritmo", nombre: "Management rhythm", texto: "Weekly and monthly sessions with the information ready before the meeting starts.", puntos: ["Session deck built automatically", "Team comments in advance", "Commitments with a name and a date"] },
    { id: "proyectos", nombre: "Projects and initiatives", texto: "Strategic initiatives with progress, accountable people and their link to the metrics they move.", puntos: ["Progress visible by area", "Linked to lines of action", "Alerts when something falls behind"] },
    { id: "compensacion", nombre: "Connected compensation", texto: "An objective basis for variable pay, calculated with the same data as the strategy.", puntos: ["Achievement per person", "Criteria approved by leadership", "Reports for period close"] },
    { id: "academia", nombre: "mêtis Academy", texto: "Short lessons inside the platform so every person understands the method.", puntos: ["For leaders and employees", "At their own pace", "Tied to their real work"] },
  ],
  intereses: [
    { id: "propuesta", label: "Consulting proposal" },
    { id: "demo", label: "Platform demo" },
    { id: "indice", label: "My Alignment Index results" },
    { id: "otro", label: "Something else" },
  ],
};

export const CONTENIDO: Record<Idioma, Contenido> = { es: ES, en: EN };

// Atajos en español (los usan el formulario, la validación y las pruebas).
export const NAV = ES.nav;
export const AREAS = ES.areas;
export const ENFOQUE = ES.enfoque;
export const RETOS = ES.retos;
export const MODULOS = ES.modulos;
export const INTERESES = ES.intereses;
export const PROPUESTA_HREF = propuestaHref("es");
export const DEMO_HREF = demoHref("es");
