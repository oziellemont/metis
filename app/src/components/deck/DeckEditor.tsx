"use client";
/**
 * Editor de una presentación (D3). Plantillas cerradas, sin lienzo libre: se cambian textos (etiqueta, título,
 * subtítulo y párrafo), el orden y qué láminas se ocultan. Las cifras, listas y el pie «Datos al…» no se editan.
 * Guarda con cw_deck_save (migración 0036), que vuelve a revisar todo en la base.
 */
import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { ArrowDown, ArrowUp, Eye, EyeOff, RotateCcw, Save, Sparkles, X } from "lucide-react";
import { SlideView, toneOf } from "@/components/deck/Slides";
import { canHide, cleanEdits, editedSlides, FIELD_LABEL, FIELD_MAX, fieldsOf, slideKeys, type DeckEdits, type TextField } from "@/lib/deck/edits";
import { AUDIENCES, cleanNotes, NOTE_MAX, type Audience, type Notes } from "@/lib/deck/commercial";
import { applyDeckAi, type DeckAiResult } from "@/lib/deck/ai";
import type { Deck, DeckSlide } from "@/lib/deck/types";

/** IA de presentaciones (D4): sólo propone; lo aplicado queda como borrador en el editor hasta que la persona guarda. */
export interface DeckAiOpts {
  type: "prospect" | "engagement"; deckId: string;
  onDecide: (run: string, decision: "applied" | "discarded") => Promise<void>;
}
export interface DeckExtra { notes?: Notes; audience?: Audience }

