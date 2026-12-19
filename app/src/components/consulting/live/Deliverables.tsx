"use client";
/**
 * Entregables con versiones: borrador → en validación → aprobada → publicada.
 * La base hace cumplir cada paso (cw_submit, cw_review, cw_publish). Aquí sólo se muestra y se pide.
 * Tipos: diagnóstico (congela hallazgos con su evidencia compartida), Strategy Blueprint (MEGA y LAE),
 * paquete de alineación (catálogo, Owners y scorecards en borrador) y genérico (texto).
 */
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, Check, FilePlus2, GitBranch, Plus, Send, Trash2, Upload, X } from "lucide-react";
import { useConsulting } from "@/components/consulting/Gate";
import { db, run, type Deliverable, type People, type Review, type Version } from "@/lib/consulting/api";
import {
  blueprintErrors, blueprintFromOfficial, OP_LABEL, PLAN_ENTITY, VERSION_LABEL, VERSION_TONE,
  type Blueprint, type OfficialStrategy, type PlanOp,
} from "@/lib/consulting/rules";
import type { StageId } from "@/lib/consulting/demo";
import { Empty, Err, fmtDate, Section, useRows } from "./kit";
import { AlignmentEditor } from "./Alignment";

const KIND_LABEL: Record<Deliverable["kind"], string> = { diagnosis: "Diagnóstico", blueprint: "Strategy Blueprint", alignment: "Paquete de alineación", generic: "Documento" };
const DEFAULT_TITLE: Record<Deliverable["kind"], string> = { diagnosis: "Reporte de diagnóstico", blueprint: "Strategy Blueprint", alignment: "Paquete de alineación", generic: "Documento" };
/** Entregables que se publican al portal: antes de publicar se ve el plan (qué se crea y qué se actualiza). */
const PUBLISHES = (k: Deliverable["kind"]) => k === "blueprint" || k === "alignment";
const PUBLISHED_MSG: Partial<Record<Deliverable["kind"], string>> = {
  blueprint: "Publicada. La MEGA y las LAE ya están en el portal del cliente.",
  alignment: "Publicada. El catálogo, los Owners y los scorecards (en borrador) ya están en el portal del cliente.",
};

export function Deliverables({ eng, stage, people, onPeople }: { eng: string; stage: StageId; people: People | null; onPeople: () => void }) {
  const { sb } = useConsulting();
  const d = useRows<Deliverable>("cw_deliverables", eng);
  const [err, setErr] = useState("");
  const list = (d.data ?? []).filter((x) => x.stage === stage);
  const kinds: Deliverable["kind"][] = stage === "discover" ? ["diagnosis", "generic"] : stage === "design" ? ["blueprint", "generic"] : stage === "align" ? ["alignment", "generic"] : ["generic"];

  const create = async (kind: Deliverable["kind"]) => {
    if (!sb) return;
    const r = await run(db(sb).from("cw_deliverables").insert({ engagement_id: eng, stage, kind, title: DEFAULT_TITLE[kind] }));
    if (!r.ok) setErr(r.error); else { setErr(""); d.reload(); }
  };

  return (
    <Section title="Entregables" hint="Cada entregable tiene versiones. Se envía a validación, el cliente la aprueba o pide cambios, y sólo una versión aprobada se publica. Una versión enviada ya no se edita: se crea otra."
      action={<div className="flex flex-wrap gap-2">{kinds.map((k) => (
        <button key={k} className="btn-ghost !py-1.5 text-sm" onClick={() => create(k)}><FilePlus2 size={14} /> {KIND_LABEL[k]}</button>))}</div>}>
      <Err msg={err || d.error} />
      {list.length === 0 && <Empty>Todavía no hay entregables en esta etapa.</Empty>}
      <div className="space-y-3">
        {list.map((x) => <DeliverableCard key={x.id} d={x} eng={eng} people={people} onPeople={onPeople} onChange={d.reload} />)}
      </div>
    </Section>
  );
}

