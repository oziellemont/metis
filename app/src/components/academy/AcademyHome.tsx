"use client";
/**
 * Portada de mêtis Academy: una pantalla de app, sin portada ni foto.
 * Arriba, tu avance en una línea; abajo, los módulos pendientes y los completados como tarjetas.
 * Cada tarjeta se expande (ExpandFrame) con el detalle y el botón para iniciar.
 * Paleta sobria: tinta y grises; solo la palomita de aprobado usa verde.
 */
import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, ArrowUpRight, Check, Clock, Compass, Eye, Flag, ListChecks, Lock, Map as MapIcon, MessageCircle, RotateCcw, Users, X } from "lucide-react";
import { useMetis } from "@/lib/store";
import { MODULES, PASS_PCT, type Module } from "@/lib/academy/content";
import { isPassed, isUnlocked, nextModule } from "@/lib/academy/progress";
import { ExpandFrame } from "@/components/ui/motion";
import { useAcademy } from "./AcademyProvider";

const ICON: Record<Module["icon"], typeof Compass> = { compass: Compass, users: Users, flag: Flag, message: MessageCircle, map: MapIcon };

type Status = "passed" | "next" | "retry" | "open" | "locked";

export function AcademyHome() {
  const a = useAcademy();
  const s = useMetis();
  const first = s.userOf(s.currentUserId).name.split(" ")[0];
  const next = nextModule(a.progress);
  const pct = Math.round((a.done / a.total) * 100);
  const left = MODULES.filter((m) => !isPassed(a.progress, m.id)).reduce((t, m) => t + m.minutes, 0);

  const statusOf = (m: Module): Status => {
    if (isPassed(a.progress, m.id)) return "passed";
    if (!(a.previewAll || isUnlocked(a.progress, m.id))) return "locked";
    if (a.progress[m.id]?.attempts) return "retry";
    return m.id === next?.id ? "next" : "open";
  };
  const pending = MODULES.filter((m) => !isPassed(a.progress, m.id));
  const done = MODULES.filter((m) => isPassed(a.progress, m.id));

  const [opened, setOpened] = useState<string | null>(null);
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const originOf = useCallback(() => (opened ? refs.current.get(opened)?.getBoundingClientRect() : undefined), [opened]);
  const closeFrame = useCallback(() => setOpened(null), []);
  const openMod = opened ? MODULES.find((m) => m.id === opened) : undefined;

  const card = (m: Module) => (
    <li key={m.id}>
      <ModuleCard m={m} status={statusOf(m)} score={a.progress[m.id]?.bestScore} attempts={a.progress[m.id]?.attempts}
        btnRef={(el) => { if (el) refs.current.set(m.id, el); else refs.current.delete(m.id); }} onOpen={() => setOpened(m.id)} />
    </li>
  );

  return (
    <div className="mx-auto max-w-5xl">
      {/* avance */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(23,26,58,0.04)] sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">Tu avance</div>
            <h1 className="mt-1.5 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
              {a.finished ? <>Terminaste la Academy, {first}</> : a.done === 0 ? <>Hola, {first}. Empecemos</> : <>Vas muy bien, {first}</>}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {a.finished ? "Puedes repasar cualquier módulo cuando quieras." : `${a.done} de ${a.total} módulos completados · unos ${left} min restantes`}
            </p>
          </div>
          {!a.finished && next && (
            <Link href={`/academy/${next.id}`} className="tap inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-ink/90">
              {a.done === 0 && !a.progress[next.id]?.attempts ? "Iniciar" : "Continuar"} módulo {next.n} <ArrowRight size={15} />
            </Link>
          )}
          {a.finished && (
            <Link href="/inicio" className="tap inline-flex items-center gap-2 rounded-full border border-slate-200 px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-slate-50">
              Ir a mi inicio <ArrowRight size={15} />
            </Link>
          )}
        </div>
        <div className="mt-5 flex items-center gap-3">
          <div className="flex flex-1 gap-1.5" aria-label={`${a.done} de ${a.total} módulos`}>
            {MODULES.map((m) => (
              <span key={m.id} className={clsx("h-1.5 flex-1 rounded-full transition-colors duration-500", isPassed(a.progress, m.id) ? "bg-ink" : m.id === next?.id ? "bg-slate-300" : "bg-slate-100")} />
            ))}
          </div>
          <span className="text-xs font-medium tabular-nums text-slate-500">{pct}%</span>
        </div>
        {a.locked && (
          <p className="mt-4 flex items-center gap-2 text-xs text-slate-500"><Lock size={12} className="shrink-0" /> El resto de mêtis se abre al completar los {MODULES.length} módulos.</p>
        )}
        {a.previewAll && s.mode !== "demo" && (
          <p className="mt-4 flex items-center gap-2 text-xs text-slate-500"><Eye size={12} className="shrink-0" /> Modo revisión (admin mêtis): puedes abrir cualquier módulo y la Academy no te bloquea.</p>
        )}
      </section>

      {/* pendientes */}
      {pending.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 px-1 text-sm font-semibold text-ink">Pendientes <span className="ml-1 font-normal text-slate-400">{pending.length}</span></h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{pending.map(card)}</ul>
        </section>
      )}

      {/* completados */}
      {done.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 px-1 text-sm font-semibold text-ink">Completados <span className="ml-1 font-normal text-slate-400">{done.length}</span></h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{done.map(card)}</ul>
        </section>
      )}

      {(s.mode === "demo" || (a.locked && a.canSkip)) && (
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 text-xs text-slate-400">
          {s.mode === "demo" && <span>Modo demo: en la versión real, la Academy es obligatoria la primera vez y bloquea el resto de la plataforma hasta completarla.</span>}
          {s.mode === "demo" && <button onClick={a.resetDemo} className="inline-flex items-center gap-1 whitespace-nowrap hover:text-ink"><RotateCcw size={12} /> Reiniciar avance</button>}
          {a.locked && a.canSkip && <button onClick={a.skip} className="ml-auto underline hover:text-ink">Saltar por esta sesión (solo admin mêtis)</button>}
        </div>
      )}

      {openMod && (
        <ExpandFrame origin={originOf} onClosed={closeFrame} label={`Módulo ${openMod.n}: ${openMod.title}`}>
          {(close) => <ModuleDetail m={openMod} status={statusOf(openMod)} score={a.progress[openMod.id]?.bestScore} attempts={a.progress[openMod.id]?.attempts} onClose={close} />}
        </ExpandFrame>
      )}
    </div>
  );
}

