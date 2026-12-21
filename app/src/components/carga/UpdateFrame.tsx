"use client";
import { useState } from "react";
import clsx from "clsx";
import { X, Calculator } from "lucide-react";
import { ExpandFrame } from "@/components/ui/motion";
import { useMetis } from "@/lib/store";
import { MONTHS, TYPE } from "@/lib/labels";
import { periodStatus } from "@/lib/domain/periods";
import { DATA_STATE_UI, dataState, periodOfEs } from "@/lib/domain/dataState";
import { PeriodBar } from "@/components/carga/PeriodBar";
import { CalcPanel, LoadPanel, MonthPicker } from "@/components/carga/LoadPanel";

/**
 * Pantalla que se expande desde un renglón de Mi Scorecard: el detalle del elemento y la captura
 * del dato del mes. Reemplaza a la antigua página «Carga mensual».
 */
export function UpdateFrame({ esId, calculated, origin, onClosed }: {
  esId: string; calculated: boolean; origin: () => DOMRect | null | undefined; onClosed: () => void;
}) {
  const s = useMetis();
  const es = s.esOf(esId);
  const el = s.elementOf(es.elementId);
  const [month, setMonth] = useState(s.month);
  const periodsOn = !!s.tenant.features?.periods;
  const stateOf = (m: number) => dataState(s.results, esId, s.year, m, periodOfEs(s.scorecardItems, esId));
  const st = stateOf(month);

  return (
    <ExpandFrame origin={origin} onClosed={onClosed} label={`Actualizar ${el.name}`}>
      {(close) => (
        <div className="min-h-full bg-canvas">
          <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-slate-200/70 bg-white/95 px-5 py-3 backdrop-blur sm:px-8">
            <div className="min-w-0">
              <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-indigo">{calculated ? "Detalle" : "Actualizar dato"} · {TYPE[el.type]}</div>
              <h2 className="truncate text-lg font-semibold tracking-tight">{el.name} <span className="font-normal text-slate-400">· {s.scopeOf(es.scopeId).name}</span></h2>
            </div>
            <span className="ml-auto flex items-center gap-2">
              {calculated
                ? <span className="chip bg-indigo-soft text-indigo"><Calculator size={11} className="mr-1" /> Se calcula solo</span>
                : <span title={DATA_STATE_UI[st].help} className={clsx("chip hidden sm:inline-flex", DATA_STATE_UI[st].tone)}>{MONTHS[month - 1]} · {DATA_STATE_UI[st].label}</span>}
              <button type="button" onClick={close} aria-label="Cerrar" className="tap grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-ink hover:bg-slate-200"><X size={18} /></button>
            </span>
          </div>

          <div className="mx-auto max-w-4xl px-4 py-6 sm:px-8">
            <MonthPicker month={month} current={s.month} onChange={setMonth}
              isClosed={(m) => periodsOn && periodStatus(s.periodEvents, s.year, m).closed}
              isDone={(m) => stateOf(m) === "loaded"} />
            {periodsOn && <PeriodBar month={month} />}
            {calculated ? <CalcPanel key={esId + month} esId={esId} month={month} /> : <LoadPanel key={esId + month} esId={esId} month={month} />}
          </div>
        </div>
      )}
    </ExpandFrame>
  );
}
