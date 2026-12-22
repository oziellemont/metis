/**
 * Sesiones y compromisos de ejemplo (Grupo Andes) · relativos a la fecha de hoy para que la demo
 * siempre se vea «viva»: hubo WTW el lunes, hay pendientes vencidos y la próxima WTW es el lunes que viene.
 */
import type { Commitment, CommitmentEvent, CommitmentStep, Session } from "../domain/types";
import { isoDate, mondayOf, suggestDate } from "./logic";
import { qsrPeriod, suggestCadenceDate } from "./cadence";

const DAY = 86_400_000;
const at = (base: Date, days: number, hour = 9) => { const d = new Date(base.getTime() + days * DAY); d.setHours(hour, 0, 0, 0); return d; };

function firstBusinessDay(y: number, m: number, hour: number) {
  const d = new Date(y, m, 1, hour);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return d;
}

export function demoSessions(now: Date = new Date()): Session[] {
  const M = mondayOf(now);
  let wtm = firstBusinessDay(now.getFullYear(), now.getMonth(), 11);
  if (wtm > now) wtm = firstBusinessDay(now.getFullYear(), now.getMonth() - 1, 11);
  const closedMonth = new Date(wtm.getFullYear(), wtm.getMonth() - 1, 1);
  return [
    { id: "ses-mt-1", kind: "wtw", leaderId: "u-mt", scheduledAt: at(M, -14).toISOString(), status: "closed", location: "Sala Saltillo + Teams", createdBy: "u-mt", closedAt: at(M, -14, 10).toISOString(),
      summary: "Semana estable. OTIF arriba de meta en Monterrey; Saltillo con presión por unidades en taller." },
    { id: "ses-mt-2", kind: "wtw", leaderId: "u-mt", scheduledAt: at(M, -7).toISOString(), status: "closed", location: "Teams", createdBy: "u-mt", closedAt: at(M, -7, 10).toISOString(),
      summary: "Se cerró el plan de ruteo zona sur. Quedó pendiente la capacitación de seguridad del turno nocturno." },
    { id: "ses-mt-wtm", kind: "wtm", leaderId: "u-mt", scheduledAt: wtm.toISOString(), status: "closed", location: "Sala de Dirección Norte", createdBy: "u-mt", closedAt: new Date(wtm.getTime() + 2 * 3600_000).toISOString(),
      periodYear: closedMonth.getFullYear(), periodMonth: closedMonth.getMonth() + 1,
      summary: "Cerramos el mes con OTIF en verde y rotación a la baja. El WMS sigue en rojo por la integración con el ERP.",
      focus: ["Recuperar OTIF de Saltillo arriba de 95%", "Liberar la interfaz WMS–ERP antes del día 10", "Mantener la rotación por debajo de 3%"],
      decisions: [
        { id: "dec-wtm-1", text: "Rentar unidades de respaldo cuando haya más de una en taller en Saltillo.", why: "OTIF de Saltillo cae cuando falta flota; el costo de la renta es menor que la penalización del cliente.", ownerId: "u-dp", elementScopeId: "es-otif-sal", createdAt: new Date(wtm.getTime() + 3600_000).toISOString(), createdBy: "u-mt" },
      ] },
    { id: "ses-mt-3", kind: "wtw", leaderId: "u-mt", scheduledAt: at(M, 0).toISOString(), status: "closed", location: "Sala Saltillo + Teams", createdBy: "u-mt", closedAt: at(M, 0, 10).toISOString(),
      summary: "Diego trae 2 unidades en taller; se acordó renta temporal. Karla presenta el bono de permanencia a Dirección. Mariana escala con TI la interfaz del WMS." },
    { id: "ses-mt-4", kind: "wtw", leaderId: "u-mt", scheduledAt: suggestDate("wtw", now).toISOString(), status: "scheduled", location: "Sala Saltillo + Teams", createdBy: "u-mt" },
    { id: "ses-mt-5", kind: "wtm", leaderId: "u-mt", scheduledAt: suggestDate("wtm", now, 11).toISOString(), status: "scheduled", location: "Sala de Dirección Norte", createdBy: "u-mt" },
    { id: "ses-js-1", kind: "wtw", leaderId: "u-js", scheduledAt: at(M, 0, 11).toISOString(), status: "closed", location: "Google Meet", createdBy: "u-js", closedAt: at(M, 0, 12).toISOString(),
      summary: "Operaciones: OTIF nacional en verde. Riesgo en costo logístico por tarifa de flete." },
    { id: "ses-js-2", kind: "wtw", leaderId: "u-js", scheduledAt: suggestDate("wtw", now, 11).toISOString(), status: "scheduled", location: "Google Meet", createdBy: "u-js" },
    // Strategic Review del trimestre anterior (Jorge con su equipo directivo) y las próximas sesiones estratégicas
    (() => {
      const nq = suggestCadenceDate("qsr", now, 9);
      const prev = new Date(nq.getFullYear(), nq.getMonth() - 3, 1, 9);
      while (prev.getDay() === 0 || prev.getDay() === 6) prev.setDate(prev.getDate() + 1);
      const p = qsrPeriod(prev.toISOString());
      return { id: "ses-js-qsr-1", kind: "qsr" as const, leaderId: "u-js", scheduledAt: prev.toISOString(), status: "closed" as const, location: "Sala de Consejo", createdBy: "u-js",
        closedAt: new Date(prev.getTime() + 3 * 3600_000).toISOString(), periodYear: p.year, periodQuarter: p.quarter,
        summary: "El trimestre confirmó que OTIF mueve el NPS, pero el WMS se retrasó y presiona el costo logístico.",
        focus: ["Liberar el WMS en Monterrey", "OTIF ≥ 95% en las tres regiones", "Bajar el costo logístico a 5.5% de la venta"],
        decisions: [
          { id: "dec-1", text: "Pausar el piloto de última milla en Bajío y mover a 2 personas al proyecto WMS.", why: "El WMS impacta OTIF y costo logístico al mismo tiempo; el piloto puede esperar un trimestre.", ownerId: "u-rv", elementScopeId: "es-wms-mty", createdAt: new Date(prev.getTime() + 2 * 3600_000).toISOString(), createdBy: "u-js" },
          { id: "dec-2", text: "Renegociar la tarifa de flete con un segundo transportista antes de fin de trimestre.", why: "El costo logístico va en mínimo por la tarifa, no por eficiencia interna.", ownerId: "u-lr", elementScopeId: "es-costlog-con", createdAt: new Date(prev.getTime() + 2.5 * 3600_000).toISOString(), createdBy: "u-js" },
        ] };
    })(),
    { id: "ses-js-qsr-2", kind: "qsr", leaderId: "u-js", scheduledAt: suggestCadenceDate("qsr", now, 9).toISOString(), status: "scheduled", location: "Sala de Consejo", createdBy: "u-js",
      ...(() => { const p = qsrPeriod(suggestCadenceDate("qsr", now, 9).toISOString()); return { periodYear: p.year, periodQuarter: p.quarter }; })() },
    { id: "ses-js-asp-1", kind: "asp", leaderId: "u-js", scheduledAt: suggestCadenceDate("asp", now, 9).toISOString(), status: "scheduled", location: "Fuera de oficina · Monterrey", createdBy: "u-js",
      periodYear: suggestCadenceDate("asp", now, 9).getMonth() >= 6 ? suggestCadenceDate("asp", now, 9).getFullYear() + 1 : suggestCadenceDate("asp", now, 9).getFullYear() },
    // Revisiones Verticales (1 a 1) · las agenda mêtis cada 6 semanas
    { id: "rv-mt-dp-1", kind: "rv", leaderId: "u-mt", participantId: "u-dp", auto: true, scheduledAt: at(M, -41, 10).toISOString(), status: "closed", createdBy: "u-mt", closedAt: at(M, -41, 11).toISOString(),
      summary: "Diego quiere crecer en planeación de transporte. Acordamos que lleve el plan de ruteo zona sur con acompañamiento de Luis." },
    { id: "rv-mt-dp-2", kind: "rv", leaderId: "u-mt", participantId: "u-dp", auto: true, scheduledAt: at(M, 8, 10).toISOString(), status: "scheduled", location: "Oficina de Mariana", createdBy: "u-mt" },
    { id: "rv-mt-km-1", kind: "rv", leaderId: "u-mt", participantId: "u-km", auto: true, scheduledAt: at(M, -4, 12).toISOString(), status: "scheduled", location: "Teams", createdBy: "u-mt" },
    { id: "rv-js-mt-1", kind: "rv", leaderId: "u-js", participantId: "u-mt", auto: true, scheduledAt: at(M, 9, 11).toISOString(), status: "scheduled", location: "Google Meet", createdBy: "u-js" },
  ];
}

