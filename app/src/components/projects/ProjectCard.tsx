"use client";
/**
 * Proyecto en el Mapa de alineación: un pantallazo rápido y completo (objetivo SMART, alcance, fechas,
 * avance automático y mecanismos de gestión). El Gantt NO va aquí: se abre aparte con «Ver Gantt».
 * La presentación al día la puede abrir cualquiera; la ficha la editan el administrador y el dueño.
 */
import { useMemo, useState } from "react";
import clsx from "clsx";
import { CalendarRange, GanttChartSquare, Pencil, Presentation, X } from "lucide-react";
import { useMetis } from "@/lib/store";
import { Avatar, Eyebrow } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/motion";
import { groupSteps } from "@/lib/sessions/steps";
import {
  canEditProject, expectedProgress, mechanismSub, mechanismTitle, paceOf, PACE_LABEL, projectOwners, projectProgress, rangeLabel, tasksOf,
} from "@/lib/domain/projects";
import { buildProjectDeck, projectGantt } from "@/lib/deck/project";
import type { Element } from "@/lib/domain/types";
import { DeckPlayer } from "@/components/deck/DeckPlayer";
import { PrintDeck, printDeck } from "@/components/deck/PrintDeck";
import { GanttChart } from "./GanttChart";
import { ProjectEditor } from "./ProjectEditor";

const PACE_TONE = { ahead: "text-mint", on: "text-ink", behind: "text-coral", unknown: "text-slate-400" } as const;

export function useProject(el: Pick<Element, "id" | "type">) {
  const s = useMetis();
  const today = useMemo(() => new Date(), []);
  const stepsById = useMemo(() => groupSteps(s.commitmentSteps ?? []), [s.commitmentSteps]);
  const tasks = useMemo(() => tasksOf(s.commitments, el.id), [s.commitments, el.id]);
  const details = s.projectDetails.find((x) => x.elementId === el.id) ?? null;
  const prog = projectProgress(tasks, stepsById, today);
  const expected = expectedProgress(details?.startDate, details?.endDate, today);
  const me = s.userOf(s.currentUserId);
  return {
    s, today, stepsById, tasks, details, prog, expected, pace: paceOf(prog.pct, expected),
    owners: projectOwners(s.elementScopes, el.id), canEdit: canEditProject(me, el, s.elementScopes),
  };
}

/** Sección del expand del Mapa. */
export function ProjectOverview({ el }: { el: Element }) {
  const p = useProject(el);
  const { s, details, prog, expected, pace } = p;
  const [gantt, setGantt] = useState(false);
  const [deck, setDeck] = useState(false);
  const [edit, setEdit] = useState(false);
  const nameOf = (id: string) => s.userOf(id).name;

  return (
    <section className="lg:col-span-2">
      <div className="flex flex-wrap items-center gap-2">
        <Eyebrow>El proyecto</Eyebrow>
        <span className="ml-auto flex flex-wrap items-center gap-1.5">
          <Btn onClick={() => setGantt(true)}><GanttChartSquare size={14} /> Ver Gantt</Btn>
          <Btn onClick={() => setDeck(true)}><Presentation size={14} /> Presentación</Btn>
          {p.canEdit && <Btn strong onClick={() => setEdit(true)}><Pencil size={13} /> Editar proyecto</Btn>}
        </span>
      </div>

      <div className="mt-4 grid gap-x-14 gap-y-8 border-t border-slate-100 pt-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* qué es */}
        <div className="min-w-0 space-y-5">
          <div>
            <Label>Objetivo</Label>
            {details?.objective
              ? <p className="mt-1.5 text-[15px] leading-relaxed text-ink">{details.objective}</p>
              : <Empty>{p.canEdit ? "Escribe el objetivo con «Editar proyecto»." : "El responsable aún no escribe el objetivo."}</Empty>}
          </div>
          <div>
            <Label>Alcance</Label>
            {details?.scope
              ? <p className="mt-1.5 whitespace-pre-line text-[13.5px] leading-relaxed text-slate-600">{details.scope}</p>
              : <Empty>Sin alcance definido.</Empty>}
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-slate-600">
            <span className="inline-flex items-center gap-1.5"><CalendarRange size={14} className="text-slate-400" />{rangeLabel(details?.startDate, details?.endDate)}</span>
            {p.owners.length > 0 && <span className="inline-flex items-center gap-1.5">{p.owners.map((id) => <Avatar key={id} initials={s.userOf(id).initials} size="sm" />)} <span>{p.owners.map((id) => nameOf(id)).join(", ")}</span></span>}
          </div>
        </div>

        {/* cómo va */}
        <div className="min-w-0 space-y-6">
          <div>
            <div className="flex items-baseline justify-between">
              <Label>Avance</Label>
              <span className={clsx("text-[12px] font-medium", PACE_TONE[pace])}>{prog.pct === null ? "" : PACE_LABEL[pace]}</span>
            </div>
            {prog.pct === null ? <Empty>{p.canEdit ? "Carga las tareas y el avance se calcula solo." : "Aún sin tareas cargadas."}</Empty> : (
              <>
                <div className="mt-2 flex items-end gap-3">
                  <span className="text-[2rem] font-light leading-none tabular-nums text-ink">{prog.pct}%</span>
                  <span className="pb-0.5 text-[12px] text-slate-400">{prog.done} de {prog.total} tareas cumplidas{prog.late ? ` · ` : ""}{prog.late ? <span className="text-coral">{prog.late} vencida{prog.late === 1 ? "" : "s"}</span> : null}</span>
                </div>
                <div className="relative mt-3 h-2 rounded-full bg-slate-100" role="img" aria-label={`Avance ${prog.pct}%${expected !== null ? `, esperado ${expected}%` : ""}`}>
                  <span className={clsx("absolute inset-y-0 left-0 rounded-full transition-[width] duration-700", pace === "behind" ? "bg-coral" : "bg-indigo")} style={{ width: `${prog.pct}%` }} />
                  {expected !== null && <span className="absolute -top-1 h-4 w-0.5 rounded bg-ink" style={{ left: `calc(${expected}% - 1px)` }} title={`Esperado a hoy: ${expected}%`} />}
                </div>
                {expected !== null && <div className="mt-1.5 text-[11.5px] text-slate-400">La marca es lo esperado a hoy según las fechas: {expected}%.</div>}
              </>
            )}
          </div>
          <div>
            <Label>Cómo se gestiona</Label>
            {details?.mechanisms.length ? (
              <ul className="mt-2 divide-y divide-slate-100">
                {details.mechanisms.map((m) => (
                  <li key={m.id} className="flex items-baseline gap-3 py-2">
                    <span className="shrink-0 text-[13px] font-medium text-ink">{mechanismTitle(m)}</span>
                    <span className="min-w-0 flex-1 truncate text-right text-[12px] text-slate-500">{mechanismSub(m, nameOf)}</span>
                  </li>
                ))}
              </ul>
            ) : <Empty>Sin reuniones de seguimiento definidas.</Empty>}
          </div>
        </div>
      </div>

      {gantt && <GanttWindow el={el} onClose={() => setGantt(false)} />}
      {deck && <ProjectDeckPlayer el={el} onClose={() => setDeck(false)} />}
      {edit && <ProjectEditor el={el} onClose={() => setEdit(false)} />}
    </section>
  );
}

