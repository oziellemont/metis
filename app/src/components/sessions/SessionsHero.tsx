"use client";
/**
 * Encabezado de Sesiones: a la izquierda (70 %) la próxima sesión, la protagonista; a la derecha
 * (30 %) los pendientes de hoy: sesiones por terminar o aprobar y compromisos que vencen.
 */
import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import clsx from "clsx";
import { ArrowRight, CalendarClock, CalendarPlus, CheckCheck, ClipboardCheck, Clock, Lock as LockIcon, MapPin, Play } from "lucide-react";
import { AvatarGroup } from "@/components/ui/motion";
import { EmptyState } from "@/components/ui/feedback";
import { DoneCheck } from "@/components/commitments/ui";
import { cadenceOf } from "@/lib/sessions/cadence";
import type { Commitment, Session, SessionKind, User } from "@/lib/domain/types";
import { dueLabel, sessionDateLabel, sessionTitle } from "@/lib/sessions/logic";
import type { Lock } from "@/lib/sessions/unlock";

/** Foto de montaña por tipo (las mismas de cada presentación). */
export const KIND_PHOTO: Record<SessionKind, string> = {
  wtw: "/sitio/cumbre-nevada.webp",
  wtm: "/sitio/cordillera-alba.webp",
  rv: "/sitio/monterrey-sierra.webp",
  qsr: "/sitio/cumbres-rosa.webp",
  asp: "/sitio/cumbre-noche.webp",
};

/** Cuánto falta, en palabras: «Hoy · en 3 h», «Mañana», «En 5 días». */
export function countdown(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((day(d) - day(now)) / 86_400_000);
  if (days <= 0) {
    const h = Math.round((d.getTime() - now.getTime()) / 3_600_000);
    return h <= 0 ? "Hoy" : h === 1 ? "Hoy · en 1 hora" : `Hoy · en ${h} horas`;
  }
  if (days === 1) return "Mañana";
  if (days < 7) return `En ${days} días`;
  const w = Math.round(days / 7);
  return w === 1 ? "En 1 semana" : `En ${w} semanas`;
}

