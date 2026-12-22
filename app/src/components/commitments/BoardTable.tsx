"use client";
/**
 * Vista Tabla: grupos automáticos (Vencidos · Esta semana · Próximas semanas · Cerrados) plegables,
 * edición en línea del título, responsable, estado y fecha, y alta rápida dentro de cada grupo.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { CheckCheck, ChevronRight, HandHelping, ListChecks, PanelRightOpen, Plus, SearchX, Sparkles } from "lucide-react";
import { EmptyState } from "@/components/ui/feedback";
import { useMetis } from "@/lib/store";
import type { Commitment } from "@/lib/domain/types";
import { BOARD_GROUPS, type BoardGroup } from "@/lib/sessions/board";
import { sessionTitle } from "@/lib/sessions/logic";
import { DatePick, DoneCheck, PersonPicker, StatusPicker, useBoard } from "./ui";
import { ProgressBar, StepList, useSteps } from "./Steps";

export const BOARD_COLS = "md:grid md:grid-cols-[minmax(0,1fr)_128px_minmax(0,150px)_124px_104px_minmax(0,150px)] md:items-center md:gap-4";
export const GROUP_UI: Record<BoardGroup, { label: string; tone: string; bar: string }> = {
  late: { label: "Vencidos", tone: "text-coral", bar: "bg-coral" },
  week: { label: "Esta semana", tone: "text-ink", bar: "bg-indigo" },
  next: { label: "Próximas semanas", tone: "text-ink", bar: "bg-slate-300" },
  closed: { label: "Cerrados", tone: "text-slate-500", bar: "bg-mint" },
};

const COLS = "md:grid md:grid-cols-[minmax(0,1fr)_128px_minmax(0,150px)_124px_104px_minmax(0,150px)] md:items-center md:gap-4";

export function BoardTable({ groups, visible, onOpen, onQuickAdd, onError, defaultOwner, showQuick, filtered = false, onNew, onClear }: {
  groups: Record<BoardGroup, Commitment[]>;
  visible: BoardGroup[];
  onOpen: (id: string) => void;
  onQuickAdd: (group: BoardGroup, title: string, ownerId: string) => void;
  onError: (m: string) => void;
  defaultOwner: string;
  showQuick: boolean;
  /** Hay búsqueda o filtros activos (cambia el mensaje del estado vacío). */
  filtered?: boolean;
  onNew?: () => void;
  onClear?: () => void;
}) {
  const [folded, setFolded] = useState<Record<BoardGroup, boolean>>({ late: false, week: false, next: false, closed: true });
  // si se pide ver solo los cerrados, se despliegan
  useEffect(() => { if (visible.length === 1) setFolded((f) => ({ ...f, [visible[0]]: false })); }, [visible]);
  const shown = BOARD_GROUPS.filter((g) => visible.includes(g));
  const empty = shown.every((g) => groups[g].length === 0);
  const openGroups = shown.filter((g) => g !== "closed");
  const noOpen = openGroups.length > 0 && openGroups.every((g) => groups[g].length === 0);
  const anyEver = BOARD_GROUPS.some((g) => groups[g].length > 0);
  // Estado vacío: reemplaza la lista con naturalidad (sin encabezados de grupos vacíos).
  if (empty || (noOpen && !filtered)) {
    const closedCount = groups.closed.length;
    const allDone = !filtered && anyEver;
    return (
      <div className="card overflow-hidden">
        {filtered && empty ? (
          <EmptyState icon={<SearchX size={26} />} title="Nada coincide con estos filtros" text="Prueba con otra palabra o quita algún filtro para ver más compromisos."
            action={onClear && <button type="button" className="btn-ghost !py-1.5 text-sm" onClick={onClear}>Limpiar filtros</button>} />
        ) : allDone ? (
          <EmptyState tone="done" icon={<CheckCheck size={28} />} title="Todo al día"
            text={<>No tienes compromisos pendientes{closedCount ? <> y ya cerraste {closedCount === 1 ? "1" : closedCount}. </> : ". "}Buen trabajo.</>}
            action={onNew && <button type="button" className="btn-ghost !py-1.5 text-sm" onClick={onNew}><Plus size={15} /> Nuevo compromiso</button>} />
        ) : (
          <EmptyState icon={<Sparkles size={26} />} title="Aún no hay compromisos" text="Aquí aparece quién hace qué y para cuándo. Agrega el primero o se crearán solos al cerrar una sesión."
            action={onNew && <button type="button" className="btn-primary !py-1.5 text-sm" onClick={onNew}><Plus size={15} /> Agregar compromiso</button>} />
        )}
        {!filtered && closedCount > 0 && visible.includes("closed") && (
          <ClosedFold items={groups.closed} onOpen={onOpen} onError={onError} />
        )}
      </div>
    );
  }

  return (
    <div className="card overflow-visible">
      <div className={clsx("hidden border-b border-slate-100 px-4 py-2.5", COLS)}>
        <span className="th !p-0">Compromiso</span><span className="th !p-0">Avance</span><span className="th !p-0">Responsable</span><span className="th !p-0">Estado</span><span className="th !p-0">Fecha límite</span><span className="th !p-0">Origen</span>
      </div>
      {shown.map((g) => {
        const items = groups[g];
        if (g === "closed" && !items.length) return null;
        if (g === "late" && !items.length) return null;
        const open = !folded[g];
        return (
          <section key={g} className="border-b border-slate-100 last:border-b-0">
            <button type="button" onClick={() => setFolded((f) => ({ ...f, [g]: !f[g] }))} aria-expanded={open}
              className="flex w-full items-center gap-2 px-4 py-2.5 text-left transition-colors hover:bg-slate-50/70">
              <ChevronRight size={15} className={clsx("text-slate-400 transition-transform duration-300", open && "rotate-90")} />
              <span className={clsx("h-3.5 w-1 rounded-full", GROUP_UI[g].bar)} />
              <span className={clsx("text-[13px] font-semibold", GROUP_UI[g].tone)}>{GROUP_UI[g].label}</span>
              <span className="text-xs tabular-nums text-slate-400">{items.length}</span>
            </button>
            <div className="fold" data-open={open ? "1" : "0"}>
              <div>
                <ul>
                  {items.map((c) => <Row key={c.id} c={c} onOpen={onOpen} onError={onError} />)}
                </ul>
                {showQuick && g !== "closed" && g !== "late" && <QuickRow group={g} defaultOwner={defaultOwner} onAdd={onQuickAdd} />}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function ClosedFold({ items, onOpen, onError }: { items: Commitment[]; onOpen: (id: string) => void; onError: (m: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="border-t border-slate-100">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
        className="flex w-full items-center gap-2 px-4 py-2.5 text-left transition-colors hover:bg-slate-50/70">
        <ChevronRight size={15} className={clsx("text-slate-400 transition-transform duration-300", open && "rotate-90")} />
        <span className={clsx("h-3.5 w-1 rounded-full", GROUP_UI.closed.bar)} />
        <span className={clsx("text-[13px] font-semibold", GROUP_UI.closed.tone)}>{GROUP_UI.closed.label}</span>
        <span className="text-xs tabular-nums text-slate-400">{items.length}</span>
      </button>
      <div className="fold" data-open={open ? "1" : "0"}><div><ul>{items.map((c) => <Row key={c.id} c={c} onOpen={onOpen} onError={onError} />)}</ul></div></div>
    </section>
  );
}

export function Row({ c, onOpen, onError }: { c: Commitment; onOpen: (id: string) => void; onError: (m: string) => void }) {
  const s = useMetis();
  const { can, save } = useBoard();
  const st = useSteps();
  const [open, setOpen] = useState(false);
  const editable = can(c);
  const closed = c.status !== "open";
  const steps = st.of(c.id);
  const p = st.progress(c);
  const canSteps = st.enabled && (steps.length > 0 || (editable && !closed));
  const set = (patch: Partial<Commitment>) => { const err = save({ ...c, ...patch }); if (err) onError(err); };
  return (
    <li className="group relative border-t border-slate-100/80 first:border-t-0">
      <div className={clsx("px-4 py-2 transition-colors hover:bg-slate-50/70", COLS, open && "bg-slate-50/50")}>
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-[3px]"><DoneCheck c={c} onError={onError} size="sm" /></span>
          {c.kind === "support" && <HandHelping size={15} className="mt-[3px] shrink-0 text-sky" aria-label="Solicitud de apoyo" />}
          <div className="min-w-0 flex-1">
            <InlineTitle value={c.title} disabled={!editable} closed={closed} onSave={(title) => set({ title })} />
            {c.kind === "support" && c.requestedBy && (
              <div className="truncate text-[11px] text-slate-400">Apoyo que pide {s.userOf(c.requestedBy).name.split(" ")[0]}</div>
            )}
          </div>
          {canSteps && (
            <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
              aria-label={steps.length ? `Subcompromisos: ${p.done} de ${p.total}` : "Agregar subcompromisos"}
              className={clsx("mt-px inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] tabular-nums transition",
                steps.length ? "text-slate-500 hover:bg-white hover:text-ink" : "text-slate-400 opacity-100 hover:bg-white hover:text-indigo md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100",
                open && "!opacity-100 bg-white text-ink ring-1 ring-slate-200")}>
              <ListChecks size={13} />{steps.length ? `${p.done}/${p.total}` : <span className="hidden lg:inline">Dividir</span>}
            </button>
          )}
          <button type="button" onClick={() => onOpen(c.id)} aria-label="Abrir detalle"
            className="shrink-0 rounded-lg p-1 text-slate-400 opacity-100 transition hover:bg-white hover:text-indigo md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100">
            <PanelRightOpen size={15} />
          </button>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 md:contents">
          <ProgressBar p={p} className="w-full md:w-auto" />
          <div className="min-w-0"><PersonPicker value={c.ownerId} disabled={!editable} label="Responsable" compact onChange={(ownerId) => set({ ownerId })} /></div>
          <div><StatusPicker c={c} onError={onError} /></div>
          <div><DatePick c={c} value={c.dueDate} disabled={!editable} onChange={(dueDate) => set({ dueDate })} /></div>
          <div className="min-w-0"><Origin c={c} /></div>
        </div>
      </div>
      {canSteps && (
        <div className="fold" data-open={open ? "1" : "0"}>
          <div>
            {open && (
              <div className="border-t border-dashed border-slate-100 bg-slate-50/50 py-1.5 pl-[2.35rem] pr-4">
                <div className="max-w-2xl"><StepList c={c} onError={onError} dense autoFocus={steps.length === 0} /></div>
              </div>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

export function Origin({ c }: { c: Commitment }) {
  const s = useMetis();
  const ses = c.sessionId ? s.sessions.find((x) => x.id === c.sessionId) : undefined;
  if (c.projectId && !ses) return <span className="block truncate text-xs text-slate-500" title="Tarea de proyecto">{s.elementOf(c.projectId).name || "Proyecto"}</span>;
  if (!ses) return <span className="text-xs text-slate-400">Tablero</span>;
  return (
    <Link href={`/sesiones/${ses.id}`} className="block truncate text-xs text-slate-500 hover:text-indigo" title="Ir a la sesión">
      {sessionTitle(ses, s.userOf(ses.participantId).name)}
    </Link>
  );
}

function InlineTitle({ value, disabled, closed, onSave }: { value: string; disabled: boolean; closed: boolean; onSave: (v: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);
  useEffect(() => { if (editing) ref.current?.select(); }, [editing]);
  const commit = () => { const t = draft.trim(); setEditing(false); if (t && t !== value) onSave(t); else setDraft(value); };
  const text = clsx("text-sm leading-snug", closed ? "text-slate-400 line-through decoration-1" : "text-ink");
  if (editing) {
    return (
      <input ref={ref} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={commit} aria-label="Título del compromiso"
        onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") { setDraft(value); setEditing(false); } }}
        className="-mx-1.5 -my-0.5 w-[calc(100%+12px)] rounded-lg border border-indigo/40 bg-white px-1.5 py-0.5 text-sm outline-none ring-2 ring-indigo/15" />
    );
  }
  if (disabled) return <div className={text}>{value}</div>;
  return (
    <button type="button" onClick={() => setEditing(true)} title="Clic para editar" className={clsx("-mx-1.5 block max-w-full rounded-lg px-1.5 py-0.5 text-left transition-colors hover:bg-white hover:ring-1 hover:ring-slate-200", text)}>
      {value}
    </button>
  );
}

/** Alta rápida: solo el qué (y quién). La fecha se toma del grupo. Enter guarda y deja listo el siguiente. */
function QuickRow({ group, defaultOwner, onAdd }: { group: BoardGroup; defaultOwner: string; onAdd: (g: BoardGroup, title: string, ownerId: string) => void }) {
  const [active, setActive] = useState(false);
  const [title, setTitle] = useState("");
  const [owner, setOwner] = useState(defaultOwner);
  useEffect(() => setOwner(defaultOwner), [defaultOwner]);
  if (!active) {
    return (
      <button type="button" onClick={() => setActive(true)} className="flex w-full items-center gap-2 border-t border-slate-100/80 px-4 py-2 pl-[2.6rem] text-left text-[13px] text-slate-400 transition-colors hover:bg-slate-50/70 hover:text-indigo">
        <Plus size={14} /> Agregar compromiso
      </button>
    );
  }
  const add = () => { const t = title.trim(); if (!t) return; onAdd(group, t, owner); setTitle(""); };
  return (
    <form onSubmit={(e) => { e.preventDefault(); add(); }} onBlur={(e) => { if (!title.trim() && !e.currentTarget.contains(e.relatedTarget as Node | null)) setActive(false); }} className="flex flex-wrap items-center gap-3 border-t border-slate-100/80 bg-indigo-soft/30 px-4 py-2 pl-10">
      <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") { setActive(false); setTitle(""); } }}
        placeholder="¿Qué se va a hacer? Enter para agregar" aria-label="Nuevo compromiso"
        className="min-w-[12rem] flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400" />
      <PersonPicker value={owner} onChange={setOwner} label="Responsable" compact align="right" />
      <button type="submit" className="rounded-lg bg-ink px-3 py-1 text-xs font-semibold text-white transition hover:bg-indigo">Agregar</button>
    </form>
  );
}
