"use client";
/**
 * Ruta horizontal de cinco etapas (Discover → Evolve): puntos discretos unidos por una línea fina,
 * con el mismo lenguaje que la ruta de implementación del sitio. Estados reales, nunca porcentajes.
 */
import { Check, Minus } from "lucide-react";
import { STAGES, STAGE_LABEL, type StageId, type StageState } from "@/lib/consulting/demo";

const dot: Record<StageState, string> = {
  completed: "bg-indigo border-indigo text-white",
  in_progress: "bg-white border-indigo text-indigo ring-4 ring-indigo-soft",
  pending: "bg-white border-slate-300 text-slate-400",
  not_contracted: "bg-slate-50 border-dashed border-slate-300 text-slate-300",
  not_applicable: "bg-slate-50 border-dashed border-slate-300 text-slate-300",
};
const label: Record<StageState, string> = {
  completed: "text-indigo", in_progress: "text-indigo font-semibold", pending: "text-slate-500",
  not_contracted: "text-slate-400", not_applicable: "text-slate-400",
};

export function StageRoute({ stages, selected, onSelect, compact = false }: {
  stages: Record<StageId, StageState>; selected?: StageId; onSelect?: (s: StageId) => void; compact?: boolean;
}) {
  return (
    <ol className={"grid grid-cols-5 " + (compact ? "min-w-[180px]" : "")} aria-label="Ruta de etapas">
      {STAGES.map((st, i) => {
        const s = stages[st.id];
        const isSel = selected === st.id;
        const off = s === "not_contracted" || s === "not_applicable";
        const body = (
          <>
            <span className="relative flex items-center justify-center w-full">
              {i > 0 && <span aria-hidden className={"absolute right-1/2 top-1/2 h-px w-full -translate-y-1/2 " + (stages[STAGES[i - 1].id] === "completed" && !off ? "bg-indigo/40" : "bg-slate-200")} />}
              <span className={"relative z-10 grid place-items-center rounded-full border " + (compact ? "h-3 w-3 " : "h-5 w-5 ") + dot[s]}>
                {!compact && s === "completed" && <Check size={11} strokeWidth={3} />}
                {!compact && off && <Minus size={10} />}
              </span>
            </span>
            {!compact && (
              <span className="mt-2 block text-center leading-tight">
                <span className={"block text-xs sm:text-sm " + (isSel ? "text-ink font-semibold" : off ? "text-slate-400" : "text-ink")}>{st.name}</span>
                <span className={"block text-[10px] sm:text-[11px] mt-0.5 " + label[s]}>{STAGE_LABEL[s]}</span>
              </span>
            )}
          </>
        );
        return (
          <li key={st.id} className="relative">
            {onSelect ? (
              <button type="button" onClick={() => onSelect(st.id)} aria-current={isSel ? "step" : undefined}
                title={`${st.name} · ${STAGE_LABEL[s]}`}
                className={"w-full rounded-xl px-1 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo/40 transition-colors " + (isSel ? "bg-indigo-soft/50" : "hover:bg-slate-50")}>
                {body}
              </button>
            ) : <div className="w-full px-1 py-1" title={`${st.name} · ${STAGE_LABEL[s]}`}>{body}</div>}
          </li>
        );
      })}
    </ol>
  );
}
