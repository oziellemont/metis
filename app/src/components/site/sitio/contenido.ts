/**
 * Textos del sitio público de mêtis align (metisalign.mx).
 * La consultoría (Strategy, Strategic Alignment & Growth) se presenta primero; la plataforma es su herramienta.
 * Regla: la consultoría no muestra precios (se solicita una propuesta); la plataforma sí, desde PRICE_TIERS.
 */

export const NAV = [
  { href: "/soluciones", label: "Soluciones" },
  { href: "/plataforma", label: "Plataforma" },
  { href: "/indice", label: "Índice de Alineación" },
  { href: "/contacto", label: "Contacto" },
] as const;

export const PROPUESTA_HREF = "/contacto?interes=propuesta";
export const DEMO_HREF = "/contacto?interes=demo";

export interface Area { id: string; nombre: string; titulo: string; resumen: string; servicios: string[] }

export const AREAS: Area[] = [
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
];

export const ENFOQUE: [string, string][] = [
  ["Entender", "El negocio, el mercado, los números y lo que hoy frena a la organización."],
  ["Decidir", "Hacia dónde ir, qué priorizar y qué dejar de hacer."],
  ["Alinear", "Objetivos, indicadores y responsables para cada área y persona."],
  ["Ejecutar", "Un ritmo de gestión que convierte el plan en compromisos cumplidos."],
  ["Crecer", "Revisión periódica para ajustar y acelerar lo que funciona."],
];

export const RETOS: [string, string][] = [
  ["Metas desconectadas", "Cada área define sus objetivos por su lado y nadie puede explicar cómo su trabajo mueve el resultado de la compañía."],
  ["Un dato, cinco versiones", "El mismo indicador se reporta distinto en cada región o unidad de negocio, y no hay un dueño claro del dato."],
  ["Desempeño por percepción", "Cierres tardíos, archivos por correo y bonos que se deciden sin conexión con la estrategia."],
];

export const MODULOS: { id: string; nombre: string; texto: string; puntos: string[] }[] = [
  { id: "estrategia", nombre: "Estrategia y despliegue", texto: "La gran meta, sus líneas de acción, objetivos, indicadores y proyectos, conectados en un mapa vivo.", puntos: ["Mapa de la estrategia de punta a punta", "Indicadores y proyectos por área", "Sabes qué se afecta si algo cambia"] },
  { id: "scorecards", nombre: "Scorecards por persona", texto: "Cada colaborador ve a qué contribuye su trabajo y cómo va contra su meta.", puntos: ["Metas mínima, satisfactoria y sobresaliente", "Aprobación del jefe directo", "Cumplimiento ponderado por persona"] },
  { id: "datos", nombre: "Un dato, un dueño", texto: "Quien es responsable del resultado lo captura una vez y todos los que dependen de él se actualizan.", puntos: ["Sin capturas duplicadas", "Carga mensual con recordatorios", "Historial de cada cifra"] },
  { id: "ritmo", nombre: "Ritmo de gestión", texto: "Sesiones semanales y mensuales con la información lista antes de entrar a la reunión.", puntos: ["Presentación automática de la sesión", "Comentarios previos del equipo", "Compromisos con responsable y fecha"] },
  { id: "proyectos", nombre: "Proyectos e iniciativas", texto: "Las iniciativas estratégicas con avance, responsables y relación con los indicadores que mueven.", puntos: ["Avance visible por área", "Ligados a líneas de acción", "Alertas de rezago"] },
  { id: "compensacion", nombre: "Compensación conectada", texto: "La base objetiva para el bono variable, calculada con los mismos datos de la estrategia.", puntos: ["Cumplimiento por persona", "Criterios aprobados por la dirección", "Reportes para cierre de periodo"] },
  { id: "academia", nombre: "Academia mêtis", texto: "Lecciones cortas dentro de la plataforma para que cada persona entienda el método.", puntos: ["Para dirección y colaboradores", "A su propio ritmo", "Ligada a su trabajo real"] },
];

export const INTERESES = [
  { id: "propuesta", label: "Propuesta de consultoría" },
  { id: "demo", label: "Demo de la plataforma" },
  { id: "indice", label: "Resultados de mi Índice de Alineación" },
  { id: "otro", label: "Otro tema" },
] as const;

export type InteresId = (typeof INTERESES)[number]["id"];
