/** Fichas de proyecto del demo (Grupo Andes), con fechas relativas a hoy como las tareas. */
import type { ProjectDetails } from "./projects";
import { isoDate, mondayOf } from "../sessions/logic";

export function demoProjectDetails(now: Date = new Date()): ProjectDetails[] {
  const M = mondayOf(now);
  const d = (days: number) => isoDate(new Date(M.getTime() + days * 86_400_000));
  return [
    {
      id: "pd-wms", elementId: "e-wms",
      objective: "Operar el CEDIS Monterrey al 100% con el nuevo WMS antes del cierre del año, con exactitud de inventario de 99.5% y surtido en menos de 4 horas.",
      scope: "Incluye el CEDIS Monterrey: recibo, acomodo, surtido y embarque, la interfaz con el ERP y la capacitación de los tres turnos. No incluye Saltillo (fase 2) ni el módulo de transporte.",
      startDate: d(-84), endDate: d(42),
      mechanisms: [
        { id: "mk-1", kind: "wtw", leaderId: "u-mt" },
        { id: "mk-2", kind: "wtm", leaderId: "u-js" },
        { id: "mk-3", kind: "meeting", name: "Comité de proyecto WMS", freq: "biweekly", participantIds: ["u-mt", "u-rv", "u-lr", "u-dp"] },
      ],
      updatedBy: "u-mt", updatedAt: now.toISOString(),
    },
  ];
}
