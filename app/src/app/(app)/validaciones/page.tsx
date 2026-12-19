"use client";
/**
 * Validaciones del cliente (P1).
 * El dueño del portal (y quien el líder del encargo agregue como aprobador) ve aquí las versiones que el consultor le envió:
 * su contenido congelado, la evidencia compartida y, si es un Blueprint o un paquete de alineación, qué cambiaría en el portal al publicarse.
 * Aprueba o pide cambios con comentario. Aprobar no publica: publicar lo hace después el consultor autorizado.
 * El dueño también autoriza o apaga aquí Métis Intelligence para su empresa (P2).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, FileText, MessageSquare, Paperclip, ShieldCheck } from "lucide-react";
import { supabaseBrowser, hasSupabase } from "@/lib/supabase/client";
import { db, run, type Evidence, type MyReview, type Review, type Version } from "@/lib/consulting/api";
import { VERSION_LABEL, VERSION_TONE, type Blueprint, type PlanOp } from "@/lib/consulting/rules";
import { BlueprintRead, DiagnosisRead, PlanView } from "@/components/consulting/live/Deliverables";
import { AlignmentRead, useOfficialAlignmentWith } from "@/components/consulting/live/Alignment";
import { asAlignment } from "@/lib/consulting/align";
import { EVIDENCE_KIND } from "@/components/consulting/live/Evidence";
import { ClientDecks } from "@/components/consulting/ClientDecks";
import { ClientAi } from "@/components/consulting/ClientAi";

const when = (s: string | null) => s ? new Date(s).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "—";

export default function Validaciones() {
  const sb = useMemo(() => supabaseBrowser(), []);
  const [list, setList] = useState<MyReview[] | null>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [decks, setDecks] = useState(0);

  const load = useCallback(async () => {
    if (!sb) return;
    const r = await run<MyReview[]>(db(sb).rpc("cw_my_reviews"));
    if (r.ok) { setList(r.data); setErr(""); } else setErr(r.error);
  }, [sb]);
  useEffect(() => { load(); }, [load]);

  const pending = (list ?? []).filter((x) => x.status === "in_review");
  const rest = (list ?? []).filter((x) => x.status !== "in_review");

  return (
    <div className="max-w-5xl page-in">
      <h1 className="text-2xl font-semibold">Validaciones de consultoría</h1>
      <p className="text-sm text-slate-500 mt-1 max-w-2xl">Lo que tu consultor te envía para validar y las presentaciones que comparte contigo. Aprobar no cambia nada todavía: el consultor publica después y sólo lo que aprobaste. Si algo no te convence, pide cambios y explica qué.</p>

      {!hasSupabase && <div className="card p-6 mt-6 text-sm text-slate-500">En el modo de demostración no hay validaciones. Con tu cuenta real verás aquí lo que tu consultor te envíe.</div>}
      {err && <div className="card p-4 mt-6 text-sm text-coral">{err}</div>}
      {hasSupabase && list === null && !err && <div className="text-sm text-slate-500 mt-6">Cargando…</div>}
      {list && list.length === 0 && decks === 0 && (
        <div className="card p-8 mt-6 text-center">
          <ShieldCheck size={22} className="mx-auto text-indigo" />
          <div className="font-semibold mt-2">No tienes nada por validar</div>
          <p className="text-sm text-slate-500 mt-1">Cuando tu consultor te envíe un diagnóstico, un Blueprint, una presentación u otro entregable, aparecerá aquí.</p>
        </div>
      )}

      {pending.length > 0 && <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400 mt-8">Por validar</h2>}
      <div className="space-y-3 mt-3">
        {pending.map((x) => <Item key={x.version_id} x={x} open={open === x.version_id} onToggle={() => setOpen(open === x.version_id ? null : x.version_id)} onDone={load} />)}
      </div>
      {rest.length > 0 && <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400 mt-8">Historial</h2>}
      <div className="space-y-3 mt-3">
        {rest.map((x) => <Item key={x.version_id} x={x} open={open === x.version_id} onToggle={() => setOpen(open === x.version_id ? null : x.version_id)} onDone={load} />)}
      </div>
      {sb && <ClientDecks sb={sb} onCount={setDecks} />}
      {sb && <ClientAi sb={sb} />}
    </div>
  );
}

function Item({ x, open, onToggle, onDone }: { x: MyReview; open: boolean; onToggle: () => void; onDone: () => void }) {
  return (
    <div className="card overflow-hidden">
      <button type="button" onClick={onToggle} aria-expanded={open} className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-slate-50/70">
        <FileText size={18} className="text-slate-400 shrink-0" />
        <span className="flex-1 min-w-0">
          <span className="block font-medium truncate">{x.title} <span className="text-slate-400 font-normal">· versión {x.n}</span></span>
          <span className="block text-[12px] text-slate-500">{x.engagement_name} · enviada {when(x.submitted_at)}</span>
        </span>
        <span className={"chip whitespace-nowrap " + VERSION_TONE[x.status]}>{VERSION_LABEL[x.status]}</span>
        <ChevronRight size={16} className={"text-slate-400 transition-transform " + (open ? "rotate-90" : "")} />
      </button>
      {open && <Detail x={x} onDone={onDone} />}
    </div>
  );
}

function Detail({ x, onDone }: { x: MyReview; onDone: () => void }) {
  const sb = useMemo(() => supabaseBrowser(), []);
  const [v, setV] = useState<Version | null>(null);
  const [ev, setEv] = useState<Evidence[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [plan, setPlan] = useState<{ ops: PlanOp[]; conflict: boolean; errors: string[] } | null>(null);
  const [comment, setComment] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!sb) return;
    const m = db(sb);
    run<Version>(m.from("cw_versions").select("id,deliverable_id,n,content,status,submitted_at,submitted_by,updated_at").eq("id", x.version_id).single()).then((r) => r.ok ? setV(r.data) : setErr(r.error));
    run<Evidence[]>(m.from("cw_evidence").select("id,activity_id,kind,title,body,source,url,visibility,created_at").eq("engagement_id", x.engagement_id).order("created_at")).then((r) => r.ok && setEv(r.data));
    run<Review[]>(m.from("cw_reviews").select("id,version_id,reviewer_id,decision,comment,created_at").eq("version_id", x.version_id).order("created_at")).then((r) => r.ok && setReviews(r.data));
    if (x.kind === "blueprint" || x.kind === "alignment") run<{ ops: PlanOp[]; conflict: boolean; errors: string[] }>(m.rpc("cw_plan", { p_version: x.version_id })).then((r) => r.ok && setPlan(r.data));
  }, [sb, x]);

  const decide = async (decision: "approved" | "changes") => {
    if (!sb) return;
    setBusy(true);
    const r = await run(db(sb).rpc("cw_review", { p_version: x.version_id, p_decision: decision, p_comment: comment }));
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    setComment(""); onDone();
  };

  const c = (v?.content ?? {}) as Record<string, unknown>;
  const { off } = useOfficialAlignmentWith(x.kind === "alignment" ? sb : null, x.engagement_id, typeof c.year === "number" ? c.year : null);
  return (
    <div className="border-t border-slate-100 px-5 py-4 space-y-4 detail-in">
      {!v && !err && <div className="text-sm text-slate-500">Cargando…</div>}
      {v && x.kind === "blueprint" && <BlueprintRead b={c as unknown as Blueprint} />}
      {v && x.kind === "diagnosis" && <DiagnosisRead c={c as never} />}
      {v && x.kind === "alignment" && <AlignmentRead a={asAlignment(c)} off={off} />}
      {v && x.kind === "generic" && (String(c.body ?? "") ? <p className="text-sm whitespace-pre-line">{String(c.body)}</p> : <p className="text-sm text-slate-400">Versión vacía.</p>)}
      {plan && <PlanView plan={plan} />}

      {ev.length > 0 && (
        <div>
          <div className="label flex items-center gap-1.5"><Paperclip size={12} /> Evidencia que tu consultor compartió</div>
          <ul className="space-y-1 text-[13px] text-slate-600">
            {ev.map((e) => (
              <li key={e.id}><span className="chip bg-slate-100 text-slate-500 mr-1.5">{EVIDENCE_KIND[e.kind]}</span>
                {e.kind === "quote" && e.body ? `«${e.body}»` : e.title}{e.source ? <span className="text-slate-400"> ({e.source})</span> : null}
                {e.url && /^https?:\/\//.test(e.url) ? <a className="text-indigo ml-1 underline" href={e.url} target="_blank" rel="noreferrer noopener">abrir</a> : null}</li>
            ))}
          </ul>
        </div>
      )}

      {reviews.length > 0 && (
        <div>
          <div className="label flex items-center gap-1.5"><MessageSquare size={12} /> Validaciones anteriores</div>
          <ul className="space-y-1 text-[13px] text-slate-600">
            {reviews.map((r) => <li key={r.id}>{r.decision === "approved" ? "Aprobada" : "Cambios pedidos"} · {when(r.created_at)}{r.comment ? ` — ${r.comment}` : ""}</li>)}
          </ul>
        </div>
      )}

      {x.status === "in_review" && (
        <div className="rounded-xl bg-slate-50 p-4">
          <label className="label" htmlFor={"c-" + x.version_id}>Comentario (obligatorio si pides cambios)</label>
          <textarea id={"c-" + x.version_id} className="input min-h-[80px]" maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} />
          <div className="flex flex-wrap gap-2 justify-end mt-3">
            <button className="btn-ghost !py-1.5 text-sm" disabled={busy || comment.trim() === ""} onClick={() => decide("changes")}>Pedir cambios</button>
            <button className="btn-primary !py-1.5 text-sm" disabled={busy} onClick={() => decide("approved")}><Check size={14} /> Aprobar</button>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">Aprobar no publica. El consultor publica después y el portal sólo cambia con lo que aprobaste.</p>
        </div>
      )}
      {err && <p className="text-sm text-coral" role="alert">{err}</p>}
    </div>
  );
}
