"use client";
/**
 * Reporte preparado de una sesión: lo arma mêtis para que la gente llegue a conversar y decidir.
 * Por línea de acción: indicadores con semáforo y tendencia; luego desviaciones, proyectos en riesgo,
 * datos faltantes, compromisos vencidos y dependencias (qué más se mueve si esto no mejora).
 */
import clsx from "clsx";
import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, Clock, GitBranch, Minus } from "lucide-react";
import { useMetis } from "@/lib/store";
import { Avatar } from "@/components/ui/primitives";
import { MONTHS_SHORT } from "@/lib/labels";
import type { Traffic } from "@/lib/domain/types";
import type { BriefRow, SessionBrief, Trend } from "@/lib/sessions/brief";
import { dueLabel } from "@/lib/sessions/logic";

const DOT: Record<Traffic, string> = { outstanding: "bg-sob", satisfactory: "bg-sat", minimum: "bg-min", pending: "bg-slate-300" };

function TrendIcon({ t, dark }: { t: Trend; dark?: boolean }) {
  if (t === "up") return <ArrowUpRight size={14} className={dark ? "text-mint-light" : "text-ink"} aria-label="Mejora" />;
  if (t === "down") return <ArrowDownRight size={14} className={dark ? "text-[#FF9AA0]" : "text-coral"} aria-label="Empeora" />;
  if (t === "flat") return <Minus size={14} className={dark ? "text-white/40" : "text-slate-400"} aria-label="Sin cambio" />;
  return <span className={clsx("text-[10px]", dark ? "text-white/30" : "text-slate-300")}>—</span>;
}

function Row({ r, dark, months }: { r: BriefRow; dark?: boolean; months: number[] }) {
  const s = useMetis();
  const owner = s.userOf(r.ownerId);
  return (
    <li className="flex items-center gap-2.5 py-2">
      <span className={clsx("h-2.5 w-2.5 shrink-0 rounded-full", DOT[r.traffic])} />
      <div className="min-w-0 flex-1">
        <div className={clsx("truncate text-sm", dark ? "text-white" : "text-ink")}>{r.element.name}</div>
        <div className={clsx("truncate text-[11px]", dark ? "text-white/40" : "text-slate-400")}>{r.scopeName}{owner.id ? ` · ${owner.name}` : ""}</div>
      </div>
      {months.length > 1 && (
        <div className="hidden shrink-0 items-end gap-0.5 sm:flex" aria-hidden>
          {r.months.map((v, k) => <span key={k} title={`${MONTHS_SHORT[months[k] - 1]}: ${v === null ? "sin dato" : s.fmt(v, r.element)}`} className={clsx("w-1.5 rounded-sm", v === null ? (dark ? "h-1 bg-white/15" : "h-1 bg-slate-200") : dark ? "h-3 bg-white/40" : "h-3 bg-indigo/40")} />)}
        </div>
      )}
      <span className={clsx("w-20 shrink-0 text-right text-sm font-semibold tabular-nums", r.value === null ? (dark ? "text-white/35" : "text-slate-400") : dark ? "text-white" : "text-ink")}>{r.value === null ? "Sin dato" : s.fmt(r.value, r.element)}</span>
      <span className="w-4 shrink-0"><TrendIcon t={r.trend} dark={dark} /></span>
    </li>
  );
}