/** Ventana aparte con el Gantt completo. */
export function GanttWindow({ el, onClose }: { el: Element; onClose: () => void }) {
  const { s, tasks, stepsById, details, today, prog } = useProject(el);
  const data = projectGantt(tasks, stepsById, details, (id) => s.userOf(id).name, today);
  return (
    <Modal onClose={onClose} label={`Gantt de ${el.name}`} size="lg" className="!max-w-5xl">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <Eyebrow>Gantt</Eyebrow>
          <h2 className="mt-1 truncate text-lg font-semibold tracking-tight">{el.name}</h2>
          <p className="text-[12px] text-slate-400">{rangeLabel(details?.startDate, details?.endDate)}{prog.pct !== null ? ` · ${prog.pct}% de avance` : ""}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-ink hover:bg-slate-200"><X size={16} /></button>
      </div>
      <div className="mt-5 overflow-x-auto">
        <div className="min-w-[640px]">
          {data && data.bars.length ? <GanttChart data={data} /> : <p className="py-10 text-center text-sm text-slate-400">Aún no hay tareas con fechas.</p>}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4 text-[11.5px] text-slate-400">
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-5 rounded-full bg-indigo" /> Avance de la tarea</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-5 rounded-full bg-coral" /> Vencida</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-5 rounded-full bg-slate-400" /> Cumplida</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rotate-45 rounded-[2px] bg-indigo" /> Hito</span>
      </div>
    </Modal>
  );
}

/** Presentación al día del proyecto (cualquiera la puede ver). */
export function ProjectDeckPlayer({ el, onClose }: { el: Element; onClose: () => void }) {
  const { s, details, owners, today } = useProject(el);
  const deck = useMemo(() => buildProjectDeck({
    element: el, laeName: s.laeOf(el.laeId).name, details, commitments: s.commitments, steps: s.commitmentSteps ?? [],
    users: s.users, ownerIds: owners, now: today,
  }), [el, s, details, owners, today]);
  return (
    <>
      <DeckPlayer deck={deck} onExit={onClose} onPrint={() => printDeck(deck.name)} />
      <PrintDeck deck={deck} />
    </>
  );
}

function Btn({ children, onClick, strong }: { children: React.ReactNode; onClick: () => void; strong?: boolean }) {
  return (
    <button type="button" onClick={onClick}
      className={clsx("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] transition-colors", strong ? "bg-ink text-white hover:bg-indigo" : "border border-slate-200 text-slate-600 hover:border-ink hover:text-ink")}>
      {children}
    </button>
  );
}
const Label = ({ children }: { children: React.ReactNode }) => <div className="text-[10.5px] font-medium uppercase tracking-[0.18em] text-slate-400">{children}</div>;
const Empty = ({ children }: { children: React.ReactNode }) => <p className="mt-1.5 text-[13px] text-slate-400">{children}</p>;
