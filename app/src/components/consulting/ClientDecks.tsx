"use client";
/**
 * Presentaciones en Validaciones (D3, lado cliente). El aprobador ve las versiones que el consultor le envió y las
 * aprueba o pide cambios; cualquier persona con quien el líder compartió una versión aprobada la ve aquí. Se presentan
 * y se bajan en PDF con el mismo motor. Sin 0036 esta sección no aparece.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, Play, Presentation, Printer } from "lucide-react";
import { db, run } from "@/lib/consulting/api";
import { deckOf, DECK_STAGE_LABEL, DECK_STATUS_LABEL, DECK_STATUS_TONE, type DeckRow, type DeckStage, type DeckStatus } from "@/lib/deck/consulting";
import { DeckPlayer } from "@/components/deck/DeckPlayer";
import { PrintDeck, printDeck } from "@/components/deck/PrintDeck";
import type { supabaseBrowser } from "@/lib/supabase/client";

type Sb = NonNullable<ReturnType<typeof supabaseBrowser>>;
export interface MyDeck {
  deck_id: string; n: number; stage: DeckStage; title: string; status: DeckStatus; cutoff: string; submitted_at: string | null;
  approved_at: string | null; engagement_id: string; engagement_name: string; tenant_name: string; as_approver: boolean;
}
const when = (s: string | null) => s ? new Date(s).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "—";

/** Presentaciones del cliente. `onCount` informa cuántas esperan su validación. */
export function ClientDecks({ sb, onCount }: { sb: Sb; onCount?: (total: number) => void }) {
  const [list, setList] = useState<MyDeck[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback(async () => {
    const r = await run<MyDeck[]>(db(sb).rpc("cw_my_decks"));
    const l = r.ok ? r.data : [];
    setList(l); onCount?.(l.length);
  }, [sb, onCount]);
  useEffect(() => { load(); }, [load]);
  if (!list || list.length === 0) return null;
  const pending = list.filter((x) => x.status === "in_review" && x.as_approver);
  const rest = list.filter((x) => !(x.status === "in_review" && x.as_approver));
  const item = (x: MyDeck) => <DeckItem key={x.deck_id} sb={sb} x={x} open={open === x.deck_id} onToggle={() => setOpen(open === x.deck_id ? null : x.deck_id)} onDone={load} />;
  return (
    <div className="mt-8">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400 flex items-center gap-1.5"><Presentation size={14} /> Presentaciones</h2>
      {pending.length > 0 && <p className="text-[13px] text-slate-500 mt-1">Tienes {pending.length === 1 ? "una presentación" : `${pending.length} presentaciones`} por validar.</p>}
      <div className="space-y-3 mt-3">{pending.map(item)}{rest.map(item)}</div>
    </div>
  );
}

function DeckItem({ sb, x, open, onToggle, onDone }: { sb: Sb; x: MyDeck; open: boolean; onToggle: () => void; onDone: () => void }) {
  const label = x.status === "approved" && !x.as_approver ? "Compartida contigo" : DECK_STATUS_LABEL[x.status];
  return (
    <div className="card overflow-hidden">
      <button type="button" onClick={onToggle} aria-expanded={open} className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-slate-50/70">
        <Presentation size={18} className="text-slate-400 shrink-0" />
        <span className="flex-1 min-w-0">
          <span className="block font-medium truncate">{x.title} <span className="text-slate-400 font-normal">· versión {x.n}</span></span>
          <span className="block text-[12px] text-slate-500">{x.engagement_name} · {DECK_STAGE_LABEL[x.stage]} · datos al {when(x.cutoff)}</span>
        </span>
        <span className={"chip whitespace-nowrap " + DECK_STATUS_TONE[x.status]}>{label}</span>
        <ChevronRight size={16} className={"text-slate-400 transition-transform " + (open ? "rotate-90" : "")} />
      </button>
      {open && <DeckDetail sb={sb} x={x} onDone={onDone} />}
    </div>
  );
}

function DeckDetail({ sb, x, onDone }: { sb: Sb; x: MyDeck; onDone: () => void }) {
  const [row, setRow] = useState<DeckRow | null>(null);
  const [reviews, setReviews] = useState<{ id: string; decision: string; comment: string | null; created_at: string }[]>([]);
  const [err, setErr] = useState("");
  const [play, setPlay] = useState(false);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const m = db(sb);
    run<DeckRow>(m.from("cw_decks").select("id,engagement_id,stage,n,title,cutoff,snapshot,created_at,created_by,edits,status,submitted_at,approved_at").eq("id", x.deck_id).single())
      .then((r) => r.ok ? setRow(r.data) : setErr(r.error));
    if (x.as_approver) run<typeof reviews>(m.from("cw_deck_reviews").select("id,decision,comment,created_at").eq("deck_id", x.deck_id).order("created_at")).then((r) => r.ok && setReviews(r.data));
  }, [sb, x]);
  const deck = useMemo(() => (row ? deckOf(row) : null), [row]);
  const decide = async (decision: "approved" | "changes") => {
    setBusy(true);
    const r = await run(db(sb).rpc("cw_deck_review", { p_deck: x.deck_id, p_decision: decision, p_comment: comment }));
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    setComment(""); onDone();
  };
  const name = deck ? `${x.title} · v${x.n}` : "";
  return (
    <div className="border-t border-slate-100 px-5 py-4 space-y-4 detail-in">
      {!row && !err && <div className="text-sm text-slate-500">Cargando…</div>}
      {err && <p className="text-sm text-coral" role="alert">{err}</p>}
      {deck && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary !py-1.5 text-sm" onClick={() => setPlay(true)}><Play size={13} /> Ver presentación</button>
          <button type="button" className="btn-ghost !py-1.5 text-sm" onClick={() => printDeck(name)}><Printer size={13} /> PDF</button>
          <span className="text-[12px] text-slate-500">{deck.slides.length} láminas. Las cifras son las del {when(x.cutoff)} y no cambian.</span>
        </div>
      )}
      {reviews.length > 0 && (
        <ul className="space-y-1 text-[13px] text-slate-600">
          {reviews.map((r, i) => <li key={r.id ?? i}>{r.decision === "approved" ? "Aprobada" : "Cambios pedidos"} · {when(r.created_at)}{r.comment ? ` — ${r.comment}` : ""}</li>)}
        </ul>
      )}
      {x.status === "in_review" && x.as_approver && (
        <div className="rounded-xl bg-slate-50 p-4">
          <label className="label" htmlFor={"dc-" + x.deck_id}>Comentario (obligatorio si pides cambios)</label>
          <textarea id={"dc-" + x.deck_id} className="input min-h-[80px]" maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} />
          <div className="flex flex-wrap gap-2 justify-end mt-3">
            <button className="btn-ghost !py-1.5 text-sm" disabled={busy || comment.trim() === ""} onClick={() => decide("changes")}>Pedir cambios</button>
            <button className="btn-primary !py-1.5 text-sm" disabled={busy} onClick={() => decide("approved")}><Check size={14} /> Aprobar</button>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">Al aprobarla, esta versión queda fija. Tu consultor podrá compartirla con otras personas de tu empresa.</p>
        </div>
      )}
      {deck && play && <DeckPlayer deck={deck} onExit={() => setPlay(false)} onPrint={() => printDeck(name)} />}
      {deck && <PrintDeck deck={deck} />}
    </div>
  );
}
