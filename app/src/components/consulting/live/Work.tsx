"use client";
/** Actividades de la etapa (plantilla del documento rector) con estado, responsable, fecha, criterio, evidencia y notas; y bitácora de decisiones. */
import { useState } from "react";
import { BookOpen, Check, ChevronDown, Plus, Trash2 } from "lucide-react";
import { activitiesOf, type StageId } from "@/lib/consulting/demo";
import type { Activity, Decision, Evidence, Note, People } from "@/lib/consulting/api";
import { useConsulting } from "@/components/consulting/Gate";
import { clean, Empty, Err, fmtDate, Section, useRows, useWriter } from "./kit";
import { EvidenceForm, EvidenceList } from "./Evidence";

const STATE_LABEL: Record<Activity["state"], string> = { pending: "Pendiente", in_progress: "En curso", done: "Hecha", not_applicable: "No aplica" };
const STATE_TONE: Record<Activity["state"], string> = { pending: "bg-slate-100 text-slate-500", in_progress: "bg-indigo-soft text-indigo", done: "bg-mint-soft text-sob", not_applicable: "bg-slate-50 text-slate-400" };

export function Activities({ eng, stage, evidence, onEvidence, people }: { eng: string; stage: StageId; evidence: Evidence[]; onEvidence: () => void; people: People | null }) {
  const r = useRows<Activity>("cw_activities", eng);
  const w = useWriter("cw_activities", eng, r.reload);
  const notes = useRows<Note>("cw_notes", eng);
  const [open, setOpen] = useState<string | null>(null);
  const templates = activitiesOf(stage);
  const byTpl = new Map((r.data ?? []).map((a) => [a.template_id, a]));

  /** La fila se crea la primera vez que se toca una actividad (no se llenan tablas de antemano). */
  const patch = async (tpl: string, p: Partial<Activity>) => {
    const a = byTpl.get(tpl);
    if (a) return w.update(a.id, p);
    return w.insert({ template_id: tpl, stage, ...p });
  };
  const doneN = templates.filter((t) => byTpl.get(t.id)?.state === "done" || byTpl.get(t.id)?.state === "not_applicable").length;

  return (
    <Section title="Actividades" hint="Salen del método métis. Cada una tiene un criterio de terminado: márcalo cuando se cumpla y deja la evidencia que lo respalda."
      action={<span className="chip bg-slate-100 text-slate-600">{doneN} de {templates.length}</span>}>
      <Err msg={w.error || r.error} />
      <ul className="space-y-2">
        {templates.map((t) => {
          const a = byTpl.get(t.id);
          const st = a?.state ?? "pending";
          const isOpen = open === t.id;
          const ev = evidence.filter((e) => a && e.activity_id === a.id);
          const ns = (notes.data ?? []).filter((n) => a && n.activity_id === a.id);
          return (
            <li key={t.id} className="rounded-xl border border-slate-100">
              <button className="w-full flex items-center gap-2 px-3 py-2.5 text-left" onClick={() => setOpen(isOpen ? null : t.id)} aria-expanded={isOpen}>
                <span className={"grid h-5 w-5 place-items-center rounded-full border shrink-0 " + (st === "done" ? "bg-sob border-sob text-white" : "border-slate-300")}>{st === "done" && <Check size={12} />}</span>
                <span className={"text-sm flex-1 " + (st === "not_applicable" ? "line-through text-slate-400" : "font-medium")}>{t.name}</span>
                {ev.length > 0 && <span className="text-[11px] text-slate-400">{ev.length} evid.</span>}
                {a?.due_on && <span className="text-[11px] text-slate-400 hidden sm:inline">{fmtDate(a.due_on)}</span>}
                <span className={"chip " + STATE_TONE[st]}>{STATE_LABEL[st]}</span>
                <ChevronDown size={14} className={"text-slate-400 transition-transform " + (isOpen ? "rotate-180" : "")} />
              </button>
              {isOpen && (
                <div className="border-t border-slate-100 p-3 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2 text-[13px]">
                    <div><div className="label">Objetivo</div><p className="text-slate-700">{t.objective}</p></div>
                    <div><div className="label">Insumos</div><p className="text-slate-700">{t.inputs}</p></div>
                    {t.tool && <div><div className="label">Herramienta</div><p className="text-slate-700 flex items-center gap-1"><BookOpen size={12} /> {t.tool}</p></div>}
                    {t.platform && <div><div className="label">Dónde queda lo oficial</div><p className="text-slate-700">{t.platform}</p></div>}
                  </div>
                  <div className="flex flex-wrap items-end gap-3">
                    <label><span className="label">Estado</span>
                      <select className="input !py-1.5" value={st} onChange={(e) => patch(t.id, { state: e.target.value as Activity["state"] })}>
                        {Object.entries(STATE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select></label>
                    <label><span className="label">Responsable</span>
                      <select className="input !py-1.5" value={a?.owner_id ?? ""} onChange={(e) => patch(t.id, { owner_id: e.target.value || null })}>
                        <option value="">Sin asignar</option>
                        {(people?.team ?? []).map((p) => <option key={p.user_id} value={p.user_id}>{p.name ?? p.email}</option>)}
                      </select></label>
                    <label><span className="label">Fecha</span>
                      <input className="input !py-1.5" type="date" value={a?.due_on ?? ""} onChange={(e) => patch(t.id, { due_on: e.target.value || null })} /></label>
                  </div>
                  <label className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[13px]">
                    <input type="checkbox" className="mt-0.5" checked={a?.criterion_met ?? false} onChange={(e) => patch(t.id, { criterion_met: e.target.checked })} />
                    <span><b>Criterio de terminado:</b> {t.criterion}</span>
                  </label>
                  <div>
                    <div className="label">Evidencia de esta actividad</div>
                    {a ? <>
                      <EvidenceList eng={eng} items={ev} onChange={onEvidence} />
                      <div className="mt-2 rounded-lg bg-slate-50 p-3"><EvidenceForm eng={eng} activityId={a.id} onSaved={onEvidence} /></div>
                    </> : <p className="text-[13px] text-slate-500">Cambia el estado o asigna un responsable para empezar a registrar evidencia.</p>}
                  </div>
                  {a && <Notes eng={eng} activityId={a.id} items={ns} onChange={notes.reload} />}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function Notes({ eng, activityId, items, onChange }: { eng: string; activityId: string; items: Note[]; onChange: () => void }) {
  const { userId, isAdmin } = useConsulting();
  const w = useWriter("cw_notes", eng, onChange);
  const [body, setBody] = useState("");
  return (
    <div>
      <div className="label">Notas internas (sólo el equipo consultor)</div>
      <ul className="space-y-1.5">
        {items.map((n) => (
          <li key={n.id} className="rounded-lg bg-amber-soft/40 px-3 py-2 text-[13px] flex gap-2">
            <span className="flex-1 whitespace-pre-line">{n.body}</span>
            <span className="text-[11px] text-slate-400 shrink-0">{fmtDate(n.created_at)}</span>
            {(n.author_id === userId || isAdmin) && <button className="text-slate-300 hover:text-coral" aria-label="Borrar nota" onClick={() => w.remove(n.id)}><Trash2 size={12} /></button>}
          </li>
        ))}
      </ul>
      <div className="flex gap-2 mt-2">
        <input className="input" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Agregar nota" maxLength={8000} aria-label="Nota" />
        <button className="btn-ghost !py-2 text-sm" disabled={!body.trim()} onClick={async () => { if (await w.insert({ activity_id: activityId, body: body.trim(), author_id: userId })) setBody(""); }}><Plus size={14} /></button>
      </div>
      <Err msg={w.error} />
    </div>
  );
}

export function Decisions({ eng, stage }: { eng: string; stage: StageId }) {
  const r = useRows<Decision>("cw_decisions", eng);
  const w = useWriter("cw_decisions", eng, r.reload);
  const [f, setF] = useState({ title: "", decision: "", rationale: "", by: "", on: "" });
  const list = (r.data ?? []).filter((d) => d.stage === stage).reverse();
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.title.trim() || !f.decision.trim()) { w.setError("Escribe el tema y lo que se decidió."); return; }
    if (await w.insert({ stage, title: f.title.trim(), decision: f.decision.trim(), rationale: clean(f.rationale), decided_by: clean(f.by), decided_on: f.on || null }))
      setF({ title: "", decision: "", rationale: "", by: "", on: "" });
  };
  return (
    <Section title="Bitácora de decisiones" hint="Qué se decidió en cada taller, por qué y quién lo decidió. Sirve para defender el Blueprint y para no volver a discutir lo mismo.">
      <form onSubmit={add} className="grid gap-2 sm:grid-cols-2">
        <input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Tema (p. ej. Horizonte de la MEGA)" maxLength={200} aria-label="Tema" />
        <input className="input" value={f.decision} onChange={(e) => setF({ ...f, decision: e.target.value })} placeholder="Lo que se decidió" maxLength={2000} aria-label="Decisión" />
        <input className="input sm:col-span-2" value={f.rationale} onChange={(e) => setF({ ...f, rationale: e.target.value })} placeholder="Por qué (alternativas descartadas, datos que pesaron)" maxLength={2000} aria-label="Razón" />
        <input className="input" value={f.by} onChange={(e) => setF({ ...f, by: e.target.value })} placeholder="Quién decidió" maxLength={120} aria-label="Quién decidió" />
        <div className="flex gap-2"><input className="input" type="date" value={f.on} onChange={(e) => setF({ ...f, on: e.target.value })} aria-label="Fecha" />
          <button className="btn-primary !py-2" disabled={w.busy}><Plus size={14} /> Registrar</button></div>
      </form>
      <Err msg={w.error || r.error} />
      <ul className="divide-y divide-slate-100 mt-3">
        {list.map((d) => (
          <li key={d.id} className="py-2.5 flex gap-3">
            <div className="flex-1 text-sm"><div className="font-medium">{d.title}: <span className="font-normal">{d.decision}</span></div>
              {d.rationale && <div className="text-[13px] text-slate-500 mt-0.5">{d.rationale}</div>}
              <div className="text-[11px] text-slate-400 mt-0.5">{d.decided_by ?? "—"} · {fmtDate(d.decided_on ?? d.created_at)}</div></div>
            <button className="p-1 text-slate-300 hover:text-coral self-start" aria-label="Borrar" onClick={() => { if (confirm("¿Borrar esta decisión?")) w.remove(d.id); }}><Trash2 size={14} /></button>
          </li>
        ))}
      </ul>
      {list.length === 0 && <div className="mt-3"><Empty>Sin decisiones registradas en esta etapa.</Empty></div>}
    </Section>
  );
}
