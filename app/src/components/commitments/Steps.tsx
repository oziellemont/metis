"use client";
/**
 * Subcompromisos y barra de avance.
 *  - ProgressBar: barra delgada. Índigo mientras avanza, menta al completar.
 *  - StepList: los pasos de un compromiso (marcar, renombrar, borrar y agregar con Enter).
 *    Cuando todos están hechos sugiere marcar el compromiso como cumplido (nunca lo cierra solo).
 *  - useSteps: pasos agrupados por compromiso y acciones con permisos (los mismos del compromiso).
 *  - Con la migración 0040 cada paso lleva lo mismo que su compromiso: responsable, fecha límite,
 *    estado (Abierto, En curso, Bloqueado, Cumplido, Cancelado) y nota. El responsable de un paso
 *    puede avanzarlo (marcarlo, estado y nota) aunque no pueda editar el compromiso.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { AlertTriangle, Check, CheckCircle2, Plus, StickyNote, X } from "lucide-react";
import { newId, useMetis } from "@/lib/store";
import type { Commitment, CommitmentStep } from "@/lib/domain/types";
import { applyBoardStatus } from "@/lib/sessions/board";
import {
  STEP_MAX, STEP_STATUSES, applyStepStatus, cleanStepTitle, groupSteps, nextOrder, progressOf, readyToClose, stepAccess, stepAfterParent, stepLate,
  stepOwner, stepStatus, toggleStep, type Progress, type StepAccess, type StepStatus,
} from "@/lib/sessions/steps";
import { PopMenu } from "@/components/ui/motion";
import { burst } from "@/components/ui/feedback";
import { BOARD_STATUS_UI, DatePick, PersonPicker, StatusPill, useBoard } from "./ui";

const EMPTY: CommitmentStep[] = [];

/** Todos los renglones comparten la misma agrupación: antes cada uno la volvía a calcular. */
let ultima: { de: CommitmentStep[]; mapa: Map<string, CommitmentStep[]> } | null = null;
function agrupados(all: CommitmentStep[]) {
  if (ultima?.de !== all) ultima = { de: all, mapa: groupSteps(all) };
  return ultima.mapa;
}

