"use client";
/**
 * Herramientas de Discover: solicitudes de información, entrevistas (con consentimiento para transcribir),
 * Alignment Index del equipo directivo (con las mismas reglas que /indice) y hallazgos con su evidencia.
 */
import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, Link2, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { DIMENSIONS, QUESTIONS, INDICE_VERSION } from "@/lib/indice/questions";
import { consolidateIndex, coverage, isComplete, type IndexResponse } from "@/lib/consulting/rules";
import { db, run, type EngagementRow, type Evidence, type Finding, type InfoRequest, type Interview } from "@/lib/consulting/api";
import { useConsulting } from "@/components/consulting/Gate";
import { clean, Empty, Err, fmtDate, Section, useRows, useWriter } from "./kit";
import { EVIDENCE_KIND } from "./Evidence";

// ------------------------------------------------------- solicitudes ---
const REQ_LABEL: Record<InfoRequest["status"], string> = { requested: "Solicitada", received: "Recibida", reviewed: "Revisada", missing: "No existe" };
const REQ_TONE: Record<InfoRequest["status"], string> = { requested: "bg-slate-100 text-slate-600", received: "bg-sky-soft text-sky", reviewed: "bg-mint-soft text-sob", missing: "bg-coral-soft text-coral" };

export function InfoRequests({ eng }: { eng: string }) {
  const r = useRows<InfoRequest>("cw_info_requests", eng);
  const w = useWriter("cw_info_requests", eng, r.reload);
  const [f, setF] = useState({ title: "", holder: "", due: "" });
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.title.trim()) return;
    if (await w.insert({ title: f.title.trim(), holder: clean(f.holder), due_on: f.due || null })) setF({ title: "", holder: "", due: "" });
  };
  const list = r.data ?? [];
  const late = list.filter((x) => x.status === "requested" && x.due_on && x.due_on < new Date().toISOString().slice(0, 10)).length;
  return (
    <Section title="Solicitudes de información" hint="Lo que se le pide al cliente para el diagnóstico: estados financieros, presupuesto, indicadores, organigrama, calendario de juntas. Si algo no existe, también es un hallazgo."
      action={late > 0 ? <span className="chip bg-amber-soft text-amber-800">{late} vencida{late > 1 ? "s" : ""}</span> : undefined}>
      <form onSubmit={add} className="grid gap-2 sm:grid-cols-[1fr_180px_150px_auto]">
        <input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Qué se pide (p. ej. Estados financieros 2024–2025)" maxLength={200} aria-label="Qué se pide" />
        <input className="input" value={f.holder} onChange={(e) => setF({ ...f, holder: e.target.value })} placeholder="Quién lo tiene" maxLength={120} aria-label="Quién lo tiene" />
        <input className="input" type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} aria-label="Fecha compromiso" />
        <button className="btn-primary !py-2" disabled={w.busy}><Plus size={14} /> Pedir</button>
      </form>
      <Err msg={w.error || r.error} />
      <ul className="divide-y divide-slate-100 mt-3">
        {list.map((x) => (
          <li key={x.id} className="py-2 flex flex-wrap items-center gap-2">
            <div className="flex-1 min-w-[200px]"><div className="text-sm font-medium">{x.title}</div><div className="text-[11px] text-slate-400">{x.holder ?? "—"} · {fmtDate(x.due_on)}</div></div>
            <select className={"chip border-0 " + REQ_TONE[x.status]} value={x.status} onChange={(e) => w.update(x.id, { status: e.target.value })} aria-label="Estado">
              {Object.entries(REQ_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <button className="p-1 text-slate-300 hover:text-coral" aria-label="Borrar" onClick={() => w.remove(x.id)}><Trash2 size={14} /></button>
          </li>
        ))}
      </ul>
      {list.length === 0 && <div className="mt-3"><Empty>Todavía no hay solicitudes.</Empty></div>}
    </Section>
  );
}

