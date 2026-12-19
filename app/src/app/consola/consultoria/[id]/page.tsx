"use client";
/**
 * Espacio de consultoría · encargo (P0, demostración).
 * Encabezado, ruta de cinco etapas, la etapa elegida con su siguiente acción, actividades y entregables,
 * y un panel plegable de Métis Intelligence (ejemplo; en P0 no hay IA conectada).
 */
import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, BookOpen, ChevronDown, FileText, Paperclip, Sparkles, X } from "lucide-react";
import { ConsultingGate } from "@/components/consulting/Gate";
import { StageRoute } from "@/components/consulting/StageRoute";
import { activitiesOf, findEngagement, INTELLIGENCE_DEMO, STAGE_LABEL, stageOf, WORK_LABEL, type StageId, type WorkState } from "@/lib/consulting/demo";

const workTone: Record<WorkState, string> = {
  pending: "bg-slate-100 text-slate-500",
  drafting: "bg-indigo-soft text-indigo",
  in_review: "bg-amber-soft text-amber-800",
  changes: "bg-coral-soft text-coral",
  validated: "bg-mint-soft text-sob",
  published: "bg-indigo text-white",
  not_applicable: "bg-slate-50 text-slate-400",
};

function WorkChip({ s }: { s: WorkState }) { return <span className={"chip whitespace-nowrap " + workTone[s]}>{WORK_LABEL[s]}</span>; }

