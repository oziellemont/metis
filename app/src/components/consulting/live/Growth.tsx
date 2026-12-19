"use client";
/**
 * Growth (Evolve): oportunidades comerciales priorizadas con ICE, ligadas a una LAE cuando aplica,
 * y experimentos con hipótesis, métrica, línea base, meta, responsable, resultado y decisión.
 * Es distinto del seguimiento estratégico (Strategic Review): aquí se busca dónde crecer y se prueba antes de escalar.
 */
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, FlaskConical, Plus, Trash2, TrendingUp } from "lucide-react";
import { db, run, type Experiment, type Opportunity, } from "@/lib/consulting/api";
import type { OfficialStrategy as OfficialStrategyLike } from "@/lib/consulting/rules";
import {
  DECISION_LABEL, decisionBlockers, ice, lift, LEVER_LABEL, OPP_LABEL, rankOpportunities, reachedTarget,
  type ExpDecision, type Lever, type OppStatus,
} from "@/lib/consulting/rules";
import { useConsulting } from "@/components/consulting/Gate";
import { clean, Empty, Err, fmtDate, Section, useRows, useWriter } from "./kit";

const Score = ({ label, v, on }: { label: string; v: number; on: (n: number) => void }) => (
  <label className="text-[11px] text-slate-500 flex items-center gap-1">{label}
    <select className="input !w-auto !py-0.5 !px-1 text-xs" value={v} onChange={(e) => on(+e.target.value)}>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select>
  </label>
);

