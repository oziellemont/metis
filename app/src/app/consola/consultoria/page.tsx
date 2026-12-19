"use client";
/**
 * Espacio de consultoría · cartera (P0, demostración).
 * Una fila por encargo: empresa, encargo, etapa prioritaria, consultor, siguiente acción, decisiones pendientes y último movimiento.
 */
import Link from "next/link";
import { Building2, ChevronRight } from "lucide-react";
import { ConsultingGate } from "@/components/consulting/Gate";
import { StageRoute } from "@/components/consulting/StageRoute";
import { ENGAGEMENTS, STAGE_LABEL, stageOf } from "@/lib/consulting/demo";

export default function Cartera() {
  return (
    <ConsultingGate back={{ href: "/consola", label: "Volver a clientes" }}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 page-in">
        <h1 className="text-2xl font-semibold">Mis encargos</h1>
        <p className="text-sm text-slate-500 mt-1 max-w-2xl">Cada consultor ve sólo las empresas y encargos que tiene asignados. Una empresa puede tener varios encargos y cada etapa se contrata por separado.</p>

        <div className="card overflow-x-auto mt-6">
          <table className="w-full min-w-[920px]">
            <thead className="border-b border-slate-100">
              <tr>
                <th className="th">Empresa y encargo</th>
                <th className="th">Ruta</th>
                <th className="th">Etapa prioritaria</th>
                <th className="th">Siguiente acción</th>
                <th className="th text-right">Decisiones</th>
                <th className="th">Último movimiento</th>
                <th className="th" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ENGAGEMENTS.map((e) => (
                <tr key={e.id} className="hover:bg-slate-50/60">
                  <td className="td">
                    <div className="flex items-center gap-2">
                      <Building2 size={14} className="text-slate-400 shrink-0" />
                      <div>
                        <div className="font-medium">{e.company}</div>
                        <div className="text-[12px] text-slate-500">{e.name} · {e.lead}</div>
                      </div>
                    </div>
                  </td>
                  <td className="td w-[200px]"><StageRoute stages={e.stages} compact /></td>
                  <td className="td">
                    <div className="font-medium">{stageOf(e.focus).name}</div>
                    <div className="text-[11px] text-slate-400">{STAGE_LABEL[e.stages[e.focus]]}</div>
                  </td>
                  <td className="td text-slate-600 max-w-[240px]">{e.nextAction}</td>
                  <td className="td text-right tabular-nums">{e.pendingDecisions > 0 ? <span className="chip bg-amber-soft text-amber-800">{e.pendingDecisions}</span> : <span className="text-slate-300">—</span>}</td>
                  <td className="td text-[12px] text-slate-500">{e.lastMove}</td>
                  <td className="td text-right whitespace-nowrap">
                    <Link href={`/consola/consultoria/${e.id}`} className="btn-ghost !py-1 text-xs">Abrir <ChevronRight size={13} /></Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-slate-400 mt-3">Los puntos son estados reales de cada etapa: completada, en curso, pendiente o no contratada. No se muestran porcentajes de avance.</p>
      </div>
    </ConsultingGate>
  );
}