// -------------------------------------------------------- entrevistas ---
export function Interviews({ eng, onEvidence }: { eng: string; onEvidence: () => void }) {
  const r = useRows<Interview>("cw_interviews", eng, "held_on");
  const w = useWriter("cw_interviews", eng, r.reload);
  const ev = useWriter("cw_evidence", eng, onEvidence);
  const [f, setF] = useState({ person: "", role: "", held: "" });
  const [open, setOpen] = useState<string | null>(null);
  const [quote, setQuote] = useState("");
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.person.trim()) return;
    if (await w.insert({ person: f.person.trim(), role: clean(f.role), held_on: f.held || null })) setF({ person: "", role: "", held: "" });
  };
  const list = r.data ?? [];
  return (
    <Section title="Entrevistas" hint="Una por persona clave. Las notas son del equipo consultor. Para guardar una transcripción, la persona debe dar su consentimiento y se anota cómo se obtuvo. Las frases importantes se convierten en evidencia.">
      <form onSubmit={add} className="grid gap-2 sm:grid-cols-[1fr_1fr_150px_auto]">
        <input className="input" value={f.person} onChange={(e) => setF({ ...f, person: e.target.value })} placeholder="Persona" maxLength={120} aria-label="Persona" />
        <input className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} placeholder="Puesto" maxLength={120} aria-label="Puesto" />
        <input className="input" type="date" value={f.held} onChange={(e) => setF({ ...f, held: e.target.value })} aria-label="Fecha" />
        <button className="btn-primary !py-2" disabled={w.busy}><Plus size={14} /> Agregar</button>
      </form>
      <Err msg={w.error || r.error || ev.error} />
      <ul className="mt-3 space-y-2">
        {list.map((x) => {
          const isOpen = open === x.id;
          return (
            <li key={x.id} className="rounded-xl border border-slate-100">
              <button className="w-full flex flex-wrap items-center gap-2 px-3 py-2 text-left" onClick={() => setOpen(isOpen ? null : x.id)} aria-expanded={isOpen}>
                <span className="font-medium text-sm">{x.person}</span>
                <span className="text-[12px] text-slate-500">{x.role ?? ""}</span>
                <span className="text-[11px] text-slate-400">{fmtDate(x.held_on)}</span>
                {x.consent_transcript && <span className="chip bg-mint-soft text-sob"><ShieldCheck size={11} className="mr-0.5" /> Consentimiento</span>}
                <span className={"chip ml-auto " + (x.status === "done" ? "bg-mint-soft text-sob" : x.status === "cancelled" ? "bg-slate-100 text-slate-400" : "bg-slate-100 text-slate-600")}>{x.status === "done" ? "Hecha" : x.status === "cancelled" ? "Cancelada" : "Programada"}</span>
                <ChevronDown size={14} className={"text-slate-400 transition-transform " + (isOpen ? "rotate-180" : "")} />
              </button>
              {isOpen && <InterviewDetail x={x} w={w} onQuote={async (q) => {
                const ok = await ev.insert({ kind: "quote", title: `${x.person}${x.role ? " · " + x.role : ""}`, body: q, source: `Entrevista ${fmtDate(x.held_on)}`, visibility: "private" });
                if (ok) setQuote("");
                return ok;
              }} quote={quote} setQuote={setQuote} />}
            </li>
          );
        })}
      </ul>
      {list.length === 0 && <div className="mt-3"><Empty>Todavía no hay entrevistas.</Empty></div>}
    </Section>
  );
}

