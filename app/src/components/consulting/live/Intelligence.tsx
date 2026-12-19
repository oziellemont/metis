"use client";
/**
 * Métis Intelligence (P2) · panel lateral del encargo.
 *
 * - Muestra si la IA está disponible y, si no, por qué (apagada, sin autorización de la empresa, sin llave, sin migración).
 * - Una capacidad por etapa: Diagnóstico en Discover y revisión de Estrategia en Design. Las demás aparecen como «próximamente».
 * - Cada punto dice si es regla comprobada, síntesis respaldada o hipótesis, y cita sus fuentes.
 * - La IA no escribe nada: el consultor decide si un punto le sirvió, si lo descarta o si lo convierte en un hallazgo
 *   (que nace como hipótesis, fuera del reporte, para que lo revise).
 */
import { useCallback, useEffect, useState } from "react";
import { Check, ChevronDown, ChevronRight, Loader2, Sparkles, X } from "lucide-react";
import { useConsulting } from "@/components/consulting/Gate";
import type { StageId } from "@/lib/consulting/demo";
import { db, run } from "@/lib/consulting/api";
import { AI_CAPABILITIES, AI_NEXT, POINT_HINT, POINT_LABEL, aiError, usd, type AiPoint, type AiRef, type AiResult } from "@/lib/consulting/ai";
import { Err, fmtDate } from "./kit";

interface Status { global_enabled: boolean; tenant_enabled: boolean; cap_usd: number; spent_usd: number; global_left: number; authorized_at: string | null; authorized_by: string | null; model: string }
export interface AiRun {
  id: string; capability: "diagnosis" | "strategy"; stage: StageId; status: "running" | "ok" | "error"; sources: AiRef[]; result: AiResult | null;
  cost_usd: number | null; latency_ms: number | null; error: string | null; decision: "useful" | "discarded" | null; applied: number[] | null; created_at: string;
}

const TONE: Record<AiPoint["tipo"], string> = {
  regla: "bg-slate-100 text-slate-600",
  sintesis: "bg-mint-soft text-sob",
  hipotesis: "bg-amber-soft text-[#9a6408]",
};