export function demoCommitments(now: Date = new Date()): Commitment[] {
  const M = mondayOf(now);
  const d = (days: number) => isoDate(new Date(M.getTime() + days * DAY));
  const t = (days: number, hour = 12) => at(M, days, hour).toISOString();
  const base = { approved: true, kind: "commitment" as const };
  return [
    // WTW hace dos semanas
    { ...base, id: "cm-1", sessionId: "ses-mt-1", ownerId: "u-km", title: "Entrevistas de salida a las 5 bajas de septiembre", dueDate: d(-10), status: "done", doneAt: t(-10), createdBy: "u-mt", createdAt: t(-14, 10) },
    { ...base, id: "cm-2", sessionId: "ses-mt-1", ownerId: "u-dp", title: "Inventario cíclico del CEDIS Saltillo", dueDate: d(-10), status: "done", doneAt: t(-11), createdBy: "u-mt", createdAt: t(-14, 10) },
    // WTW de la semana pasada
    { ...base, id: "cm-3", sessionId: "ses-mt-2", ownerId: "u-dp", title: "Cerrar el plan de ruteo de la zona sur", dueDate: d(-3), status: "done", doneAt: t(-3), elementScopeId: "es-otif-sal", createdBy: "u-mt", createdAt: t(-7, 10) },
    { ...base, id: "cm-4", sessionId: "ses-mt-2", ownerId: "u-dp", title: "Capacitación de seguridad al turno nocturno", dueDate: d(-3), status: "missed", doneAt: t(-3, 18), note: "Se movió por falta de instructor certificado.", createdBy: "u-mt", createdAt: t(-7, 10) },
    { ...base, id: "cm-5", sessionId: "ses-mt-2", ownerId: "u-km", title: "Actualizar el tablero de rotación con los datos del mes", dueDate: d(-3), status: "open", progress: "blocked", elementScopeId: "es-rot-norte", createdBy: "u-mt", createdAt: t(-7, 10) },
    // WTW de este lunes
    { ...base, id: "cm-6", sessionId: "ses-mt-3", ownerId: "u-dp", title: "Rentar 2 unidades mientras salen las del taller", dueDate: d(4), status: "open", progress: "in_progress", note: "Dos cotizaciones recibidas; falta la autorización de Compras.", elementScopeId: "es-otif-sal", createdBy: "u-mt", createdAt: t(0, 10) },
    { ...base, id: "cm-7", sessionId: "ses-mt-3", ownerId: "u-dp", title: "Acordar con el cliente Ramos una nueva ventana de recibo", dueDate: d(2), status: "done", doneAt: t(2), createdBy: "u-mt", createdAt: t(0, 10) },
    { ...base, id: "cm-8", sessionId: "ses-mt-3", ownerId: "u-km", title: "Presentar resultados del bono de permanencia a Dirección", dueDate: d(3), status: "open", createdBy: "u-mt", createdAt: t(0, 10) },
    { ...base, id: "cm-9", sessionId: "ses-mt-3", ownerId: "u-mt", title: "Escalar con TI la interfaz WMS–ERP", dueDate: d(1), status: "done", doneAt: t(1), elementScopeId: "es-wms-mty", createdBy: "u-mt", createdAt: t(0, 10) },
    { ...base, id: "cm-10", kind: "support", sessionId: "ses-mt-3", ownerId: "u-mt", requestedBy: "u-km", title: "Autorizar 2 vacantes de montacarguista para Saltillo", dueDate: d(4), status: "open", approved: true, createdBy: "u-mt", createdAt: t(0, 10) },
    // WTW de Jorge (Mariana es parte de su equipo)
    { ...base, id: "cm-11", sessionId: "ses-js-1", ownerId: "u-mt", title: "Enviar plan de recuperación de OTIF Saltillo", dueDate: d(4), status: "open", elementScopeId: "es-otif-norte", createdBy: "u-js", createdAt: t(0, 12) },
    { ...base, id: "cm-12", kind: "support", sessionId: "ses-js-1", ownerId: "u-rv", requestedBy: "u-mt", title: "Asignar un desarrollador a la interfaz del WMS", dueDate: d(3), status: "open", createdBy: "u-js", createdAt: t(0, 12) },
    // 1 a 1 de Mariana con Diego (hace 6 semanas)
    { ...base, id: "cm-rv-1", sessionId: "rv-mt-dp-1", ownerId: "u-dp", title: "Tomar el curso de planeación de rutas (TMS)", dueDate: d(-20), status: "done", doneAt: t(-21), createdBy: "u-mt", createdAt: t(-41, 11) },
    { ...base, id: "cm-rv-2", sessionId: "rv-mt-dp-1", ownerId: "u-dp", title: "Proponer un indicador de causa para OTIF Saltillo", dueDate: d(-6), status: "open", elementScopeId: "es-otif-sal", createdBy: "u-mt", createdAt: t(-41, 11) },
    // Strategic Review del trimestre anterior
    { ...base, id: "cm-q-1", sessionId: "ses-js-qsr-1", ownerId: "u-rv", title: "Plan de liberación del WMS con fechas por fase", dueDate: d(-30), status: "done", doneAt: t(-32), elementScopeId: "es-wms-mty", createdBy: "u-js", createdAt: t(-60, 12) },
    { ...base, id: "cm-q-2", sessionId: "ses-js-qsr-1", ownerId: "u-lr", title: "Cerrar contrato con un segundo transportista", dueDate: d(-5), status: "open", elementScopeId: "es-costlog-con", createdBy: "u-js", createdAt: t(-60, 12) },
    { ...base, id: "cm-13", sessionId: "ses-js-1", ownerId: "u-lr", title: "Cotizar 2 transportistas alternos", dueDate: d(4), status: "open", elementScopeId: "es-costlog-con", createdBy: "u-js", createdAt: t(0, 12) },
    // creados desde el tablero (sin sesión)
    { ...base, id: "cm-14", ownerId: "u-km", title: "Calendario de entrevistas para las vacantes de montacarguista", dueDate: d(9), status: "open", createdBy: "u-mt", createdAt: t(1, 9) },
    { ...base, id: "cm-15", ownerId: "u-mt", title: "Revisar con Finanzas el presupuesto de horas extra", dueDate: d(11), status: "open", createdBy: "u-mt", createdAt: t(1, 16) },
    // tareas del proyecto «Implementación WMS» (migración 0042): son compromisos de cada responsable
    ...demoProjectTasks(now),
  ];
}

