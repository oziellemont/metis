"use client";
/**
 * Encabezado de Sesiones: a la izquierda (70 %) la próxima sesión, lo más importante; a la derecha
 * (30 %) un carrusel con los tipos de sesión. Al picar un tipo, la tarjeta crece a pantalla completa
 * (el mismo efecto del Mapa de alineación) y explica para qué es, qué se platica y qué debe salir.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import clsx from "clsx";
import { ArrowUpRight, CalendarClock, CalendarPlus, ChevronLeft, ChevronRight, ClipboardCheck, Clock, Flag, MapPin, MessageCircle, Play, Target, Users, X } from "lucide-react";
import { AvatarGroup, ExpandFrame } from "@/components/ui/motion";
import { cadenceOf, type CadenceDef } from "@/lib/sessions/cadence";
import type { Session, SessionKind, User } from "@/lib/domain/types";
import { sessionDateLabel, sessionTitle } from "@/lib/sessions/logic";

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

export function NextSessionCard({ next, people, lead, metrics, bossName, onSchedule }: {
  next: Session | undefined; people: User[]; lead: boolean;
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
        </div>
      </div>
    </section>
  );
}

/** Carrusel de tipos de sesión: una tarjeta a la vez, con flechas, puntos y deslizar en celular. */
export function KindCarousel({ kinds }: { kinds: SessionKind[] }) {
  const [i, setI] = useState(0);
  const [opened, setOpened] = useState<SessionKind | null>(null);
  const refs = useRef(new Map<SessionKind, HTMLButtonElement>());
  const touch = useRef<number | null>(null);
  const n = kinds.length;
  const go = useCallback((d: number) => setI((x) => (x + d + n) % n), [n]);
  useEffect(() => { if (i >= n) setI(0); }, [i, n]);
  const originOf = useCallback(() => refs.current.get(opened ?? "rv")?.getBoundingClientRect(), [opened]);
  const closeFrame = useCallback(() => setOpened(null), []);

  return (
    <section aria-label="Tipos de sesión" aria-roledescription="carrusel" className="card relative flex min-h-[248px] flex-col overflow-hidden">
      <div className="flex items-center justify-between px-5 pb-2 pt-4">
        <div>
          <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-indigo">Tipos de sesión</div>
          <div className="text-xs text-slate-400">Pica para ver de qué trata</div>
        </div>
        <div className="flex gap-1">
          <button type="button" onClick={() => go(-1)} aria-label="Anterior" className="tap grid h-7 w-7 place-items-center rounded-full text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-ink"><ChevronLeft size={15} /></button>
          <button type="button" onClick={() => go(1)} aria-label="Siguiente" className="tap grid h-7 w-7 place-items-center rounded-full text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-ink"><ChevronRight size={15} /></button>
        </div>
      </div>

      <div className="relative flex flex-1 px-5"
        onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => { if (touch.current === null) return; const dx = e.changedTouches[0].clientX - touch.current; touch.current = null; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); }}
        onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}>
        <div className="relative w-full overflow-hidden rounded-xl">
        <div className="kind-track flex h-full" style={{ transform: `translateX(-${i * 100}%)` }}>
          {kinds.map((k, idx) => {
            const c = cadenceOf(k);
            return (
              <div key={k} className="h-full w-full shrink-0" aria-hidden={idx !== i} role="group" aria-roledescription="diapositiva" aria-label={`${idx + 1} de ${n}`}>
                <button type="button" tabIndex={idx === i ? 0 : -1} ref={(el) => { if (el) refs.current.set(k, el); else refs.current.delete(k); }}
                  onClick={() => setOpened(k)} aria-label={`Ver de qué trata ${c.name}`}
                  className="group relative isolate flex h-full min-h-[150px] w-full flex-col justify-end overflow-hidden rounded-xl p-4 text-left text-white transition-transform duration-300 hover:-translate-y-0.5 active:scale-[.98]">
                  <Image src={KIND_PHOTO[k]} alt="" fill sizes="(min-width: 1024px) 28vw, 100vw" className="-z-10 object-cover transition-transform duration-700 group-hover:scale-105" />
                  <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0E1030] via-[#0E1030]/70 to-[#0E1030]/10" />
                  <span className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white/15 backdrop-blur transition group-hover:bg-white group-hover:text-ink"><ArrowUpRight size={16} /></span>
                  <span className="absolute left-4 top-3.5 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-medium backdrop-blur">{c.frequency} · {c.duration}</span>
                  <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/70">{k === "rv" ? "1 a 1" : k === "wtw" || k === "wtm" ? c.name : c.short}</span>
                  <span className="text-xl font-semibold leading-tight">{k === "wtw" || k === "wtm" ? c.long : c.name}</span>
                  <span className="mt-1 line-clamp-2 text-[13px] text-white/75">{c.purpose}</span>
                </button>
              </div>
            );
          })}
        </div>
        </div>
      </div>

      <div className="flex items-center justify-center gap-1.5 py-3">
        {kinds.map((k, idx) => (
          <button key={k} type="button" onClick={() => setI(idx)} aria-label={`Ir a ${cadenceOf(k).name}`} aria-current={idx === i}
            className={clsx("h-1.5 rounded-full transition-all duration-300", idx === i ? "w-5 bg-indigo" : "w-1.5 bg-slate-300 hover:bg-slate-400")} />
        ))}
      </div>

      {opened && (
        <ExpandFrame origin={originOf} onClosed={closeFrame} label={`Qué es ${cadenceOf(opened).name}`}>
          {(close) => <KindDetail c={cadenceOf(opened)} onClose={close} />}
        </ExpandFrame>
      )}
    </section>
  );
}

