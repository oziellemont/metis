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
  /** Las seis capacidades de Growth (nombre oficial en inglés, descripción en el idioma). */
  crecimiento: [string, string][];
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
  crecimiento: [
    ["Market Opportunities", "Identificar mercados, segmentos y necesidades donde la empresa puede ganar."],
    ["Customer Growth", "Atraer, retener y ampliar la relación con los clientes que más valor generan."],
    ["Revenue Optimization", "Mejorar precio, mezcla y canales para que cada venta aporte más."],
    ["Business Innovation", "Diseñar nuevas ofertas y modelos de negocio conectados a la estrategia."],
    ["Profitable Growth", "Crecer cuidando el margen y el flujo, no sólo el volumen."],
    ["Growth Experiments", "Probar ideas en ciclos cortos, medir y escalar sólo lo que funciona."],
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
      titulo: "A clear, deliberate, and well-defined strategy.",
      resumen: "We work with your leadership team to define where the organization is headed, what it will stop doing, and how progress will be measured.",
      servicios: [
        "Strategy and alignment assessment",
        "Long-term strategic ambition and purpose",
        "Strategic architecture: priorities, objectives, and initiatives",
        "Annual planning aligned with budgeting",
        "Board and executive leadership workshops",
      ],
    },
    {
      id: "alignment",
      nombre: "Strategic Alignment",
      titulo: "Strategy, embedded in every role.",
      resumen: "We cascade the strategy to every team and role, with KPIs that each have one owner and a single source of truth.",
      servicios: [
        "Cascading objectives across teams and individuals",
        "KPI design with one owner and a single source of truth",
        "Scorecards with threshold, target, and stretch goals",
        "Strategy-linked incentive compensation",
        "KPI governance and monthly performance reporting",
      ],
    },
    {
      id: "growth",
      nombre: "Growth",
      titulo: "Sustainable growth, month after month.",
      resumen: "We establish the management cadence that turns your plan into results and adapts it as the market shifts.",
      servicios: [
        "90-day Growth Sprints",
        "A fractional strategy advisor on your leadership team",
        "Management cadence: weekly progress reviews and monthly performance reviews",
        "Quarterly strategy reviews",
        "Workshops that help your team master the methodology",
      ],
    },
  ],
  enfoque: [
    ["Understand", "Your business, your market, your numbers, and what is holding the organization back today."],
    ["Decide", "Where to compete, what to prioritize, and what to stop doing."],
    ["Align", "Objectives, KPIs, and clear ownership for every team and every role."],
    ["Execute", "A management cadence that turns the plan into commitments delivered."],
    ["Grow", "Regular strategy reviews to adjust course and scale what works."],
  ],
  retos: [
    ["Misaligned objectives", "Each department sets its own goals, and no one can explain how their work drives company results."],
    ["One metric, five versions of the truth", "The same KPI is reported differently across regions and business units, and no one clearly owns the data."],
    ["Performance assessed by perception rather than data", "Late reporting, spreadsheets passed around by email, and bonuses decided without any link to the strategy."],
  ],
  crecimiento: [
    ["Market Opportunities", "Identify the markets, segments, and needs where your company can win."],
    ["Customer Growth", "Acquire, retain, and expand relationships with your most valuable customers."],
    ["Revenue Optimization", "Improve pricing, mix, and channels so every sale contributes more."],
    ["Business Innovation", "Design new offerings and business models connected to your strategy."],
    ["Profitable Growth", "Grow while protecting margin and cash flow, not just volume."],
    ["Growth Experiments", "Test ideas in short cycles, measure, and scale only what works."],
  ],
  modulos: [
    { id: "estrategia", nombre: "Strategy and execution", texto: "Your strategic ambition, priorities, objectives, KPIs, and projects, connected in a living strategy map.", puntos: ["End-to-end strategy map", "KPIs and projects by department", "See the impact of every change"] },
    { id: "scorecards", nombre: "Individual performance scorecards", texto: "Every team member sees how their work contributes to the bigger picture and how they are tracking against their goals.", puntos: ["Threshold, target, and stretch goals", "Line manager approval", "Weighted individual performance"] },
    { id: "datos", nombre: "One metric. One owner.", texto: "The person who owns a result enters it once, and everything that depends on it updates automatically.", puntos: ["No duplicate data entry", "Monthly data entry with reminders", "Historical data tracking"] },
    { id: "ritmo", nombre: "Management cadence", texto: "Weekly progress reviews and monthly performance reviews, with the data ready before the meeting begins.", puntos: ["Review deck generated automatically", "Team input before the meeting", "Action items with owners and due dates"] },
    { id: "proyectos", nombre: "Projects and initiatives", texto: "Strategic initiatives with progress, owners, and a clear link to the KPIs they drive.", puntos: ["Progress by department", "Linked to strategic priorities", "Behind-schedule alerts"] },
    { id: "compensacion", nombre: "Strategy-linked compensation", texto: "An objective basis for incentive compensation, calculated from the same data that drives the strategy.", puntos: ["Individual target achievement", "Criteria approved by executive leadership", "Period-end reports"] },
    { id: "academia", nombre: "mêtis Academy", texto: "Short lessons inside the platform that help every person understand the methodology.", puntos: ["For leaders and team members", "Self-paced", "Tied to their actual work"] },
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