/** Tareas del proyecto WMS (Gantt): cada una es un compromiso de su responsable, con inicio y fin. */
export function demoProjectTasks(now: Date = new Date()): Commitment[] {
  const M = mondayOf(now);
  const d = (days: number) => isoDate(new Date(M.getTime() + days * DAY));
  const t = (days: number, hour = 12) => at(M, days, hour).toISOString();
  const task = (id: string, ownerId: string, title: string, start: number | null, due: number, status: Commitment["status"] = "open", more: Partial<Commitment> = {}): Commitment => ({
    id, kind: "commitment", approved: true, sessionId: null, ownerId, title, projectId: "e-wms", startDate: start === null ? null : d(start), dueDate: d(due), status,
    doneAt: status === "done" ? t(due - 1, 17) : null, createdBy: "u-mt", createdAt: t(-90, 10), ...more,
  });
  return [
    task("pt-1", "u-mt", "Levantamiento de procesos del almacén", -84, -63, "done"),
    task("pt-2", "u-rv", "Selección y contrato del proveedor WMS", -70, -49, "done"),
    task("pt-3", "u-lr", "Diseño del layout y ubicaciones", -56, -35, "done"),
    task("pt-4", "u-rv", "Configuración del WMS", -42, -14, "done"),
    task("pt-5", "u-rv", "Interfaz WMS–ERP", -28, 7, "open", { progress: "in_progress", note: "Permisos del ERP liberados; faltan pruebas de pedidos." }),
    task("pt-6", "u-dp", "Pruebas integrales con datos reales", -7, 21),
    task("pt-7", "u-km", "Capacitación de usuarios por turno", 14, 35),
    task("pt-8", "u-mt", "Arranque en vivo en Monterrey", null, 42),
  ];
}

