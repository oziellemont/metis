"use client";
/**
 * Gantt de un proyecto: una fila por tarea, barra de su inicio a su fin con el avance relleno,
 * hito (rombo) cuando no tiene inicio, y una línea con «Hoy». Lo usan la ventana «Ver Gantt» y la
 * lámina Gantt de la presentación. Una sola tinta; violeta para lo que importa y coral para lo vencido.
 */
import clsx from "clsx";
import type { GanttData } from "@/lib/deck/types";

export function GanttChart({ data, large, max }: { data: GanttData; large?: boolean; max?: number }) {
  const bars = max && data.bars.length > max ? data.bars.slice(0, max) : data.bars;
  const hidden = data.bars.length - bars.length;
  const label = large ? "w-[34%] sm:w-[30%]" : "w-[38%] sm:w-[32%]";
  return (
    <div className="w-full">
      {/* meses */}
      <div className="flex">
        <div className={clsx("shrink-0", label)} />
        <div className="relative h-6 flex-1 border-b border-slate-200">
          {data.months.map((m, i) => (
            <span key={i} className={clsx("absolute top-0 truncate border-l border-slate-200 pl-1.5 text-slate-400", large ? "text-[12px] sm:text-[13px]" : "text-[10.5px]")}
              style={{ left: `${m.left}%`, width: `${m.width}%` }}>{m.label}</span>
          ))}
        </div>
      </div>
      {/* tareas */}
      <div className="relative">
        {bars.map((b) => (
          <div key={b.id} className={clsx("flex items-center border-b border-slate-100", large ? "py-2 sm:py-2.5" : "py-1.5")}>
            <div className={clsx("min-w-0 shrink-0 pr-3", label)}>
              <div className={clsx("truncate", large ? "text-[14px] sm:text-[16px]" : "text-[12.5px]", b.done ? "text-slate-400" : "text-ink")} title={b.title}>{b.title}</div>
              {b.sub && <div className={clsx("truncate text-slate-400", large ? "text-[11.5px] sm:text-[12.5px]" : "text-[10.5px]")}>{b.sub}</div>}
            </div>
            <div className={clsx("relative flex-1", large ? "h-6" : "h-5")}>
              {data.months.map((m, i) => i > 0 && <span key={i} aria-hidden className="absolute inset-y-0 w-px bg-slate-100" style={{ left: `${m.left}%` }} />)}
              {b.milestone ? (
                <span title={`${b.title} · hito`} className={clsx("absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px]", b.done ? "bg-slate-400" : b.late ? "bg-coral" : "bg-indigo")}
                  style={{ left: `${b.left + b.width / 2}%` }} />
              ) : (
                <span className={clsx("absolute top-1/2 -translate-y-1/2 overflow-hidden rounded-full", large ? "h-3" : "h-2.5", b.done ? "bg-slate-300" : b.late ? "bg-coral/20" : "bg-indigo/15")}
                  style={{ left: `${b.left}%`, width: `${b.width}%` }} title={`${b.title} · ${b.pct}%`}>
                  <span className={clsx("absolute inset-y-0 left-0 rounded-full", b.done ? "bg-slate-400" : b.late ? "bg-coral" : "bg-indigo")} style={{ width: `${b.pct}%` }} />
                </span>
              )}
            </div>
          </div>
        ))}
        {data.today !== null && (
          <div aria-hidden className="pointer-events-none absolute inset-y-0 flex" style={{ left: 0, right: 0 }}>
            <div className={clsx("shrink-0", label)} />
            <div className="relative flex-1">
              <span className="absolute inset-y-0 w-px bg-ink/50" style={{ left: `${data.today}%` }} />
              <span className="absolute -top-0.5 -translate-x-1/2 rounded-full bg-ink px-1.5 text-[9.5px] font-medium leading-4 text-white" style={{ left: `${data.today}%` }}>Hoy</span>
            </div>
          </div>
        )}
      </div>
      {hidden > 0 && <p className="mt-2 text-[11.5px] text-slate-400">Y {hidden} tarea{hidden === 1 ? "" : "s"} más.</p>}
    </div>
  );
}
