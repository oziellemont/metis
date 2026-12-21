"use client";
/**
 * Las cuatro tarjetas de Compromisos. Al pasar el cursor, una cápsula se desliza entre ellas
 * (mismo efecto que las pestañas); al dar clic filtran el tablero o abren el historial de cumplimiento.
 */
import { useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import { ChevronDown } from "lucide-react";

export type Focus = "all" | "open" | "late" | "history" | "closed";

export interface StatCardDef { key: Exclude<Focus, "all">; label: string; value: ReactNode; sub: string; tone?: string; /** Barra de avance 0–100 bajo el texto. */ bar?: number }

export function StatCards({ cards, focus, onFocus }: { cards: StatCardDef[]; focus: Focus; onFocus: (f: Focus) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [glide, setGlide] = useState(false);
  const enter = (el: HTMLElement) => {
    setHover({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
    requestAnimationFrame(() => setGlide(true));
  };
  return (
    <div ref={wrap} onMouseLeave={() => { setHover(null); setGlide(false); }} className="relative grid grid-cols-2 gap-3 lg:grid-cols-4">
      {hover && (
        <span aria-hidden className={clsx("pointer-events-none absolute left-0 top-0 rounded-2xl bg-indigo-soft/70 ring-1 ring-indigo/15", glide && "card-glide")}
          style={{ transform: `translate(${hover.x}px, ${hover.y}px)`, width: hover.w, height: hover.h }} />
      )}
      {cards.map((c) => {
        const on = focus === c.key;
        return (
          <button key={c.key} type="button" aria-pressed={on} onMouseEnter={(e) => enter(e.currentTarget)} onFocus={(e) => enter(e.currentTarget)}
            onClick={() => onFocus(on ? "all" : c.key)}
            className={clsx("relative rounded-2xl border px-4 py-3.5 text-left transition-[border-color,background-color] duration-200",
              on ? "border-indigo/40 bg-white ring-2 ring-indigo/15" : "border-slate-100 bg-white/70 hover:bg-transparent")}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-medium uppercase tracking-[0.12em] text-slate-400">{c.label}</span>
              {c.key === "history" && <ChevronDown size={14} className={clsx("text-slate-400 transition-transform duration-300", on && "rotate-180")} />}
            </div>
            <div className={clsx("mt-1.5 text-[1.6rem] font-light leading-none tracking-tight tabular-nums", c.tone ?? "text-ink")}>{c.value}</div>
            <div className="mt-1.5 truncate text-xs text-slate-500">{c.sub}</div>
            {c.bar !== undefined && (
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                <div className={clsx("h-full rounded-full transition-[width] duration-700", c.bar >= 100 ? "bg-mint" : "bg-indigo")} style={{ width: `${c.bar}%` }} />
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}