/** Comentarios, enlaces e historial de ejemplo para el panel de detalle. */
export function demoCommitmentEvents(now: Date = new Date()): CommitmentEvent[] {
  const M = mondayOf(now);
  const t = (days: number, hour = 12) => at(M, days, hour).toISOString();
  const d = (days: number) => isoDate(new Date(M.getTime() + days * DAY));
  return [
    { id: "ce-1", commitmentId: "cm-6", actorId: "u-dp", kind: "change", field: "progress", oldValue: null, newValue: "in_progress", createdAt: t(1, 9) },
    { id: "ce-2", commitmentId: "cm-6", actorId: "u-dp", kind: "comment", body: "Transportes del Norte puede entregar el jueves; la otra cotización llega mañana.", createdAt: t(1, 9) },
    { id: "ce-3", commitmentId: "cm-6", actorId: "u-dp", kind: "link", url: "https://drive.google.com/demo/cotizaciones-unidades", body: "Cotizaciones de renta", createdAt: t(1, 10) },
    { id: "ce-4", commitmentId: "cm-6", actorId: "u-mt", kind: "comment", body: "Perfecto. Si Compras no responde el miércoles, lo escalo yo.", createdAt: t(1, 13) },
    { id: "ce-5", commitmentId: "cm-5", actorId: "u-km", kind: "change", field: "progress", oldValue: null, newValue: "blocked", createdAt: t(-1, 11) },
    { id: "ce-6", commitmentId: "cm-5", actorId: "u-km", kind: "comment", body: "Sin acceso al reporte de nómina desde el cambio de sistema. Ya levanté ticket con TI.", createdAt: t(-1, 11) },
    { id: "ce-7", commitmentId: "cm-4", actorId: "u-dp", kind: "change", field: "status", oldValue: "open", newValue: "missed", createdAt: t(-3, 18) },
    { id: "ce-8", commitmentId: "cm-11", actorId: "u-js", kind: "change", field: "dueDate", oldValue: d(2), newValue: d(4), createdAt: t(0, 13) },
  ];
}

