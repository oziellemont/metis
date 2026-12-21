"use client";
/**
 * Vistas Kanban y Calendario sobre los MISMOS registros filtrados de la tabla.
 * Kanban: una columna por estado; arrastrar cambia el estado. Calendario: por fecha límite;
 * arrastrar cambia la fecha. Ambos respetan permisos (si no puedes editar, no se arrastra).
 */
import { useMemo, useState } from "react";
import clsx from "clsx";
import { CalendarX2, ChevronLeft, ChevronRight, HandHelping } from "lucide-react";
import { useMetis } from "@/lib/store";
import { Avatar } from "@/components/ui/primitives";
import type { Commitment } from "@/lib/domain/types";
import { applyBoardStatus, boardStatus, monthGrid, type BoardStatus } from "@/lib/sessions/board";
import { commitmentState, dueLabel, isoDate } from "@/lib/sessions/logic";
import { BOARD_STATUS_UI, useBoard, useStatuses } from "./ui";
import { ProgressBar, useSteps } from "./Steps";

const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const DOW = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

function Card({ c, onOpen, draggable, compact = false }: { c: Commitment; onOpen: (id: string) => void; draggable: boolean; compact?: boolean }) {
  const s = useMetis();
  const owner = s.userOf(c.ownerId);
  const late = commitmentState(c, new Date()) === "late";
  const closed = c.status !== "open";
  const p = useSteps().progress(c);
  return (
    <button type="button" draggable={draggable} onClick={() => onOpen(c.id)}
      onDragStart={(e) => { e.dataTransfer.setData("text/plain", c.id); e.dataTransfer.effectAllowed = "move"; }}
      className={clsx("group block w-full rounded-xl border border-slate-200/80 bg-white text-left transition hover:border-indigo/30 hover:shadow-[0_6px_18px_-10px_rgba(23,26,58,.25)]",
        compact ? "px-2 py-1.5" : "px-3 py-2.5", draggable && "cursor-grab active:cursor-grabbing")}>
      <div className={clsx("flex items-start gap-1.5", compact ? "text-[12px] leading-tight" : "text-[13px] leading-snug", closed ? "text-slate-400 line-through decoration-1" : "text-ink")}>
        {c.kind === "support" && <HandHelping size={compact ? 12 : 13} className="mt-[2px] shrink-0 text-sky" />}
        <span className={compact ? "line-clamp-2" : ""}>{c.title}</span>
      </div>
      {!compact && p.fromSteps && (
        <div className="mt-2 flex items-center gap-2">
          <ProgressBar p={p} label={false} className="flex-1" />
          <span className="text-[11px] tabular-nums text-slate-400">{p.done}/{p.total}</span>
        </div>
      )}
      {!compact && (
        <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-slate-500"><Avatar initials={owner.initials} size="sm" className="!h-5 !w-5 !text-[9px]" /><span className="truncate">{owner.name.split(" ")[0]}</span></span>
          <span className={clsx("shrink-0 tabular-nums", late ? "font-medium text-coral" : "text-slate-400")}>{dueLabel(c.dueDate, new Date())}</span>
        </div>
      )}
    </button>
  );
}

