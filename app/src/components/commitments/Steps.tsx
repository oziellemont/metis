"use client";
/**
 * Subcompromisos y barra de avance.
 *  - ProgressBar: barra delgada. Índigo mientras avanza, menta al completar.
 *  - StepList: los pasos de un compromiso (marcar, renombrar, borrar y agregar con Enter).
 *    Cuando todos están hechos sugiere marcar el compromiso como cumplido (nunca lo cierra solo).
 *  - useSteps: pasos agrupados por compromiso y acciones con permisos (los mismos del compromiso).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { Check, Plus, X } from "lucide-react";
import { newId, useMetis } from "@/lib/store";
import type { Commitment, CommitmentStep } from "@/lib/domain/types";
import { applyBoardStatus } from "@/lib/sessions/board";
import { STEP_MAX, cleanStepTitle, groupSteps, nextOrder, progressOf, readyToClose, toggleStep, type Progress } from "@/lib/sessions/steps";
import { burst } from "@/components/ui/feedback";
import { useBoard } from "./ui";

const EMPTY: CommitmentStep[] = [];

export function useSteps() {
  const s = useMetis();
  const { can, save } = useBoard();
  const enabled = !!s.tenant.features?.commitmentSteps;
  const all = s.commitmentSteps ?? EMPTY;
  const byId = useMemo(() => groupSteps(all), [all]);
  const of = useCallback((id: string) => byId.get(id) ?? EMPTY, [byId]);
  const progress = useCallback((c: Commitment): Progress => progressOf(c, of(c.id)), [of]);

  const add = useCallback((c: Commitment, title: string): string | null => {
    const t = cleanStepTitle(title);
    if (!t) return null;
    if (!can(c)) return "Solo pueden agregar subcompromisos quienes pueden editar el compromiso.";
    const list = of(c.id);
    if (list.length >= STEP_MAX) return `Un compromiso admite hasta ${STEP_MAX} subcompromisos.`;
    s.upsertStep({ id: newId(), commitmentId: c.id, title: t, done: false, doneAt: null, sortOrder: nextOrder(list), createdBy: s.currentUserId, createdAt: new Date().toISOString() });
    return null;
  }, [can, of, s]);
  const toggle = useCallback((c: Commitment, x: CommitmentStep): string | null => {
    if (!can(c)) return "No tienes permiso para cambiar este compromiso.";
    s.upsertStep(toggleStep(x));
    return null;
  }, [can, s]);
  const rename = useCallback((c: Commitment, x: CommitmentStep, title: string): string | null => {
    const t = cleanStepTitle(title);
    if (!t || t === x.title) return null;
    if (!can(c)) return "No tienes permiso para cambiar este compromiso.";
    s.upsertStep({ ...x, title: t });
    return null;
  }, [can, s]);
  const remove = useCallback((c: Commitment, x: CommitmentStep): string | null => {
    if (!can(c)) return "No tienes permiso para cambiar este compromiso.";
    s.removeStep(x.id);
    return null;
  }, [can, s]);
  const close = useCallback((c: Commitment) => save(applyBoardStatus(c, "done")), [save]);

  return { enabled, of, progress, add, toggle, rename, remove, close, can };
}

/** Barra delgada de avance. `label` muestra el porcentaje a la derecha. */
export function ProgressBar({ p, label = true, className }: { p: Progress; label?: boolean; className?: string }) {
  const full = p.pct >= 100;
  return (
    <div className={clsx("flex items-center gap-2.5", className)}
      title={p.fromSteps ? `${p.done} de ${p.total} subcompromisos` : full ? "Cumplido" : "Sin subcompromisos: se llena al cumplirlo"}>
      <div className="relative h-1.5 min-w-[3rem] flex-1 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Avance">
        <div className={clsx("absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out", full ? "bg-mint" : "bg-indigo")} style={{ width: `${p.pct}%` }} />
      </div>
      {label && <span className={clsx("w-9 shrink-0 text-right text-xs tabular-nums", full ? "text-[#0B7F59]" : p.pct ? "text-ink" : "text-slate-400")}>{p.pct}%</span>}
    </div>
  );
}

