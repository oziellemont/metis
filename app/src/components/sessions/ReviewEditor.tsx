"use client";
/**
 * Key Takeaways (lo que sucedió) y Key Actions (lo que se hará diferente el siguiente periodo)
 * de un indicador o proyecto. Edita su Owner (y el líder de la sesión); los demás solo leen.
 */
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Plus, X } from "lucide-react";
import { useMetis } from "@/lib/store";
import { REVIEW_MAX_ACTIONS, REVIEW_MAX_TAKEAWAYS, type ElementReview } from "@/lib/domain/types";

export function ReviewEditor({ sessionId, esId, review, canEdit, ownerName, period = "mes", compact = false }: {
  sessionId: string; esId: string; review?: ElementReview; canEdit: boolean; ownerName: string; period?: string; compact?: boolean;
}) {
  const s = useMetis();
  const enabled = s.mode === "demo" || !!s.tenant.features?.elementReviews;
  const editable = canEdit && enabled;
  const [take, setTake] = useState<string[]>(review?.takeaways ?? []);
  const [acts, setActs] = useState<string[]>(review?.actions ?? []);
  const dirty = useRef(false);
  // si alguien más lo cambia (tiempo real) y aquí no se está editando, se refresca
  const key = JSON.stringify([review?.takeaways ?? [], review?.actions ?? []]);
  useEffect(() => {
    if (dirty.current) return;
    setTake(review?.takeaways ?? []); setActs(review?.actions ?? []);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = (t: string[], a: string[]) => {
    dirty.current = false;
    const clean = (x: string[]) => x.map((v) => v.trim()).filter(Boolean);
    if (JSON.stringify(clean(t)) === JSON.stringify(review?.takeaways ?? []) && JSON.stringify(clean(a)) === JSON.stringify(review?.actions ?? [])) return;
    s.saveElementReview(sessionId, esId, { takeaways: t, actions: a });
  };
  const first = ownerName.split(" ")[0];

  return (
    <div className={clsx("grid gap-x-10 gap-y-8 [&>*]:min-w-0", !compact && "xl:grid-cols-2")}>
      <PointList title="Key Takeaways" hint="Lo que sucedió" max={REVIEW_MAX_TAKEAWAYS} items={take} editable={editable} compact={compact}
        placeholder="Ej. Saltillo bajó por dos unidades en taller"
        addLabel="Agregar lo que sucedió" empty={`${first} aún no captura lo que sucedió.`}
        onChange={(v) => { dirty.current = true; setTake(v); }} onCommit={(v) => save(v ?? take, acts)} />
      <PointList title="Key Actions" hint={`Lo que haremos diferente el siguiente ${period}`} max={REVIEW_MAX_ACTIONS} items={acts} editable={editable} compact={compact}
        placeholder="Ej. Rentar una unidad de respaldo"
        addLabel="Agregar acción" empty={`${first} aún no captura sus acciones.`}
        onChange={(v) => { dirty.current = true; setActs(v); }} onCommit={(v) => save(take, v ?? acts)} accent />
      {canEdit && !enabled && (
        <p className={clsx("rounded-2xl bg-amber-soft px-4 py-3 text-sm text-[#9A5B00]", !compact && "xl:col-span-2")}>
          Para capturar Key Takeaways y Key Actions, tu administrador debe aplicar la actualización 0028.
        </p>
      )}
      {!canEdit && (
        <p className={clsx("text-xs text-slate-400", !compact && "xl:col-span-2")}>Solo {first} (Owner) o quien conduce la sesión pueden editar estos puntos.</p>
      )}
    </div>
  );
}

/** El renglón crece con el texto. */
function grow(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
}

function PointList({ title, hint, max, items, editable, empty, addLabel, placeholder, onChange, onCommit, accent = false, compact = false }: {
  title: string; hint: string; max: number; items: string[]; editable: boolean; empty: string; addLabel: string; placeholder: string;
  onChange: (v: string[]) => void; onCommit: (v?: string[]) => void; accent?: boolean; compact?: boolean;
}) {
  const refs = useRef<(HTMLTextAreaElement | null)[]>([]);
  const [focusIdx, setFocusIdx] = useState<number | null>(null);
  useEffect(() => {
    if (focusIdx === null) return;
    refs.current[focusIdx]?.focus();
    setFocusIdx(null);
  }, [focusIdx, items.length]);
  const add = (at = items.length) => {
    if (items.length >= max) return;
    onChange([...items.slice(0, at), "", ...items.slice(at)]);
    setFocusIdx(at);
  };
  const remove = (k: number) => { const next = items.filter((_, j) => j !== k); onChange(next); onCommit(next); };
  const full = items.length >= max;
  const ink = accent ? "text-[#0B7F5A]" : "text-indigo";

  return (
    <section>
      <div className={clsx("flex items-end justify-between gap-3 border-b-2 pb-2", accent ? "border-mint" : "border-indigo")}>
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-ink">{title}</h3>
          <div className="mt-0.5 text-xs text-slate-400">{hint}</div>
        </div>
        <span className={clsx("shrink-0 text-sm tabular-nums", ink)}>{items.filter((x) => x.trim()).length}<span className="text-slate-300"> / {max}</span></span>
      </div>
      {items.length === 0 && !editable && <p className="py-4 text-sm text-slate-400">{empty}</p>}
      <ol className="divide-y divide-slate-100">
        {items.map((t, k) => (
          <li key={k} className="group flex items-start gap-3 py-2.5">
            <span className={clsx("mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] font-semibold tabular-nums", accent ? "bg-mint-soft" : "bg-indigo-soft", ink)}>{k + 1}</span>
            {editable ? (
              <>
                <textarea ref={(el) => { refs.current[k] = el; grow(el); }} value={t} rows={1} maxLength={400} placeholder={placeholder}
                  aria-label={`${title} ${k + 1}`}
                  onChange={(e) => { grow(e.target); onChange(items.map((x, j) => (j === k ? e.target.value : x))); }}
                  onBlur={() => onCommit()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (t.trim()) add(k + 1); }
                    if (e.key === "Backspace" && !t) { e.preventDefault(); remove(k); setFocusIdx(Math.max(0, k - 1)); }
                  }}
                  className={clsx("block min-h-[1.5rem] w-full resize-none overflow-hidden bg-transparent leading-snug text-ink placeholder:text-slate-300 focus:outline-none", compact ? "text-sm" : "text-[15px]")} />
                <button type="button" onClick={() => remove(k)} aria-label={`Quitar punto ${k + 1}`}
                  className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-slate-300 opacity-0 transition hover:bg-slate-100 hover:text-coral focus:opacity-100 group-hover:opacity-100"><X size={14} /></button>
              </>
            ) : <span className={clsx("leading-snug text-ink", compact ? "text-sm" : "text-[15px]")}>{t}</span>}
          </li>
        ))}
      </ol>
      {editable && (
        full
          ? <p className="pt-2 text-xs text-slate-400">Máximo {max} puntos: menos es más.</p>
          : <button type="button" onClick={() => add()} className={clsx("mt-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors", ink, accent ? "hover:bg-mint-soft" : "hover:bg-indigo-soft")}>
              <Plus size={14} /> {addLabel}
            </button>
      )}
    </section>
  );
}