export function Intelligence({ eng, stage, onClose, onFinding }: { eng: string; stage: StageId; onClose: () => void; onFinding?: () => void }) {
  const { sb } = useConsulting();
  const [st, setSt] = useState<Status | null>(null);
  const [server, setServer] = useState<boolean | null>(null);
  const [runs, setRuns] = useState<AiRun[]>([]);
  const [err, setErr] = useState("");
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!sb) return;
    const s = await db(sb).rpc("cw_ai_status", { p_eng: eng });
    if (s.error) { if (/PGRST202|could not find|does not exist|schema cache/i.test(s.error.message)) setMissing(true); else setErr(aiError(s.error.message)); return; }
    setSt(s.data as Status);
    const r = await run<AiRun[]>(db(sb).from("cw_ai_runs").select("id,capability,stage,status,sources,result,cost_usd,latency_ms,error,decision,applied,created_at")
      .eq("engagement_id", eng).order("created_at", { ascending: false }).limit(20));
    if (r.ok) { setRuns(r.data); setOpen((o) => o ?? r.data.find((x) => x.status === "ok")?.id ?? null); }
  }, [sb, eng]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { fetch("/api/consultoria/ia").then((r) => r.json()).then((j) => setServer(Boolean(j.configured))).catch(() => setServer(false)); }, []);

  const cap = AI_CAPABILITIES.find((c) => c.stage === stage);
  const reason = missing ? "Falta correr la migración 0037 en Supabase."
    : !st ? null
    : !st.global_enabled ? "Métis Intelligence está apagada para toda la plataforma. Se enciende desde la Consola, en Consultoría › IA."
    : !st.tenant_enabled ? "La empresa todavía no autoriza el uso de IA sobre su información. Lo puede hacer el responsable de la empresa en Validaciones, o el administrador con el registro de cómo lo autorizó."
    : server === false ? "Falta configurar la llave de OpenAI de Mêtis Align en el servidor."
    : null;
  const left = st ? Math.max(0, Number(st.cap_usd) - Number(st.spent_usd)) : 0;

  const ask = async () => {
    if (!cap) return;
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/consultoria/ia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eng, capability: cap.id }) });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string; run_id?: string };
      if (!j.ok) setErr(j.error ?? "No se pudo completar la consulta.");
      else setOpen(j.run_id ?? null);
    } catch { setErr("No hubo conexión con el servidor."); }
    setBusy(false);
    load();
  };

  return (
    <aside className="card p-5 h-fit side-in" aria-label="Métis Intelligence">
      <div className="flex items-center gap-2">
        <Sparkles size={15} className="text-indigo" />
        <h3 className="font-semibold text-sm">Métis Intelligence</h3>
        <button type="button" onClick={onClose} className="ml-auto text-slate-400 hover:text-ink" aria-label="Cerrar panel"><X size={15} /></button>
      </div>

      {st && !missing && (
        <div className="mt-3 text-[12px] text-slate-500">
          <div className="flex justify-between gap-2"><span>Gasto de la empresa en el mes</span><span className="tabular-nums whitespace-nowrap">{Number(st.spent_usd).toFixed(2)} / {usd(st.cap_usd)}</span></div>
          <div className="mt-1 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full bg-indigo" style={{ width: `${Math.min(100, (Number(st.spent_usd) / Math.max(Number(st.cap_usd), 0.01)) * 100)}%` }} /></div>
          {st.tenant_enabled && st.authorized_at && <div className="mt-1 text-[11px] text-slate-400">Autorizada {st.authorized_by ? `por ${st.authorized_by} ` : ""}el {fmtDate(st.authorized_at)}</div>}
        </div>
      )}

      {reason ? (
        <p className="text-sm text-slate-600 mt-3 rounded-lg bg-slate-50 p-3">{reason}</p>
      ) : cap ? (
        <div className="mt-3">
          <p className="text-[13px] text-slate-600">{cap.hint}</p>
          <button type="button" className="btn-primary w-full mt-3 !py-2 text-sm" disabled={busy || !st || left <= 0} onClick={ask}>
            {busy ? <><Loader2 size={14} className="animate-spin" /> Analizando…</> : cap.action}
          </button>
          {busy && <p className="text-[11px] text-slate-400 mt-1">Puede tardar hasta un minuto.</p>}
          {st && left <= 0 && <p className="text-[12px] text-coral mt-1">La empresa llegó a su tope mensual.</p>}
        </div>
      ) : (
        <p className="text-sm text-slate-600 mt-3">En esta etapa todavía no hay una capacidad de IA. Funciona en Discover (Diagnóstico) y Design (revisión de Estrategia).</p>
      )}
      <Err msg={err} />

      {runs.length > 0 && (
        <div className="mt-5 space-y-2">
          <div className="text-[11px] uppercase tracking-wide text-slate-400">Consultas</div>
          {runs.map((r) => <RunCard key={r.id} r={r} eng={eng} open={open === r.id} onToggle={() => setOpen(open === r.id ? null : r.id)} onChange={load} onFinding={onFinding} />)}
        </div>
      )}

      <div className="mt-5 border-t border-slate-100 pt-3">
        <div className="text-[11px] uppercase tracking-wide text-slate-400">Próximamente</div>
        <ul className="mt-1 text-[12px] text-slate-400 space-y-0.5">{AI_NEXT.map((n) => <li key={n}>{n}</li>)}</ul>
      </div>
      <p className="text-[11px] text-slate-400 mt-3">Sólo lee y propone. Nunca aprueba, publica ni cambia datos oficiales; tú decides qué se usa.</p>
    </aside>
  );
}