export default function Encargo() {
  const { id } = useParams<{ id: string }>();
  const e = findEngagement(id);
  const [stage, setStage] = useState<StageId | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [ai, setAi] = useState(false);

  if (!e) {
    return (
      <ConsultingGate back={{ href: "/consola/consultoria", label: "Volver a la cartera" }}>
        <div className="max-w-6xl mx-auto px-6 py-8"><div className="card p-8 text-center text-sm text-slate-500">No encontramos ese encargo.</div></div>
      </ConsultingGate>
    );
  }

  const sel = stage ?? e.focus;
  const st = stageOf(sel);
  const state = e.stages[sel];
  const off = state === "not_contracted" || state === "not_applicable";
  const acts = activitiesOf(sel);
  const delivs = e.deliverables[sel] ?? [];
  const tip = INTELLIGENCE_DEMO[sel];

  return (
    <ConsultingGate back={{ href: "/consola/consultoria", label: "Volver a la cartera" }}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 page-in">
        {/* Encabezado */}
        <div className="flex flex-wrap items-start gap-3">
          <div>
            <div className="text-xs text-slate-400">{e.company}</div>
            <h1 className="text-2xl font-semibold leading-tight">{e.name}</h1>
            <div className="text-sm text-slate-500 mt-1">Responsable: {e.lead} · {e.status === "active" ? "Activo" : e.status === "paused" ? "En pausa" : "Cerrado"}</div>
          </div>
          <button type="button" onClick={() => setAi((v) => !v)} aria-expanded={ai}
            className={"ml-auto btn-ghost !py-1.5 text-sm " + (ai ? "!border-indigo/40 !bg-indigo-soft/50 text-indigo" : "")}>
            <Sparkles size={14} className="text-indigo" /> Métis Intelligence
          </button>
        </div>

        {/* Ruta */}
        <div className="card p-2 sm:p-4 mt-6">
          <StageRoute stages={e.stages} selected={sel} onSelect={(s) => { setStage(s); setOpen(null); }} />
        </div>

        <div className={"grid gap-5 mt-6 " + (ai ? "lg:grid-cols-[1fr_320px]" : "")}>
          <div className="space-y-5 min-w-0">
            {/* Etapa */}
            <section>
              <div className="flex flex-wrap items-baseline gap-x-3">
                <h2 className="text-xl font-semibold">{st.name}</h2>
                <span className="text-sm text-slate-500">{st.question}</span>
                <span className="text-xs text-slate-400 ml-auto">{st.weeks}</span>
              </div>
              <p className="text-sm text-slate-600 mt-2 max-w-3xl">{st.purpose}</p>
            </section>

            {off ? (
              <div className="card p-6 text-sm text-slate-500">
                <div className="font-medium text-ink">{STAGE_LABEL[state]}</div>
                <p className="mt-1">{state === "not_contracted" ? "Esta etapa no forma parte de este encargo. Se puede agregar después sin rehacer lo que ya está hecho." : "El cliente ya tenía esta parte resuelta; el encargo empieza en otra etapa."}</p>
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-indigo/20 bg-indigo-soft/40 px-5 py-4 flex flex-wrap items-center gap-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-indigo">Siguiente acción</div>
                    <div className="font-medium mt-0.5">{e.focus === sel ? e.nextAction : acts.find((a) => (e.work[a.id]?.state ?? "pending") !== "published" && (e.work[a.id]?.state ?? "pending") !== "validated")?.name ?? "Todo validado en esta etapa"}</div>
                  </div>
                  <button type="button" className="btn-primary ml-auto !py-1.5 text-sm" disabled title="Disponible en la primera versión funcional (P1)">Solicitar validación</button>
                </div>

                {/* Actividades */}
                <div className="card overflow-hidden">
                  <div className="px-5 pt-4 pb-2 flex items-center">
                    <h3 className="font-semibold">Actividades</h3>
                    <span className="ml-auto hidden sm:inline text-[11px] text-slate-400">Del documento rector · Methodology & Operating Framework</span>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {acts.map((a) => {
                      const w = e.work[a.id];
                      const s = w?.state ?? "pending";
                      const isOpen = open === a.id;
                      return (
                        <li key={a.id}>
                          <button type="button" onClick={() => setOpen(isOpen ? null : a.id)} aria-expanded={isOpen}
                            className="w-full flex items-center gap-3 px-5 py-3 text-left hover:bg-slate-50/70 focus:outline-none focus-visible:bg-slate-50">
                            <span className="flex-1 min-w-0">
                              <span className="block text-sm font-medium truncate">{a.name}</span>
                              <span className="block text-[11px] text-slate-400">{w?.owner ?? "Sin responsable"}{w?.due ? ` · ${w.due}` : ""}</span>
                            </span>
                            <WorkChip s={s} />
                            <ChevronDown size={15} className={"text-slate-400 transition-transform " + (isOpen ? "rotate-180" : "")} />
                          </button>
                          {isOpen && (
                            <div className="px-5 pb-4 grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm detail-in">
                              <div><div className="label">Objetivo</div><p className="text-slate-700">{a.objective}</p></div>
                              <div><div className="label">Criterio de terminado</div><p className="text-slate-700">{a.criterion}</p></div>
                              <div><div className="label">Insumos</div><p className="text-slate-600">{a.inputs}</p></div>
                              <div>
                                <div className="label">Herramienta y destino</div>
                                <p className="text-slate-600">{a.tool ? <span className="inline-flex items-center gap-1"><FileText size={12} /> {a.tool}</span> : "—"}</p>
                                {a.platform && <p className="text-slate-600 mt-0.5 inline-flex items-center gap-1"><ArrowRight size={12} /> {a.platform}</p>}
                              </div>
                              <div className="sm:col-span-2">
                                <div className="label">Evidencia</div>
                                {w?.evidence?.length ? (
                                  <ul className="space-y-1">{w.evidence.map((x) => <li key={x} className="flex items-center gap-1.5 text-slate-600"><Paperclip size={12} className="text-slate-400" /> {x}</li>)}</ul>
                                ) : <p className="text-slate-400">Aún sin evidencia.</p>}
                              </div>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Entregables y criterios */}
                <div className="grid gap-5 md:grid-cols-2">
                  <div className="card p-5">
                    <h3 className="font-semibold">Entregables</h3>
                    {delivs.length === 0 && <p className="text-sm text-slate-400 mt-2">Sin entregables en esta etapa.</p>}
                    <ul className="mt-3 space-y-3">
                      {delivs.map((d) => (
                        <li key={d.name} className="flex items-start gap-3">
                          <FileText size={16} className="text-slate-400 mt-0.5 shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium">{d.name}</div>
                            <div className="text-[11px] text-slate-400">{d.approver ? `Aprueba: ${d.approver}` : ""}{d.note ? ` · ${d.note}` : ""}</div>
                          </div>
                          <WorkChip s={d.state} />
                        </li>
                      ))}
                    </ul>
                    <p className="text-[11px] text-slate-400 mt-4">Aprobado no es publicado: publicar es una acción aparte, con vista previa de los cambios.</p>
                  </div>
                  <div className="card p-5">
                    <h3 className="font-semibold flex items-center gap-2"><BookOpen size={15} className="text-indigo" /> Criterios de aceptación</h3>
                    <ul className="mt-3 space-y-2 text-sm text-slate-600">
                      {st.acceptance.map((c) => <li key={c} className="flex gap-2"><span className="mt-2 h-1 w-1 rounded-full bg-indigo shrink-0" />{c}</li>)}
                    </ul>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Métis Intelligence */}
          {ai && (
            <aside className="card p-5 h-fit side-in" aria-label="Métis Intelligence">
              <div className="flex items-center gap-2">
                <Sparkles size={15} className="text-indigo" />
                <h3 className="font-semibold text-sm">Métis Intelligence</h3>
                <button type="button" onClick={() => setAi(false)} className="ml-auto text-slate-400 hover:text-ink" aria-label="Cerrar panel"><X size={15} /></button>
              </div>
              <div className="mt-2 rounded-lg bg-amber-soft/70 px-3 py-1.5 text-[11px] text-amber-900">Ejemplo de demostración. La IA aún no está conectada.</div>
              {tip && !off ? (
                <div className="mt-4 text-sm">
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="font-semibold uppercase tracking-wide text-slate-400">{tip.capability}</span>
                    <span className="chip bg-indigo-soft text-indigo !text-[10px]">{tip.kind}</span>
                  </div>
                  <p className="mt-2 text-slate-700">{tip.text}</p>
                  <div className="label mt-3">Propuesta</div>
                  <p className="text-slate-700">{tip.proposal}</p>
                  <div className="label mt-3">Base</div>
                  <p className="text-slate-500 text-[13px]">{tip.basis}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" className="btn-ghost !py-1 text-xs" disabled>Ver evidencia</button>
                    <button type="button" className="btn-ghost !py-1 text-xs" disabled>Llevar a borrador</button>
                    <button type="button" className="btn-ghost !py-1 text-xs" disabled>Descartar</button>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-4">Sólo lee y propone. Nunca aprueba, publica ni cambia datos oficiales.</p>
                </div>
              ) : <p className="text-sm text-slate-400 mt-4">Sin sugerencias para esta etapa.</p>}
            </aside>
          )}
        </div>
      </div>
    </ConsultingGate>
  );
}
