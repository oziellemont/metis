"use client";
/**
 * Portada de mêtis Academy con la misma composición que el Índice de Alineación:
 * foto de montaña a todo lo ancho con la bienvenida y el avance, y abajo fondo blanco con los módulos
 * en una lista numerada (01 · 02 · …) con resalte que se desliza entre filas.
 */
import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, Check, Clock, Eye, Lock, RotateCcw } from "lucide-react";
import { useMetis } from "@/lib/store";
import { MODULES, TOTAL_MINUTES } from "@/lib/academy/content";
import { isPassed, isUnlocked, nextModule } from "@/lib/academy/progress";
import { Aparece } from "@/components/site/sitio/Aparece";
import { useAcademy } from "./AcademyProvider";

export function AcademyHome() {
  const a = useAcademy();
  const s = useMetis();
  const me = s.userOf(s.currentUserId);
  const first = me.name.split(" ")[0];
  const next = nextModule(a.progress);
  const pct = Math.round((a.done / a.total) * 100);

  return (
    <div>
      {/* portada con foto */}
      <section className="relative isolate flex min-h-[460px] items-end overflow-hidden bg-[#0E1030] text-white lg:min-h-[540px]">
        <Image src="/sitio/cumbre-nevada.webp" alt="" fill priority sizes="100vw" className="sitio-zoom -z-20 object-cover" style={{ objectPosition: "center 45%" }} />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0E1030]/90 via-[#0E1030]/45 to-[#0E1030]/30" />
        <div className="mx-auto grid w-full max-w-6xl items-end gap-10 px-6 pb-12 pt-24 md:grid-cols-[1.5fr_1fr] lg:px-10 lg:pb-16">
          <div>
            <Aparece><div className="text-[12px] font-medium uppercase tracking-[0.22em] text-white/70">mêtis Academy</div></Aparece>
            <Aparece retraso={80}>
              <h1 className="mt-5 max-w-3xl text-[2.2rem] font-light leading-[1.1] tracking-tight sm:text-5xl">
                {a.finished
                  ? <>¡Listo, {first}! <span className="font-semibold">Ya hablas el idioma de la alineación.</span></>
                  : <>Bienvenido, {first}. <span className="font-semibold">Antes de empezar, aprendamos juntos.</span></>}
              </h1>
            </Aparece>
            <Aparece retraso={160}>
              <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-white/80">
                {a.finished
                  ? "Completaste los módulos. Puedes volver a repasarlos cuando quieras."
                  : `${MODULES.length} módulos cortos (unos ${TOTAL_MINUTES} minutos) sobre alineación estratégica, equipos, liderazgo y revisiones 1 a 1 y de equipo, y un tour por la plataforma. Al terminar se desbloquea tu acceso completo a mêtis.`}
              </p>
            </Aparece>
            <Aparece retraso={240}>
              {!a.finished && next && (
                <Link href={`/academy/${next.id}`} className="group mt-8 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-[15px] font-medium text-ink transition-colors hover:bg-indigo-soft">
                  {a.done === 0 ? "Empezar" : "Continuar"} con el módulo {next.n} <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              )}
              {a.finished && (
                <Link href="/inicio" className="group mt-8 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-[15px] font-medium text-ink transition-colors hover:bg-indigo-soft">
                  Ir a mi inicio <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              )}
            </Aparece>
          </div>
          <Aparece retraso={200} className="flex md:justify-end">
            <div className="w-full rounded-2xl bg-white/10 p-5 backdrop-blur md:w-60">
              <div className="flex items-baseline justify-between"><span className="text-xs text-white/60">Tu avance</span><span className="text-sm font-semibold tabular-nums">{a.done} de {a.total}</span></div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-gradient-to-r from-mint to-mint-light transition-all duration-700" style={{ width: `${pct}%` }} /></div>
              <div className="mt-4 flex justify-between">
                {MODULES.map((m) => <span key={m.id} className={clsx("grid h-8 w-8 place-items-center rounded-full text-xs font-semibold", isPassed(a.progress, m.id) ? "bg-mint text-white" : m.id === next?.id ? "bg-white text-indigo" : "bg-white/10 text-white/50")}>{isPassed(a.progress, m.id) ? <Check size={14} strokeWidth={3} /> : m.n}</span>)}
              </div>
            </div>
          </Aparece>
        </div>
      </section>

      {/* módulos sobre blanco */}
      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-16 lg:grid-cols-[0.8fr_1.4fr] lg:gap-20 lg:px-10 lg:py-24">
          <Aparece>
            <div className="text-[12px] font-medium uppercase tracking-[0.22em] text-indigo">Tu ruta</div>
            <h2 className="mt-5 text-3xl font-light leading-[1.15] tracking-tight sm:text-[2.4rem]">Cinco módulos, <span className="font-semibold">un mismo idioma.</span></h2>
            <p className="mt-5 text-[16px] leading-relaxed text-slate-600">Cada módulo se abre al aprobar el anterior. Tu avance se guarda solo: puedes salir a la mitad y retomarlo donde te quedaste.</p>
            {a.locked && (
              <p className="mt-6 flex items-start gap-2.5 border-l-2 border-indigo pl-4 text-sm leading-relaxed text-ink">
                <Lock size={15} className="mt-0.5 shrink-0 text-indigo" /> El resto de mêtis se desbloquea al aprobar los {MODULES.length} módulos.
              </p>
            )}
            {a.previewAll && s.mode !== "demo" && (
              <p className="mt-6 flex items-start gap-2.5 border-l-2 border-mint pl-4 text-sm leading-relaxed text-ink">
                <Eye size={15} className="mt-0.5 shrink-0 text-sob" /> <span><b>Modo revisión (admin mêtis):</b> puedes abrir cualquier módulo sin seguir el orden y la Academia no te bloquea la plataforma.</span>
              </p>
            )}
          </Aparece>
          <ModuleList next={next?.id} />
        </div>

        {(s.mode === "demo" || (a.locked && a.canSkip)) && (
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-6 py-6 text-xs text-slate-400 lg:px-10">
            {s.mode === "demo" && <span>Modo demo: en la versión real, la Academia es obligatoria la primera vez y bloquea el resto de la plataforma hasta completarla.</span>}
            {s.mode === "demo" && <button onClick={a.resetDemo} className="inline-flex items-center gap-1 whitespace-nowrap hover:text-ink"><RotateCcw size={12} /> Reiniciar avance</button>}
            {a.locked && a.canSkip && <button onClick={a.skip} className="ml-auto underline hover:text-ink">Saltar por esta sesión (solo admin mêtis)</button>}
          </div>
        )}
      </section>
    </div>
  );
}

