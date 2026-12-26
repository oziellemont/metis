"use client";
import clsx from "clsx";
import type { Traffic, ScorecardStatus, Responsibility } from "@/lib/domain/types";
import { RESP, STATUS, TRAFFIC } from "@/lib/labels";
import { Reveal } from "@/components/ui/motion";

export function Avatar({ initials, size = "md", className }: { initials: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const s = { sm: "h-6 w-6 text-[10px]", md: "h-8 w-8 text-xs", lg: "h-12 w-12 text-base" }[size];
  return (
    <span className={clsx("avatar inline-flex items-center justify-center rounded-full bg-indigo-soft text-indigo font-semibold shrink-0", s, className)}>
      {initials}
    </span>
  );
}

export function TrafficChip({ t, compact = false }: { t: Traffic; compact?: boolean }) {
  const c = TRAFFIC[t];
  return (
    <span className={clsx("inline-flex items-center gap-1.5 text-xs font-medium", c.text)}>
      <span className={clsx("h-1.5 w-1.5 shrink-0 rounded-full", c.dot)} />
      {!compact && c.label}
    </span>
  );
}

export function StatusChip({ s }: { s: ScorecardStatus }) {
  const c = STATUS[s];
  return <span className={clsx("chip gap-1.5 border", c.tone)}><span className={clsx("h-1.5 w-1.5 rounded-full", c.dot)} />{c.label}</span>;
}

export function RespChip({ r }: { r: Responsibility }) {
  const c = RESP[r];
  return (
    <span
      title={`${c.name} · ${c.help}`}
      className={clsx("chip font-semibold", "border bg-white", r === "owner" ? "border-ink/80 text-ink" : "border-slate-200 text-slate-500")}
    >
      {c.code}
    </span>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: string; tone?: string }) {
  return (
    <div className="card p-4 sm:p-5">
      <div className="text-[10.5px] sm:text-[11px] font-medium uppercase tracking-[0.12em] leading-snug text-slate-400">{label}</div>
      <div className={clsx("mt-3 text-[1.7rem] sm:text-[2rem] leading-none font-light tracking-tight tabular-nums", tone)}>{value}</div>
      {sub && <div className="mt-2 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

/** Etiqueta en versalitas espaciadas, como las del sitio público. */
export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={clsx("text-[11px] font-medium uppercase tracking-[0.22em] text-indigo", className)}>{children}</div>;
}

/**
 * Encabezado de cada pantalla, con el lenguaje del sitio: etiqueta espaciada, título ligero y,
 * si se quiere, la parte clave en negritas (title acepta texto o JSX con <strong>).
 */
export function PageHeader({ title, subtitle, actions, eyebrow }: { title: React.ReactNode; subtitle?: string; actions?: React.ReactNode; eyebrow?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
      <div className="min-w-0">
        {eyebrow && <Eyebrow className="reveal-fade mb-3">{eyebrow}</Eyebrow>}
        <h1 className="text-[1.9rem] sm:text-[2.2rem] leading-[1.15] font-light tracking-tight text-ink [&_strong]:font-semibold"><Reveal>{title}</Reveal></h1>
        {subtitle && <p className="reveal-fade text-[15px] text-slate-500 mt-2 max-w-3xl leading-relaxed">{subtitle}</p>}
      </div>
      {actions && <div className="reveal-fade flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Sparkline({ values, targets, dir, className }: { values: (number | null)[]; targets: { sat: number }; dir: "up" | "down"; className?: string }) {
  const pts = values.map((v, i) => ({ v, i })).filter((p) => p.v !== null) as { v: number; i: number }[];
  if (pts.length < 2) return <span className={clsx("text-xs text-slate-300", className)}>—</span>;
  const all = [...pts.map((p) => p.v), targets.sat];
  const min = Math.min(...all), max = Math.max(...all), range = max - min || 1;
  const W = 80, H = 24;
  const x = (i: number) => (i / (values.length - 1)) * W;
  const y = (v: number) => H - ((v - min) / range) * (H - 4) - 2;
  const d = pts.map((p, k) => `${k === 0 ? "M" : "L"}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1].v;
  const good = dir === "up" ? last >= targets.sat : last <= targets.sat;
  return (
    <svg width={W} height={H} className={className} aria-hidden>
      <line x1={0} x2={W} y1={y(targets.sat)} y2={y(targets.sat)} stroke="rgb(var(--t-300))" strokeDasharray="2 2" />
      <path d={d} fill="none" stroke={good ? "rgb(var(--t-ink))" : "#F2545B"} strokeWidth={1.5} />
      <circle cx={x(pts[pts.length - 1].i)} cy={y(last)} r={2} fill={good ? "rgb(var(--t-ink))" : "#F2545B"} />
    </svg>
  );
}

/** Número del indicador o proyecto («#14»), discreto junto al nombre. Nada si aún no tiene número. */
export function ElNum({ num, className }: { num?: number; className?: string }) {
  if (!num) return null;
  return <span className={clsx("shrink-0 text-[0.85em] font-normal tabular-nums tracking-normal text-slate-400", className)} title={`Número del elemento: ${num}`}>#{num}</span>;
}
