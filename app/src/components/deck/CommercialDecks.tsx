"use client";
/**
 * Versiones guardadas de pitch y propuesta de un prospecto (D4, migración 0038). Sólo administrador mêtis (lo decide la base).
 *  · Cada versión es una fotografía de la ficha de hoy (sin correo ni notas internas). La ficha puede seguir cambiando.
 *  · Se edita con el editor de D3, con notas del presentador y, si está encendida, la IA que propone un borrador.
 *  · «Revisada» = ya no cambia; sólo así se puede mandar por enlace (con caducidad, revocable, cuenta vistas).
 *  · Propuesta sin precios (decisión 6 pendiente): alcance por etapas y siguientes pasos.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, Link2, Pencil, Play, Plus, Printer, Trash2, X } from "lucide-react";
import { DeckPlayer } from "@/components/deck/DeckPlayer";
import { PrintDeck, printDeck } from "@/components/deck/PrintDeck";
import { DeckEditor } from "@/components/deck/DeckEditor";
import { editCount } from "@/lib/deck/edits";
import {
  AUDIENCE_LABEL, baseDeckOf, cleanProposal, commercialDeckOf, isMissing0038, linkUrl, MAX_STEPS, pdError, PD_KIND_LABEL, PD_STATUS_LABEL,
  STAGE_KEYS, STEP_MAX, suggestedStages, type CommercialKind, type Proposal, type ProspectDeckRow, type StageKey,
} from "@/lib/deck/commercial";
import type { ProspectLike } from "@/lib/deck/build";
import type { Sb } from "@/lib/consulting/api";

const COLS = "id,prospect_id,kind,n,title,lang,cutoff,snapshot,proposal,edits,notes,audience,status,created_at,created_by,edited_at,reviewed_at,reviewed_by";
const STAGE_NAME: Record<StageKey, string> = { discover: "Discover", design: "Design", align: "Align", execute: "Execute", evolve: "Evolve" };
interface LinkRow { id: string; deck_id: string; label: string | null; expires_at: string; revoked_at: string | null; views: number; last_viewed_at: string | null; created_at: string }
const when = (s: string | null) => (s ? new Date(s).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "");

export function CommercialDecks({ sb, prospect, dirty, onOpen }: { sb: Sb; prospect: ProspectLike; dirty: boolean; onOpen?: (open: boolean) => void }) {
  const [rows, setRows] = useState<ProspectDeckRow[] | null>(null);
  const [links, setLinks] = useState<LinkRow[]>([]);
  const [missing, setMissing] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<{ id: string; play: boolean } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [scope, setScope] = useState<string | null>(null);
  const [linkFor, setLinkFor] = useState<string | null>(null);
  const [days, setDays] = useState(14);
  const [label, setLabel] = useState("");
  const [fresh, setFresh] = useState<{ deck: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const m = sb.schema("metis");

  const load = useCallback(async () => {
    const r = await sb.schema("metis").from("prospect_decks").select(COLS).eq("prospect_id", prospect.id).order("created_at", { ascending: false });
    if (r.error) { if (isMissing0038(r.error.message)) setMissing(true); else setErr(pdError(r.error.message)); setRows([]); return; }
    const data = (r.data ?? []) as unknown as ProspectDeckRow[];
    setRows(data); setMissing(false);
    const ids = data.map((d) => d.id);
    if (!ids.length) { setLinks([]); return; }
    const l = await sb.schema("metis").from("prospect_deck_links").select("id,deck_id,label,expires_at,revoked_at,views,last_viewed_at,created_at").in("deck_id", ids).order("created_at", { ascending: false });
    setLinks(l.error ? [] : (l.data as LinkRow[]));
  }, [sb, prospect.id]);
  useEffect(() => { load(); }, [load]);

  const call = async (key: string, fn: string, args: Record<string, unknown>) => {
    setBusy(key); setErr("");
    const r = await m.rpc(fn, args);
    setBusy(null);
    if (r.error) { setErr(pdError(r.error.message)); return null; }
    await load();
    return r.data ?? true;
  };
  const create = async (kind: CommercialKind) => {
    const id = await call("new:" + kind, "pd_create", { p_prospect: prospect.id, p_kind: kind });
    if (typeof id === "string" && kind === "proposal") setScope(id);
  };
  const ready = (d: ProspectDeckRow) => {
    if (confirm(`¿Marcar «${d.title}» v${d.n} como revisada? Ya no se podrá editar (si hace falta cambiarla, se duplica). A partir de ahí se puede mandar por enlace.`)) call("ok:" + d.id, "pd_ready", { p_deck: d.id });
  };
  const remove = async (d: ProspectDeckRow) => {
    if (!confirm(`¿Borrar «${d.title}» v${d.n}? No se puede deshacer.`)) return;
    const r = await m.from("prospect_decks").delete().eq("id", d.id).select("id");
    if (r.error) setErr(pdError(r.error.message));
    else if (!r.data?.length) setErr("Sólo se borran borradores. Las versiones revisadas se conservan.");
    if (open?.id === d.id) setOpen(null);
    load();
  };
  const makeLink = async (d: ProspectDeckRow) => {
    const r = await call("ln:" + d.id, "pd_link_create", { p_deck: d.id, p_days: days, p_label: label.trim() || null });
    if (r && typeof r === "object" && "token" in (r as Record<string, unknown>)) {
      setFresh({ deck: d.id, url: linkUrl(window.location.origin, (r as { token: string }).token) });
      setLinkFor(null); setLabel(""); setCopied(false);
    }
  };
  const copy = async (url: string) => { try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setCopied(false); } };

  const sel = rows?.find((d) => d.id === open?.id) ?? null;
  // Sólo un PDF a la vez en la página: mientras hay una versión abierta, la ficha no pinta el del pitch en vivo.
  useEffect(() => { onOpen?.(!!sel); }, [sel, onOpen]);
  const deck = useMemo(() => (sel ? commercialDeckOf(sel) : null), [sel]);
  const edRow = rows?.find((d) => d.id === editing) ?? null;
  const edDeck = useMemo(() => (edRow ? baseDeckOf(edRow) : null), [edRow]);
  const scRow = rows?.find((d) => d.id === scope) ?? null;
  const pdf = (d: ProspectDeckRow) => {
    setOpen({ id: d.id, play: false });
    const done = () => { setOpen((o) => (o?.play ? o : null)); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    setTimeout(() => printDeck(`${d.title} · v${d.n}`), 60);
  };

  if (missing) return (
    <section className="card p-6">
      <h2 className="font-semibold">Versiones guardadas</h2>
      <p className="mt-2 text-sm text-slate-500">Falta correr la migración 0038 en Supabase para guardar versiones, propuestas y enlaces. Mientras tanto se puede presentar y bajar en PDF el pitch en vivo.</p>
    </section>
  );

  return (
    <section className="card p-6" aria-label="Versiones guardadas">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold">Versiones guardadas</h2>
        <div className="ml-auto flex flex-wrap gap-2">
          <button className="btn-ghost !py-1.5 text-sm" disabled={!!busy || dirty} onClick={() => create("pitch")} title={dirty ? "Guarda primero la ficha" : undefined}><Plus size={13} /> Guardar pitch</button>
          <button className="btn-ghost !py-1.5 text-sm" disabled={!!busy || dirty} onClick={() => create("proposal")} title={dirty ? "Guarda primero la ficha" : undefined}><Plus size={13} /> Nueva propuesta</button>
        </div>
      </div>
      <p className="mt-1 text-xs text-slate-400">Cada versión toma la ficha como está hoy, sin el correo ni las notas internas. Se edita, se marca como revisada y luego se puede mandar por enlace. La propuesta no lleva precios.</p>
      {err && <div role="alert" className="mt-3 rounded-xl bg-coral/10 px-4 py-2 text-sm text-coral">{err}</div>}
      {rows === null && <p className="mt-3 text-sm text-slate-500">Cargando…</p>}
      {rows?.length === 0 && <p className="mt-3 text-sm text-slate-500">Todavía no hay versiones guardadas.</p>}

      <ul className="mt-3 divide-y divide-slate-100">
        {rows?.map((d) => {
          const ls = links.filter((l) => l.deck_id === d.id);
          const active = ls.filter((l) => !l.revoked_at && new Date(l.expires_at) > new Date());
          const ec = editCount(d.edits);
          const nNotes = Object.keys(d.notes ?? {}).length;
          return (
            <li key={d.id} className="py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{d.title}</span>
                <span className="text-[12px] tabular-nums text-slate-400">v{d.n}</span>
                <span className={"chip " + (d.status === "ready" ? "bg-mint-soft text-sob" : "bg-amber-soft text-amber-800")}>{PD_STATUS_LABEL[d.status]}</span>
                <span className="chip bg-slate-100 text-slate-500">{PD_KIND_LABEL[d.kind]}</span>
                {d.audience && <span className="text-[12px] text-slate-500">para {AUDIENCE_LABEL[d.audience].toLowerCase()}</span>}
                <span className="ml-auto text-[12px] text-slate-400">Datos al {when(d.cutoff)}{ec ? ` · ${ec} cambio${ec === 1 ? "" : "s"}` : ""}{nNotes ? ` · ${nNotes} nota${nNotes === 1 ? "" : "s"}` : ""}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button className="btn-primary !py-1.5 text-sm" onClick={() => setOpen({ id: d.id, play: true })}><Play size={13} /> Presentar</button>
                <button className="btn-ghost !py-1.5 text-sm" onClick={() => pdf(d)}><Printer size={13} /> PDF</button>
                {d.status === "draft" && <button className="btn-ghost !py-1.5 text-sm" onClick={() => setEditing(d.id)}><Pencil size={13} /> Editar</button>}
                {d.status === "draft" && d.kind === "proposal" && <button className="btn-ghost !py-1.5 text-sm" onClick={() => setScope(scope === d.id ? null : d.id)} aria-expanded={scope === d.id}>Alcance</button>}
                {d.status === "draft" && <button className="btn-ghost !py-1.5 text-sm" disabled={!!busy} onClick={() => ready(d)}><Check size={13} /> Marcar como revisada</button>}
                {d.status === "ready" && <button className="btn-ghost !py-1.5 text-sm" disabled={active.length >= 5} onClick={() => { setLinkFor(linkFor === d.id ? null : d.id); setFresh(null); }} aria-expanded={linkFor === d.id}><Link2 size={13} /> Crear enlace</button>}
                <button className="btn-ghost !py-1.5 text-sm" disabled={!!busy} onClick={() => call("dup:" + d.id, "pd_duplicate", { p_deck: d.id })}><Copy size={13} /> Duplicar</button>
                {d.status === "draft" && <button className="inline-flex items-center gap-1 px-2 text-sm text-slate-400 hover:text-coral" onClick={() => remove(d)} aria-label={`Borrar ${d.title} v${d.n}`}><Trash2 size={13} /></button>}
              </div>

              {scope === d.id && scRow && <ScopeEditor row={scRow} prospect={prospect} onCancel={() => setScope(null)}
                onSave={async (p) => { const ok = await call("sc:" + d.id, "pd_save", { p_deck: d.id, p_edits: d.edits ?? {}, p_notes: d.notes ?? {}, p_audience: d.audience, p_proposal: p }); if (ok) setScope(null); }} />}

              {linkFor === d.id && (
                <div className="mt-3 rounded-xl border border-slate-200 p-4">
                  <div className="grid gap-3 sm:grid-cols-[140px_1fr_auto] items-end">
                    <label><span className="label">Vence en (días)</span><input className="input" type="number" min={1} max={30} value={days} onChange={(e) => setDays(Math.max(1, Math.min(30, Number(e.target.value) || 1)))} /></label>
                    <label><span className="label">Para quién (opcional, sólo lo ves tú)</span><input className="input" maxLength={120} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ej.: Ana López, directora general" /></label>
                    <div className="flex gap-2">
                      <button className="btn-primary !py-2 text-sm" disabled={!!busy} onClick={() => makeLink(d)}>Crear</button>
                      <button className="btn-ghost !py-2 text-sm" onClick={() => setLinkFor(null)}>Cancelar</button>
                    </div>
                  </div>
                  <p className="mt-2 text-[12px] text-slate-500">Quien tenga el enlace puede ver esta versión sin iniciar sesión hasta que venza o lo revoques. No ve tus notas del presentador. Máximo 5 enlaces activos por versión.</p>
                </div>
              )}
              {fresh?.deck === d.id && (
                <div className="mt-3 rounded-xl border border-mint/40 bg-mint-soft/40 p-4" role="status">
                  <div className="text-sm font-medium">Enlace creado. Cópialo ahora: por seguridad no se vuelve a mostrar.</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <input className="input flex-1 font-mono text-[12px]" readOnly value={fresh.url} onFocus={(e) => e.currentTarget.select()} aria-label="Enlace" />
                    <button className="btn-primary !py-2 text-sm" onClick={() => copy(fresh.url)}><Copy size={13} /> {copied ? "Copiado" : "Copiar"}</button>
                    <button className="btn-ghost !py-2 text-sm" onClick={() => setFresh(null)} aria-label="Cerrar"><X size={13} /></button>
                  </div>
                </div>
              )}
              {ls.length > 0 && (
                <ul className="mt-2 space-y-1 text-[12px] text-slate-500">
                  {ls.map((l) => {
                    const dead = !!l.revoked_at || new Date(l.expires_at) <= new Date();
                    return (
                      <li key={l.id} className="flex flex-wrap items-center gap-2">
                        <Link2 size={12} className="text-slate-400" />
                        <span className={dead ? "line-through" : ""}>{l.label || "Enlace"}</span>
                        <span>· {l.revoked_at ? `revocado el ${when(l.revoked_at)}` : dead ? `venció el ${when(l.expires_at)}` : `vence el ${when(l.expires_at)}`}</span>
                        <span>· {l.views} {l.views === 1 ? "vista" : "vistas"}{l.last_viewed_at ? `, última el ${when(l.last_viewed_at)}` : ""}</span>
                        {!dead && <button className="ml-1 text-coral hover:underline" onClick={() => { if (confirm("¿Revocar este enlace? Quien lo tenga ya no podrá abrirlo.")) call("rv:" + l.id, "pd_link_revoke", { p_link: l.id }); }}>Revocar</button>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>

      {deck && open?.play && <DeckPlayer deck={deck} onExit={() => setOpen(null)} onPrint={() => printDeck(deck.name)} />}
      {deck && <PrintDeck deck={deck} />}
      {edRow && edDeck && (
        <DeckEditor deck={edDeck} edits={edRow.edits ?? {}} notes={edRow.notes ?? {}} audience={edRow.audience}
          ai={{ type: "prospect", deckId: edRow.id, onDecide: async (run, decision) => { await m.rpc("deck_ai_decide", { p_run: run, p_decision: decision }); } }}
          onSave={async (e, x) => {
            const r = await m.rpc("pd_save", { p_deck: edRow.id, p_edits: e, p_notes: x.notes ?? {}, p_audience: x.audience ?? null });
            if (r.error) return pdError(r.error.message);
            await load();
            return null;
          }}
          onClose={() => setEditing(null)} />
      )}
    </section>
  );
}

/** Alcance de una propuesta: etapas (sugeridas por el Índice si no se eligen) y siguientes pasos. Sin precios. */
function ScopeEditor({ row, prospect, onSave, onCancel }: { row: ProspectDeckRow; prospect: ProspectLike; onSave: (p: Proposal) => Promise<void>; onCancel: () => void }) {
  const sug = suggestedStages(row.snapshot ?? prospect);
  const [stages, setStages] = useState<StageKey[]>(row.proposal?.stages ?? sug);
  const [steps, setSteps] = useState<string[]>(row.proposal?.steps?.length ? row.proposal.steps : [""]);
  const toggle = (s: StageKey) => setStages(stages.includes(s) ? stages.filter((x) => x !== s) : [...stages, s]);
  return (
    <div className="mt-3 rounded-xl border border-slate-200 p-4">
      <span className="label">Etapas que incluye{sug.length ? ` · sugeridas por el Índice: ${sug.map((s) => STAGE_NAME[s]).join(", ")}` : ""}</span>
      <div className="flex flex-wrap gap-3">
        {STAGE_KEYS.map((s) => (
          <label key={s} className="inline-flex items-center gap-1.5 text-sm"><input type="checkbox" checked={stages.includes(s)} onChange={() => toggle(s)} /> {STAGE_NAME[s]}</label>
        ))}
      </div>
      <span className="label mt-4">Siguientes pasos (máximo {MAX_STEPS})</span>
      <div className="space-y-2">
        {steps.map((s, i) => (
          <div key={i} className="flex gap-2">
            <span className="w-6 pt-2 text-right text-[12px] tabular-nums text-slate-400">{i + 1}</span>
            <input className="input" maxLength={STEP_MAX} value={s} onChange={(e) => setSteps(steps.map((x, j) => (j === i ? e.target.value : x)))} placeholder={i === 0 ? "Ej.: Sesión de arranque con el comité de dirección" : ""} aria-label={`Paso ${i + 1}`} />
            <button className="p-1 text-slate-400 hover:text-coral" onClick={() => setSteps(steps.length > 1 ? steps.filter((_, j) => j !== i) : [""])} aria-label={`Quitar paso ${i + 1}`}><X size={14} /></button>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {steps.length < MAX_STEPS && <button className="btn-ghost !py-1.5 text-sm" onClick={() => setSteps([...steps, ""])}><Plus size={13} /> Agregar paso</button>}
        <span className="ml-auto flex gap-2">
          <button className="btn-ghost !py-1.5 text-sm" onClick={onCancel}>Cancelar</button>
          <button className="btn-primary !py-1.5 text-sm" onClick={() => onSave(cleanProposal({ stages, steps }))}>Guardar alcance</button>
        </span>
      </div>
      <p className="mt-2 text-[12px] text-slate-500">Las etapas, preguntas y criterios de «listo» salen del método mêtis. La propuesta no lleva precios por ahora.</p>
    </div>
  );
}
