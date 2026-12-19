/**
 * Espacio de consultoría · DATOS DE DEMOSTRACIÓN (P0).
 * Nada de esto se guarda ni sale de la base de datos: sirve para revisar la navegación y la composición
 * antes de construir las tablas reales (P1). Las actividades, entregables y criterios salen del documento
 * rector (docs/sos/es/02-metodologia.md) y del Playbook; no se inventan pasos nuevos.
 */

export type StageId = "discover" | "design" | "align" | "execute" | "evolve";

/** Estado de una etapa dentro de un encargo. Nunca porcentajes. */
export type StageState = "completed" | "in_progress" | "pending" | "not_contracted" | "not_applicable";

/** Ciclo de una actividad o entregable (aprobado no es publicado). */
export type WorkState = "pending" | "drafting" | "in_review" | "changes" | "validated" | "published" | "not_applicable";

export interface Stage { id: StageId; name: string; question: string; weeks: string; purpose: string; acceptance: string[] }

export const STAGES: Stage[] = [
  { id: "discover", name: "Discover", question: "¿Dónde estamos y qué nos frena?", weeks: "Semanas 1–2",
    purpose: "Entender el negocio, el mercado, los números y lo que hoy frena a la organización, con evidencia y no sólo con opiniones de la dirección.",
    acceptance: ["Al menos el 80 % del equipo directivo respondió el Índice", "Cada brecha tiene evidencia (cita, dato o documento)", "El director general aprueba el reporte"] },
  { id: "design", name: "Design", question: "¿Hacia dónde vamos y qué vamos a dominar?", weeks: "Semanas 3–5",
    purpose: "Elegir hacia dónde va la empresa, qué va a dominar para llegar y qué va a dejar de hacer.",
    acceptance: ["La MEGA cabe en una frase y tiene número y fecha", "Cada LAE tiene al menos un indicador y un dueño", "El presupuesto refleja las prioridades", "La dirección puede explicar la estrategia sin la presentación"] },
  { id: "align", name: "Align", question: "¿Quién mueve qué y cómo se mide?", weeks: "Semanas 6–9",
    purpose: "Llevar la estrategia a cada área y cada puesto, con indicadores que tienen un solo dueño y una sola fuente.",
    acceptance: ["100 % de los indicadores con Owner y fuente", "Ningún indicador duplicado entre áreas", "Cada scorecard suma 100 % y está aprobado", "Cada persona puede decir a qué LAE contribuye"] },
  { id: "execute", name: "Execute", question: "¿Cumplimos lo que dijimos?", weeks: "Semana 10 en adelante",
    purpose: "Convertir el plan en compromisos cumplidos, mes a mes.",
    acceptance: ["90 % o más de los datos cargados al cierre", "Cada sesión con compromisos registrados", "Los compromisos vencidos se revisan en la sesión siguiente"] },
  { id: "evolve", name: "Evolve", question: "¿Qué ajustamos y dónde crecemos?", weeks: "Trimestral y anual",
    purpose: "Ajustar la estrategia con lo aprendido y acelerar lo que funciona.",
    acceptance: ["Cada iniciativa queda en acelerar, mantener, pausar o detener", "Las decisiones tienen responsable", "Las metas del año siguiente están cargadas antes de enero"] },
];

export const STAGE_LABEL: Record<StageState, string> = {
  completed: "Completada", in_progress: "En curso", pending: "Pendiente", not_contracted: "No contratada", not_applicable: "No aplica",
};

export const WORK_LABEL: Record<WorkState, string> = {
  pending: "Pendiente", drafting: "En elaboración", in_review: "Por validar", changes: "Cambios solicitados",
  validated: "Validada", published: "Publicada", not_applicable: "No aplica",
};

/** Plantilla de actividad: sale del documento rector. `tool` = archivo del Toolkit; `platform` = dónde vive el resultado oficial. */
export interface ActivityTemplate { id: string; stage: StageId; name: string; objective: string; inputs: string; tool?: string; platform?: string; criterion: string }