export function BriefView({ brief, dark = false, title = "Preparado por mêtis" }: { brief: SessionBrief; dark?: boolean; title?: string }) {
  const s = useMetis();
  const muted = dark ? "text-white/50" : "text-slate-500";
  const card = dark ? "rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10" : "rounded-2xl bg-white p-4 ring-1 ring-slate-100";
  const period = brief.months.length === 1 ? MONTHS_SHORT[brief.months[0] - 1] : `${MONTHS_SHORT[brief.months[0] - 1]} a ${MONTHS_SHORT[brief.months[brief.months.length - 1] - 1]}`;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className={clsx("text-[11px] font-semibold uppercase tracking-[0.2em]", dark ? "text-mint-light" : "text-indigo")}>{title} · {period}</div>
          <div className={clsx("mt-1 text-sm", muted)}>
            {brief.totals.onTarget} de {brief.totals.measured} {brief.totals.measured === 1 ? "medición" : "mediciones"} en meta
            {brief.totals.missing > 0 && <> · {brief.totals.missing} sin dato</>}
          </div>
        </div>
        <div className="flex gap-2">
          <Pill n={brief.deviations.length} label={brief.deviations.length === 1 ? "desviación" : "desviaciones"} tone="amber" dark={dark} />
          <Pill n={brief.projectsAtRisk.length} label={brief.projectsAtRisk.length === 1 ? "proyecto en riesgo" : "proyectos en riesgo"} tone="coral" dark={dark} />
          <Pill n={brief.lateCommitments.length} label={brief.lateCommitments.length === 1 ? "compromiso vencido" : "compromisos vencidos"} tone="coral" dark={dark} />
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {brief.laes.map((l) => (
          <div key={l.lae.id} className={card} style={{ borderTop: `3px solid ${l.lae.color ?? "#4F3FE0"}` }}>
            <div className="mb-1 flex items-center justify-between gap-2">
              <div className={clsx("truncate text-sm font-semibold", dark ? "text-white" : "text-ink")}>{l.lae.name}</div>
              <span className={clsx("shrink-0 text-xs tabular-nums", muted)}>{l.onTarget}/{l.measured} en meta</span>
            </div>
            <ul className={clsx("divide-y", dark ? "divide-white/10" : "divide-slate-100")}>{l.rows.map((r) => <Row key={r.esId} r={r} dark={dark} months={brief.months} />)}</ul>
          </div>
        ))}
      </div>

      {(brief.dependencies.length > 0 || brief.lateCommitments.length > 0 || brief.missing.length > 0) && (
        <div className="grid gap-3 lg:grid-cols-3">
          {brief.dependencies.length > 0 && (
            <div className={card}>
              <div className={clsx("mb-2 flex items-center gap-2 text-sm font-semibold", dark ? "text-white" : "text-ink")}><GitBranch size={15} className={dark ? "text-mint-light" : "text-indigo"} /> Efecto en cadena</div>
              <ul className="space-y-2.5">
                {brief.dependencies.map((d) => (
                  <li key={d.row.esId} className={clsx("text-xs leading-relaxed", muted)}>
                    <span className={clsx("font-medium", dark ? "text-white" : "text-ink")}>{d.row.element.name}</span> está en mínimo y presiona
                    {" "}{d.affects.map((e, k) => <span key={e.id}><span className={clsx("font-medium", dark ? "text-white/80" : "text-slate-700")}>{e.name}</span>{k < d.affects.length - 2 ? ", " : k === d.affects.length - 2 ? " y " : ""}</span>)}.
                  </li>
                ))}
              </ul>
            </div>
          )}
          {brief.lateCommitments.length > 0 && (
            <div className={card}>
              <div className={clsx("mb-2 flex items-center gap-2 text-sm font-semibold", dark ? "text-white" : "text-ink")}><Clock size={15} className="text-coral" /> Compromisos vencidos</div>
              <ul className="space-y-2">
                {brief.lateCommitments.slice(0, 6).map((c) => {
                  const u = s.userOf(c.ownerId);
                  return (
                    <li key={c.id} className="flex items-start gap-2 text-xs">
                      <Avatar initials={u.initials} size="sm" className={clsx("!h-5 !w-5 !text-[9px]", dark && "!bg-white/20 !text-white")} />
                      <span className={clsx("min-w-0 flex-1 leading-snug", dark ? "text-white/80" : "text-slate-700")}>{c.title}</span>
                      <span className="shrink-0 text-coral">{dueLabel(c.dueDate, new Date())}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {brief.missing.length > 0 && (
            <div className={card}>
              <div className={clsx("mb-2 flex items-center gap-2 text-sm font-semibold", dark ? "text-white" : "text-ink")}><AlertTriangle size={15} className="text-amber" /> Sin dato del periodo</div>
              <p className={clsx("mb-2 text-xs", muted)}>No se cuentan como cero. Pide al Owner que los actualice antes de decidir.</p>
              <ul className="space-y-1.5">
                {brief.missing.slice(0, 6).map((r) => <li key={r.esId} className={clsx("flex items-center gap-1.5 text-xs", dark ? "text-white/80" : "text-slate-700")}><ArrowRight size={11} className="shrink-0 opacity-40" />{r.element.name} · {s.userOf(r.ownerId).name || r.scopeName}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Pill({ n, label, tone, dark }: { n: number; label: string; tone: "amber" | "coral"; dark?: boolean }) {
  const on = n > 0;
  return (
    <span className={clsx("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs",
      !on ? (dark ? "bg-white/5 text-white/40" : "bg-slate-50 text-slate-400")
        : tone === "amber" ? (dark ? "bg-amber/20 text-amber" : "bg-amber-soft text-amber") : dark ? "bg-coral/20 text-[#FF9AA0]" : "bg-coral-soft text-coral")}>
      <span className="font-semibold tabular-nums">{n}</span> {label}
    </span>
  );
}
