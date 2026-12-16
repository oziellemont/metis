"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, Check, RotateCcw, Trophy, X, Sparkles, Lock } from "lucide-react";
import { MODULES, PASS_PCT, type Module } from "@/lib/academy/content";
import { gradeQuiz, isUnlocked, shuffledOrder } from "@/lib/academy/progress";
import { useMetis } from "@/lib/store";
import { Layer } from "@/components/ui/motion";
import { Logo } from "@/components/ui/Logo";
import { BlockView, OptionList } from "./Blocks";
import { useAcademy } from "./AcademyProvider";

type Phase = { k: "learn"; i: number } | { k: "quizIntro" } | { k: "quiz"; i: number } | { k: "result" };

export function ModulePlayer({ mod }: { mod: Module }) {
  const a = useAcademy();
  const router = useRouter();
  const s = useMetis();
  const posKey = `metis-academy-pos-${s.currentUserId}-${mod.id}`;
  const saved = useRef<Saved | null | undefined>(undefined);
  if (saved.current === undefined) saved.current = readSaved(posKey, mod);
  const [phase, setPhase] = useState<Phase>(() => saved.current?.phase ?? { k: "learn", i: 0 });
  const [ready, setReady] = useState(false);
  const [answers, setAnswers] = useState<(number | null)[]>(() => saved.current?.answers ?? mod.quiz.map(() => null));
  const [attempt, setAttempt] = useState(() => saved.current?.attempt ?? 1);
  const scroller = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const onReady = useCallback((ok: boolean) => setReady(ok), []);
  const orders = useMemo(() => mod.quiz.map((q, i) => shuffledOrder(q.options.length, attempt * 31 + i * 7 + mod.n)), [mod, attempt]);
  const nextMod = MODULES.find((m) => m.n === mod.n + 1);
  const unlocked = a.previewAll || isUnlocked(a.progress, mod.id);

  useEffect(() => { scroller.current?.scrollTo({ top: 0, behavior: "smooth" }); }, [phase]);

  // Guarda dónde te quedaste: al salir y volver, el módulo retoma en la misma tarjeta o pregunta.
  useEffect(() => {
    try {
      if (phase.k === "result") localStorage.removeItem(posKey);
      else localStorage.setItem(posKey, JSON.stringify({ phase, answers, attempt } satisfies Saved));
    } catch { /* sin almacenamiento: no pasa nada */ }
  }, [phase, answers, attempt, posKey]);

  // Pantalla completa: la página de atrás no se desplaza mientras el módulo está abierto.
  useEffect(() => {
    const root = document.documentElement, prev = root.style.overflow;
    root.style.overflow = "hidden";
    return () => { root.style.overflow = prev; };
  }, []);

  const exit = useCallback(() => router.push("/academy"), [router]);
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  // Teclado: → / Enter para avanzar cuando se puede.
  const total = mod.blocks.length + mod.quiz.length + 1;
  const pos = phase.k === "learn" ? phase.i : phase.k === "quizIntro" ? mod.blocks.length : phase.k === "quiz" ? mod.blocks.length + 1 + phase.i : total;
  const pct = Math.round((pos / total) * 100);

  if (!mounted) return null;
  if (a.ready && !unlocked) {
    return (
      <div className="card p-8 max-w-lg mx-auto text-center">
        <span className="mx-auto h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 grid place-items-center"><Lock size={20} /></span>
        <h2 className="mt-4 text-lg font-semibold">Este módulo aún está bloqueado</h2>
        <p className="mt-1 text-sm text-slate-500">Completa primero el módulo {mod.n - 1}. Los módulos se abren en orden.</p>
        <Link href="/academy" className="btn-primary mt-6">Volver a mêtis Academy</Link>
      </div>
    );
  }

  const nextLearn = () => {
    if (phase.k !== "learn") return;
    setReady(false);
    if (phase.i < mod.blocks.length - 1) setPhase({ k: "learn", i: phase.i + 1 });
    else setPhase({ k: "quizIntro" });
  };
  const prevLearn = () => { if (phase.k === "learn" && phase.i > 0) { setPhase({ k: "learn", i: phase.i - 1 }); } };

  keyRef.current = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement;
    if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA")) return;
    if (e.key === "Escape") exit();
    if (phase.k === "learn" && e.key === "ArrowRight" && ready) nextLearn();
    if (phase.k === "learn" && e.key === "ArrowLeft") prevLearn();
  };

  const pick = (qi: number, oi: number) => setAnswers((x) => x.map((v, i) => (i === qi ? oi : v)));
  const finishQuiz = () => {
    const g = gradeQuiz(mod.quiz, answers.map((x) => x ?? -1));
    a.saveAttempt(mod.id, g.pct, g.passed);
    setPhase({ k: "result" });
  };
  const retry = () => { setAnswers(mod.quiz.map(() => null)); setAttempt((n) => n + 1); setPhase({ k: "quiz", i: 0 }); };
  const grade = gradeQuiz(mod.quiz, answers.map((x) => x ?? -1));

  return (
    <Layer stage={false}>
    <div className="fixed inset-0 z-[70] flex flex-col bg-[#0E1030] text-white" role="dialog" aria-label={`mêtis Academy · Módulo ${mod.n}: ${mod.title}`}>
      <Image src="/sitio/cumbre-nevada.webp" alt="" fill priority sizes="100vw" className="sitio-zoom object-cover" style={{ objectPosition: "center 45%" }} />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0E1030] via-[#0E1030]/60 to-[#0E1030]/35" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#1E1670]/60 via-transparent to-transparent" />

      {/* barra superior */}
      <div className="relative flex items-center gap-4 px-5 py-4 text-sm sm:px-10">
        <Logo variant="mono" height={22} />
        <span className="hidden h-4 w-px bg-white/25 sm:block" />
        <span className="hidden truncate text-[13px] text-white/70 sm:block">Academy · Módulo {mod.n} de {MODULES.length} · {mod.title}</span>
        <div className="ml-auto hidden w-40 items-center gap-2 md:flex">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-gradient-to-r from-mint to-mint-light transition-all duration-500" style={{ width: `${phase.k === "result" ? 100 : pct}%` }} /></div>
          <span className="text-[12px] tabular-nums text-white/50">{phase.k === "result" ? 100 : pct}%</span>
        </div>
        <button onClick={exit} className="ml-auto inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] text-white/70 transition-colors hover:bg-white/10 hover:text-white md:ml-2" aria-label="Salir del módulo (tu avance se guarda)"><X size={15} /> Salir</button>
      </div>
      <div className="relative h-0.5 bg-white/10 md:hidden"><div className="h-full bg-mint transition-all duration-500" style={{ width: `${phase.k === "result" ? 100 : pct}%` }} /></div>

      <div ref={scroller} className="relative flex-1 overflow-y-auto overflow-x-hidden px-4 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto w-full max-w-3xl">
      <div className="academy-in flex min-h-[min(560px,calc(100vh-10rem))] flex-col rounded-3xl bg-white p-6 text-ink sm:p-10">
        {phase.k === "learn" && (
          <>
            <div key={phase.i} className="academy-in flex-1"><BlockView block={mod.blocks[phase.i]} onReady={onReady} /></div>
            <div className="mt-8 flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
              <button onClick={prevLearn} disabled={phase.i === 0} className="btn-ghost !px-3 disabled:opacity-0"><ArrowLeft size={14} /> Atrás</button>
              <div className="hidden sm:flex gap-1.5">{mod.blocks.map((_, i) => <span key={i} className={clsx("h-1.5 rounded-full transition-all", i === phase.i ? "w-5 bg-indigo" : i < phase.i ? "w-1.5 bg-indigo/40" : "w-1.5 bg-slate-200")} />)}</div>
              <button onClick={nextLearn} disabled={!ready} className="btn-primary" title={!ready ? "Completa la interacción para continuar" : ""}>
                {phase.i === mod.blocks.length - 1 ? "Ir al quiz" : "Continuar"} <ArrowRight size={14} />
              </button>
            </div>
            {!ready && <p className="mt-2 text-right text-[11px] text-slate-400">{hintFor(mod.blocks[phase.i].kind)}</p>}
          </>
        )}

        {phase.k === "quizIntro" && (
          <div className="academy-in flex-1 flex flex-col items-center justify-center text-center">
            <span className="h-14 w-14 rounded-2xl bg-indigo-soft text-indigo grid place-items-center"><Sparkles size={24} /></span>
            <h2 className="mt-5 text-2xl font-semibold">Quiz del módulo</h2>
            <p className="mt-2 text-slate-500 max-w-md">{mod.quiz.length} preguntas de situaciones reales. Cada respuesta te explica el porqué. Necesitas <strong className="text-ink">{PASS_PCT}%</strong> para aprobar; si no, puedes reintentarlo las veces que quieras.</p>
            <button onClick={() => setPhase({ k: "quiz", i: 0 })} className="btn-primary mt-7">Empezar quiz <ArrowRight size={14} /></button>
            <button onClick={() => setPhase({ k: "learn", i: mod.blocks.length - 1 })} className="mt-3 text-xs text-slate-400 hover:text-ink">Repasar la lectura</button>
          </div>
        )}

        {phase.k === "quiz" && (
          <>
            <div key={`${attempt}-${phase.i}`} className="academy-in flex-1">
              <div className="flex items-center justify-between">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo">Pregunta {phase.i + 1} de {mod.quiz.length}</div>
                <div className="flex gap-1">{mod.quiz.map((q, i) => {
                  const v = answers[i];
                  return <span key={i} className={clsx("h-2 w-2 rounded-full", v === null ? (i === phase.i ? "bg-indigo" : "bg-slate-200") : q.options[v].correct ? "bg-mint" : "bg-coral")} />;
                })}</div>
              </div>
              <h2 className="mt-3 text-lg sm:text-xl font-semibold text-ink leading-snug">{mod.quiz[phase.i].q}</h2>
              <div className="mt-5"><OptionList options={mod.quiz[phase.i].options} order={orders[phase.i]} picked={answers[phase.i]} onPick={(oi) => pick(phase.i, oi)} /></div>
            </div>
            <div className="mt-8 flex justify-end border-t border-slate-100 pt-5">
              {phase.i < mod.quiz.length - 1
                ? <button className="btn-primary" disabled={answers[phase.i] === null} onClick={() => setPhase({ k: "quiz", i: phase.i + 1 })}>Siguiente <ArrowRight size={14} /></button>
                : <button className="btn-primary" disabled={answers[phase.i] === null} onClick={finishQuiz}>Ver resultado <ArrowRight size={14} /></button>}
            </div>
          </>
        )}

        {phase.k === "result" && (
          <div className="academy-in flex-1 flex flex-col items-center text-center">
            <ScoreRing pct={grade.pct} passed={grade.passed} />
            {grade.passed ? (
              <>
                <h2 className="mt-5 text-2xl font-semibold">{a.finished ? "¡Completaste mêtis Academy!" : "¡Módulo aprobado!"}</h2>
                <p className="mt-2 text-slate-500 max-w-md">{grade.correct} de {grade.total} correctas. {a.finished ? "Tu acceso completo a mêtis ya está desbloqueado." : nextMod ? `Se desbloqueó el módulo ${nextMod.n}: ${nextMod.title}.` : ""}</p>
                {a.finished && <Confetti />}
                <div className="mt-7 flex flex-wrap justify-center gap-2">
                  {a.finished
                    ? <button onClick={() => router.push("/inicio")} className="btn-primary">Entrar a mêtis <ArrowRight size={14} /></button>
                    : nextMod && <button onClick={() => router.push(`/academy/${nextMod.id}`)} className="btn-primary">Siguiente módulo <ArrowRight size={14} /></button>}
                  <button onClick={exit} className="btn-ghost">Volver a Academy</button>
                </div>
              </>
            ) : (
              <>
                <h2 className="mt-5 text-2xl font-semibold">Casi lo tienes</h2>
                <p className="mt-2 text-slate-500 max-w-md">{grade.correct} de {grade.total} correctas. Necesitas {PASS_PCT}% para aprobar. Revisa abajo en qué fallaste y vuelve a intentarlo (las opciones cambian de orden).</p>
                <div className="mt-7 flex flex-wrap justify-center gap-2">
                  <button onClick={retry} className="btn-primary"><RotateCcw size={14} /> Reintentar quiz</button>
                  <button onClick={() => { setPhase({ k: "learn", i: 0 }); setAnswers(mod.quiz.map(() => null)); setAttempt((n) => n + 1); }} className="btn-ghost">Repasar el módulo</button>
                </div>
              </>
            )}
            <div className="mt-9 w-full text-left space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Repaso</div>
              {mod.quiz.map((q, i) => {
                const ok = answers[i] !== null && q.options[answers[i]!].correct;
                const right = q.options.find((o) => o.correct)!;
                return (
                  <div key={i} className="flex gap-3 rounded-xl border border-slate-100 px-4 py-3">
                    <span className={clsx("h-5 w-5 shrink-0 rounded-full grid place-items-center mt-0.5", ok ? "bg-mint text-white" : "bg-coral text-white")}>{ok ? <Check size={11} strokeWidth={3} /> : <X size={11} strokeWidth={3} />}</span>
                    <div className="text-sm"><div className="font-medium text-ink leading-snug">{q.q}</div>{(!ok || grade.passed) && <div className="mt-1 text-[13px] text-slate-500 leading-snug"><span className="text-sob font-medium">{right.text}.</span> {right.why}</div>}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <p className="mt-4 text-center text-xs text-white/50">Tu avance se guarda solo. Puedes salir y retomarlo donde te quedaste.</p>
      </div>
      </div>
    </div>
    </Layer>
  );
}

interface Saved { phase: Phase; answers: (number | null)[]; attempt: number }

/** Lee dónde se quedó la persona en este módulo; si el contenido cambió, empieza de nuevo. */
function readSaved(key: string, mod: Module): Saved | null {
  if (typeof window === "undefined") return null;
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null") as Saved | null;
    if (!v || !v.phase || !Array.isArray(v.answers) || v.answers.length !== mod.quiz.length) return null;
    const p = v.phase;
    if (p.k === "learn" && !(p.i >= 0 && p.i < mod.blocks.length)) return null;
    if (p.k === "quiz" && !(p.i >= 0 && p.i < mod.quiz.length)) return null;
    if (p.k !== "learn" && p.k !== "quiz" && p.k !== "quizIntro") return null;
    return { phase: p, answers: v.answers, attempt: Number(v.attempt) || 1 };
  } catch { return null; }
}

function hintFor(kind: string) {
  return kind === "reveal" ? "Toca cada elemento para continuar" : kind === "flow" ? "Avanza todos los pasos para continuar" : kind === "check" ? "Elige una respuesta para continuar" : "";
}

function ScoreRing({ pct, passed }: { pct: number; passed: boolean }) {
  const [v, setV] = useState(0);
  useEffect(() => { const t = setTimeout(() => setV(pct), 80); return () => clearTimeout(t); }, [pct]);
  const r = 44, c = 2 * Math.PI * r;
  return (
    <div className="relative h-32 w-32">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#EEF0F7" strokeWidth="8" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={passed ? "#14C98E" : "#F5A524"} strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (v / 100) * c} style={{ transition: "stroke-dashoffset 1s ease-out" }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="text-center">
          {passed ? <Trophy size={18} className="mx-auto text-mint" /> : null}
          <div className="text-2xl font-semibold tabular-nums">{pct}%</div>
        </div>
      </div>
    </div>
  );
}

function Confetti() {
  const colors = ["#4F3FE0", "#6D5DF6", "#14C98E", "#2EE6A8", "#F5A524"];
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden z-[80]">
      {Array.from({ length: 48 }).map((_, i) => (
        <span key={i} className="academy-confetti absolute top-[-12px] h-2.5 w-1.5 rounded-sm"
          style={{ left: `${(i * 37) % 100}%`, background: colors[i % colors.length], animationDelay: `${(i % 12) * 0.08}s`, animationDuration: `${2.2 + (i % 5) * 0.3}s` }} />
      ))}
    </div>
  );
}