/** Lista de subcompromisos de un compromiso. */
export function StepList({ c, onError, dense = false, autoFocus = false }: { c: Commitment; onError: (m: string) => void; dense?: boolean; autoFocus?: boolean }) {
  const st = useSteps();
  const steps = st.of(c.id);
  const editable = st.can(c) && c.status === "open";
  const ready = readyToClose(c, steps);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const fail = (e: string | null) => { if (e) onError(e); };

  return (
    <div className={clsx(dense ? "space-y-0.5" : "space-y-1")}>
      {steps.length > 0 && (
        <ul className="space-y-0.5">
          {steps.map((x) => (
            <StepRow key={x.id} x={x} editable={st.can(c)} dense={dense}
              onToggle={() => fail(st.toggle(c, x))} onRename={(t) => fail(st.rename(c, x, t))} onRemove={() => fail(st.remove(c, x))} />
          ))}
        </ul>
      )}
      {editable && steps.length < STEP_MAX && <AddStep dense={dense} autoFocus={autoFocus} first={steps.length === 0} onAdd={(t) => fail(st.add(c, t))} />}
      {ready && st.can(c) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl bg-mint-soft/70 px-3 py-2 text-[13px] text-[#0B7F59]">
          <span className="flex-1">Todos los subcompromisos están hechos.</span>
          <button ref={closeBtn} type="button" className="rounded-lg bg-[#0B7F59] px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-[#096b4b]"
            onClick={() => { const e = st.close(c); if (e) onError(e); else burst(closeBtn.current); }}>
            Marcar como cumplido
          </button>
        </div>
      )}
    </div>
  );
}

function StepRow({ x, editable, dense, onToggle, onRename, onRemove }: {
  x: CommitmentStep; editable: boolean; dense: boolean; onToggle: () => void; onRename: (t: string) => void; onRemove: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(x.title);
  useEffect(() => { if (!editing) setDraft(x.title); }, [x.title, editing]);
  const commit = () => { setEditing(false); if (draft.trim() && draft.trim() !== x.title) onRename(draft); else setDraft(x.title); };
  return (
    <li className={clsx("group/step flex items-center gap-2.5 rounded-lg px-1.5", dense ? "py-1" : "py-1.5", editable && "hover:bg-slate-50")}>
      <button type="button" onClick={onToggle} disabled={!editable} aria-pressed={x.done}
        aria-label={x.done ? `Marcar como pendiente: ${x.title}` : `Marcar como hecho: ${x.title}`}
        className={clsx("tap grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border-[1.5px] transition-colors",
          x.done ? "border-indigo bg-indigo text-white" : "border-slate-300 bg-white text-transparent hover:border-indigo",
          !editable && "cursor-default")}>
        <Check size={10} strokeWidth={3.4} />
      </button>
      {editing ? (
        <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={commit} aria-label="Subcompromiso"
          onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") { setDraft(x.title); setEditing(false); } }}
          className="min-w-0 flex-1 rounded-md border border-indigo/40 bg-white px-1.5 py-0.5 text-[13px] outline-none ring-2 ring-indigo/15" />
      ) : (
        <span onDoubleClick={() => editable && setEditing(true)} title={editable ? "Doble clic para editar" : undefined}
          className={clsx("min-w-0 flex-1 text-[13px] leading-snug", x.done ? "text-slate-400 line-through decoration-1" : "text-ink")}>
          {x.title}
        </span>
      )}
      {editable && !editing && (
        <button type="button" onClick={onRemove} aria-label={`Quitar: ${x.title}`}
          className="shrink-0 rounded-md p-0.5 text-slate-300 opacity-100 transition hover:text-coral md:opacity-0 md:group-hover/step:opacity-100 md:focus:opacity-100">
          <X size={13} />
        </button>
      )}
    </li>
  );
}

function AddStep({ onAdd, dense, autoFocus, first }: { onAdd: (t: string) => void; dense: boolean; autoFocus: boolean; first: boolean }) {
  const [v, setV] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!v.trim()) return; onAdd(v); setV(""); ref.current?.focus(); }}
      className={clsx("flex items-center gap-2.5 rounded-lg px-1.5", dense ? "py-1" : "py-1.5")}>
      <Plus size={14} className="shrink-0 text-slate-400" />
      <input ref={ref} autoFocus={autoFocus} value={v} onChange={(e) => setV(e.target.value)} maxLength={200}
        onKeyDown={(e) => { if (e.key === "Escape") { setV(""); ref.current?.blur(); } }}
        placeholder={first ? "Divide en subcompromisos · Enter para agregar" : "Agregar subcompromiso"} aria-label="Nuevo subcompromiso"
        className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-slate-400" />
    </form>
  );
}