export function useSteps() {
  const s = useMetis();
  const { me, can, save } = useBoard();
  const enabled = !!s.tenant.features?.commitmentSteps;
  const details = enabled && !!s.tenant.features?.stepDetails;
  const all = s.commitmentSteps ?? EMPTY;
  const byId = agrupados(all);
  const of = useCallback((id: string) => byId.get(id) ?? EMPTY, [byId]);
  const progress = useCallback((c: Commitment): Progress => progressOf(c, of(c.id)), [of]);

  const add = useCallback((c: Commitment, title: string): string | null => {
    const t = cleanStepTitle(title);
    if (!t) return null;
    if (!can(c)) return "Solo pueden agregar subcompromisos quienes pueden editar el compromiso.";
    const list = of(c.id);
    if (list.length >= STEP_MAX) return `Un compromiso admite hasta ${STEP_MAX} subcompromisos.`;
    s.upsertStep({
      id: newId(), commitmentId: c.id, title: t, done: false, doneAt: null, sortOrder: nextOrder(list), createdBy: s.currentUserId, createdAt: new Date().toISOString(),
      // por omisión: mismo responsable y misma fecha que el compromiso
      ...(details ? { ownerId: c.ownerId, dueDate: c.dueDate ?? null } : {}),
    });
    return null;
  }, [can, of, s, details]);
  const access = useCallback((c: Commitment, x: CommitmentStep): StepAccess => stepAccess(can(c), details ? x : {}, me.id), [can, me.id, details]);
  const toggle = useCallback((c: Commitment, x: CommitmentStep): string | null => {
    if (access(c, x) === "none") return "No tienes permiso para cambiar este compromiso.";
    s.upsertStep(toggleStep(x));
    return null;
  }, [access, s]);
  /** Cambios de avance (estado y nota): quien edita el compromiso o el responsable del paso. */
  const progressPatch = useCallback((c: Commitment, x: CommitmentStep, next: CommitmentStep): string | null => {
    if (access(c, x) === "none") return "Solo el responsable del subcompromiso o quien edita el compromiso puede cambiarlo.";
    s.upsertStep(next);
    return null;
  }, [access, s]);
  const setStatus = useCallback((c: Commitment, x: CommitmentStep, st: StepStatus) => progressPatch(c, x, applyStepStatus(x, st)), [progressPatch]);
  const setNote = useCallback((c: Commitment, x: CommitmentStep, note: string) => {
    const n = note.trim().slice(0, 2000) || null;
    return n === (x.note ?? null) ? null : progressPatch(c, x, { ...x, note: n });
  }, [progressPatch]);
  /** Responsable y fecha: solo quien edita el compromiso. */
  const plan = useCallback((c: Commitment, x: CommitmentStep, patch: Pick<Partial<CommitmentStep>, "ownerId" | "dueDate">): string | null => {
    if (!can(c)) return "Solo quien edita el compromiso puede cambiar el responsable o la fecha de un subcompromiso.";
    s.upsertStep({ ...x, ...patch });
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

  return { enabled, details, of, progress, add, toggle, rename, remove, close, can, access, setStatus, setNote, plan, meId: me.id };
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
      {label && <span className={clsx("w-9 shrink-0 text-right text-xs tabular-nums", full ? "text-menta" : p.pct ? "text-ink" : "text-slate-400")}>{p.pct}%</span>}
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
            <StepRow key={x.id} c={c} x={x} access={st.access(c, x)} details={st.details} dense={dense} me={st.meId}
              onToggle={() => fail(st.toggle(c, x))} onRename={(t) => fail(st.rename(c, x, t))} onRemove={() => fail(st.remove(c, x))}
              onStatus={(k) => fail(st.setStatus(c, x, k))} onNote={(n) => fail(st.setNote(c, x, n))} onPlan={(p) => fail(st.plan(c, x, p))} />
          ))}
        </ul>
      )}
      {editable && steps.length < STEP_MAX && <AddStep dense={dense} autoFocus={autoFocus} first={steps.length === 0} onAdd={(t) => fail(st.add(c, t))} />}
      {ready && st.can(c) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl bg-mint-soft/70 px-3 py-2 text-[13px] text-menta">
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

/** Estado de un subcompromiso con un clic (Abierto, En curso, Bloqueado, Cumplido, Cancelado). */
function StepStatusPicker({ x, disabled, onChange }: { x: CommitmentStep; disabled: boolean; onChange: (k: StepStatus) => void }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const st = stepStatus(x);
  if (disabled) return <StatusPill st={st} size="sm" />;
  return (
    <div className="relative">
      <button ref={btn} type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open}
        aria-label={`Estado del subcompromiso: ${BOARD_STATUS_UI[st].label}. Cambiar`} className="tap inline-flex rounded-full hover:brightness-[.97]">
        <StatusPill st={st} size="sm" />
      </button>
      <PopMenu open={open} onClose={close} anchor={btn} label="Estado del subcompromiso" className="right-0 top-full mt-1.5 w-44 md:left-0 md:right-auto">
        {STEP_STATUSES.map((k) => {
          const ui = BOARD_STATUS_UI[k];
          return (
            <button key={k} type="button" role="menuitem" onClick={() => { onChange(k); if (k === "done" && st !== "done") burst(btn.current); setOpen(false); }}
              className={clsx("flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-sm hover:bg-slate-100", k === st && "font-medium")}>
              <span className={clsx("h-2 w-2 shrink-0 rounded-full", ui.dot)} />
              <span className="flex-1">{ui.label}</span>
              {k === st && <CheckCircle2 size={14} className="text-ink" />}
            </button>
          );
        })}
      </PopMenu>
    </div>
  );
}