export const ACTIVITIES: ActivityTemplate[] = [
  // Discover
  { id: "d1", stage: "discover", name: "Aplicar el Alignment Index al equipo directivo", objective: "Medir el punto de partida por dimensión, sin recalcular ni cambiar las reglas del Índice.", inputs: "Lista del equipo directivo", tool: "alignment-index-consolidado.xlsx", platform: "Índice público (/indice)", criterion: "80 % de respuestas" },
  { id: "d2", stage: "discover", name: "Entrevistas a dirección y mandos medios", objective: "Separar síntomas de causas con citas verificables.", inputs: "Guion de entrevistas, agenda", criterion: "Cada brecha tiene una cita o dato que la respalda" },
  { id: "d3", stage: "discover", name: "Revisión de estados financieros, presupuesto e indicadores", objective: "Contrastar lo que se dice con lo que muestran los números.", inputs: "Estados financieros de 2 a 3 años, presupuesto vigente, reportes actuales", criterion: "Documentos recibidos y revisados" },
  { id: "d4", stage: "discover", name: "Inventario de reuniones existentes", objective: "Saber qué ritmo de gestión ya existe antes de proponer otro.", inputs: "Calendario de juntas directivas", criterion: "Inventario completo" },
  { id: "d5", stage: "discover", name: "Reporte de brechas y propuesta de alcance", objective: "Acordar con dirección las brechas prioritarias y el alcance de las siguientes fases.", inputs: "Resultados de d1 a d4", tool: "presentacion-discover.pptx", criterion: "El director general aprueba el reporte" },
  // Design
  { id: "s1", stage: "design", name: "Taller de MEGA", objective: "Una meta grande, medible y con fecha a 5–10 años.", inputs: "Reporte de Discover, análisis de mercado", tool: "strategy-blueprint.docx", platform: "Configuración → Estrategia", criterion: "La MEGA cabe en una frase y tiene número y fecha" },
  { id: "s2", stage: "design", name: "Elección de Líneas de Acción Estratégica (LAE)", objective: "De 3 a 5 LAE propias del negocio, no una lista genérica.", inputs: "MEGA validada", tool: "strategy-blueprint.docx", platform: "Configuración → Estrategia", criterion: "Cada LAE tiene al menos un indicador y un dueño" },
  { id: "s3", stage: "design", name: "Objetivos, indicadores e iniciativas por LAE", objective: "Indicadores corporativos con meta en tres niveles y 1 o 2 proyectos por LAE.", inputs: "LAE elegidas", tool: "strategy-blueprint.docx", platform: "Configuración → Catálogo", criterion: "Ninguna LAE sin indicador" },
  { id: "s4", stage: "design", name: "Conexión con el presupuesto y lista de renuncias", objective: "Que el presupuesto refleje las prioridades y quede escrito lo que se deja de hacer.", inputs: "Presupuesto anual", tool: "captura-en-plataforma.xlsx", criterion: "El presupuesto refleja las prioridades" },
  { id: "s5", stage: "design", name: "Validar el Strategy Blueprint con dirección", objective: "Aprobar una versión concreta del Blueprint.", inputs: "Blueprint en borrador", tool: "strategy-blueprint.docx", criterion: "Blueprint firmado" },
  // Align
  { id: "a1", stage: "align", name: "Catálogo único de indicadores", objective: "Fórmula, unidad, dirección y periodicidad de cada indicador.", inputs: "Strategy Blueprint", tool: "catalogo-y-mapa.xlsx", platform: "Configuración → Catálogo", criterion: "Ningún indicador duplicado" },
  { id: "a2", stage: "align", name: "Alcances y Owners", objective: "Un dato, un dueño, por alcance.", inputs: "Organigrama", tool: "catalogo-y-mapa.xlsx", platform: "Configuración → Alcances", criterion: "100 % de los indicadores con Owner y fuente" },
  { id: "a3", stage: "align", name: "Scorecards con cada líder", objective: "De 5 a 8 elementos que suman 100 %, con metas mínima, satisfactoria y sobresaliente.", inputs: "Catálogo y Owners", tool: "scorecard.xlsx", platform: "Mi Scorecard · Mi equipo", criterion: "Cada scorecard suma 100 %" },
  { id: "a4", stage: "align", name: "Aprobación jefe-colaborador", objective: "Cada scorecard aprobado por el jefe directo.", inputs: "Scorecards en borrador", platform: "Mi Scorecard (aprobación)", criterion: "Scorecards aprobados" },
  { id: "a5", stage: "align", name: "Compensación variable ligada al scorecard", objective: "Reglas de bono conectadas al cumplimiento (si aplica).", inputs: "Esquema de compensación vigente", criterion: "Reglas aprobadas por dirección y recursos humanos" },
  { id: "a6", stage: "align", name: "Academy para todos los usuarios", objective: "Que cada persona sepa usar su scorecard y a qué LAE contribuye.", inputs: "Usuarios activos", platform: "métis Academy", criterion: "Academy terminada" },
  // Execute
  { id: "e1", stage: "execute", name: "Calendario de cadencia y primera WTW", objective: "Generar el calendario del año y arrancar la sesión semanal.", inputs: "Scorecards aprobados", tool: "calendario-y-minuta.xlsx", platform: "Sesiones", criterion: "Calendario del año generado" },
  { id: "e2", stage: "execute", name: "Primera carga mensual acompañada", objective: "Que los Owners carguen a tiempo.", inputs: "Resultados del mes", tool: "primera-carga.xlsx", platform: "Carga mensual", criterion: "90 % de datos cargados" },
  { id: "e3", stage: "execute", name: "Primera WTM con reporte preparado", objective: "Decidir sobre datos ya cargados y cerrar con compromisos.", inputs: "Cierre del mes, compromisos abiertos", tool: "primera-wtm.docx", platform: "Sesiones · Compromisos", criterion: "Minuta con decisiones y compromisos" },
  { id: "e4", stage: "execute", name: "Revisión Vertical 1:1", objective: "Conversación privada jefe-colaborador sobre el scorecard.", inputs: "Scorecard del colaborador", platform: "Sesiones (1:1 privada)", criterion: "Compromisos registrados" },
  // Evolve
  { id: "v1", stage: "evolve", name: "Strategic Review trimestral", objective: "Decidir sobre iniciativas: acelerar, mantener, pausar o detener.", inputs: "Reporte preparado por la plataforma", tool: "revision-trimestral.xlsx · strategic-review.pptx", platform: "Sesiones → Strategic Review", criterion: "Decisiones registradas" },
  { id: "v2", stage: "evolve", name: "Growth Sprint de 90 días", objective: "Experimentos medidos con línea base, responsable y criterio de decisión.", inputs: "Oportunidades priorizadas", tool: "growth-sprint.xlsx", criterion: "Decisión de escalar, iterar, pausar o descartar" },
  { id: "v3", stage: "evolve", name: "Strategy Review anual", objective: "Metas, presupuesto y, si hace falta, LAE del año siguiente.", inputs: "Resultados del año", tool: "strategy-review-anual.docx", platform: "Sesiones → Strategy Review", criterion: "Acta firmada y metas del año siguiente" },
];