function InterviewDetail({ x, w, onQuote, quote, setQuote }: {
  x: Interview; w: ReturnType<typeof useWriter>; onQuote: (q: string) => Promise<boolean>; quote: string; setQuote: (s: string) => void;
}) {
  const [notes, setNotes] = useState(x.notes ?? "");
  const [consent, setConsent] = useState({ on: x.consent_transcript, note: x.consent_note ?? "" });
  const [transcript, setTranscript] = useState(x.transcript ?? "");
  const canTranscript = consent.on && consent.note.trim().length >= 5;
  return (
    <div className="border-t border-slate-100 p-3 space-y-3">
      <div className="flex flex-wrap gap-2">
        {(["planned", "done", "cancelled"] as const).map((s) => (
          <button key={s} className={"chip " + (x.status === s ? "bg-indigo-soft text-indigo" : "bg-slate-100 text-slate-500")} onClick={() => w.update(x.id, { status: s })}>
            {s === "done" ? "Hecha" : s === "cancelled" ? "Cancelada" : "Programada"}
          </button>
        ))}
      </div>
      <label className="block"><span className="label">Notas del consultor</span>
        <textarea className="input min-h-[110px]" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={20000} onBlur={() => notes !== (x.notes ?? "") && w.update(x.id, { notes: clean(notes) })} /></label>
      <div className="rounded-xl bg-slate-50 p-3">
        <div className="text-sm font-medium">Convertir una frase en evidencia</div>
        <div className="flex gap-2 mt-2">
          <input className="input" value={quote} onChange={(e) => setQuote(e.target.value)} placeholder="Cita textual de la entrevista" maxLength={4000} aria-label="Cita" />
          <button className="btn-ghost !py-2 text-sm whitespace-nowrap" disabled={!quote.trim()} onClick={() => onQuote(quote.trim())}><Plus size={14} /> Evidencia</button>
        </div>
      </div>
      <div className="rounded-xl border border-slate-100 p-3">
        <div className="text-sm font-medium flex items-center gap-1.5"><ShieldCheck size={14} className="text-sob" /> Transcripción</div>
        <p className="text-[12px] text-slate-500 mt-0.5">Sólo con consentimiento documentado de la persona entrevistada. Si se retira el consentimiento, borra la transcripción.</p>
        <label className="flex items-center gap-2 text-sm mt-2"><input type="checkbox" checked={consent.on} onChange={(e) => setConsent({ ...consent, on: e.target.checked })} /> La persona autorizó guardar la transcripción</label>
        <input className="input mt-2" value={consent.note} onChange={(e) => setConsent({ ...consent, note: e.target.value })} placeholder="Cómo y cuándo autorizó (p. ej. «Por correo el 3 de febrero»)" maxLength={500} disabled={!consent.on} aria-label="Constancia de consentimiento" />
        <textarea className="input mt-2 min-h-[90px]" value={transcript} onChange={(e) => setTranscript(e.target.value)} placeholder={canTranscript ? "Pega aquí la transcripción" : "Primero registra el consentimiento"} disabled={!canTranscript} maxLength={100000} aria-label="Transcripción" />
        <div className="flex gap-2 mt-2 justify-end">
          {x.transcript && <button className="btn-ghost !py-1.5 text-xs text-coral" onClick={() => { if (confirm("¿Borrar la transcripción?")) { setTranscript(""); w.update(x.id, { transcript: null }); } }}>Borrar transcripción</button>}
          <button className="btn-primary !py-1.5 text-sm" onClick={() => w.update(x.id, {
            consent_transcript: consent.on, consent_note: clean(consent.note), transcript: canTranscript ? clean(transcript) : null,
          })}><Check size={14} /> Guardar</button>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------- Índice ---
export function IndexTool({ eng, e, onTeamSize }: { eng: string; e: EngagementRow; onTeamSize: (n: number | null) => void }) {
  const r = useRows<IndexResponse>("cw_index_responses", eng);
  const w = useWriter("cw_index_responses", eng, r.reload);
  const [editing, setEditing] = useState<IndexResponse | null>(null);
  const [name, setName] = useState({ respondent: "", role: "" });
  const list = r.data ?? [];
  const c = useMemo(() => consolidateIndex(list), [list]);
  const done = list.filter((x) => isComplete(x.answers)).length;
  const cov = coverage(done, e.exec_team_size ?? 0);
  const [team, setTeam] = useState(e.exec_team_size ? String(e.exec_team_size) : "");

  const add = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!name.respondent.trim()) return;
    if (await w.insert({ respondent: name.respondent.trim(), role: clean(name.role), answers: {}, indice_version: INDICE_VERSION })) setName({ respondent: "", role: "" });
  };

  return (
    <Section title="Alignment Index del equipo directivo" hint="Cada directivo responde las 21 preguntas del Índice. Se califica con las mismas reglas del Índice público; aquí se consolida y se ve dónde no hay acuerdo.">
      <div className="flex flex-wrap items-end gap-3">
        <label><span className="label">Tamaño del equipo directivo</span>
          <input className="input w-28" type="number" min={1} max={500} value={team} onChange={(x) => setTeam(x.target.value)} onBlur={() => onTeamSize(team ? Math.max(1, Math.min(500, +team)) : null)} /></label>
        <div className="text-sm pb-2">
          {e.exec_team_size ? <span className={cov.ok ? "text-sob font-medium" : "text-amber-800"}>{done} de {e.exec_team_size} respondieron ({cov.pct} %) · {cov.ok ? "cumple el 80 %" : "falta para el 80 %"}</span>
            : <span className="text-slate-500">Captura cuántos directivos son para medir la cobertura.</span>}
        </div>
      </div>

      {c && (
        <div className="mt-4 rounded-xl bg-slate-50 p-4">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <div className="text-3xl font-semibold tabular-nums">{c.total}</div>
            <div className="text-sm text-slate-600">{c.n} respuesta{c.n > 1 ? "s" : ""} completa{c.n > 1 ? "s" : ""}{c.pending ? ` · ${c.pending} incompleta${c.pending > 1 ? "s" : ""}` : ""}</div>
          </div>
          <div className="mt-3 space-y-2">
            {c.dims.map((d) => (
              <div key={d.dim.id} className="grid grid-cols-[150px_1fr_80px] sm:grid-cols-[200px_1fr_120px] items-center gap-3 text-sm">
                <div className="truncate">{d.dim.name}</div>
                <div className="relative h-2.5 rounded-full bg-white">
                  <div className="absolute inset-y-0 rounded-full opacity-25" style={{ left: `${d.min}%`, width: `${Math.max(d.max - d.min, 1)}%`, background: d.dim.color }} />
                  <div className="absolute -top-0.5 h-3.5 w-1 rounded-full" style={{ left: `calc(${d.avg}% - 2px)`, background: d.dim.color }} />
                </div>
                <div className="tabular-nums text-right text-[13px]">{d.avg} <span className="text-slate-400">({d.min}–{d.max})</span></div>
              </div>
            ))}
          </div>
          <p className="text-[13px] text-slate-600 mt-3">Más débil: <b>{c.weakest.dim.name}</b> ({c.weakest.avg}). Mayor desacuerdo: <b>{c.widest.dim.name}</b> ({c.widest.spread} puntos entre la respuesta más alta y la más baja).</p>
        </div>
      )}

      <form onSubmit={add} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] mt-4">
        <input className="input" value={name.respondent} onChange={(x) => setName({ ...name, respondent: x.target.value })} placeholder="Directivo" maxLength={120} aria-label="Directivo" />
        <input className="input" value={name.role} onChange={(x) => setName({ ...name, role: x.target.value })} placeholder="Puesto" maxLength={120} aria-label="Puesto" />
        <button className="btn-primary !py-2" disabled={w.busy}><Plus size={14} /> Agregar</button>
      </form>
      <Err msg={w.error || r.error} />
      <ul className="divide-y divide-slate-100 mt-3">
        {list.map((x) => {
          const n = QUESTIONS.filter((q) => Number.isFinite(x.answers[String(q.id)])).length;
          return (
            <li key={x.id} className="py-2 flex items-center gap-2">
              <div className="flex-1"><div className="text-sm font-medium">{x.respondent}</div><div className="text-[11px] text-slate-400">{x.role ?? ""}</div></div>
              <span className={"chip " + (n === QUESTIONS.length ? "bg-mint-soft text-sob" : "bg-slate-100 text-slate-500")}>{n}/{QUESTIONS.length}</span>
              <button className="btn-ghost !py-1 text-xs" onClick={() => setEditing(x)}>{n ? "Editar" : "Capturar"}</button>
              <button className="p-1 text-slate-300 hover:text-coral" aria-label="Borrar" onClick={() => { if (confirm("¿Borrar estas respuestas?")) w.remove(x.id); }}><Trash2 size={14} /></button>
            </li>
          );
        })}
      </ul>
      {editing && <IndexCapture x={editing} onClose={() => setEditing(null)} onSave={async (answers) => { if (await w.update(editing.id, { answers })) setEditing(null); }} />}
    </Section>
  );
}

