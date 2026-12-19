"use client";
/**
 * Encargo en vivo (P1). Lee el encargo, el equipo y la evidencia, y arma cada etapa con sus herramientas:
 * Discover (solicitudes, entrevistas, Índice del equipo, hallazgos, evidencia), Design (Blueprint con validación),
 * Align y Execute (actividades, entregables, decisiones) y Evolve (Growth: oportunidades y experimentos).
 * Cada etapa tiene además sus presentaciones (D2): fotografías de los datos con fecha de corte.
 * Todo lo guarda la base con sus reglas; esta pantalla no decide permisos, sólo los refleja.
 */
import { useCallback, useEffect, useState } from "react";
import { BookOpen, Sparkles, X } from "lucide-react";
import { useConsulting } from "@/components/consulting/Gate";
import { StageRoute } from "@/components/consulting/StageRoute";
import { STAGE_LABEL, stageOf, type StageId, type StageState } from "@/lib/consulting/demo";
import { focusStage } from "@/lib/consulting/rules";
import { db, run, type EngagementRow, type Evidence, type People } from "@/lib/consulting/api";
import { Err, useRows } from "./kit";
import { EvidenceLibrary } from "./Evidence";
import { Findings, IndexTool, InfoRequests, Interviews } from "./Discover";
import { Deliverables } from "./Deliverables";
import { Activities, Decisions } from "./Work";
import { Growth } from "./Growth";
import { Decks } from "./Decks";

const STATES: StageState[] = ["pending", "in_progress", "completed", "not_contracted", "not_applicable"];
const STATUS: Record<EngagementRow["status"], string> = { active: "Activo", paused: "En pausa", closed: "Cerrado" };