/** Lista numerada de módulos con un resalte que se desliza a la fila bajo el cursor. */
function ModuleList({ next }: { next?: string }) {
  const a = useAcademy();
  const wrap = useRef<HTMLOListElement>(null);
  const [hover, setHover] = useState<{ y: number; h: number } | null>(null);
  const [glide, setGlide] = useState(false);
  const enter = (el: HTMLElement) => {
    const box = wrap.current?.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (!box) return;
    setGlide(!!hover);
    setHover({ y: r.top - box.top, h: r.height });
  };

  return (
    <ol ref={wrap} onMouseLeave={() => { setHover(null); setGlide(false); }} className="relative border-y border-slate-200">
      {hover && (
        <span aria-hidden className={clsx("pointer-events-none absolute -inset-x-4 top-0 rounded-2xl bg-indigo-soft/60", glide && "card-glide")}
          style={{ transform: `translateY(${hover.y}px)`, height: hover.h }} />
      )}
      {MODULES.map((m, k) => {
        const passed = isPassed(a.progress, m.id);
        const open = a.previewAll || isUnlocked(a.progress, m.id);
        const current = m.id === next;
        const p = a.progress[m.id];
        const row = (
          <div className={clsx("relative grid grid-cols-[3rem_1fr] gap-4 py-7 sm:grid-cols-[3rem_1fr_auto]", !open && "opacity-50")}>
            <span className={clsx("pt-1 text-sm tabular-nums", passed ? "text-sob" : "text-indigo")}>
              {passed ? <span className="grid h-6 w-6 place-items-center rounded-full bg-mint text-white"><Check size={13} strokeWidth={3} /></span> : String(m.n).padStart(2, "0")}
            </span>
            <div className="min-w-0">
              <h3 className="text-xl font-medium leading-snug text-ink">{m.title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600">{m.subtitle}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5"><Clock size={12} /> {m.minutes} min · {m.quiz.length} preguntas</span>
                <span className="hidden sm:inline">{m.topics.join(" · ")}</span>
              </div>
            </div>
            <div className="col-start-2 flex items-center gap-3 sm:col-start-auto sm:flex-col sm:items-end sm:justify-between">
              {passed ? <span className="chip bg-mint-soft text-sob">Aprobado · {p?.bestScore}%</span>
                : !open ? <span className="chip bg-slate-100 text-slate-500"><Lock size={11} className="mr-1" /> Bloqueado</span>
                : p?.attempts ? <span className="chip bg-amber-soft text-amber">Intento {p.attempts} · {p.bestScore}%</span>
                : current ? <span className="chip bg-indigo text-white">Siguiente</span> : <span />}
              {open && (
                <span className="inline-flex items-center gap-1 text-sm font-medium text-indigo">
                  {passed ? "Repasar" : p?.attempts ? "Reintentar" : "Empezar"} <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
                </span>
              )}
            </div>
          </div>
        );
        return (
          <Aparece key={m.id} como="li" retraso={k * 80} className={clsx(k > 0 && "border-t border-slate-200")}>
            {open
              ? <Link href={`/academy/${m.id}`} onMouseEnter={(e) => enter(e.currentTarget)} onFocus={(e) => enter(e.currentTarget)} className="group block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-indigo/40">{row}</Link>
              : <div aria-disabled onMouseEnter={(e) => enter(e.currentTarget)}>{row}</div>}
          </Aparece>
        );
      })}
    </ol>
  );
}
