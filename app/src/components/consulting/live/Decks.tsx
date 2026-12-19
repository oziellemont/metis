"use client";
/**
 * Presentaciones del encargo (D2). Cada versión es una fotografía de los datos con su fecha de corte: la arma la base
 * (cw_deck_create, migración 0035) sin lo privado y ya no cambia. Para actualizar se crea otra versión.
 * Sólo el equipo del encargo las ve; sólo el líder las borra. El cliente todavía no las ve (D3).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Play, Plus, Presentation, Printer, Trash2 } from "lucide-react";
import { useConsulting } from "@/components/consulting/Gate";
import { DeckPlayer } from "@/components/deck/DeckPlayer";
import { PrintDeck, printDeck } from "@/components/deck/PrintDeck";
import { buildEngagementDeck, DECK_STAGE_LABEL, type DeckRow, type DeckStage } from "@/lib/deck/consulting";
import { friendlyError } from "@/lib/consulting/rules";
import { db, type People } from "@/lib/consulting/api";
import type { StageId } from "@/lib/consulting/demo";
import { Empty, Err, Section } from "./kit";

const MISSING = /0035|cw_deck|could not find|does not exist|schema cache/i;
const when = (s: string) => new Date(s).toLocaleString("es-MX", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Monterrey" });

export function Decks({ eng, stage, people }: { eng: string; stage: StageId; people: People | null }) {
  const { sb } = useConsulting();
  const [rows, setRows] = useState<DeckRow[] | null>(null);
  const [err, setErr] = useState("");
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState<DeckStage | null>(null);
  const [open, setOpen] = useState<{ id: string; play: boolean } | null>(null);
  const lead = !!people?.me.lead || !!people?.me.platform_admin;

  const load = useCallback(async () => {
    if (!sb) return;
    const r = await db(sb).from("cw_decks").select("id,engagement_id,stage,n,title,cutoff,snapshot,created_at,created_by")
      .eq("engagement_id", eng).in("stage", [stage, "closing"]).order("n", { ascending: false });
    if (r.error) { if (MISSING.test(r.error.message)) setMissing(true); else setErr(friendlyError(r.error.message)); return; }
    setRows((r.data ?? []) as DeckRow[]); setErr(""); setMissing(false);
  }, [sb, eng, stage]);
  useEffect(() => { load(); }, [load]);

  const create = async (st: DeckStage) => {
    if (!sb) return;
    setBusy(st);
    const r = await db(sb).rpc("cw_deck_create", { p_eng: eng, p_stage: st });
    setBusy(null);
    if (r.error) { if (/PGRST202|cw_deck_create/i.test(r.error.message)) setMissing(true); else setErr(friendlyError(r.error.message)); return; }
    await load();
    if (typeof r.data === "string") setOpen({ id: r.data, play: false });
  };
  const remove = async (d: DeckRow) => {
    if (!sb || !confirm(`¿Borrar «${d.title}» versión ${d.n}? No se puede deshacer.`)) return;
    const r = await db(sb).from("cw_decks").delete().eq("id", d.id);
    if (r.error) setErr(friendlyError(r.error.message));
    if (open?.id === d.id) setOpen(null);
    load();
  };

  const sel = rows?.find((d) => d.id === open?.id) ?? null;
  const deck = useMemo(() => (sel ? buildEngagementDeck(sel) : null), [sel]);
  const who = (id: string | null) => people?.team.find((t) => t.user_id === id)?.name ?? people?.team.find((t) => t.user_id === id)?.email ?? "";
  const play = (id: string) => setOpen({ id, play: true });
  const pdf = (id: string) => { setOpen({ id, play: false }); const d = rows?.find((x) => x.id === id); if (d) setTimeout(() => printDeck(`${d.title} · v${d.n}`), 60); };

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
            <Plus size={14} /> {busy === st ? "Creando…" : ds.length ? "Nueva versión con los datos de hoy" : "Crear con los datos de hoy"}
          </button>
        </div>
        {ds.length === 0 ? (
          <div className="mt-3"><Empty>Todavía no hay versiones.</Empty></div>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
            {ds.map((d, i) => (
              <li key={d.id} className={"flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 " + (open?.id === d.id ? "bg-indigo-soft/40" : "")}>
                <span className={"chip " + (i === 0 ? "bg-indigo-soft text-indigo" : "bg-slate-100 text-slate-500")}>v{d.n}{i === 0 ? " · más reciente" : ""}</span>
                <span className="text-sm text-slate-600">Datos al {when(d.cutoff)}</span>
                {who(d.created_by) && <span className="text-[12px] text-slate-400">por {who(d.created_by)}</span>}
                <span className="ml-auto flex items-center gap-2">
                  <button type="button" className="btn-primary !py-1.5 text-sm" onClick={() => play(d.id)}><Play size={13} /> Presentar</button>
                  <button type="button" className="btn-ghost !py-1.5 text-sm" onClick={() => pdf(d.id)}><Printer size={13} /> PDF</button>
                  {lead && <button type="button" className="text-slate-400 hover:text-coral p-1" aria-label={`Borrar versión ${d.n}`} onClick={() => remove(d)}><Trash2 size={14} /></button>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  return (
    <Section title="Presentaciones" hint="Se arman solas con los datos del encargo y guardan su fecha de corte; no cambian después. Nunca incluyen notas, entrevistas, transcripciones, evidencia privada ni quién respondió el Índice. El cliente todavía no las ve."
      action={<Presentation size={16} className="text-indigo" />}>
      {missing ? (
        <div className="rounded-xl border border-amber-200 bg-amber-soft/60 p-4 text-sm text-amber-800">Falta correr la migración 0035 en Supabase para guardar presentaciones.</div>
      ) : rows === null ? (
        <p className="text-sm text-slate-500">{err ? <span className="text-coral">{err}</span> : "Cargando…"}</p>
      ) : (
        <div className="space-y-6">
          {group(stage, stage === "design" || stage === "align" ? "Sólo toma lo aprobado por el cliente." : "Con lo registrado en esta etapa.")}
          {group("closing", "Junta todas las etapas del encargo.")}
          <Err msg={err} />
        </div>
      )}
      {deck && open?.play && <DeckPlayer deck={deck} onExit={() => setOpen({ id: open.id, play: false })} onPrint={() => printDeck(deck.name)} />}
      {deck && <PrintDeck deck={deck} />}
    </Section>
  );
}