export function LiveEngagement({ id }: { id: string }) {
  const { sb } = useConsulting();
  const [e, setE] = useState<EngagementRow | null>(null);
  const [people, setPeople] = useState<People | null>(null);
  const [err, setErr] = useState("");
  const [missing, setMissing] = useState(false);
  const [stage, setStage] = useState<StageId | null>(null);
  const [ai, setAi] = useState(false);
  const ev = useRows<Evidence>("cw_evidence", id);

  const loadEng = useCallback(async () => {
    if (!sb) return;
    const r = await run<EngagementRow | null>(db(sb).from("cw_engagements").select("id,tenant_id,name,kind,status,stages,starts_on,ends_on,exec_team_size").eq("id", id).maybeSingle());
    if (!r.ok) setErr(r.error); else if (!r.data) setMissing(true); else { setE(r.data); setErr(""); }
  }, [sb, id]);
  const loadPeople = useCallback(async () => {
    if (!sb) return;
    const r = await run<People>(db(sb).rpc("cw_engagement_people", { p_eng: id }));
    if (r.ok) setPeople(r.data); else setErr(r.error);
  }, [sb, id]);
  useEffect(() => { loadEng(); loadPeople(); }, [loadEng, loadPeople]);

  const patchEng = async (patch: Partial<EngagementRow>) => {
    if (!sb) return;
    const r = await run(db(sb).from("cw_engagements").update(patch).eq("id", id));
    if (!r.ok) setErr(r.error); else loadEng();
  };

  if (missing) return <div className="max-w-6xl mx-auto px-6 py-8"><div className="card p-8 text-center text-sm text-slate-500">No encontramos ese encargo o no lo tienes asignado.</div></div>;
  if (!e) return <div className="max-w-6xl mx-auto px-6 py-8 text-sm text-slate-500">{err ? <span className="text-coral">{err}</span> : "Cargando…"}</div>;

  const sel = stage ?? focusStage(e.stages);
  const st = stageOf(sel);
  const state = e.stages[sel];
  const off = state === "not_contracted" || state === "not_applicable";
  const lead = !!people?.me.lead || !!people?.me.platform_admin;
  const evidence = ev.data ?? [];
  const leadName = people?.team.find((t) => t.role === "lead");

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 page-in">
      <div className="flex flex-wrap items-start gap-3">
        <div>
          <div className="text-xs text-slate-400">{people?.tenant_name ?? ""}</div>
          <h1 className="text-2xl font-semibold leading-tight">{e.name}</h1>
          <div className="text-sm text-slate-500 mt-1">
            Responsable: {leadName ? (leadName.name ?? leadName.email) : "—"} · {STATUS[e.status]}
            {people && !people.me.can_publish && <span className="ml-2 chip bg-slate-100 text-slate-500">Sin permiso de publicar</span>}
          </div>
        </div>
        <button type="button" onClick={() => setAi((v) => !v)} aria-expanded={ai}
          className={"ml-auto btn-ghost !py-1.5 text-sm " + (ai ? "!border-indigo/40 !bg-indigo-soft/50 text-indigo" : "")}>
          <Sparkles size={14} className="text-indigo" /> Métis Intelligence
        </button>
      </div>
      <Err msg={err} />

      <div className="card p-2 sm:p-4 mt-6">
        <StageRoute stages={e.stages} selected={sel} onSelect={setStage} />
      </div>

      <div className={"grid gap-5 mt-6 " + (ai ? "lg:grid-cols-[1fr_300px]" : "")}>
        <div className="space-y-5 min-w-0">
          <section>
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h2 className="text-xl font-semibold">{st.name}</h2>
              <span className="text-sm text-slate-500">{st.question}</span>
              {lead ? (
                <label className="ml-auto text-xs text-slate-500 flex items-center gap-2">Estado de la etapa
                  <select className="input !py-1 !w-auto text-xs" value={state}
                    onChange={(x) => patchEng({ stages: { ...e.stages, [sel]: x.target.value as StageState } })}>
                    {STATES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
                  </select>
                </label>
              ) : <span className="text-xs text-slate-400 ml-auto">{STAGE_LABEL[state]}</span>}
            </div>
            <p className="text-sm text-slate-600 mt-2 max-w-3xl">{st.purpose}</p>
          </section>

          {off ? (
            <div className="card p-6 text-sm text-slate-500">
              <div className="font-medium text-ink">{STAGE_LABEL[state]}</div>
              <p className="mt-1">{state === "not_contracted" ? "Esta etapa no forma parte de este encargo. El líder puede activarla después sin rehacer lo hecho." : "El cliente ya tenía esta parte resuelta; el encargo empieza en otra etapa."}</p>
            </div>
          ) : (
            <>
              {sel === "discover" && (
                <>
                  <InfoRequests eng={id} />
                  <Interviews eng={id} onEvidence={ev.reload} />
                  <IndexTool eng={id} e={e} onTeamSize={(n) => patchEng({ exec_team_size: n })} />
                  <Findings eng={id} evidence={evidence} />
                  <EvidenceLibrary eng={id} items={evidence} onChange={ev.reload} />
                </>
              )}
              {sel === "evolve" && <Growth eng={id} />}
              <Deliverables eng={id} stage={sel} people={people} onPeople={loadPeople} />
              <Activities eng={id} stage={sel} evidence={evidence} onEvidence={ev.reload} people={people} />
              {sel !== "discover" && <Decisions eng={id} stage={sel} />}
              <Decks eng={id} stage={sel} people={people} />
              <div className="card p-5">
                <h3 className="font-semibold flex items-center gap-2"><BookOpen size={15} className="text-indigo" /> Criterios de aceptación</h3>
                <ul className="mt-3 space-y-2 text-sm text-slate-600">
                  {st.acceptance.map((c) => <li key={c} className="flex gap-2"><span className="mt-2 h-1 w-1 rounded-full bg-indigo shrink-0" />{c}</li>)}
                </ul>
              </div>
            </>
          )}
        </div>

        {ai && (
          <aside className="card p-5 h-fit side-in" aria-label="Métis Intelligence">
            <div className="flex items-center gap-2">
              <Sparkles size={15} className="text-indigo" />
              <h3 className="font-semibold text-sm">Métis Intelligence</h3>
              <button type="button" onClick={() => setAi(false)} className="ml-auto text-slate-400 hover:text-ink" aria-label="Cerrar panel"><X size={15} /></button>
            </div>
            <p className="text-sm text-slate-600 mt-3">La IA se conecta en la siguiente fase, cuando la empresa la autorice. Cada empresa podrá activarla o apagarla, con un tope mensual de gasto.</p>
            <p className="text-[11px] text-slate-400 mt-3">Sólo leerá y propondrá. Nunca aprobará, publicará ni cambiará datos oficiales.</p>
          </aside>
        )}
      </div>
    </div>
  );
}