function RunCard({ r, eng, open, onToggle, onChange, onFinding }: { r: AiRun; eng: string; open: boolean; onToggle: () => void; onChange: () => void; onFinding?: () => void }) {
  const { sb } = useConsulting();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<number | string | null>(null);
  const name = AI_CAPABILITIES.find((c) => c.id === r.capability)?.name ?? r.capability;
  const refs = new Map((Array.isArray(r.sources) ? r.sources : []).map((s) => [s.ref, s]));
  const applied = new Set(r.applied ?? []);

  const decide = async (decision: "useful" | "discarded", item: number | null = null) => {
    if (!sb) return false;
    const q = await db(sb).rpc("cw_ai_decide", { p_run: r.id, p_decision: decision, p_item: item });
    if (q.error) { setErr(aiError(q.error.message)); return false; }
    setErr(""); onChange(); return true;
  };
  const toFinding = async (p: AiPoint, i: number) => {
    if (!sb) return;
    setBusy(i);
    const statement = (p.titulo + (p.texto ? ". " + p.texto : "")).slice(0, 500);
    const ins = await db(sb).from("cw_findings").insert({ engagement_id: eng, statement, kind: "hypothesis", impact: "medium", included: false, uncertainty: "Propuesta de Métis Intelligence. Falta comprobar con evidencia." }).select("id").single();
    if (ins.error) { setErr(aiError(ins.error.message)); setBusy(null); return; }
    const ev = p.fuentes.map((f) => refs.get(f)).filter((x): x is AiRef => !!x && x.kind === "evidence");
    if (ev.length) await db(sb).from("cw_finding_evidence").insert(ev.map((x) => ({ finding_id: ins.data.id, evidence_id: x.id })));
    await decide("useful", i);
    setBusy(null);
    onFinding?.();
  };

  return (
    <div className="rounded-xl border border-slate-200">
      <button type="button" onClick={onToggle} className="w-full flex items-center gap-2 px-3 py-2 text-left text-[13px]">
        {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        <span className="font-medium">{name}</span>
        <span className="text-slate-400">{fmtDate(r.created_at)}</span>
        <span className="ml-auto text-[11px] text-slate-400">
          {r.status === "running" ? "en curso" : r.status === "error" ? "falló" : r.decision === "useful" ? "útil" : r.decision === "discarded" ? "descartada" : "sin revisar"}
        </span>
      </button>
      {open && (
        <div className="px-3 pb-3 text-[13px]">
          {r.status === "error" && <p className="text-slate-500">No se completó ({r.error ?? "error"}). Se cobró sólo lo que se usó: {usd(r.cost_usd)}.</p>}
          {r.status === "running" && <p className="text-slate-500">Esta consulta sigue en curso.</p>}
          {r.status === "ok" && r.result && (
            <>
              {r.result.resumen && <p className="text-slate-700">{r.result.resumen}</p>}
              {r.result.abstencion && <p className="mt-2 rounded-lg bg-amber-soft p-2 text-[#7a5006]">La IA no quiso concluir: {r.result.abstencion}</p>}
              <ol className="mt-3 space-y-2">
                {r.result.puntos.map((p, i) => (
                  <li key={i} className={"rounded-lg border p-2.5 " + (applied.has(i) ? "border-mint/40 bg-mint-soft/40" : "border-slate-100")}>
                    <span className={"chip !text-[10px] " + TONE[p.tipo]} title={POINT_HINT[p.tipo]}>{POINT_LABEL[p.tipo]}</span>
                    <div className="font-medium leading-snug mt-1">{p.titulo}</div>
                    {p.texto && <p className="mt-1 text-slate-600">{p.texto}</p>}
                    {p.propuesta && <p className="mt-1 text-slate-600"><span className="text-slate-400">Siguiente paso: </span>{p.propuesta}</p>}
                    {p.fuentes.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {p.fuentes.map((f) => <span key={f} className="chip !text-[10px] bg-indigo-soft/60 text-indigo" title={refs.get(f)?.label ?? f}>{f} · {(refs.get(f)?.label ?? "").slice(0, 28) || "fuente"}</span>)}
                      </div>
                    )}
                    {r.capability === "diagnosis" && p.tipo !== "regla" && (
                      <div className="mt-2">
                        {applied.has(i)
                          ? <span className="text-[11px] text-sob inline-flex items-center gap-1"><Check size={12} /> Usado</span>
                          : <button type="button" className="text-[11px] text-indigo hover:underline disabled:opacity-50" disabled={busy !== null} onClick={() => toFinding(p, i)}>
                              {busy === i ? "Guardando…" : "Convertir en hallazgo (hipótesis)"}
                            </button>}
                      </div>
                    )}
                    {r.capability === "strategy" && p.tipo !== "regla" && !applied.has(i) && (
                      <button type="button" className="mt-2 text-[11px] text-indigo hover:underline" onClick={() => decide("useful", i)}>Lo voy a usar</button>
                    )}
                    {r.capability === "strategy" && applied.has(i) && <span className="mt-2 text-[11px] text-sob inline-flex items-center gap-1"><Check size={12} /> Lo vas a usar</span>}
                  </li>
                ))}
              </ol>
              {r.result.faltantes.length > 0 && (
                <div className="mt-3"><div className="text-[11px] uppercase tracking-wide text-slate-400">Información que falta</div>
                  <ul className="mt-1 list-disc pl-4 text-slate-600 space-y-0.5">{r.result.faltantes.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
              )}
              {r.result.riesgos.length > 0 && (
                <div className="mt-3"><div className="text-[11px] uppercase tracking-wide text-slate-400">Riesgos</div>
                  <ul className="mt-1 list-disc pl-4 text-slate-600 space-y-0.5">{r.result.riesgos.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
              )}
              <div className="mt-3 flex items-center gap-2">
                <button type="button" className={"btn-ghost !py-1 text-[12px] " + (r.decision === "useful" ? "!border-mint/40 text-sob" : "")} onClick={() => decide("useful")}>Útil</button>
                <button type="button" className={"btn-ghost !py-1 text-[12px] " + (r.decision === "discarded" ? "!border-coral/40 text-coral" : "")} onClick={() => decide("discarded")}>Descartar</button>
                <span className="ml-auto text-[11px] text-slate-400 tabular-nums">{usd(r.cost_usd)}{r.latency_ms ? ` · ${Math.round(r.latency_ms / 1000)} s` : ""}</span>
              </div>
            </>
          )}
          <Err msg={err} />
        </div>
      )}
    </div>
  );
}
