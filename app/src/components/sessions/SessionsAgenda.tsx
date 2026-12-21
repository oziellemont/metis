"use client";
/**
 * Agenda de Ejecución. Junto a la próxima sesión vive una tarjeta compacta con lo que sigue (lo que
 * requiere atención primero y después las siguientes sesiones). Al picarla crece a pantalla completa
 * con la agenda en lista o calendario, qué preparar, el historial y los tipos de sesión.
 */
import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, ArrowUpRight, CalendarClock, CheckCheck, ChevronLeft, ChevronRight, Lock } from "lucide-react";
import { EmptyState } from "@/components/ui/feedback";
import type { Session, SessionKind } from "@/lib/domain/types";
import { cadenceOf } from "@/lib/sessions/cadence";
import { monthGrid } from "@/lib/sessions/board";
import { isoDate, sessionDateLabel } from "@/lib/sessions/logic";
import { countdown } from "./SessionsHero";

export interface AgendaLine {
  x: Session;
  title: string;
  /** Aviso en ámbar: ya se puede trabajar y está pendiente (por aprobar, abierta o vencida). */
  hint?: string;
  locked?: string;
}

/** Tarjeta compacta: hasta 4 renglones. Toda la tarjeta abre la agenda completa. */
export function AgendaCard({ lines, total, badge, onOpen, cardRef }: {
  lines: AgendaLine[]; total: number; badge: (k: SessionKind) => ReactNode;
  onOpen: () => void; cardRef: (el: HTMLButtonElement | null) => void;
}) {
  const shown = lines.slice(0, 4);
  const urgent = lines.filter((l) => l.hint).length;
  return (
    <button type="button" ref={cardRef} onClick={onOpen} aria-label="Abrir la agenda completa"
      className="group card flex min-h-[248px] w-full flex-col overflow-hidden text-left transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card active:scale-[.99]">
      <div className="flex items-center justify-between gap-2 px-5 pb-2 pt-4">
        <h2 className="text-[11px] font-medium uppercase tracking-[0.16em] text-indigo">Lo que sigue</h2>
        <span className="flex items-center gap-2">
          {urgent > 0 && <span className="chip bg-amber-soft text-[#9A5B00]">{urgent} pendiente{urgent === 1 ? "" : "s"}</span>}
          <ArrowUpRight size={16} className="text-slate-300 transition-colors group-hover:text-ink" />
        </span>
      </div>
      {shown.length === 0 ? (
        <EmptyState className="!py-4" tone="done" icon={<CheckCheck size={22} />} title="Nada más en la agenda" text="Agenda sesiones o genera el calendario." />
      ) : (
        <ul className="flex-1 space-y-0.5 px-2.5 pb-2">
          {shown.map((l) => {
            const [date, time] = sessionDateLabel(l.x.scheduledAt).split(" · ");
            return (
              <li key={l.x.id} className={clsx("flex items-center gap-3 rounded-xl px-2.5 py-2", l.hint && "bg-amber-soft/40")}>
                <span className={clsx(l.locked && "opacity-60")}>{badge(l.x.kind)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{l.title}</span>
                  <span className={clsx("block truncate text-xs", l.hint ? "text-[#9A5B00]" : "text-slate-400")}>
                    {l.hint ?? <>{date} · {time} · {countdown(l.x.scheduledAt).toLowerCase()}</>}
                  </span>
                </span>
                {l.locked && <Lock size={13} className="shrink-0 text-slate-300" aria-label={l.locked} />}
              </li>
            );
          })}
        </ul>
      )}
      <span className="flex items-center justify-center gap-1 border-t border-slate-100 py-2.5 text-xs text-slate-500 transition-colors group-hover:bg-slate-50 group-hover:text-ink">
        {total > shown.length ? `Ver agenda completa · ${total}` : "Ver agenda, calendario e historial"} <ArrowRight size={12} />
      </span>
    </button>
  );
}

const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const DOW = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

/** Calendario del mes con las sesiones en su día. */
export function SessionCalendar({ sessions, titleOf, badge, isLocked, selected, onPick, title }: {
  sessions: Session[]; titleOf: (x: Session) => string; badge: (k: SessionKind) => ReactNode; isLocked: (x: Session) => boolean;
  /** Con `onPick`, tocar una sesión la selecciona (p. ej. para ver cómo prepararse) en lugar de abrirla. */
  selected?: string | null; onPick?: (x: Session) => void; title?: ReactNode;
}) {
  const today = new Date();
  const first = sessions.find((x) => x.scheduledAt >= today.toISOString());
  const start = first ? new Date(first.scheduledAt) : today;
  const [ym, setYm] = useState({ y: start.getFullYear(), m: start.getMonth() });
  const weeks = useMemo(() => monthGrid(ym.y, ym.m), [ym]);
  const byDay = useMemo(() => {
    const m = new Map<string, Session[]>();
    sessions.forEach((x) => { const d = isoDate(new Date(x.scheduledAt)); m.set(d, [...(m.get(d) ?? []), x]); });
    return m;
  }, [sessions]);
  const todayIso = isoDate(today);
  const move = (d: number) => setYm(({ y, m }) => { const x = new Date(y, m + d, 1); return { y: x.getFullYear(), m: x.getMonth() }; });
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
        <div className="flex items-baseline gap-3">
          {title}
          <div className="text-[15px] font-semibold text-ink">{MONTHS[ym.m]} <span className="font-light text-slate-400">{ym.y}</span></div>
        </div>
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
                  <div key={day} className={clsx("min-h-[96px] border-r border-slate-100 p-1.5 last:border-r-0", !inMonth && "bg-slate-50/50")}>
                    <div className={clsx("mb-1 inline-grid h-6 min-w-6 place-items-center rounded-full px-1 text-[12px] tabular-nums",
                      day === todayIso ? "bg-indigo font-semibold text-white" : inMonth ? "text-slate-600" : "text-slate-300")}>{Number(day.slice(8))}</div>
                    <div className="space-y-1">
                      {items.map((x) => {
                        const time = sessionDateLabel(x.scheduledAt).split(" · ")[1];
                        const body = (
                          <>
                            <span className="shrink-0 scale-[.85]">{badge(x.kind)}</span>
                            <span className="min-w-0">
                              <span className="block truncate text-[11.5px] font-medium text-ink">{titleOf(x)}</span>
                              <span className="block text-[10.5px] tabular-nums text-slate-400">{time}</span>
                            </span>
                          </>
                        );
                        const cls = "flex items-center gap-1 rounded-lg bg-white px-1 py-0.5 ring-1 ring-slate-200/80";
                        if (onPick) {
                          const on = selected === x.id;
                          return (
                            <button key={x.id} type="button" onClick={() => onPick(x)} aria-pressed={on} title={cadenceOf(x.kind).long}
                              className={clsx(cls, "w-full text-left transition", on ? "!ring-2 !ring-indigo/60" : "hover:ring-indigo/40", (isLocked(x) || x.status === "closed") && !on && "opacity-70")}>
                              {body}
                            </button>
                          );
                        }
                        return isLocked(x) || x.status === "closed"
                          ? <div key={x.id} className={clsx(cls, "opacity-70")} title={cadenceOf(x.kind).long}>{body}</div>
                          : <Link key={x.id} href={`/sesiones/${x.id}`} className={clsx(cls, "hover:ring-indigo/40")} title={cadenceOf(x.kind).long}>{body}</Link>;
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      {sessions.length === 0 && <p className="border-t border-slate-100 px-4 py-3 text-xs text-slate-400"><CalendarClock size={13} className="mr-1 inline" />Aún no hay sesiones agendadas.</p>}
    </div>
  );
}