/** Vista previa fija 16:9 de una lámina, con el mismo diseño del reproductor. */
export function SlideFrame({ s, n }: { s: DeckSlide; n: number }) {
  const tone = toneOf(s);
  const photo = s.t === "cover" || s.t === "closing" ? s.photo : null;
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-200 shadow-sm">
      <div className={clsx("absolute left-0 top-0 h-[720px] w-[1280px] origin-top-left", tone === "white" ? "bg-white text-ink" : tone === "purple" ? "bg-[#2A1F86] text-white" : "bg-[#0E1030] text-white")}
        style={{ transform: "scale(var(--deck-scale, .5))" }}>
        {photo && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/sitio/${photo}.webp`} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0E1030] via-[#0E1030]/60 to-[#0E1030]/8" />
          </>
        )}
        <div className="relative h-full overflow-hidden px-16 py-12"><SlideView s={s} n={n} still /></div>
      </div>
    </div>
  );
}

export function DeckEditor({ deck, edits, onSave, onClose, notes: notes0, audience: aud0, ai }: {
  deck: Deck; edits: DeckEdits; onSave: (e: DeckEdits, extra: DeckExtra) => Promise<string | null>; onClose: () => void;
  /** Si llega, se muestran y guardan las notas del presentador (privadas: nunca salen en el enlace ni en el PDF). */
  notes?: Notes; audience?: Audience | null; ai?: DeckAiOpts;
}) {
  const [e, setE] = useState<DeckEdits>(edits ?? {});
  const withNotes = notes0 !== undefined;
  const keys = useMemo(() => slideKeys(deck.slides), [deck]);
  const [n, setN] = useState<Notes>(notes0 ?? {});
  const [aud, setAud] = useState<Audience>(aud0 ?? "ceo");
  const [aiOn, setAiOn] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState("");
  const [aiRes, setAiRes] = useState<{ run: string; r: DeckAiResult } | null>(null);
  const [opt, setOpt] = useState({ order: true, hide: true, text: true, notes: true });
  useEffect(() => {
    if (!ai) return;
    fetch("/api/presentaciones/ia").then((r) => r.json()).then((j) => setAiOn(Boolean(j?.configured))).catch(() => setAiOn(false));
  }, [ai]);
  const [sel, setSel] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [box, setBox] = useState(0);

  const list = useMemo(() => editedSlides(deck, e, true), [deck, e]);
  const cur = list.find((x) => x.key === sel) ?? list[0];
  const orig = useMemo(() => {
    const m = new Map<string, DeckSlide>();
    editedSlides(deck, null, true).forEach((x) => m.set(x.key, x.s));
    return m;
  }, [deck]);
  const dirty = JSON.stringify(cleanEdits(deck, e)) !== JSON.stringify(cleanEdits(deck, edits ?? {}))
    || (withNotes && JSON.stringify(cleanNotes(keys, n)) !== JSON.stringify(cleanNotes(keys, notes0)))
    || (aud0 !== undefined && aud !== (aud0 ?? "ceo"));

  const move = (key: string, d: number) => {
    const keys = list.map((x) => x.key);
    const i = keys.indexOf(key), j = i + d;
    const pinned = (k: string) => { const s = orig.get(k); return s?.t === "cover" || s?.t === "closing"; };
    if (j < 0 || j >= keys.length || pinned(key) || pinned(keys[j])) return;
    [keys[i], keys[j]] = [keys[j], keys[i]];
    setE({ ...e, order: keys });
  };
  const toggle = (key: string) => {
    const h = new Set(e.hidden ?? []);
    if (h.has(key)) h.delete(key); else h.add(key);
    setE({ ...e, hidden: [...h] });
  };
  const setText = (key: string, f: TextField, v: string) => setE({ ...e, text: { ...(e.text ?? {}), [key]: { ...(e.text?.[key] ?? {}), [f]: v } } });
  const resetSlide = (key: string) => { const t = { ...(e.text ?? {}) }; delete t[key]; setE({ ...e, text: t }); };
  const save = async () => {
    setBusy(true); setErr("");
    const msg = await onSave(cleanEdits(deck, e), { ...(withNotes ? { notes: cleanNotes(keys, n) } : {}), ...(aud0 !== undefined ? { audience: aud } : {}) });
    setBusy(false);
    if (msg) setErr(msg); else onClose();
  };
  const askAi = async () => {
    if (!ai) return;
    setAiBusy(true); setAiErr(""); setAiRes(null);
    try {
      const r = await fetch("/api/presentaciones/ia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: ai.type, deck: ai.deckId, audience: aud }) });
      const j = await r.json().catch(() => ({}));
      if (!j?.ok) setAiErr(j?.error || "La IA no pudo responder esta vez.");
      else setAiRes({ run: j.run_id, r: j.result });
    } catch { setAiErr("No hay conexión con el servidor."); }
    setAiBusy(false);
  };
  const decide = async (applied: boolean) => {
    if (!ai || !aiRes) return;
    if (applied) {
      const out = applyDeckAi(e, n, aiRes.r, { ...opt, notes: opt.notes && withNotes });
      setE(out.edits); setN(out.notes);
    }
    await ai.onDecide(aiRes.run, applied ? "applied" : "discarded").catch(() => undefined);
    setAiRes(null);
  };
  const close = () => { if (!dirty || confirm("Tienes cambios sin guardar. ¿Salir sin guardar?")) onClose(); };

  const value = (key: string, f: TextField) => {
    const t = e.text?.[key]?.[f];
    if (typeof t === "string") return t;
    return ((orig.get(key) as unknown as Record<string, string | undefined>)?.[f]) ?? "";
  };

  return (
    <div className="tema-fijo fixed inset-0 z-[65] flex flex-col bg-slate-50" role="dialog" aria-label={`Editar ${deck.name}`}>
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-5 py-3">
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">Editar · {deck.name}</div>
          <div className="text-[12px] text-slate-500">Cambias textos, orden y láminas ocultas. Las cifras, listas y la fecha de los datos no se editan.</div>
        </div>
        {(ai || aud0 !== undefined) && (
          <label className="flex items-center gap-2 text-[13px] text-slate-500">Audiencia
            <select className="input !w-auto !py-1.5 text-sm" value={aud} onChange={(ev) => setAud(ev.target.value as Audience)} aria-label="Audiencia">
              {AUDIENCES.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
          </label>
        )}
        {ai && (
          <button type="button" className="btn-ghost !py-1.5 text-sm" onClick={askAi} disabled={!aiOn || aiBusy || dirty || !!aiRes}
            title={!aiOn ? "La IA todavía no está configurada en el servidor" : dirty ? "Guarda primero: la IA trabaja sobre lo guardado" : undefined}>
            <Sparkles size={14} /> {aiBusy ? "Preparando borrador…" : "IA: proponer borrador"}
          </button>
        )}
        <button type="button" className="btn-ghost !py-1.5 text-sm" onClick={close}><X size={14} /> Cerrar</button>
        <button type="button" className="btn-primary !py-1.5 text-sm" disabled={busy || !dirty} onClick={save}><Save size={14} /> {busy ? "Guardando…" : "Guardar"}</button>
      </div>
      {err && <div className="bg-coral/10 px-5 py-2 text-sm text-coral" role="alert">{err}</div>}
      {aiErr && <div className="bg-coral/10 px-5 py-2 text-sm text-coral" role="alert">{aiErr}</div>}
      {aiBusy && <div className="bg-indigo-soft/50 px-5 py-2 text-sm text-ink" role="status">La IA está leyendo la presentación y preparando un borrador para {AUDIENCES.find((a) => a.id === aud)?.label.toLowerCase()}. Puede tardar hasta un minuto.</div>}
      {aiRes && (
        <div className="border-b border-slate-200 bg-white px-5 py-4" role="region" aria-label="Propuesta de la IA">
          <div className="mx-auto max-w-5xl">
            <div className="flex items-center gap-2"><Sparkles size={15} className="text-indigo" /><span className="font-semibold text-sm">Propuesta de la IA · borrador</span>
              <span className="text-[12px] text-slate-500">Nada cambia hasta que lo apliques y guardes. No agrega cifras: las que no estaban se descartan.</span></div>
            {aiRes.r.narrativa && <p className="mt-2 text-sm text-slate-700">{aiRes.r.narrativa}</p>}
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-slate-500">
              <li>{aiRes.r.laminas.filter((l) => Object.keys(l.text).length).length} láminas con textos nuevos</li>
              <li>{aiRes.r.laminas.filter((l) => l.nota).length} notas del presentador</li>
              <li>{aiRes.r.orden.length ? "propone otro orden" : "mismo orden"}</li>
              <li>{aiRes.r.ocultar.length ? `sugiere ocultar: ${aiRes.r.ocultar.join(", ")}` : "no oculta láminas"}</li>
            </ul>
            {aiRes.r.avisos.length > 0 && <ul className="mt-2 space-y-0.5 text-[12px] text-amber-800">{aiRes.r.avisos.map((a, i) => <li key={i}>· {a}</li>)}</ul>}
            <div className="mt-3 flex flex-wrap items-center gap-3 text-[13px]">
              <span className="text-slate-500">Aplicar:</span>
              {([["text", "Textos"], ["notes", "Notas"], ["order", "Orden"], ["hide", "Ocultar"]] as const).filter(([k]) => k !== "notes" || withNotes).map(([k, l]) => (
                <label key={k} className="inline-flex items-center gap-1.5"><input type="checkbox" checked={opt[k]} onChange={(ev) => setOpt({ ...opt, [k]: ev.target.checked })} /> {l}</label>
              ))}
              <span className="ml-auto flex gap-2">
                <button type="button" className="btn-ghost !py-1.5 text-sm" onClick={() => decide(false)}>Descartar</button>
                <button type="button" className="btn-primary !py-1.5 text-sm" onClick={() => decide(true)}>Aplicar al borrador</button>
              </span>
            </div>
          </div>
        </div>
      )}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[300px_1fr]">
        <ol className="min-h-0 overflow-y-auto border-r border-slate-200 bg-white p-3 space-y-1" aria-label="Láminas">
          {list.map((x, i) => {
            const pinned = x.s.t === "cover" || x.s.t === "closing";
            const edited = !!e.text?.[x.key] && Object.keys(cleanEdits(deck, { text: { [x.key]: e.text[x.key] } }).text ?? {}).length > 0;
            return (
              <li key={x.key} className={clsx("flex items-center gap-1 rounded-lg px-2 py-1.5", cur?.key === x.key ? "bg-indigo-soft/60" : "hover:bg-slate-50", x.hidden && "opacity-50")}>
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setSel(x.key)} aria-current={cur?.key === x.key ? "true" : undefined}>
                  <span className="mr-1.5 text-[11px] tabular-nums text-slate-400">{String(i + 1).padStart(2, "0")}</span>
                  <span className={clsx("text-sm", x.hidden && "line-through")}>{x.s.label}</span>
                  {edited && <span className="ml-1.5 chip bg-amber-soft text-amber-800 !text-[10px]">editada</span>}
                </button>
                {!pinned && (
                  <>
                    <button type="button" className="p-1 text-slate-400 hover:text-ink disabled:opacity-30" disabled={i <= 1} aria-label={`Subir ${x.s.label}`} onClick={() => move(x.key, -1)}><ArrowUp size={14} /></button>
                    <button type="button" className="p-1 text-slate-400 hover:text-ink disabled:opacity-30" disabled={i >= list.length - 2} aria-label={`Bajar ${x.s.label}`} onClick={() => move(x.key, 1)}><ArrowDown size={14} /></button>
                  </>
                )}
                {canHide(x.s) && (
                  <button type="button" className="p-1 text-slate-400 hover:text-ink" aria-label={x.hidden ? `Mostrar ${x.s.label}` : `Ocultar ${x.s.label}`} title={x.hidden ? "Mostrar" : "Ocultar"} onClick={() => toggle(x.key)}>
                    {x.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
        {cur && (
          <div className="min-h-0 overflow-y-auto p-5">
            <div className="mx-auto max-w-4xl space-y-4">
              <div ref={(el) => { if (el && el.clientWidth !== box) setBox(el.clientWidth); }} style={{ ["--deck-scale" as string]: String((box || 800) / 1280) }}>
                <SlideFrame s={cur.s} n={list.indexOf(cur)} />
              </div>
              {cur.hidden && <p className="text-sm text-amber-800">Esta lámina está oculta: no se presenta ni sale en el PDF.</p>}
              <div className="card p-4 space-y-3">
                {fieldsOf(orig.get(cur.key)!).map((f) => (
                  <div key={f}>
                    <label className="label" htmlFor={`f-${cur.key}-${f}`}>{FIELD_LABEL[f]}{f === "title" ? " · usa **así** para destacar palabras" : ""}</label>
                    {f === "body" || f === "subtitle"
                      ? <textarea id={`f-${cur.key}-${f}`} className="input min-h-[72px]" maxLength={FIELD_MAX[f]} value={value(cur.key, f)} onChange={(ev) => setText(cur.key, f, ev.target.value)} />
                      : <input id={`f-${cur.key}-${f}`} className="input" maxLength={FIELD_MAX[f]} value={value(cur.key, f)} onChange={(ev) => setText(cur.key, f, ev.target.value)} />}
                  </div>
                ))}
                {withNotes && (
                  <div>
                    <label className="label" htmlFor={`n-${cur.key}`}>Notas del presentador · privadas, no salen en el enlace ni en el PDF</label>
                    <textarea id={`n-${cur.key}`} className="input min-h-[72px]" maxLength={NOTE_MAX} value={n[cur.key] ?? ""} placeholder="Qué decir en esta lámina y qué preguntar."
                      onChange={(ev) => setN({ ...n, [cur.key]: ev.target.value })} />
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <p className="flex-1 text-[12px] text-slate-400">{cur.s.source ? "El pie de la lámina (fuente y fecha de los datos) no se edita." : "Las cifras y listas vienen de los datos del encargo."}</p>
                  {e.text?.[cur.key] && <button type="button" className="btn-ghost !py-1 text-[13px]" onClick={() => resetSlide(cur.key)}><RotateCcw size={13} /> Volver al texto original</button>}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