/** Detalle de un tipo: para qué es, qué se platica y qué debe salir. Sencillo. */
function KindDetail({ c, onClose }: { c: CadenceDef; onClose: () => void }) {
  return (
    <div className="flex min-h-full flex-col">
      <div className="relative isolate min-h-[260px] overflow-hidden bg-[#0E1030] px-6 pb-8 pt-6 text-white sm:px-12 sm:pb-10">
        <Image src={KIND_PHOTO[c.kind]} alt="" fill sizes="100vw" className="-z-10 object-cover" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0E1030] via-[#0E1030]/65 to-[#0E1030]/10" />
        <div className="flex justify-end">
          <button type="button" onClick={onClose} aria-label="Cerrar" className="tap grid h-10 w-10 place-items-center rounded-full bg-white/15 backdrop-blur hover:bg-white hover:text-ink"><X size={18} /></button>
        </div>
        <div className="mx-auto mt-10 max-w-4xl">
          <div className="text-[12px] font-medium uppercase tracking-[0.2em] text-white/70">{c.frequency} · {c.duration}</div>
          <h2 className="mt-2 text-4xl font-light tracking-tight sm:text-5xl">{c.name}{c.long !== c.name && <span className="font-semibold"> · {c.long}</span>}</h2>
        </div>
      </div>

      <div className="mx-auto w-full max-w-4xl flex-1 px-6 py-10 sm:px-12">
        <div className="grid gap-8 md:grid-cols-[1.1fr_1fr]">
          <div>
            <Block icon={<Target size={16} />} title="Objetivo">
              <p className="text-xl font-light leading-relaxed text-ink">{c.purpose}</p>
            </Block>
            <Block icon={<Flag size={16} />} title="Qué debe salir">
              <p className="text-[15px] leading-relaxed text-slate-600">{c.expected}</p>
            </Block>
            <Block icon={<Users size={16} />} title="Quiénes participan">
              <p className="text-[15px] text-slate-600">{c.participants}</p>
            </Block>
          </div>
          <div>
            <Block icon={<MessageCircle size={16} />} title="Qué se platica">
              <ol className="space-y-2">
                {c.agenda.map((a, i) => (
                  <li key={a} className="flex items-start gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[15px] text-ink">
                    <span className="mt-px w-5 shrink-0 text-sm font-semibold tabular-nums text-indigo">{i + 1}</span>{a}
                  </li>
                ))}
              </ol>
            </Block>
            {c.questions.length > 0 && (
              <Block icon={<MessageCircle size={16} />} title="Preguntas que guían">
                <ul className="space-y-1.5">
                  {c.questions.map((q) => <li key={q} className="border-l-2 border-indigo/30 pl-3 text-[15px] italic text-slate-600">{q}</li>)}
                </ul>
              </Block>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Block({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="mb-7">
      <div className="mb-2 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-indigo">{icon}{title}</div>
      {children}
    </div>
  );
}