export interface Deliverable { name: string; state: WorkState; approver?: string; note?: string }

export interface Engagement {
  id: string;
  company: string;
  name: string;
  lead: string;
  team: string[];
  status: "active" | "paused" | "closed";
  stages: Record<StageId, StageState>;
  /** Estado de cada actividad del encargo (las que no aparecen están pendientes). */
  work: Partial<Record<string, { state: WorkState; owner?: string; due?: string; evidence?: string[] }>>;
  deliverables: Partial<Record<StageId, Deliverable[]>>;
  focus: StageId;
  nextAction: string;
  pendingDecisions: number;
  lastMove: string;
}

const LEAD = "Oziel Leal";

export const ENGAGEMENTS: Engagement[] = [
  {
    id: "andes-implementacion", company: "Grupo Andes", name: "Implementación estratégica", lead: LEAD, team: [], status: "active",
    stages: { discover: "completed", design: "in_progress", align: "pending", execute: "pending", evolve: "not_contracted" },
    work: {
      d1: { state: "published", owner: LEAD, due: "14 ene", evidence: ["9 de 10 directivos respondieron", "Resultado: En construcción"] },
      d2: { state: "validated", owner: LEAD, due: "17 ene", evidence: ["12 entrevistas", "OTIF se reporta distinto en cada CEDIS"] },
      d3: { state: "validated", owner: LEAD, due: "17 ene", evidence: ["Estados financieros 2023–2025", "Presupuesto 2026"] },
      d4: { state: "validated", owner: LEAD, due: "16 ene" },
      d5: { state: "validated", owner: LEAD, due: "21 ene", evidence: ["Aprobado por Patricia Elizondo"] },
      s1: { state: "validated", owner: LEAD, due: "28 ene", evidence: ["MEGA: distribuidor #1 del norte de México y $300M de EBITDA en 2032"] },
      s2: { state: "drafting", owner: LEAD, due: "6 feb", evidence: ["4 LAE propuestas en el taller"] },
      s3: { state: "pending", owner: LEAD, due: "13 feb" },
      s4: { state: "pending", owner: LEAD, due: "18 feb" },
      s5: { state: "pending", owner: LEAD, due: "20 feb" },
    },
    deliverables: {
      discover: [{ name: "Diagnóstico estratégico y de alineación", state: "published", approver: "Patricia Elizondo", note: "Brecha principal: «Un dato, una fuente»." }],
      design: [{ name: "Strategy Blueprint", state: "drafting", approver: "Patricia Elizondo", note: "MEGA validada; LAE en elaboración." }],
    },
    focus: "design", nextAction: "Validar las cuatro LAE con la dirección", pendingDecisions: 1, lastMove: "Hace 2 días · LAE en borrador",
  },
  {
    id: "andes-growth", company: "Grupo Andes", name: "Growth Sprint T2", lead: LEAD, team: [], status: "active",
    stages: { discover: "not_contracted", design: "not_contracted", align: "not_contracted", execute: "not_contracted", evolve: "pending" },
    work: {},
    deliverables: { evolve: [{ name: "Plan del Growth Sprint", state: "pending", approver: "Ana Garza" }] },
    focus: "evolve", nextAction: "Arranca cuando se valide el Strategy Blueprint", pendingDecisions: 0, lastMove: "Hace 1 semana · Encargo creado",
  },
  {
    id: "aceros-diagnostico", company: "Aceros del Norte", name: "Diagnóstico inicial", lead: LEAD, team: [], status: "active",
    stages: { discover: "in_progress", design: "not_contracted", align: "not_contracted", execute: "not_contracted", evolve: "not_contracted" },
    work: {
      d1: { state: "in_review", owner: LEAD, due: "Hoy", evidence: ["6 de 8 directivos respondieron"] },
      d2: { state: "drafting", owner: LEAD, due: "Viernes" },
      d3: { state: "changes", owner: LEAD, due: "Viernes", evidence: ["Falta el presupuesto 2026"] },
    },
    deliverables: { discover: [{ name: "Diagnóstico estratégico y de alineación", state: "pending", approver: "Director general" }] },
    focus: "discover", nextAction: "Pedir el presupuesto 2026 a finanzas", pendingDecisions: 0, lastMove: "Ayer · Entrevistas en curso",
  },
  {
    id: "sierra-alineacion", company: "Lácteos La Sierra", name: "Alineación y ritmo de gestión", lead: LEAD, team: [], status: "active",
    stages: { discover: "not_applicable", design: "not_applicable", align: "completed", execute: "in_progress", evolve: "pending" },
    work: {
      a1: { state: "published", owner: LEAD }, a2: { state: "published", owner: LEAD }, a3: { state: "published", owner: LEAD },
      a4: { state: "published", owner: LEAD }, a5: { state: "not_applicable" }, a6: { state: "validated", owner: LEAD },
      e1: { state: "published", owner: LEAD, evidence: ["Calendario 2026 generado"] },
      e2: { state: "in_review", owner: LEAD, due: "5 mar", evidence: ["82 % de datos cargados"] },
      e3: { state: "pending", owner: LEAD, due: "10 mar" },
    },
    deliverables: {
      align: [{ name: "Catálogo, mapa y scorecards", state: "published", approver: "Dirección general" }],
      execute: [{ name: "Minuta de la primera WTM", state: "pending", approver: "Dirección general" }],
    },
    focus: "execute", nextAction: "Cerrar la carga de febrero (meta 90 %)", pendingDecisions: 2, lastMove: "Hoy · Carga al 82 %",
  },
];