export function Growth({ eng }: { eng: string }) {
  const { sb } = useConsulting();
  const o = useRows<Opportunity>("cw_opportunities", eng);
  const x = useRows<Experiment>("cw_experiments", eng);
  const w = useWriter("cw_opportunities", eng, o.reload);
  const [laes, setLaes] = useState<{ id: string; name: string }[]>([]);
  const [f, setF] = useState({ title: "", lever: "acquisition" as Lever, segment: "" });
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    if (!sb) return;
    run<OfficialStrategyLike>(db(sb).rpc("cw_official_strategy", { p_eng: eng })).then((r) => r.ok && setLaes(r.data.laes.map((l) => ({ id: l.id, name: l.name }))));
  }, [sb, eng]);
  const ranked = useMemo(() => rankOpportunities(o.data ?? []), [o.data]);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.title.trim()) return;
    if (await w.insert({ title: f.title.trim(), lever: f.lever, segment: clean(f.segment) })) setF({ ...f, title: "", segment: "" });
  };
  const exps = x.data ?? [];
  const running = exps.filter((e) => e.status === "running").length;

  return (
    <Section title="Growth: oportunidades y experimentos" hint="Dónde puede crecer la empresa y cómo probarlo antes de invertir en grande. Prioriza con ICE (impacto × confianza × facilidad), escribe la hipótesis, mide contra una línea base y decide: escalar, iterar, pausar o descartar."
      action={<div className="flex gap-1.5">{running > 0 && <span className="chip bg-indigo-soft text-indigo">{running} en curso</span>}<span className="chip bg-slate-100 text-slate-600">{ranked.length} oportunidades</span></div>}>
      <form onSubmit={add} className="grid gap-2 sm:grid-cols-[1fr_190px_170px_auto]">
        <input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Oportunidad (p. ej. Venta cruzada a clientes de mantenimiento)" maxLength={200} aria-label="Oportunidad" />
        <select className="input" value={f.lever} onChange={(e) => setF({ ...f, lever: e.target.value as Lever })} aria-label="Palanca">
          {Object.entries(LEVER_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input className="input" value={f.segment} onChange={(e) => setF({ ...f, segment: e.target.value })} placeholder="Segmento" maxLength={120} aria-label="Segmento" />
        <button className="btn-primary !py-2" disabled={w.busy}><Plus size={14} /> Agregar</button>
      </form>
      <Err msg={w.error || o.error || x.error} />
      {ranked.length === 0 && <div className="mt-3"><Empty>Todavía no hay oportunidades. Parte de los hallazgos del diagnóstico, de los datos de ventas o de lo que pide el mercado.</Empty></div>}
      <ol className="mt-3 space-y-2">
        {ranked.map((op, i) => {
          const isOpen = open === op.id;
          const mine = exps.filter((e) => e.opportunity_id === op.id);
          const closed = op.status === "adopted" || op.status === "discarded";
          return (
            <li key={op.id} className={"rounded-xl border " + (closed ? "border-dashed border-slate-200 opacity-75" : "border-slate-100")}>
              <div className="flex flex-wrap items-center gap-2 px-3 py-2.5">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-slate-100 text-[11px] font-semibold tabular-nums">{i + 1}</span>
                <div className="flex-1 min-w-[200px]">
                  <div className="text-sm font-medium">{op.title}</div>
                  <div className="text-[11px] text-slate-400">{LEVER_LABEL[op.lever]}{op.segment ? ` · ${op.segment}` : ""}{op.lae_id ? ` · ${laes.find((l) => l.id === op.lae_id)?.name ?? "LAE"}` : ""}</div>
                </div>
                <Score label="I" v={op.impact} on={(n) => w.update(op.id, { impact: n })} />
                <Score label="C" v={op.confidence} on={(n) => w.update(op.id, { confidence: n })} />
                <Score label="F" v={op.ease} on={(n) => w.update(op.id, { ease: n })} />
                <span className="chip bg-ink text-white tabular-nums" title="ICE = impacto × confianza × facilidad">{ice(op)}</span>
                <select className="input !w-auto !py-1 text-xs" value={op.status} onChange={(e) => w.update(op.id, { status: e.target.value as OppStatus })} aria-label="Estado">
                  {Object.entries(OPP_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <button className="btn-ghost !py-1 text-xs" onClick={() => setOpen(isOpen ? null : op.id)} aria-expanded={isOpen}><FlaskConical size={12} /> {mine.length} <ChevronDown size={12} className={isOpen ? "rotate-180" : ""} /></button>
              </div>
              {isOpen && (
                <div className="border-t border-slate-100 p-3 space-y-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label><span className="label">LAE a la que contribuye</span>
                      <select className="input !py-1.5" value={op.lae_id ?? ""} onChange={(e) => w.update(op.id, { lae_id: e.target.value || null })}>
                        <option value="">Ninguna</option>{laes.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                      </select></label>
                    <label><span className="label">Descripción</span>
                      <input className="input !py-1.5" defaultValue={op.description ?? ""} maxLength={2000} onBlur={(e) => e.target.value !== (op.description ?? "") && w.update(op.id, { description: clean(e.target.value) })} /></label>
                  </div>
                  {mine.map((e) => <ExperimentCard key={e.id} eng={eng} e={e} onChange={x.reload} />)}
                  <NewExperiment eng={eng} opp={op.id} onSaved={() => { x.reload(); if (op.status === "idea" || op.status === "prioritized") w.update(op.id, { status: "testing" }); }} />
                  <div className="flex justify-end"><button className="btn-ghost !py-1 text-xs text-coral" onClick={() => { if (confirm("¿Borrar la oportunidad y sus experimentos?")) w.remove(op.id); }}><Trash2 size={12} /> Borrar oportunidad</button></div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

function NewExperiment({ eng, opp, onSaved }: { eng: string; opp: string; onSaved: () => void }) {
  const w = useWriter("cw_experiments", eng, onSaved);
  const [f, setF] = useState({ hypothesis: "", metric: "", unit: "", baseline: "", target: "", owner: "", starts: "", ends: "" });
  const num = (s: string) => (s.trim() === "" ? null : Number(s));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.hypothesis.trim().length < 10 || !f.metric.trim()) { w.setError("Escribe la hipótesis (si hacemos X, pasa Y) y la métrica."); return; }
    if (await w.insert({ opportunity_id: opp, hypothesis: f.hypothesis.trim(), metric: f.metric.trim(), unit: clean(f.unit), baseline: num(f.baseline), target: num(f.target), owner: clean(f.owner), starts_on: f.starts || null, ends_on: f.ends || null }))
      setF({ hypothesis: "", metric: "", unit: "", baseline: "", target: "", owner: "", starts: "", ends: "" });
  };
  return (
    <form onSubmit={save} className="rounded-lg bg-slate-50 p-3 grid gap-2 sm:grid-cols-4">
      <div className="sm:col-span-4 text-[13px] font-medium flex items-center gap-1"><FlaskConical size={13} /> Nuevo experimento</div>
      <input className="input sm:col-span-4" value={f.hypothesis} onChange={(e) => setF({ ...f, hypothesis: e.target.value })} placeholder="Hipótesis: si ofrecemos el paquete anual a clientes de mantenimiento, el ticket promedio sube 15 %" maxLength={600} aria-label="Hipótesis" />
      <input className="input sm:col-span-2" value={f.metric} onChange={(e) => setF({ ...f, metric: e.target.value })} placeholder="Métrica (ticket promedio)" maxLength={160} aria-label="Métrica" />
      <input className="input" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} placeholder="Unidad ($, %, #)" maxLength={20} aria-label="Unidad" />
      <input className="input" value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })} placeholder="Responsable" maxLength={120} aria-label="Responsable" />
      <input className="input" inputMode="decimal" value={f.baseline} onChange={(e) => setF({ ...f, baseline: e.target.value })} placeholder="Línea base" aria-label="Línea base" />
      <input className="input" inputMode="decimal" value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} placeholder="Meta" aria-label="Meta" />
      <input className="input" type="date" value={f.starts} onChange={(e) => setF({ ...f, starts: e.target.value })} aria-label="Inicio" />
      <input className="input" type="date" value={f.ends} onChange={(e) => setF({ ...f, ends: e.target.value })} aria-label="Fin" />
      <div className="sm:col-span-4 flex justify-end"><button className="btn-primary !py-1.5 text-sm" disabled={w.busy}><Plus size={14} /> Guardar experimento</button></div>
      <div className="sm:col-span-4"><Err msg={w.error} /></div>
    </form>
  );
}

function ExperimentCard({ eng, e, onChange }: { eng: string; e: Experiment; onChange: () => void }) {
  const w = useWriter("cw_experiments", eng, onChange);
  const [result, setResult] = useState(e.result == null ? "" : String(e.result));
  const [learning, setLearning] = useState(e.learning ?? "");
  const l = lift(e.baseline, e.result);
  const hit = reachedTarget(e.baseline, e.target, e.result);
  const blockers = decisionBlockers({ status: e.status, result: e.result, learning: e.learning });
  return (
    <div className="rounded-lg border border-slate-100 p-3 space-y-2">
      <div className="flex flex-wrap items-start gap-2">
        <div className="flex-1 min-w-[200px] text-sm"><b>Hipótesis:</b> {e.hypothesis}</div>
        {e.decision && <span className={"chip " + (e.decision === "scale" ? "bg-mint-soft text-sob" : e.decision === "discard" ? "bg-coral-soft text-coral" : "bg-amber-soft text-amber-800")}>{DECISION_LABEL[e.decision]}</span>}
        <select className="input !w-auto !py-1 text-xs" value={e.status} onChange={(ev) => w.update(e.id, { status: ev.target.value })} aria-label="Estado" disabled={!!e.decision}>
          <option value="designed">Diseñado</option><option value="running">En curso</option><option value="finished">Terminado</option>
        </select>
        <button className="p-1 text-slate-300 hover:text-coral" aria-label="Borrar experimento" onClick={() => { if (confirm("¿Borrar este experimento?")) w.remove(e.id); }}><Trash2 size={13} /></button>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-slate-600">
        <span>{e.metric}{e.unit ? ` (${e.unit})` : ""}</span>
        <span>Base: <b className="tabular-nums">{e.baseline ?? "—"}</b></span>
        <span>Meta: <b className="tabular-nums">{e.target ?? "—"}</b></span>
        <span>Resultado: <b className="tabular-nums">{e.result ?? "—"}</b>{l != null && <span className={l >= 0 ? "text-sob" : "text-coral"}> ({l > 0 ? "+" : ""}{l} %)</span>}</span>
        {hit != null && <span className={hit ? "text-sob" : "text-amber-800"}>{hit ? "Alcanzó la meta" : "No alcanzó la meta"}</span>}
        <span>{e.owner ?? "Sin responsable"} · {fmtDate(e.starts_on)} → {fmtDate(e.ends_on)}</span>
      </div>
      {!e.decision && (
        <div className="grid gap-2 sm:grid-cols-[140px_1fr_auto]">
          <input className="input !py-1.5" inputMode="decimal" value={result} onChange={(ev) => setResult(ev.target.value)} placeholder="Resultado" aria-label="Resultado" />
          <input className="input !py-1.5" value={learning} onChange={(ev) => setLearning(ev.target.value)} placeholder="Qué aprendimos" maxLength={2000} aria-label="Aprendizaje" />
          <button className="btn-ghost !py-1.5 text-xs" onClick={() => w.update(e.id, { result: result.trim() === "" ? null : Number(result), learning: clean(learning) })}><TrendingUp size={12} /> Guardar</button>
        </div>
      )}
      {e.decision ? (
        e.learning && <p className="text-[13px] text-slate-600"><b>Aprendizaje:</b> {e.learning}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] text-slate-500">Decidir:</span>
          {(Object.keys(DECISION_LABEL) as ExpDecision[]).map((d) => (
            <button key={d} className="btn-ghost !py-1 text-xs" disabled={blockers.length > 0} onClick={() => w.update(e.id, { decision: d })}>{DECISION_LABEL[d]}</button>
          ))}
          {blockers.length > 0 && <span className="text-[11px] text-slate-400">{blockers.join(" · ")}</span>}
        </div>
      )}
      <Err msg={w.error} />
    </div>
  );
}