function IndexCapture({ x, onClose, onSave }: { x: IndexResponse; onClose: () => void; onSave: (a: Record<string, number>) => void }) {
  const [a, setA] = useState<Record<string, number>>({ ...x.answers });
  return (
    <div className="mt-4 rounded-xl border border-indigo/20 bg-white p-4 detail-in">
      <div className="flex items-center gap-2"><div className="font-semibold">Respuestas de {x.respondent}</div><button className="ml-auto btn-ghost !py-1 text-xs" onClick={onClose}>Cerrar</button></div>
      {DIMENSIONS.map((d) => (
        <div key={d.id} className="mt-4">
          <div className="text-[12px] font-semibold uppercase tracking-wide" style={{ color: d.color }}>{d.name}</div>
          {QUESTIONS.filter((q) => q.dim === d.id).map((q) => (
            <div key={q.id} className="mt-2">
              <div className="text-sm">{q.text}</div>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {q.options.map((o, i) => (
                  <button type="button" key={i} onClick={() => setA({ ...a, [String(q.id)]: i })}
                    className={"rounded-lg border px-2 py-1 text-[12px] text-left " + (a[String(q.id)] === i ? "border-indigo bg-indigo-soft text-indigo" : "border-slate-200 text-slate-600 hover:border-slate-300")}>
                    <b className="mr-1">{i}</b>{o}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ))}
      <div className="flex justify-end gap-2 mt-4"><button className="btn-primary" onClick={() => onSave(a)}><Check size={14} /> Guardar respuestas</button></div>
    </div>
  );
}

// ---------------------------------------------------------- hallazgos ---
const KIND_LABEL: Record<Finding["kind"], string> = { symptom: "Síntoma", problem: "Problema", hypothesis: "Hipótesis", backed_cause: "Causa respaldada" };
const IMPACT_LABEL: Record<Finding["impact"], string> = { high: "Alto", medium: "Medio", low: "Bajo" };

export function Findings({ eng, evidence }: { eng: string; evidence: Evidence[] }) {
  const { sb } = useConsulting();
  const r = useRows<Finding>("cw_findings", eng, "priority");
  const w = useWriter("cw_findings", eng, r.reload);
  const [f, setF] = useState({ statement: "", dimension: "", kind: "hypothesis" as Finding["kind"], impact: "medium" as Finding["impact"] });
  const [linkErr, setLinkErr] = useState("");
  const [fe, setFe] = useState<{ finding_id: string; evidence_id: string }[] | null>(null);

  // cw_finding_evidence no tiene engagement_id: se lee por los hallazgos del encargo.
  const ids = (r.data ?? []).map((x) => x.id);
  const loadLinks = async () => {
    if (!sb || ids.length === 0) { setFe([]); return; }
    const q = await run<{ finding_id: string; evidence_id: string }[]>(db(sb).from("cw_finding_evidence").select("finding_id, evidence_id").in("finding_id", ids));
    if (q.ok) setFe(q.data); else setLinkErr(q.error);
  };
  const key = ids.join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadLinks(); }, [key]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.statement.trim()) return;
    if (await w.insert({ statement: f.statement.trim(), dimension: f.dimension ? +f.dimension : null, kind: f.kind, impact: f.impact })) setF({ ...f, statement: "" });
  };
  const toggle = async (finding: string, evid: string, on: boolean) => {
    if (!sb) return;
    const q = on ? await run(db(sb).from("cw_finding_evidence").insert({ finding_id: finding, evidence_id: evid }))
      : await run(db(sb).from("cw_finding_evidence").delete().eq("finding_id", finding).eq("evidence_id", evid));
    if (!q.ok) setLinkErr(q.error); else { setLinkErr(""); loadLinks(); }
  };
  const list = r.data ?? [];
  const evOf = (id: string) => (fe ?? []).filter((l) => l.finding_id === id).map((l) => l.evidence_id);
  const unsupported = list.filter((x) => x.included && evOf(x.id).length === 0).length;

  return (
    <Section title="Hallazgos" hint="Separa síntomas de causas. Un hallazgo entra al diagnóstico sólo si tiene evidencia; la base lo exige al enviar a validación."
      action={unsupported > 0 ? <span className="chip bg-amber-soft text-amber-800">{unsupported} sin evidencia</span> : list.length ? <span className="chip bg-mint-soft text-sob">Todos con evidencia</span> : undefined}>
      <form onSubmit={add} className="grid gap-2 sm:grid-cols-[1fr_170px_150px_110px_auto]">
        <input className="input" value={f.statement} onChange={(e) => setF({ ...f, statement: e.target.value })} placeholder="Qué encontraste (una frase)" maxLength={500} aria-label="Hallazgo" />
        <select className="input" value={f.dimension} onChange={(e) => setF({ ...f, dimension: e.target.value })} aria-label="Dimensión">
          <option value="">Dimensión…</option>{DIMENSIONS.map((d) => <option key={d.id} value={d.id}>{d.short}</option>)}
        </select>
        <select className="input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as Finding["kind"] })} aria-label="Tipo">
          {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="input" value={f.impact} onChange={(e) => setF({ ...f, impact: e.target.value as Finding["impact"] })} aria-label="Impacto">
          {Object.entries(IMPACT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn-primary !py-2" disabled={w.busy}><Plus size={14} /> Agregar</button>
      </form>
      <Err msg={w.error || r.error || linkErr} />
      <ul className="mt-3 space-y-2">
        {list.map((x) => <FindingRow key={x.id} x={x} evidence={evidence} linked={evOf(x.id)} w={w} onToggle={toggle} />)}
      </ul>
      {list.length === 0 && <div className="mt-3"><Empty>Todavía no hay hallazgos.</Empty></div>}
    </Section>
  );
}

function FindingRow({ x, evidence, linked, w, onToggle }: {
  x: Finding; evidence: Evidence[]; linked: string[]; w: ReturnType<typeof useWriter>; onToggle: (f: string, e: string, on: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const dim = DIMENSIONS.find((d) => d.id === x.dimension);
  return (
    <li className={"rounded-xl border p-3 " + (x.included ? "border-slate-100" : "border-dashed border-slate-200 opacity-70")}>
      <div className="flex flex-wrap items-start gap-2">
        <div className="flex-1 min-w-[220px]">
          <div className="text-sm font-medium">{x.statement}</div>
          <div className="flex flex-wrap gap-1.5 mt-1 text-[11px]">
            <span className="chip bg-slate-100 text-slate-600">{KIND_LABEL[x.kind]}</span>
            {dim && <span className="chip bg-slate-100 text-slate-600">{dim.short}</span>}
            <span className="chip bg-slate-100 text-slate-600">Impacto {IMPACT_LABEL[x.impact].toLowerCase()}</span>
            <span className={"chip " + (linked.length ? "bg-mint-soft text-sob" : "bg-amber-soft text-amber-800")}><Link2 size={11} className="mr-0.5" /> {linked.length} evidencia{linked.length === 1 ? "" : "s"}</span>
          </div>
        </div>
        <select className="input !w-auto !py-1 text-xs" value={x.priority} onChange={(e) => w.update(x.id, { priority: +e.target.value })} aria-label="Prioridad">
          <option value={1}>Prioridad 1</option><option value={2}>Prioridad 2</option><option value={3}>Prioridad 3</option>
        </select>
        <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={x.included} onChange={(e) => w.update(x.id, { included: e.target.checked })} /> En el diagnóstico</label>
        <button className="btn-ghost !py-1 text-xs" onClick={() => setOpen(!open)} aria-expanded={open}>Evidencia <ChevronDown size={12} className={open ? "rotate-180" : ""} /></button>
        <button className="p-1 text-slate-300 hover:text-coral" aria-label="Borrar hallazgo" onClick={() => { if (confirm("¿Borrar este hallazgo?")) w.remove(x.id); }}><Trash2 size={14} /></button>
      </div>
      {open && (
        <div className="mt-3 border-t border-slate-100 pt-2">
          {evidence.length === 0 ? <p className="text-[13px] text-slate-500">Primero agrega evidencia en «Evidencia del encargo» o desde una entrevista.</p> : (
            <ul className="space-y-1">
              {evidence.map((e) => {
                const on = linked.includes(e.id);
                return (
                  <li key={e.id}>
                    <label className="flex items-start gap-2 text-[13px] cursor-pointer">
                      <input type="checkbox" className="mt-0.5" checked={on} onChange={(ev) => onToggle(x.id, e.id, ev.target.checked)} />
                      <span><span className="text-slate-400">{EVIDENCE_KIND[e.kind]} · </span>{e.title}{e.visibility === "private" && <span className="text-slate-400"> (privada: el cliente sólo verá que existe)</span>}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
          <label className="block mt-2"><span className="label">Incertidumbre o lo que falta confirmar</span>
            <input className="input" defaultValue={x.uncertainty ?? ""} maxLength={300} onBlur={(e) => e.target.value !== (x.uncertainty ?? "") && w.update(x.id, { uncertainty: clean(e.target.value) })} /></label>
        </div>
      )}
    </li>
  );
}