export const findEngagement = (id: string) => ENGAGEMENTS.find((e) => e.id === id) ?? null;
export const activitiesOf = (stage: StageId) => ACTIVITIES.filter((a) => a.stage === stage);
export const stageOf = (id: StageId) => STAGES.find((s) => s.id === id)!;

/** Ejemplo de Métis Intelligence (no hay IA conectada en P0). */
export const INTELLIGENCE_DEMO: Partial<Record<StageId, { capability: string; kind: "Hipótesis" | "Regla comprobable" | "Síntesis respaldada"; text: string; proposal: string; basis: string }>> = {
  discover: { capability: "Diagnóstico", kind: "Síntesis respaldada", text: "Tres de las doce entrevistas mencionan que OTIF se calcula distinto en cada CEDIS; el reporte mensual no dice qué fórmula usa.", proposal: "Pedir a operaciones la fórmula de cada CEDIS antes de cerrar la brecha «Un dato, una fuente».", basis: "Notas de entrevistas 3, 7 y 11 · reporte mensual de diciembre." },
  design: { capability: "Estrategia", kind: "Hipótesis", text: "La MEGA pide llegar a $300M de EBITDA, pero ninguna de las LAE propuestas habla de rentabilidad por segmento.", proposal: "Solicitar la rentabilidad por segmento y revisar si merece una iniciativa dentro de Crecimiento rentable.", basis: "MEGA validada y borrador de LAE. No hay datos de rentabilidad por segmento en el contexto autorizado." },
  align: { capability: "Alineación", kind: "Regla comprobable", text: "Dos indicadores del catálogo miden lo mismo con nombres distintos (OTIF y Entregas perfectas).", proposal: "Unificarlos en un solo indicador con un Owner por alcance.", basis: "Catálogo de indicadores, versión en borrador." },
  execute: { capability: "Ejecución", kind: "Regla comprobable", text: "Faltan 4 de 22 resultados para cerrar febrero; tres son del CEDIS Saltillo.", proposal: "Preparar la agenda de la WTM con esos faltantes al inicio.", basis: "Carga mensual de febrero." },
  evolve: { capability: "Crecimiento", kind: "Hipótesis", text: "El NPS de cuentas grandes bajó dos trimestres seguidos.", proposal: "Plantear un experimento de 90 días con el portal de clientes, con línea base y criterio de decisión.", basis: "Resultados trimestrales de NPS." },
};
