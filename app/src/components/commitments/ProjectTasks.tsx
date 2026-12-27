"use client";
/**
 * Compromisos · sección aparte con las tareas de proyecto, una tarjeta por proyecto (nombre, avance
 * del proyecto y las tareas de la persona o del equipo). Se editan igual que cualquier compromiso y quien
 * participa en el proyecto puede agregarle más tareas.
 */
import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { ChevronRight, FolderKanban, Plus } from "lucide-react";
import { useMetis } from "@/lib/store";
import type { Commitment } from "@/lib/domain/types";
import { canAddTask, projectProgress, rangeLabel, tasksOf } from "@/lib/domain/projects";
import { groupSteps } from "@/lib/sessions/steps";
import { dueForGroup } from "@/lib/sessions/board";
import { isoDate } from "@/lib/sessions/logic";
import { BOARD_COLS, Row } from "./BoardTable";
import { DatePick, PersonPicker } from "./ui";

type NewTask = { title: string; ownerId: string; dueDate: string };

export function ProjectTasks({ list, onOpen, onError, onAdd, defaultOwner }: {
  list: Commitment[]; onOpen: (id: string) => void; onError: (m: string) => void;
  onAdd: (projectId: string, t: NewTask) => void; defaultOwner: string;
}) {
  const s = useMetis();
  const stepsById = useMemo(() => groupSteps(s.commitmentSteps ?? []), [s.commitmentSteps]);
  const byProject = useMemo(() => {
    const m = new Map<string, Commitment[]>();
    for (const c of list) if (c.projectId) { const a = m.get(c.projectId); if (a) a.push(c); else m.set(c.projectId, [c]); }
    return [...m.entries()].map(([id, items]) => ({
      id, items: items.sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999")),
      el: s.elementOf(id), prog: projectProgress(tasksOf(s.commitments, id), stepsById),
      details: s.projectDetails.find((x) => x.elementId === id),
    })).sort((a, b) => a.el.name.localeCompare(b.el.name));
  }, [list, s, stepsById]);
  if (!byProject.length) return null;
  const me = s.userOf(s.currentUserId);

  return (
    <section className="mt-8">
      <div className="mb-2.5 flex items-baseline gap-2">
        <h2 className="text-[13px] font-semibold text-ink">Tareas de proyectos</h2>
        <span className="text-xs text-slate-400">Su avance llena el avance de cada proyecto</span>
      </div>
      <div className="space-y-3">
        {byProject.map((p) => <ProjectBlock key={p.id} {...p} onOpen={onOpen} onError={onError} defaultOwner={defaultOwner}
          onAdd={canAddTask(me, p.el, s.elementScopes, s.commitments, s.commitmentSteps) ? (t) => onAdd(p.id, t) : undefined} />)}
      </div>
    </section>
  );
}

function ProjectBlock({ el, items, prog, details, onOpen, onError, onAdd, defaultOwner }: {
  el: ReturnType<ReturnType<typeof useMetis>["elementOf"]>; items: Commitment[]; prog: ReturnType<typeof projectProgress>;
  details?: { startDate?: string | null; endDate?: string | null }; onOpen: (id: string) => void; onError: (m: string) => void;
  /** ausente si la persona no participa en el proyecto */ onAdd?: (t: NewTask) => void; defaultOwner: string;
}) {
  const [open, setOpen] = useState(true);
  return (
    <div className="card overflow-visible">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50/70">
        <ChevronRight size={15} className={clsx("shrink-0 text-slate-400 transition-transform duration-300", open && "rotate-90")} />
        <FolderKanban size={15} className="shrink-0 text-indigo" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-semibold text-ink">{el.name || "Proyecto"}</span>
          <span className="block truncate text-[11.5px] text-slate-400">{rangeLabel(details?.startDate, details?.endDate)} · {items.length} tarea{items.length === 1 ? "" : "s"} aquí</span>
        </span>
        {prog.pct !== null && (
          <span className="flex shrink-0 items-center gap-2.5" title="Avance del proyecto (todas sus tareas)">
            <span className="relative hidden h-1.5 w-24 overflow-hidden rounded-full bg-slate-100 sm:block">
              <span className="absolute inset-y-0 left-0 rounded-full bg-indigo" style={{ width: `${prog.pct}%` }} />
            </span>
            <span className="text-[13px] tabular-nums text-ink">{prog.pct}%</span>
          </span>
        )}
      </button>
      <div className="fold" data-open={open ? "1" : "0"}>
        <div>
          <div className={clsx("hidden border-y border-slate-100 px-4 py-2", BOARD_COLS)}>
            <span className="th !p-0">Tarea</span><span className="th !p-0">Avance</span><span className="th !p-0">Responsable</span><span className="th !p-0">Estado</span><span className="th !p-0">Fecha fin</span><span className="th !p-0">Proyecto</span>
          </div>
          <ul>{items.map((c) => <Row key={c.id} c={c} onOpen={onOpen} onError={onError} />)}</ul>
          {onAdd && <AddTask defaultOwner={defaultOwner} endDate={details?.endDate} project={el.name} onAdd={onAdd} />}
        </div>
      </div>
    </div>
  );
}

/** Alta de una tarea dentro del proyecto: qué, quién y para cuándo. Enter guarda y deja listo el siguiente. */
function AddTask({ defaultOwner, endDate, project, onAdd }: { defaultOwner: string; endDate?: string | null; project: string; onAdd: (t: NewTask) => void }) {
  const [active, setActive] = useState(false);
  const [title, setTitle] = useState("");
  const [owner, setOwner] = useState(defaultOwner);
  const [due, setDue] = useState<string | null>(null);
  useEffect(() => setOwner(defaultOwner), [defaultOwner]);
  const start = () => {
    // viernes de la siguiente semana, sin pasarse del fin del proyecto
    const today = new Date(), f = dueForGroup("next", today)!;
    setDue(endDate && endDate < f && endDate >= isoDate(today) ? endDate : f);
    setActive(true);
  };
  if (!active) {
    return (
      <button type="button" onClick={start} aria-label={`Agregar tarea a ${project}`}
        className="flex w-full items-center gap-2 border-t border-slate-100/80 px-4 py-2 pl-[2.6rem] text-left text-[13px] text-slate-400 transition-colors hover:bg-slate-50/70 hover:text-indigo">
        <Plus size={14} /> Agregar tarea
      </button>
    );
  }
  const add = () => { const t = title.trim(); if (!t || !due) return; onAdd({ title: t, ownerId: owner, dueDate: due }); setTitle(""); };
  return (
    <form onSubmit={(e) => { e.preventDefault(); add(); }} className="flex flex-wrap items-center gap-3 border-t border-slate-100/80 bg-indigo-soft/30 px-4 py-2 pl-10">
      <input autoFocus value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") { setActive(false); setTitle(""); } }}
        placeholder="¿Qué se va a hacer? Enter para agregar" aria-label={`Nueva tarea de ${project}`}
        className="min-w-[12rem] flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400" />
      <div className="shrink-0"><PersonPicker value={owner} onChange={setOwner} label="Responsable de la tarea" compact align="right" /></div>
      <DatePick value={due} onChange={(v) => { if (v) setDue(v); }} />
      <button type="button" onClick={() => { setActive(false); setTitle(""); }} className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 hover:text-ink">Listo</button>
      <button type="submit" disabled={!title.trim()} className="rounded-lg bg-ink px-3 py-1 text-xs font-semibold text-white transition hover:bg-indigo disabled:opacity-40">Agregar</button>
    </form>
  );
}
