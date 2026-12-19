"use client";
/**
 * Editor de una presentación (D3). Plantillas cerradas, sin lienzo libre: se cambian textos (etiqueta, título,
 * subtítulo y párrafo), el orden y qué láminas se ocultan. Las cifras, listas y el pie «Datos al…» no se editan.
 * Guarda con cw_deck_save (migración 0036), que vuelve a revisar todo en la base.
 */
import { useMemo, useState } from "react";
import clsx from "clsx";
import { ArrowDown, ArrowUp, Eye, EyeOff, RotateCcw, Save, X } from "lucide-react";
import { SlideView, toneOf } from "@/components/deck/Slides";
import { canHide, cleanEdits, editedSlides, FIELD_LABEL, FIELD_MAX, fieldsOf, type DeckEdits, type TextField } from "@/lib/deck/edits";
import type { Deck, DeckSlide } from "@/lib/deck/types";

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

export function DeckEditor({ deck, edits, onSave, onClose }: {
  deck: Deck; edits: DeckEdits; onSave: (e: DeckEdits) => Promise<string | null>; onClose: () => void;
}) {
  const [e, setE] = useState<DeckEdits>(edits ?? {});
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
  const dirty = JSON.stringify(cleanEdits(deck, e)) !== JSON.stringify(cleanEdits(deck, edits ?? {}));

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
    const msg = await onSave(cleanEdits(deck, e));
    setBusy(false);
    if (msg) setErr(msg); else onClose();
  };
  const close = () => { if (!dirty || confirm("Tienes cambios sin guardar. ¿Salir sin guardar?")) onClose(); };

  const value = (key: string, f: TextField) => {
    const t = e.text?.[key]?.[f];
    if (typeof t === "string") return t;
    return ((orig.get(key) as unknown as Record<string, string | undefined>)?.[f]) ?? "";
  };

  return (
    <div className="fixed inset-0 z-[65] flex flex-col bg-slate-50" role="dialog" aria-label={`Editar ${deck.name}`}>
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-5 py-3">
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">Editar · {deck.name}</div>
          <div className="text-[12px] text-slate-500">Cambias textos, orden y láminas ocultas. Las cifras, listas y la fecha de los datos no se editan.</div>
        </div>
        <button type="button" className="btn-ghost !py-1.5 text-sm" onClick={close}><X size={14} /> Cerrar</button>
        <button type="button" className="btn-primary !py-1.5 text-sm" disabled={busy || !dirty} onClick={save}><Save size={14} /> {busy ? "Guardando…" : "Guardar"}</button>
      </div>
      {err && <div className="bg-coral/10 px-5 py-2 text-sm text-coral" role="alert">{err}</div>}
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