export function BoardKanban({ list, onOpen, onError }: { list: Commitment[]; onOpen: (id: string) => void; onError: (m: string) => void }) {
  const s = useMetis();
  const { can, save } = useBoard();
  const statuses = useStatuses();
  const [over, setOver] = useState<BoardStatus | null>(null);
  const cols = useMemo(() => {
    const m = new Map<BoardStatus, Commitment[]>(statuses.map((k) => [k, []]));
    list.forEach((c) => m.get(boardStatus(c))?.push(c));
    return m;
  }, [list, statuses]);
  const drop = (st: BoardStatus, id: string) => {
    setOver(null);
    const c = s.commitments.find((x) => x.id === id);
    if (!c || boardStatus(c) === st) return;
    if (!can(c)) { onError("No tienes permiso para cambiar este compromiso."); return; }
    const err = save(applyBoardStatus(c, st));
    if (err) onError(err);
  };
  return (
    <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]">
      {statuses.map((st) => {
        const items = cols.get(st) ?? [];
        const ui = BOARD_STATUS_UI[st];
        return (
          <div key={st} onDragOver={(e) => { e.preventDefault(); setOver(st); }} onDragLeave={() => setOver((o) => (o === st ? null : o))}
            onDrop={(e) => { e.preventDefault(); drop(st, e.dataTransfer.getData("text/plain")); }}
            className={clsx("flex w-[260px] shrink-0 snap-start flex-col rounded-2xl border bg-slate-50/70 transition-colors", over === st ? "border-indigo/40 bg-indigo-soft/40" : "border-slate-100")}>
            <div className="flex items-center gap-2 px-3 pb-2 pt-3">
              <span className={clsx("h-2 w-2 rounded-full", ui.dot)} />
              <span className="text-[13px] font-semibold text-ink">{ui.label}</span>
              <span className="text-xs tabular-nums text-slate-400">{items.length}</span>
            </div>
            <div className="flex min-h-[120px] flex-1 flex-col gap-2 px-2 pb-2">
              {items.map((c) => <Card key={c.id} c={c} onOpen={onOpen} draggable={can(c)} />)}
              {!items.length && <div className="grid flex-1 place-items-center rounded-xl border border-dashed border-slate-200 text-[11px] text-slate-400">Arrastra aquí</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function BoardCalendar({ list, onOpen, onError }: { list: Commitment[]; onOpen: (id: string) => void; onError: (m: string) => void }) {
  const s = useMetis();
  const { can, save } = useBoard();
  const today = new Date();
  const [ym, setYm] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [over, setOver] = useState<string | null>(null);
  const weeks = useMemo(() => monthGrid(ym.y, ym.m), [ym]);
  const byDay = useMemo(() => {
    const m = new Map<string, Commitment[]>();
    list.forEach((c) => { if (c.dueDate) m.set(c.dueDate, [...(m.get(c.dueDate) ?? []), c]); });
    return m;
  }, [list]);
  const undated = list.filter((c) => !c.dueDate && c.status === "open");
  const todayIso = isoDate(today);
  const move = (d: number) => setYm(({ y, m }) => { const x = new Date(y, m + d, 1); return { y: x.getFullYear(), m: x.getMonth() }; });
  const drop = (day: string | null, id: string) => {
    setOver(null);
    const c = s.commitments.find((x) => x.id === id);
    if (!c || (c.dueDate ?? null) === day) return;
    if (!can(c)) { onError("No tienes permiso para cambiar este compromiso."); return; }
    const err = save({ ...c, dueDate: day });
    if (err) onError(err);
  };

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
        <div className="text-[15px] font-semibold text-ink">{MONTHS[ym.m]} <span className="font-light text-slate-400">{ym.y}</span></div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => move(-1)} aria-label="Mes anterior" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><ChevronLeft size={16} /></button>
          <button type="button" onClick={() => setYm({ y: today.getFullYear(), m: today.getMonth() })} className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100">Hoy</button>
          <button type="button" onClick={() => move(1)} aria-label="Mes siguiente" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><ChevronRight size={16} /></button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[720px]">
          <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/60">
            {DOW.map((d) => <div key={d} className="px-2 py-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-400">{d}</div>)}
          </div>
          {weeks.map((w) => (
            <div key={w[0]} className="grid grid-cols-7 border-b border-slate-100 last:border-b-0">
              {w.map((day) => {
                const items = byDay.get(day) ?? [];
                const inMonth = Number(day.slice(5, 7)) - 1 === ym.m;
                return (
                  <div key={day} onDragOver={(e) => { e.preventDefault(); setOver(day); }} onDragLeave={() => setOver((o) => (o === day ? null : o))}
                    onDrop={(e) => { e.preventDefault(); drop(day, e.dataTransfer.getData("text/plain")); }}
                    className={clsx("min-h-[104px] border-r border-slate-100 p-1.5 transition-colors last:border-r-0", !inMonth && "bg-slate-50/50", over === day && "bg-indigo-soft/50")}>
                    <div className={clsx("mb-1 inline-grid h-6 min-w-6 place-items-center rounded-full px-1 text-[12px] tabular-nums",
                      day === todayIso ? "bg-indigo font-semibold text-white" : inMonth ? "text-slate-600" : "text-slate-300")}>{Number(day.slice(8))}</div>
                    <div className="space-y-1">
                      {items.slice(0, 3).map((c) => <Card key={c.id} c={c} onOpen={onOpen} draggable={can(c)} compact />)}
                      {items.length > 3 && <div className="px-1 text-[11px] text-slate-400">+{items.length - 3} más</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      {undated.length > 0 && (
        <div onDragOver={(e) => { e.preventDefault(); setOver("none"); }} onDragLeave={() => setOver(null)} onDrop={(e) => { e.preventDefault(); drop(null, e.dataTransfer.getData("text/plain")); }}
          className={clsx("border-t border-slate-100 px-4 py-3", over === "none" && "bg-indigo-soft/40")}>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500"><CalendarX2 size={13} /> Sin fecha · arrástralos a un día</div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{undated.map((c) => <Card key={c.id} c={c} onOpen={onOpen} draggable={can(c)} />)}</div>
        </div>
      )}
    </div>
  );
}