function DeliverableCard({ d, eng, people, onPeople, onChange }: { d: Deliverable; eng: string; people: People | null; onPeople: () => void; onChange: () => void }) {
  const { sb } = useConsulting();
  const [versions, setVersions] = useState<Version[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState("");
  const [plan, setPlan] = useState<{ ops: PlanOp[]; conflict: boolean; errors: string[] } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!sb) return;
    const v = await run<Version[]>(db(sb).from("cw_versions").select("*").eq("deliverable_id", d.id).order("n", { ascending: false }));
    if (!v.ok) { setMsg(v.error); return; }
    setVersions(v.data);
    const ids = v.data.map((x) => x.id);
    if (ids.length) {
      const r = await run<Review[]>(db(sb).from("cw_reviews").select("*").in("version_id", ids).order("created_at", { ascending: false }));
      if (r.ok) setReviews(r.data);
    }
  }, [sb, d.id]);
  useEffect(() => { load(); }, [load]);

  const latest = versions[0];
  const cur = versions.find((v) => v.id === sel) ?? latest;
  const step = async (fn: string, args: Record<string, unknown>, done: string) => {
    if (!sb) return;
    setBusy(true); setMsg(""); setOk("");
    const r = await run<unknown>(db(sb).rpc(fn, args));
    setBusy(false);
    if (!r.ok) { setMsg(r.error); return; }
    setOk(done); setPlan(null); setSel(null); await load(); onChange();
  };
  const loadPlan = async () => {
    if (!sb || !cur) return;
    const r = await run<{ ops: PlanOp[]; conflict: boolean; errors: string[] }>(db(sb).rpc("cw_plan", { p_version: cur.id }));
    if (r.ok) setPlan(r.data); else setMsg(r.error);
  };
  const saveContent = async (content: Record<string, unknown>) => {
    if (!sb || !cur) return false;
    const r = await run(db(sb).from("cw_versions").update({ content }).eq("id", cur.id));
    if (!r.ok) { setMsg(r.error); return false; }
    setMsg(""); setOk("Borrador guardado"); load(); return true;
  };
  const remove = async () => {
    if (!sb || !confirm("¿Borrar este entregable y todas sus versiones?")) return;
    const r = await run(db(sb).from("cw_deliverables").delete().eq("id", d.id));
    if (!r.ok) setMsg(r.error); else onChange();
  };

  const canPublish = people?.me.can_publish ?? false;
  const curReviews = reviews.filter((r) => r.version_id === cur?.id);

  return (
    <div className="rounded-xl border border-slate-100">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 border-b border-slate-100">
        <span className="chip bg-slate-100 text-slate-600">{KIND_LABEL[d.kind]}</span>
        <input className="font-medium text-sm bg-transparent border-0 p-0 focus:ring-0 min-w-[160px] flex-1" defaultValue={d.title} maxLength={160} aria-label="Título"
          onBlur={async (e) => { if (sb && e.target.value.trim() && e.target.value !== d.title) { const r = await run(db(sb).from("cw_deliverables").update({ title: e.target.value.trim() }).eq("id", d.id)); if (!r.ok) setMsg(r.error); } }} />
        {d.published_version && <span className="chip bg-mint-soft text-sob">Publicada v{d.published_version}</span>}
        <div className="flex gap-1">
          {versions.map((v) => (
            <button key={v.id} onClick={() => { setSel(v.id); setPlan(null); }} title={VERSION_LABEL[v.status]}
              className={"rounded-md px-1.5 py-0.5 text-[11px] tabular-nums " + (cur?.id === v.id ? "bg-ink text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200")}>v{v.n}</button>
          ))}
        </div>
        {!d.published_version && <button className="p-1 text-slate-300 hover:text-coral" aria-label="Borrar entregable" onClick={remove}><Trash2 size={14} /></button>}
      </div>

      {cur && (
        <div className="p-3 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <span className={"chip " + VERSION_TONE[cur.status]}>Versión {cur.n} · {VERSION_LABEL[cur.status]}</span>
            {cur.submitted_at && <span className="text-slate-400">Enviada {fmtDate(cur.submitted_at)}</span>}
            <div className="ml-auto flex flex-wrap gap-2">
              {cur.id === latest?.id && cur.status === "draft" && (
                <button className="btn-primary !py-1.5 text-sm" disabled={busy} onClick={() => step("cw_submit", { p_version: cur.id }, "Enviada a validación. Quien aprueba ya la puede ver.")}><Send size={14} /> Enviar a validación</button>
              )}
              {cur.id === latest?.id && cur.status !== "draft" && (
                <button className="btn-ghost !py-1.5 text-sm" disabled={busy} onClick={() => step("cw_new_version", { p_deliverable: d.id }, "Nueva versión en borrador.")}
                  title={cur.status === "approved" || cur.status === "in_review" ? "La versión actual quedará sustituida" : undefined}><GitBranch size={14} /> Nueva versión</button>
              )}
              {cur.status === "approved" && cur.id === latest?.id && PUBLISHES(d.kind) && (
                <button className="btn-ghost !py-1.5 text-sm" onClick={loadPlan}><ArrowRight size={14} /> Ver qué se publica</button>
              )}
              {cur.status === "approved" && cur.id === latest?.id && canPublish && (!PUBLISHES(d.kind) || plan) && (
                <button className="btn-primary !py-1.5 text-sm" disabled={busy || (plan?.conflict ?? false) || (plan?.errors.length ?? 0) > 0} onClick={() => step("cw_publish", { p_version: cur.id }, PUBLISHED_MSG[d.kind] ?? "Publicada.")}><Upload size={14} /> Publicar</button>
              )}
            </div>
          </div>
          {cur.status === "approved" && !canPublish && <p className="text-[12px] text-slate-500">Aprobada por el cliente. Publicarla lo hace el consultor líder con permiso de publicar o el administrador métis.</p>}
          {cur.status === "in_review" && <p className="text-[12px] text-slate-500">Esperando la validación del cliente. Mientras tanto no se puede editar; si necesitas corregir algo, crea una versión nueva (ésta quedará sustituida).</p>}

          {curReviews.map((r) => (
            <div key={r.id} className={"rounded-lg px-3 py-2 text-[13px] " + (r.decision === "approved" ? "bg-mint-soft/60" : "bg-amber-soft/60")}>
              <b>{r.decision === "approved" ? "Aprobada" : "Cambios solicitados"}</b> · {fmtDate(r.created_at)}{r.comment ? <> — {r.comment}</> : null}
            </div>
          ))}

          {plan && <PlanView plan={plan} />}

          {d.kind === "blueprint" && <BlueprintEditor eng={eng} v={cur} editable={cur.status === "draft" && cur.id === latest?.id} onSave={saveContent} />}
          {d.kind === "diagnosis" && <DiagnosisView v={cur} editable={cur.status === "draft" && cur.id === latest?.id} onSave={saveContent} />}
          {d.kind === "alignment" && <AlignmentEditor eng={eng} v={cur} editable={cur.status === "draft" && cur.id === latest?.id} onSave={saveContent} />}
          {d.kind === "generic" && <GenericEditor v={cur} editable={cur.status === "draft" && cur.id === latest?.id} onSave={saveContent} />}

          <Approvers eng={eng} d={d} people={people} onPeople={onPeople} />
          {ok && <p className="text-sm text-sob">{ok}</p>}
          <Err msg={msg} />
        </div>
      )}
    </div>
  );
}