function StatusTag({ status, score, attempts }: { status: Status; score?: number; attempts?: number }) {
  if (status === "passed") return <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink"><span className="grid h-4 w-4 place-items-center rounded-full bg-mint text-white"><Check size={10} strokeWidth={3.5} /></span>Aprobado · {score}%</span>;
  if (status === "locked") return <span className="inline-flex items-center gap-1 text-xs text-slate-400"><Lock size={12} /> Bloqueado</span>;
  if (status === "retry") return <span className="text-xs text-slate-500">Intento {attempts} · {score}%</span>;
  if (status === "next") return <span className="rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-medium text-white">Siguiente</span>;
  return <span className="text-xs text-slate-400">Disponible</span>;
}

function ModuleCard({ m, status, score, attempts, btnRef, onOpen }: {
  m: Module; status: Status; score?: number; attempts?: number; btnRef: (el: HTMLButtonElement | null) => void; onOpen: () => void;
}) {
  const Icon = ICON[m.icon];
  const locked = status === "locked";
  return (
    <button type="button" ref={btnRef} onClick={onOpen} aria-label={`Ver módulo ${m.n}: ${m.title}`}
      className={clsx("group flex h-full w-full flex-col rounded-2xl border bg-white p-5 text-left transition-all duration-300 active:scale-[.985]",
        status === "next" ? "border-ink/80 shadow-card" : "border-slate-200/80 shadow-[0_1px_2px_rgba(23,26,58,0.04)] hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-card")}>
      <div className="flex items-start justify-between gap-2">
        <span className={clsx("grid h-10 w-10 place-items-center rounded-xl", locked ? "bg-slate-50 text-slate-300" : "bg-slate-100 text-ink")}><Icon size={18} strokeWidth={1.8} /></span>
        <ArrowUpRight size={16} className="text-slate-300 transition-colors group-hover:text-ink" />
      </div>
      <div className="mt-4 text-[11px] font-medium uppercase tracking-[0.16em] text-slate-400">Módulo {m.n}</div>
      <div className={clsx("mt-1 text-[15px] font-semibold leading-snug tracking-tight", locked ? "text-slate-500" : "text-ink")}>{m.title}</div>
      <p className="mb-4 mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-slate-500">{m.subtitle}</p>
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-500"><Clock size={12} className="text-slate-400" /> {m.minutes} min</span>
        <StatusTag status={status} score={score} attempts={attempts} />
      </div>
    </button>
  );
}