export function NextSessionCard({ next, people, lead, metrics, bossName, onSchedule, lock }: {
  next: Session | undefined; people: User[]; lead: boolean; lock?: Lock;
  metrics: { label: string; value: ReactNode; tone?: string }[];
  bossName?: string; onSchedule?: () => void;
}) {
  if (!next) {
    return (
      <section aria-label="Próxima sesión" className="card relative flex min-h-[248px] flex-col justify-center overflow-hidden px-7 py-7">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-indigo-soft/70" />
        <div aria-hidden className="pointer-events-none absolute -right-4 top-10 h-24 w-24 rounded-full bg-indigo/10" />
        <div className="relative max-w-md">
          <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-indigo">Próxima sesión</div>
          <h2 className="mt-2 text-2xl font-light tracking-tight">No hay sesiones de equipo agendadas</h2>
          <p className="mt-2 text-sm text-slate-500">{lead ? "Agenda tu WTW semanal: mismo día, misma hora, 20 a 30 minutos. Es el pulso del equipo." : `${bossName ?? "Tu jefe"} aún no agenda la próxima sesión.`}</p>
          {lead && onSchedule && <button className="btn-primary mt-5" onClick={onSchedule}><CalendarPlus size={16} /> Agendar sesión</button>}
        </div>
      </section>
    );
  }
  const c = cadenceOf(next.kind);
  const [date, time] = sessionDateLabel(next.scheduledAt).split(" · ");
  return (
    <section aria-label="Próxima sesión" className="relative isolate flex min-h-[248px] flex-col overflow-hidden rounded-2xl bg-[#0E1030] text-white shadow-card">
      <Image src={KIND_PHOTO[next.kind]} alt="" fill priority sizes="(min-width: 1024px) 66vw, 100vw" className="-z-10 object-cover opacity-90" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0E1030] via-[#0E1030]/80 to-[#0E1030]/25" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#1E1670]/60 to-transparent" />

      <div className="flex flex-1 flex-col gap-5 p-6 sm:p-7 md:flex-row md:items-end">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/70">Próxima sesión</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-mint" />{countdown(next.scheduledAt)}
            </span>
          </div>
          <h2 className="mt-3 text-[1.9rem] font-light leading-[1.1] tracking-tight sm:text-4xl">{sessionTitle(next)}</h2>
          <p className="mt-1 text-sm text-white/65">{c.long} · {c.frequency.toLowerCase()} · {c.duration}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/85">
            <span className="inline-flex items-center gap-1.5"><CalendarClock size={15} className="text-white/60" /> {date}</span>
            <span className="inline-flex items-center gap-1.5"><Clock size={15} className="text-white/60" /> {time}</span>
            {next.location && <span className="inline-flex min-w-0 items-center gap-1.5"><MapPin size={15} className="shrink-0 text-white/60" /> <span className="truncate">{next.location}</span></span>}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <AvatarGroup people={people.map((p) => ({ id: p.id, name: p.name, initials: p.initials }))} max={6} ring="ring-[#1B1A4E]" />
            <span className="text-xs text-white/60">{people.length} participante{people.length === 1 ? "" : "s"}</span>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-4 md:items-end">
          <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-white/10 text-center backdrop-blur">
            {metrics.map((m) => (
              <div key={m.label} className="bg-white/[0.06] px-4 py-2.5">
                <dd className={clsx("text-xl font-light tabular-nums leading-none", m.tone)}>{m.value}</dd>
                <dt className="mt-1 text-[10.5px] text-white/55">{m.label}</dt>
              </div>
            ))}
          </dl>
          {lock?.locked ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm text-white/80 ring-1 ring-white/20" title="Las sesiones se abren con anticipación según su tipo">
              <LockIcon size={14} /> {lock.reason}
            </span>
          ) : (
            <div className="flex gap-2">
              <Link href={`/sesiones/${next.id}`} className={clsx("tap inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium", lead ? "bg-white/12 text-white ring-1 ring-white/25 hover:bg-white/20" : "bg-white text-ink hover:bg-indigo-soft")}>
                <ClipboardCheck size={15} /> {lead ? "Preparar" : "Ver"}
              </Link>
              {lead && (
                <Link href={`/sesiones/${next.id}?presentar=1`} className="tap inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-indigo-soft">
                  <Play size={15} /> Presentar
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export interface PendingSession { x: Session; title: string; hint: string; cta: string }

/**
 * Pendientes: lo que hay que hacer ya. Sesiones abiertas, por aprobar o vencidas (solo las que ya se
 * desbloquearon) y los compromisos propios vencidos o de esta semana, que se cumplen desde aquí.
 */
export function PendingCard({ sessions, commitments, today, badge }: {
  sessions: PendingSession[]; commitments: Commitment[]; today: Date; badge: (k: SessionKind) => ReactNode;
}) {
  const MAX = 5;
  const total = sessions.length + commitments.length;
  const shownSessions = sessions.slice(0, MAX);
  const shownCommitments = commitments.slice(0, Math.max(0, MAX - shownSessions.length));
  const rest = total - shownSessions.length - shownCommitments.length;
  const todayIso = today.toISOString().slice(0, 10);
  return (
    <section aria-label="Pendientes" className="card flex min-h-[248px] flex-col overflow-hidden">
      <div className="flex items-baseline justify-between gap-2 px-5 pb-2 pt-4">
        <h2 className="text-[11px] font-medium uppercase tracking-[0.16em] text-indigo">Pendientes</h2>
        {total > 0 && <span className="text-xs tabular-nums text-slate-400">{total}</span>}
      </div>
      {total === 0 ? (
        <EmptyState className="!py-4" tone="done" icon={<CheckCheck size={22} />} title="Todo al día" text="Nada por cerrar ni compromisos por vencer." />
      ) : (
        <ul className="flex-1 space-y-1 px-2.5 pb-2">
          {shownSessions.map(({ x, title, hint, cta }) => (
            <li key={x.id}>
              <Link href={`/sesiones/${x.id}`} className="group flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-amber-soft/50">
                {badge(x.kind)}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{title}</div>
                  <div className="truncate text-xs text-[#9A5B00]">{hint}</div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-slate-500 group-hover:text-ink">{cta} <ArrowRight size={12} /></span>
              </Link>
            </li>
          ))}
          {shownCommitments.map((c) => {
            const late = !!c.dueDate && c.dueDate < todayIso;
            return (
              <li key={c.id} className="flex items-center gap-3 rounded-xl px-2.5 py-2">
                <span className="grid w-9 shrink-0 place-items-center"><DoneCheck c={c} /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm">{c.title}</div>
                  <div className={clsx("truncate text-xs", late ? "text-coral" : "text-slate-400")}>{c.kind === "support" ? "Apoyo · " : ""}{late ? `Venció: ${dueLabel(c.dueDate, today).toLowerCase()}` : `Vence ${dueLabel(c.dueDate, today).toLowerCase()}`}</div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Link href="/compromisos" className="flex items-center justify-center gap-1 border-t border-slate-100 py-2.5 text-xs text-slate-500 transition-colors hover:bg-slate-50 hover:text-ink">
        {rest > 0 ? `Ver ${rest} más en compromisos` : "Ir a compromisos"} <ArrowRight size={12} />
      </Link>
    </section>
  );
}