export function PlanView({ plan }: { plan: { ops: PlanOp[]; conflict: boolean; errors: string[] } }) {
  return (
    <div className="rounded-xl border border-indigo/20 bg-indigo-soft/30 p-3 detail-in">
      <div className="text-sm font-semibold">Qué cambia en el portal al publicar</div>
      {plan.conflict && (
        <div className="mt-2 flex gap-2 rounded-lg bg-coral-soft px-3 py-2 text-[13px] text-coral">
          <AlertTriangle size={14} className="shrink-0 mt-0.5" /> Lo vigente en el portal cambió después de enviar esta versión. No se puede publicar encima: crea una versión nueva para revisar los cambios.
        </div>
      )}
      {plan.errors.length > 0 && <ul className="mt-2 text-[13px] text-coral list-disc pl-5">{plan.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      <ul className="mt-2 space-y-1 text-[13px]">
        {plan.ops.map((o, i) => (
          <li key={i} className="flex gap-2">
            <span className={"chip shrink-0 " + (o.op === "create" ? "bg-mint-soft text-sob" : o.op === "update" ? "bg-amber-soft text-amber-800" : "bg-slate-100 text-slate-500")}>{OP_LABEL[o.op]}</span>
            <span><b>{PLAN_ENTITY[o.entity] ?? o.entity}</b>: {o.op === "update" && o.before && o.before !== o.after ? <><s className="text-slate-400">{o.before}</s> → {o.after}</> : o.after}
              {o.op === "update" && o.before_horizon !== o.after_horizon && o.after_horizon ? <span className="text-slate-500"> (año {o.before_horizon ?? "—"} → {o.after_horizon})</span> : null}
              {o.detail ? <span className="text-slate-500"> · {o.detail}</span> : null}</span>
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-slate-500 mt-2">{plan.ops.some((o) => o.entity === "mega" || o.entity === "lae")
        ? "Publicar nunca borra MEGA ni LAE del portal: lo que no viene en el Blueprint se conserva."
        : "Publicar nunca borra nada del portal. Los scorecards quedan en borrador y siguen su flujo normal de aprobación."}</p>
    </div>
  );
}

// ------------------------------------------------------- Blueprint ---
function BlueprintEditor({ eng, v, editable, onSave }: { eng: string; v: Version; editable: boolean; onSave: (c: Record<string, unknown>) => Promise<boolean> }) {
  const { sb } = useConsulting();
  const has = v.content && (v.content as { mega?: unknown }).mega;
  const [b, setB] = useState<Blueprint>(has ? (v.content as unknown as Blueprint) : { mega: { name: "", horizon: "" }, laes: [], renuncias: [] });
  const [official, setOfficial] = useState<OfficialStrategy | null>(null);
  useEffect(() => { setB(has ? (v.content as unknown as Blueprint) : { mega: { name: "", horizon: "" }, laes: [], renuncias: [] }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [v.id, v.updated_at]);
  useEffect(() => {
    if (!sb) return;
    run<OfficialStrategy>(db(sb).rpc("cw_official_strategy", { p_eng: eng })).then((r) => r.ok && setOfficial(r.data));
  }, [sb, eng]);
  const errs = blueprintErrors(b);
  const setLae = (i: number, patch: Partial<Blueprint["laes"][number]>) => setB({ ...b, laes: b.laes.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  const ren = b.renuncias ?? [];

  if (!editable) return <BlueprintRead b={b} />;
  return (
    <div className="space-y-4">
      {official && official.objectives.length > 0 && !b.mega.official_id && !b.mega.name && (
        <div className="rounded-lg bg-slate-50 px-3 py-2 text-[13px] flex flex-wrap items-center gap-2">
          El portal ya tiene una MEGA: «{official.objectives[0].name}». <button className="btn-ghost !py-1 text-xs" onClick={() => setB(blueprintFromOfficial(official))}>Partir de la estrategia vigente</button>
        </div>
      )}
      <div>
        <span className="label">MEGA (una frase, con número y año)</span>
        <div className="grid gap-2 sm:grid-cols-[1fr_110px]">
          <input className="input" value={b.mega.name} onChange={(e) => setB({ ...b, mega: { ...b.mega, name: e.target.value } })} placeholder="Duplicar las ventas a 2,000 millones con 25 % de margen" maxLength={300} aria-label="MEGA" />
          <input className="input" value={b.mega.horizon} onChange={(e) => setB({ ...b, mega: { ...b.mega, horizon: e.target.value.replace(/\D/g, "").slice(0, 4) } })} placeholder="2030" aria-label="Año" />
        </div>
        <textarea className="input mt-2 min-h-[56px]" value={b.mega.description ?? ""} onChange={(e) => setB({ ...b, mega: { ...b.mega, description: e.target.value } })} placeholder="Por qué esta meta y cómo se mide (opcional)" maxLength={2000} aria-label="Descripción" />
        {b.mega.official_id && <p className="text-[11px] text-slate-400 mt-1">Actualiza la MEGA vigente del portal (no crea otra).</p>}
      </div>
      <div>
        <div className="flex items-center gap-2"><span className="label !mb-0">Líneas de Acción Estratégica (de 3 a 5)</span>
          <span className={"chip " + (b.laes.length >= 3 && b.laes.length <= 5 ? "bg-mint-soft text-sob" : "bg-amber-soft text-amber-800")}>{b.laes.length}</span></div>
        <div className="space-y-2 mt-2">
          {b.laes.map((l, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto] items-start">
              <input className="input" value={l.name} onChange={(e) => setLae(i, { name: e.target.value })} placeholder={`LAE ${i + 1}`} maxLength={120} aria-label={`LAE ${i + 1}`} />
              <input className="input" value={l.description ?? ""} onChange={(e) => setLae(i, { description: e.target.value })} placeholder="Qué significa dominarla" maxLength={600} aria-label="Descripción" />
              <div className="flex items-center gap-1">
                {l.official_id && <span className="chip bg-slate-100 text-slate-500" title="Ya existe en el portal: se actualiza">vigente</span>}
                <button className="p-1.5 text-slate-300 hover:text-coral" aria-label="Quitar LAE" onClick={() => setB({ ...b, laes: b.laes.filter((_, j) => j !== i) })}><X size={14} /></button>
              </div>
            </div>
          ))}
        </div>
        {b.laes.length < 5 && <button className="btn-ghost !py-1 text-xs mt-2" onClick={() => setB({ ...b, laes: [...b.laes, { name: "" }] })}><Plus size={12} /> Agregar LAE</button>}
        {b.laes.some((l) => l.official_id) && <p className="text-[11px] text-slate-400 mt-1">Quitar aquí una LAE vigente no la borra del portal: sólo deja de actualizarse.</p>}
      </div>
      <div>
        <span className="label">Lo que la empresa deja de hacer</span>
        {ren.map((r, i) => (
          <div key={i} className="flex gap-2 mt-1">
            <input className="input" value={r} onChange={(e) => setB({ ...b, renuncias: ren.map((x, j) => (j === i ? e.target.value : x)) })} maxLength={200} aria-label={`Renuncia ${i + 1}`} />
            <button className="p-1.5 text-slate-300 hover:text-coral" aria-label="Quitar" onClick={() => setB({ ...b, renuncias: ren.filter((_, j) => j !== i) })}><X size={14} /></button>
          </div>
        ))}
        <button className="btn-ghost !py-1 text-xs mt-2" onClick={() => setB({ ...b, renuncias: [...ren, ""] })}><Plus size={12} /> Agregar</button>
      </div>
      {errs.length > 0 ? (
        <ul className="rounded-lg bg-amber-soft/60 px-3 py-2 text-[13px] text-amber-900 list-disc pl-7">{errs.map((e) => <li key={e}>{e}</li>)}</ul>
      ) : <p className="text-[13px] text-sob flex items-center gap-1"><Check size={14} /> Cumple los criterios para enviarse a validación.</p>}
      <div className="flex justify-end"><button className="btn-primary !py-1.5 text-sm" onClick={() => onSave({ ...b, renuncias: ren.filter((r) => r.trim()) } as unknown as Record<string, unknown>)}><Check size={14} /> Guardar borrador</button></div>
    </div>
  );
}

export function BlueprintRead({ b }: { b: Blueprint }) {
  if (!b?.mega) return <Empty>Versión vacía.</Empty>;
  return (
    <div className="space-y-3">
      <div><div className="label">MEGA {b.mega.horizon && <span className="text-slate-400 normal-case">· {b.mega.horizon}</span>}</div><div className="text-base font-semibold">{b.mega.name}</div>
        {b.mega.description && <p className="text-[13px] text-slate-600 mt-1">{b.mega.description}</p>}</div>
      <div><div className="label">LAE</div>
        <ol className="space-y-1 list-decimal pl-5 text-sm">{(b.laes ?? []).map((l, i) => <li key={i}><b>{l.name}</b>{l.description ? <span className="text-slate-600"> — {l.description}</span> : null}</li>)}</ol></div>
      {(b.renuncias ?? []).length > 0 && <div><div className="label">Deja de hacer</div><ul className="list-disc pl-5 text-sm">{b.renuncias!.map((r, i) => <li key={i}>{r}</li>)}</ul></div>}
    </div>
  );
}

// ------------------------------------------------------- Diagnóstico ---
interface FrozenFinding { statement: string; kind: string; impact: string; priority: number; uncertainty: string | null; evidence: { kind: string; title: string; body: string | null; source: string | null; url: string | null }[]; private_evidence: number }

function DiagnosisView({ v, editable, onSave }: { v: Version; editable: boolean; onSave: (c: Record<string, unknown>) => Promise<boolean> }) {
  const c = v.content as { summary?: string; scope?: string; findings?: FrozenFinding[] };
  const [summary, setSummary] = useState(c.summary ?? "");
  const [scope, setScope] = useState(c.scope ?? "");
  useEffect(() => { setSummary(c.summary ?? ""); setScope(c.scope ?? ""); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [v.id, v.updated_at]);
  if (editable) {
    return (
      <div className="space-y-3">
        <label className="block"><span className="label">Resumen ejecutivo</span><textarea className="input min-h-[90px]" value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={6000} /></label>
        <label className="block"><span className="label">Propuesta de alcance para las siguientes fases</span><textarea className="input min-h-[70px]" value={scope} onChange={(e) => setScope(e.target.value)} maxLength={4000} /></label>
        <p className="text-[12px] text-slate-500">Los hallazgos marcados «en el diagnóstico» se congelan al enviar, con su evidencia compartida. La evidencia privada sólo se cuenta, nunca se muestra al cliente.</p>
        <div className="flex justify-end"><button className="btn-primary !py-1.5 text-sm" onClick={() => onSave({ ...v.content, summary, scope })}><Check size={14} /> Guardar borrador</button></div>
      </div>
    );
  }
  return <DiagnosisRead c={c} />;
}

export function DiagnosisRead({ c }: { c: { summary?: string; scope?: string; findings?: FrozenFinding[] } }) {
  return (
    <div className="space-y-3 text-sm">
      {c.summary && <div><div className="label">Resumen</div><p className="whitespace-pre-line">{c.summary}</p></div>}
      {(c.findings ?? []).length > 0 && (
        <div><div className="label">Hallazgos</div>
          <ol className="space-y-2 list-decimal pl-5">
            {c.findings!.map((f, i) => (
              <li key={i}><b>{f.statement}</b>
                {f.evidence.length > 0 && <ul className="mt-1 space-y-0.5 text-[13px] text-slate-600">{f.evidence.map((e, j) => <li key={j}>— {e.kind === "quote" && e.body ? `«${e.body}»` : e.title}{e.source ? <span className="text-slate-400"> ({e.source})</span> : null}</li>)}</ul>}
                {f.private_evidence > 0 && <div className="text-[11px] text-slate-400">+ {f.private_evidence} evidencia{f.private_evidence > 1 ? "s" : ""} confidencial{f.private_evidence > 1 ? "es" : ""} en poder del consultor</div>}
              </li>
            ))}
          </ol></div>
      )}
      {c.scope && <div><div className="label">Alcance propuesto</div><p className="whitespace-pre-line">{c.scope}</p></div>}
    </div>
  );
}

function GenericEditor({ v, editable, onSave }: { v: Version; editable: boolean; onSave: (c: Record<string, unknown>) => Promise<boolean> }) {
  const [body, setBody] = useState(String((v.content as { body?: string }).body ?? ""));
  useEffect(() => { setBody(String((v.content as { body?: string }).body ?? "")); }, [v.id, v.updated_at, v.content]);
  if (!editable) return body ? <p className="text-sm whitespace-pre-line">{body}</p> : <Empty>Versión vacía.</Empty>;
  return (
    <div>
      <textarea className="input min-h-[140px]" value={body} onChange={(e) => setBody(e.target.value)} maxLength={20000} aria-label="Contenido" />
      <div className="flex justify-end mt-2"><button className="btn-primary !py-1.5 text-sm" onClick={() => onSave({ body })}><Check size={14} /> Guardar borrador</button></div>
    </div>
  );
}

// ------------------------------------------------------- aprobadores ---
function Approvers({ eng, d, people, onPeople }: { eng: string; d: Deliverable; people: People | null; onPeople: () => void }) {
  const { sb } = useConsulting();
  const [pick, setPick] = useState("");
  const [err, setErr] = useState("");
  if (!people) return null;
  const owners = people.members.filter((m) => m.role === "owner");
  const extra = people.approvers.filter((a) => a.deliverable_id === null || a.deliverable_id === d.id);
  const taken = new Set([...owners.map((o) => o.user_id), ...extra.map((a) => a.user_id)]);
  const add = async () => {
    if (!sb || !pick) return;
    const r = await run(db(sb).from("cw_approvers").insert({ engagement_id: eng, user_id: pick, deliverable_id: d.id }));
    if (!r.ok) setErr(r.error); else { setErr(""); setPick(""); onPeople(); }
  };
  const del = async (id: string) => {
    if (!sb) return;
    const r = await run(db(sb).from("cw_approvers").delete().eq("id", id));
    if (!r.ok) setErr(r.error); else onPeople();
  };
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <div className="text-[12px] font-medium text-slate-600">Quién valida</div>
      <div className="flex flex-wrap gap-1.5 mt-1.5">
        {owners.map((o) => <span key={o.user_id} className="chip bg-white text-ink border border-slate-200">{o.name ?? o.email} · dueño del portal</span>)}
        {owners.length === 0 && <span className="text-[12px] text-amber-800">El portal no tiene dueño activo: agrega un aprobador.</span>}
        {extra.map((a) => (
          <span key={a.id} className="chip bg-white text-ink border border-slate-200">{a.name}{a.deliverable_id ? "" : " · todo el encargo"}
            {people.me.lead && <button className="ml-1 text-slate-400 hover:text-coral" aria-label="Quitar" onClick={() => del(a.id)}><X size={11} /></button>}</span>
        ))}
      </div>
      {people.me.lead && (
        <div className="flex gap-2 mt-2">
          <select className="input !py-1 text-[13px]" value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Agregar aprobador">
            <option value="">Agregar aprobador para este entregable…</option>
            {people.members.filter((m) => !taken.has(m.user_id)).map((m) => <option key={m.user_id} value={m.user_id}>{m.name ?? m.email}{m.title ? ` · ${m.title}` : ""}</option>)}
          </select>
          <button className="btn-ghost !py-1 text-xs" disabled={!pick} onClick={add}><Plus size={12} /> Agregar</button>
        </div>
      )}
      <Err msg={err} />
    </div>
  );
}