function ModuleDetail({ m, status, score, attempts, onClose }: { m: Module; status: Status; score?: number; attempts?: number; onClose: () => void }) {
  const Icon = ICON[m.icon];
  const locked = status === "locked";
  const prev = MODULES.find((x) => x.n === m.n - 1);
  const cta = status === "passed" ? "Repasar módulo" : status === "retry" ? "Reintentar módulo" : "Iniciar módulo";
  return (
    <div className="flex min-h-full flex-col bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-8">
        <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">Academy · Módulo {m.n} de {MODULES.length}</span>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="tap grid h-9 w-9 place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-ink"><X size={18} /></button>
      </div>

      <div className="mx-auto w-full max-w-3xl flex-1 px-6 py-10 sm:px-8 sm:py-14">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-ink"><Icon size={24} strokeWidth={1.7} /></span>
        <h2 className="mt-6 text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">{m.title}</h2>
        <p className="mt-4 text-[17px] leading-relaxed text-slate-600">{m.subtitle}</p>

        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-500">
          <span className="inline-flex items-center gap-1.5"><Clock size={14} className="text-slate-400" /> {m.minutes} min</span>
          <span className="inline-flex items-center gap-1.5"><ListChecks size={14} className="text-slate-400" /> {m.quiz.length} preguntas al final</span>
          <span>Apruebas con {PASS_PCT}%</span>
        </div>

        <div className="mt-10">
          <div className="mb-3 text-[11px] font-medium uppercase tracking-[0.16em] text-slate-400">Lo que vas a aprender</div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {m.topics.map((t, i) => (
              <li key={t} className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3 text-[15px] text-ink">
                <span className="text-xs font-medium tabular-nums text-slate-400">{String(i + 1).padStart(2, "0")}</span>{t}
              </li>
            ))}
          </ul>
        </div>

        {(status === "passed" || status === "retry") && (
          <p className="mt-8 text-sm text-slate-500">
            {status === "passed" ? <>Ya lo aprobaste con <b className="font-semibold text-ink">{score}%</b>. Puedes repasarlo cuando quieras.</>
              : <>Llevas {attempts} {attempts === 1 ? "intento" : "intentos"}; tu mejor resultado es <b className="font-semibold text-ink">{score}%</b>. Necesitas {PASS_PCT}% para aprobar.</>}
          </p>
        )}
      </div>

      <div className="sticky bottom-0 border-t border-slate-100 bg-white/95 px-6 py-4 backdrop-blur sm:px-8">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-slate-500">{locked && prev ? <span className="inline-flex items-center gap-1.5"><Lock size={13} /> Se abre al aprobar el módulo {prev.n}</span> : "Tu avance se guarda solo: puedes salir y retomarlo."}</span>
          {locked
            ? <button type="button" disabled className="inline-flex cursor-not-allowed items-center gap-2 rounded-full bg-slate-100 px-6 py-3 text-sm font-medium text-slate-400">Iniciar módulo</button>
            : <Link href={`/academy/${m.id}`} className="tap inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-ink/90">{cta} <ArrowRight size={15} /></Link>}
        </div>
      </div>
    </div>
  );
}

