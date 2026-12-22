"use client";
/**
 * Compromisos · sección aparte con las tareas de proyecto, una tarjeta por proyecto (nombre, avance
 * del proyecto y las tareas de la persona o del equipo). Se editan igual que cualquier compromiso.
 */
import { useMemo, useState } from "react";
import clsx from "clsx";
import { ChevronRight, FolderKanban } from "lucide-react";
import { useMetis } from "@/lib/store";
import type { Commitment } from "@/lib/domain/types";
import { projectProgress, rangeLabel, tasksOf } from "@/lib/domain/projects";
import { groupSteps } from "@/lib/sessions/steps";
import { BOARD_COLS, Row } from "./BoardTable";

export function ProjectTasks({ list, onOpen, onError }: { list: Commitment[]; onOpen: (id: string) => void; onError: (m: string) => void }) {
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

  return (
    <section className="mt-8">
      <div className="mb-2.5 flex items-baseline gap-2">
        <h2 className="text-[13px] font-semibold text-ink">Tareas de proyectos</h2>
        <span className="text-xs text-slate-400">Su avance llena el avance de cada proyecto</span>
      </div>
      <div className="space-y-3">
        {byProject.map((p) => <ProjectBlock key={p.id} {...p} onOpen={onOpen} onError={onError} />)}
      </div>
    </section>
  );
}

function ProjectBlock({ el, items, prog, details, onOpen, onError }: {
  el: ReturnType<ReturnType<typeof useMetis>["elementOf"]>; items: Commitment[]; prog: ReturnType<typeof projectProgress>;
  details?: { startDate?: string | null; endDate?: string | null }; onOpen: (id: string) => void; onError: (m: string) => void;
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
        </div>
      </div>
    </div>
  );
}