/** Subcompromisos de ejemplo (migración 0039): llenan la barra de avance de su compromiso. */
export function demoCommitmentSteps(now: Date = new Date()): CommitmentStep[] {
  const M = mondayOf(now);
  const t = (days: number, hour = 12) => at(M, days, hour).toISOString();
  const d = (days: number) => isoDate(new Date(M.getTime() + days * 86_400_000));
  const s = (id: string, commitmentId: string, sortOrder: number, title: string, doneDay: number | null, by = "u-mt", more: Partial<CommitmentStep> = {}): CommitmentStep => ({
    id, commitmentId, title, sortOrder, done: doneDay !== null, doneAt: doneDay !== null ? t(doneDay, 11) : null, createdBy: by, createdAt: t(0, 10), ...more,
  });
  return [
    s("cs-1", "cm-6", 0, "Pedir dos cotizaciones de renta", 0, "u-dp", { ownerId: "u-dp", dueDate: d(1) }),
    s("cs-2", "cm-6", 1, "Comparar precio y fecha de entrega", 1, "u-dp", { ownerId: "u-dp", dueDate: d(2) }),
    s("cs-3", "cm-6", 2, "Obtener autorización de Compras", null, "u-dp", { ownerId: "u-mt", dueDate: d(3), progress: "blocked", note: "Compras pide una tercera cotización antes de autorizar." }),
    s("cs-4", "cm-6", 3, "Confirmar llegada de las unidades a Saltillo", null, "u-dp", { ownerId: "u-dp", dueDate: d(4) }),
    s("cs-5", "cm-11", 0, "Diagnóstico de causas por cliente", 1, "u-mt", { ownerId: "u-dp", dueDate: d(1) }),
    s("cs-6", "cm-11", 1, "Acciones y responsables por semana", null, "u-mt", { ownerId: "u-mt", dueDate: d(3), progress: "in_progress" }),
    s("cs-7", "cm-11", 2, "Enviar a Dirección", null, "u-mt", { ownerId: "u-mt", dueDate: d(4) }),
    s("cs-8", "cm-8", 0, "Reunir datos de permanencia del trimestre", 1, "u-km", { ownerId: "u-km", dueDate: d(1) }),
    s("cs-9", "cm-8", 1, "Armar la presentación", 2, "u-km", { ownerId: "u-km", dueDate: d(2) }),
    s("cs-10", "cm-8", 2, "Agendar espacio con Dirección", null, "u-km", { ownerId: "u-mt", dueDate: d(3) }),
    s("cs-11", "cm-15", 0, "Bajar horas extra reales de nómina", null, "u-mt", { ownerId: "u-km", dueDate: d(7), progress: "in_progress" }),
    s("cs-12", "cm-15", 1, "Comparar contra presupuesto por centro", null, "u-mt", { ownerId: "u-mt", dueDate: d(10) }),
    s("cs-13", "pt-5", 0, "Cuenta de servicio en el ERP", -14, "u-rv", { ownerId: "u-rv", dueDate: d(-14) }),
    s("cs-14", "pt-5", 1, "Mapeo de pedidos y existencias", -5, "u-rv", { ownerId: "u-rv", dueDate: d(-5) }),
    s("cs-15", "pt-5", 2, "Pruebas de pedidos de octubre", null, "u-rv", { ownerId: "u-rv", dueDate: d(3), progress: "in_progress" }),
    s("cs-16", "pt-5", 3, "Liberación a producción", null, "u-rv", { ownerId: "u-mt", dueDate: d(7) }),
  ];
}
