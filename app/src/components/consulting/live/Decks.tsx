"use client";
/**
 * Presentaciones del encargo (D2 + D3). Cada versión es una fotografía de los datos con su fecha de corte: la arma la
 * base (cw_deck_create, 0035) sin lo privado y no cambia. Sobre ella el equipo edita textos, orden y láminas ocultas
 * mientras es borrador; la envía a validar; el cliente aprueba o pide cambios en /validaciones; y el líder comparte la
 * versión aprobada con personas de la empresa, que la ven al entrar a métis (0036). Duplicar crea la versión n+1.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Pencil, Play, Plus, Presentation, Printer, Send, Share2, Trash2, X } from "lucide-react";
import { useConsulting } from "@/components/consulting/Gate";
import { DeckPlayer } from "@/components/deck/DeckPlayer";
import { PrintDeck, printDeck } from "@/components/deck/PrintDeck";
import { DeckEditor } from "@/components/deck/DeckEditor";
import { buildEngagementDeck, DECK_STAGE_LABEL, deckOf, DECK_STATUS_LABEL, DECK_STATUS_TONE, type DeckRow, type DeckStage, type DeckStatus } from "@/lib/deck/consulting";
import { editCount, type DeckEdits } from "@/lib/deck/edits";
import { friendlyError } from "@/lib/consulting/rules";
import { db, type People } from "@/lib/consulting/api";
import type { StageId } from "@/lib/consulting/demo";
import { Empty, Err, Section } from "./kit";

const MISSING = /0035|cw_deck|could not find|does not exist|schema cache/i;
/** Sin 0036: la tabla existe pero no tiene las columnas nuevas. */
const NO_D3_COLS = /42703|column .*(edits|status|submitted_at|approved_at)|(edits|status|submitted_at|approved_at).* does not exist/i;
const NO_D3_FN = /PGRST202|could not find the function/i;
const when = (s: string) => new Date(s).toLocaleString("es-MX", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Monterrey" });

interface Share { deck_id: string; user_id: string; name: string | null; email: string | null }
interface DReview { deck_id: string; decision: "approved" | "changes"; comment: string | null; created_at: string }

const COLS_D2 = "id,engagement_id,stage,n,title,cutoff,snapshot,created_at,created_by";
const COLS = COLS_D2 + ",edits,status,submitted_at,approved_at";

export function Decks({ eng, stage, people }: { eng: string; stage: StageId; people: People | null }) {
  const { sb } = useConsulting();
  const [rows, setRows] = useState<DeckRow[] | null>(null);
  const [err, setErr] = useState("");
  const [missing, setMissing] = useState(false);
  const [d3, setD3] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<{ id: string; play: boolean } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  /** Notas del presentador del encargo (0038). null = la migración aún no está: el editor funciona como en D3. */
  const [edNotes, setEdNotes] = useState<Record<string, string> | null | undefined>(undefined);
  const [sharing, setSharing] = useState<string | null>(null);
  const [shares, setShares] = useState<Share[]>([]);
  const [reviews, setReviews] = useState<DReview[]>([]);
  const lead = !!people?.me.lead || !!people?.me.platform_admin;

  const load = useCallback(async () => {
    if (!sb) return;
    const m = db(sb);
    const q = (cols: string) => m.from("cw_decks").select(cols).eq("engagement_id", eng).in("stage", [stage, "closing"]).order("n", { ascending: false });
    let r = await q(COLS);
    let full = true;
    if (r.error && NO_D3_COLS.test(r.error.message)) { r = await q(COLS_D2); full = false; }
    if (r.error) { if (MISSING.test(r.error.message)) setMissing(true); else setErr(friendlyError(r.error.message)); return; }
    const data = (r.data ?? []) as unknown as DeckRow[];
    setRows(data); setErr(""); setMissing(false); setD3(full);
    if (!full) return;
    const ids = data.map((x) => x.id);
    const [s, v] = await Promise.all([
      m.rpc("cw_deck_shares_of", { p_eng: eng }),
      ids.length ? m.from("cw_deck_reviews").select("deck_id,decision,comment,created_at").in("deck_id", ids).order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    ]);
    setShares(s.error ? [] : (s.data as Share[]));
    setReviews(v.error ? [] : (v.data as DReview[]));
  }, [sb, eng, stage]);
  useEffect(() => { load(); }, [load]);

  const call = async (key: string, fn: string, args: Record<string, unknown>) => {
    if (!sb) return null;
    setBusy(key); setErr("");
    const r = await db(sb).rpc(fn, args);
    setBusy(null);
    if (r.error) {
      if (fn === "cw_deck_create" && NO_D3_FN.test(r.error.message)) setMissing(true);
      else if (NO_D3_FN.test(r.error.message)) setErr("Falta correr la migración 0036 en Supabase.");
      else setErr(friendlyError(r.error.message));
      return null;
    }
    await load();
    return r.data ?? true;
  };
  const create = async (st: DeckStage) => { const id = await call("new:" + st, "cw_deck_create", { p_eng: eng, p_stage: st }); if (typeof id === "string") setOpen({ id, play: false }); };
  const duplicate = async (d: DeckRow) => { const id = await call("dup:" + d.id, "cw_deck_duplicate", { p_deck: d.id }); if (typeof id === "string") setOpen({ id, play: false }); };
  const submit = (d: DeckRow) => { if (confirm(`¿Enviar «${d.title}» versión ${d.n} a validación del cliente? Mientras la revisa ya no se puede editar.`)) call("sub:" + d.id, "cw_deck_submit", { p_deck: d.id }); };
  const share = (d: DeckRow, user: string, on: boolean) => call("sh:" + d.id + user, "cw_deck_share", { p_deck: d.id, p_user: user, p_share: on });
  const remove = async (d: DeckRow) => {
    if (!sb || !confirm(`¿Borrar «${d.title}» versión ${d.n}? No se puede deshacer.`)) return;
    const r = await db(sb).from("cw_decks").delete().eq("id", d.id).select("id");
    if (r.error) setErr(friendlyError(r.error.message));
    else if (!r.data?.length) setErr("Sólo se borran borradores o versiones con cambios solicitados. Lo enviado o aprobado se conserva.");
    if (open?.id === d.id) setOpen(null);
    load();
  };
  const saveEdits = async (d: DeckRow, e: DeckEdits, notes?: Record<string, string>) => {
    if (!sb) return "Sin conexión.";
    const r = await db(sb).rpc("cw_deck_save", { p_deck: d.id, p_edits: e });
    if (r.error) return NO_D3_FN.test(r.error.message) ? "Falta correr la migración 0036 en Supabase para editar presentaciones." : friendlyError(r.error.message);
    if (notes && edNotes !== null) {
      const n = await db(sb).rpc("cw_deck_notes_save", { p_deck: d.id, p_notes: notes });
      if (n.error) return friendlyError(n.error.message);
    }
    await load();
    return null;
  };
  useEffect(() => {
    if (!sb || !editing) { setEdNotes(undefined); return; }
    let live = true;
    db(sb).from("cw_deck_notes").select("notes").eq("deck_id", editing).maybeSingle().then((r) => {
      if (!live) return;
      setEdNotes(r.error ? null : ((r.data as { notes?: Record<string, string> } | null)?.notes ?? {}));
    });
    return () => { live = false; };
  }, [sb, editing]);
  const decideAi = async (run: string, decision: "applied" | "discarded") => { if (sb) await db(sb).rpc("deck_ai_decide", { p_run: run, p_decision: decision }); };

  const sel = rows?.find((d) => d.id === open?.id) ?? null;
  const deck = useMemo(() => (sel ? deckOf(sel) : null), [sel]);
  const edRow = rows?.find((d) => d.id === editing) ?? null;
  const edDeck = useMemo(() => (edRow ? buildEngagementDeck(edRow) : null), [edRow]);
  const who = (id: string | null) => people?.team.find((t) => t.user_id === id)?.name ?? people?.team.find((t) => t.user_id === id)?.email ?? "";
  const play = (id: string) => setOpen({ id, play: true });
  const pdf = (d: DeckRow) => { setOpen({ id: d.id, play: false }); setTimeout(() => printDeck(`${d.title} · v${d.n}`), 60); };
  const members = people?.members ?? [];

  const list = (st: DeckStage) => (rows ?? []).filter((d) => d.stage === st);
  const group = (st: DeckStage, hint: string) => {
    const ds = list(st);
    return (
      <div key={st}>
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0">
            <div className="text-sm font-medium">{st === "closing" ? "Presentación de cierre" : `Presentación de ${DECK_STAGE_LABEL[st]}`}</div>
            <div className="text-[12px] text-slate-500">{hint}</div>
          </div>
          <button type="button" className="ml-auto btn-ghost !py-1.5 text-sm" disabled={busy !== null} onClick={() => create(st)}>
            <Plus size={14} /> {busy === "new:" + st ? "Creando…" : ds.length ? "Nueva versión con los datos de hoy" : "Crear con los datos de hoy"}
          </button>
        </div>
        {ds.length === 0 ? (
          <div className="mt-3"><Empty>Todavía no hay versiones.</Empty></div>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
            {ds.map((d, i) => {
              const status: DeckStatus = d.status ?? "draft";
              const editable = d3 && (status === "draft" || status === "changes");
              const last = reviews.find((r) => r.deck_id === d.id);
              const sh = shares.filter((s) => s.deck_id === d.id);
              const n = editCount(d.edits);
              return (
                <li key={d.id} className={"px-4 py-3 " + (open?.id === d.id ? "bg-indigo-soft/40" : "")}>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <span className={"chip " + (i === 0 ? "bg-indigo-soft text-indigo" : "bg-slate-100 text-slate-500")}>v{d.n}{i === 0 ? " · más reciente" : ""}</span>
                    {d3 && <span className={"chip " + DECK_STATUS_TONE[status]}>{DECK_STATUS_LABEL[status]}</span>}
                    <span className="text-sm text-slate-600">Datos al {when(d.cutoff)}</span>
                    {n > 0 && <span className="text-[12px] text-slate-400">{n} {n === 1 ? "ajuste" : "ajustes"} de texto u orden</span>}
                    {who(d.created_by) && <span className="text-[12px] text-slate-400">por {who(d.created_by)}</span>}
                    <span className="ml-auto flex flex-wrap items-center gap-1.5">
                      <button type="button" className="btn-primary !py-1.5 text-sm" onClick={() => play(d.id)}><Play size={13} /> Presentar</button>
                      <button type="button" className="btn-ghost !py-1.5 text-sm" onClick={() => pdf(d)}><Printer size={13} /> PDF</button>
                      {editable && <button type="button" className="btn-ghost !py-1.5 text-sm" onClick={() => setEditing(d.id)}><Pencil size={13} /> Editar</button>}
                      {d3 && <button type="button" className="btn-ghost !py-1.5 text-sm" disabled={busy !== null} onClick={() => duplicate(d)} title="Crea la versión siguiente con los mismos datos y textos"><Copy size={13} /> {busy === "dup:" + d.id ? "Duplicando…" : "Duplicar"}</button>}
                      {editable && i === 0 && <button type="button" className="btn-ghost !py-1.5 text-sm" disabled={busy !== null} onClick={() => submit(d)}><Send size={13} /> {busy === "sub:" + d.id ? "Enviando…" : "Enviar a validar"}</button>}
                      {d3 && status === "approved" && lead && <button type="button" className="btn-ghost !py-1.5 text-sm" onClick={() => setSharing(sharing === d.id ? null : d.id)} aria-expanded={sharing === d.id}><Share2 size={13} /> Compartir{sh.length ? ` (${sh.length})` : ""}</button>}
                      {lead && (!d3 || editable) && <button type="button" className="text-slate-400 hover:text-coral p-1" aria-label={`Borrar versión ${d.n}`} onClick={() => remove(d)}><Trash2 size={14} /></button>}
                    </span>
                  </div>
                  {status === "changes" && last?.decision === "changes" && (
                    <p className="mt-2 rounded-lg bg-amber-soft/60 px-3 py-2 text-[13px] text-amber-800">El cliente pidió cambios: «{last.comment}». Edítala y vuelve a enviarla.</p>
                  )}
                  {status === "in_review" && <p className="mt-2 text-[12px] text-slate-500">Esperando la validación del cliente en su portal. Para cambiar algo mientras tanto, duplícala.</p>}
                  {status === "approved" && <p className="mt-2 text-[12px] text-slate-500">Aprobada por el cliente{d.approved_at ? ` el ${when(d.approved_at)}` : ""}. Ya no cambia.{sh.length ? ` Compartida con ${sh.map((s) => s.name || s.email).join(", ")}.` : lead ? " Puedes compartirla con personas de la empresa." : ""}</p>}
                  {sharing === d.id && (
                    <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 text-sm font-medium">Compartir con personas de {people?.tenant_name ?? "la empresa"}</div>
                        <button type="button" className="p-1 text-slate-400 hover:text-ink" aria-label="Cerrar" onClick={() => setSharing(null)}><X size={14} /></button>
                      </div>
                      <p className="text-[12px] text-slate-500">La ven al entrar a métis con su cuenta, en Validaciones. No hay enlaces públicos. Puedes quitar el acceso cuando quieras.</p>
                      {members.length === 0 ? <p className="mt-2 text-sm text-slate-400">La empresa todavía no tiene personas con cuenta.</p> : (
                        <ul className="mt-2 max-h-60 overflow-y-auto divide-y divide-slate-100">
                          {members.map((p) => {
                            const on = sh.some((s) => s.user_id === p.user_id);
                            return (
                              <li key={p.user_id} className="flex items-center gap-2 py-1.5">
                                <span className="min-w-0 flex-1 truncate text-sm">{p.name || p.email}{p.title ? <span className="text-slate-400"> · {p.title}</span> : null}</span>
                                <button type="button" className={on ? "btn-ghost !py-1 text-[13px]" : "btn-primary !py-1 text-[13px]"} disabled={busy !== null} onClick={() => share(d, p.user_id, !on)}>{on ? "Quitar acceso" : "Compartir"}</button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  };

  return (
    <Section title="Presentaciones" hint="Se arman solas con los datos del encargo y guardan su fecha de corte. Puedes ajustar textos, orden y láminas ocultas, pero no las cifras. Nunca incluyen notas, entrevistas, transcripciones, evidencia privada ni quién respondió el Índice. El cliente sólo ve lo que le envías a validar y lo que compartes ya aprobado."
      action={<Presentation size={16} className="text-indigo" />}>
      {missing ? (
        <div className="rounded-xl border border-amber-200 bg-amber-soft/60 p-4 text-sm text-amber-800">Falta correr la migración 0035 en Supabase para guardar presentaciones.</div>
      ) : rows === null ? (
        <p className="text-sm text-slate-500">{err ? <span className="text-coral">{err}</span> : "Cargando…"}</p>
      ) : (
        <div className="space-y-6">
          {!d3 && <div className="rounded-xl border border-amber-200 bg-amber-soft/60 p-3 text-sm text-amber-800">Falta correr la migración 0036 en Supabase para editar, validar y compartir presentaciones. Mientras tanto se pueden crear, presentar y bajar en PDF.</div>}
          {group(stage, stage === "design" || stage === "align" ? "Sólo toma lo aprobado por el cliente." : "Con lo registrado en esta etapa.")}
          {group("closing", "Junta todas las etapas del encargo.")}
          <Err msg={err} />
        </div>
      )}
      {deck && open?.play && <DeckPlayer deck={deck} onExit={() => setOpen({ id: open.id, play: false })} onPrint={() => printDeck(deck.name)} />}
      {deck && <PrintDeck deck={deck} />}
      {edRow && edDeck && edNotes !== undefined && (
        <DeckEditor deck={edDeck} edits={edRow.edits ?? {}} onSave={(e, x) => saveEdits(edRow, e, x.notes)} onClose={() => setEditing(null)}
          {...(edNotes !== null ? { notes: edNotes, ai: { type: "engagement" as const, deckId: edRow.id, onDecide: decideAi } } : {})} />
      )}
    </Section>
  );
}