function StepRow({ c, x, access, details, dense, me, onToggle, onRename, onRemove, onStatus, onNote, onPlan }: {
  c: Commitment; x: CommitmentStep; access: StepAccess; details: boolean; dense: boolean; me: string;
  onToggle: () => void; onRename: (t: string) => void; onRemove: () => void;
  onStatus: (k: StepStatus) => void; onNote: (n: string) => void; onPlan: (p: Pick<Partial<CommitmentStep>, "ownerId" | "dueDate">) => void;
}) {
  const full = access === "all";
  const moves = access !== "none";
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(x.title);
  const [noting, setNoting] = useState(false);
  const [noteDraft, setNoteDraft] = useState(x.note ?? "");
  useEffect(() => { if (!editing) setDraft(x.title); }, [x.title, editing]);
  useEffect(() => { if (!noting) setNoteDraft(x.note ?? ""); }, [x.note, noting]);
  const commit = () => { setEditing(false); if (draft.trim() && draft.trim() !== x.title) onRename(draft); else setDraft(x.title); };
  const saveNote = () => { setNoting(false); onNote(noteDraft); };
  const st = stepStatus(x);
  const cancelled = st === "cancelled";
  const today = new Date();
  const late = details && stepLate(x, today);
  const after = details && full && !x.done && stepAfterParent(x, c);
  const owner = stepOwner(x, c);
  const mine = details && owner === me && c.ownerId !== me;
  return (
    <li className={clsx("group/step rounded-lg px-1.5", dense ? "py-1" : "py-1.5", moves && "hover:bg-slate-50", mine && "bg-indigo-soft/30")}>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <div className="flex min-w-0 flex-1 basis-[14rem] items-center gap-2.5">
          <button type="button" onClick={onToggle} disabled={!moves} aria-pressed={x.done}
            aria-label={x.done ? `Marcar como pendiente: ${x.title}` : `Marcar como hecho: ${x.title}`}
            className={clsx("tap grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border-[1.5px] transition-colors",
              x.done ? "border-indigo bg-indigo text-white" : "border-slate-300 bg-white text-transparent hover:border-indigo",
              !moves && "cursor-default")}>
            <Check size={10} strokeWidth={3.4} />
          </button>
          {editing ? (
            <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={commit} aria-label="Subcompromiso"
              onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") { setDraft(x.title); setEditing(false); } }}
              className="min-w-0 flex-1 rounded-md border border-indigo/40 bg-white px-1.5 py-0.5 text-[13px] outline-none ring-2 ring-indigo/15" />
          ) : (
            <span onDoubleClick={() => full && setEditing(true)} title={full ? "Doble clic para editar" : undefined}
              className={clsx("min-w-0 flex-1 text-[13px] leading-snug", x.done || cancelled ? "text-slate-400 line-through decoration-1" : "text-ink")}>
              {x.title}
            </span>
          )}
        </div>
        {details && (
          <div className="ml-[1.6rem] flex shrink-0 items-center gap-2.5 sm:ml-0">
            <div className="w-[7.5rem] min-w-0 text-[13px] [&_.text-sm]:!text-[12.5px]">
              <PersonPicker value={owner} disabled={!full} label="Responsable del subcompromiso" compact align="right" onChange={(ownerId) => onPlan({ ownerId })} />
            </div>
            <div className="w-[5.6rem] [&_.text-sm]:!text-[12.5px]" title={after ? "Esta fecha es posterior a la del compromiso" : undefined}>
              <span className="inline-flex items-center gap-1">
                <DatePick c={{ status: x.done ? "done" : cancelled ? "cancelled" : "open", dueDate: x.dueDate }} value={x.dueDate} disabled={!full} onChange={(dueDate) => onPlan({ dueDate })} />
                {after && <AlertTriangle size={12} className="shrink-0 text-amber" aria-label="Después de la fecha del compromiso" />}
              </span>
            </div>
            <div className="w-[6.4rem]"><StepStatusPicker x={x} disabled={!moves} onChange={onStatus} /></div>
            <button type="button" onClick={() => moves && setNoting((v) => !v)} disabled={!moves && !x.note}
              aria-label={x.note ? "Ver o editar la nota" : "Agregar nota"} aria-expanded={noting} title={x.note ? "Nota" : moves ? "Agregar nota" : undefined}
              className={clsx("shrink-0 rounded-md p-0.5 transition", x.note ? "text-indigo hover:bg-white" : "text-slate-300 hover:text-indigo md:opacity-0 md:group-hover/step:opacity-100 md:focus:opacity-100",
                !moves && "cursor-default", noting && "!opacity-100")}>
              <StickyNote size={13} />
            </button>
          </div>
        )}
        {full && !editing && (
          <button type="button" onClick={onRemove} aria-label={`Quitar: ${x.title}`}
            className="shrink-0 rounded-md p-0.5 text-slate-300 opacity-100 transition hover:text-coral md:opacity-0 md:group-hover/step:opacity-100 md:focus:opacity-100">
            <X size={13} />
          </button>
        )}
      </div>
      {details && (late || (x.note && !noting) || mine) && (
        <div className="ml-[1.6rem] mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] leading-snug">
          {late && <span className="font-medium text-coral">Vencido</span>}
          {mine && <span className="text-indigo">A tu cargo</span>}
          {x.note && !noting && (
            <button type="button" onClick={() => moves && setNoting(true)} className={clsx("min-w-0 max-w-full truncate text-left text-slate-500", moves && "hover:text-ink")} title={x.note}>
              {x.note}
            </button>
          )}
        </div>
      )}
      {details && noting && (
        <div className="ml-[1.6rem] mt-1">
          <textarea autoFocus value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} maxLength={2000} rows={2} aria-label="Nota del subcompromiso"
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) saveNote(); if (e.key === "Escape") { setNoteDraft(x.note ?? ""); setNoting(false); } }}
            placeholder="Nota opcional: avance, bloqueo, a quién se le pidió…"
            className="w-full resize-y rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[13px] outline-none focus:border-indigo/40 focus:ring-2 focus:ring-indigo/15" />
          <div className="mt-1 flex items-center justify-end gap-2">
            <button type="button" onClick={() => { setNoteDraft(x.note ?? ""); setNoting(false); }} className="rounded-lg px-2 py-0.5 text-xs text-slate-500 hover:bg-slate-100">Cancelar</button>
            <button type="button" onClick={saveNote} className="rounded-lg bg-ink px-2.5 py-0.5 text-xs font-semibold text-white hover:bg-indigo">Guardar nota</button>
          </div>
        </div>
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
