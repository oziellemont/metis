"use client";
/**
 * Lámina «Plataforma»: un vistazo animado a las pantallas principales de mêtis con datos de ejemplo.
 * Recorre cinco pantallas (estrategia, scorecard, un dato, ritmo, compensación) y en cada una aparece
 * la automatización que la acompaña. En el PDF (still) se muestra la primera pantalla completa, sin movimiento.
 */
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Check, Target, GitBranch, Bell, Presentation, Sparkles, ArrowDown, CalendarClock, Users } from "lucide-react";
import type { Lang } from "@/lib/deck/types";
import { useSteps, useCount } from "./motion";
import { Logo } from "@/components/ui/Logo";

const MS = 6200;

const TX = {
  es: {
    url: "app.metisalign.mx",
    meta: "Gran meta · Líder del norte en 2030", alineacion: "Alineación",
    baja: "La estrategia baja a cada persona", contribuye: "Cada quien sabe a qué contribuye su trabajo.",
    laes: [["Crecer en mercado", 82], ["Excelencia operativa", 74], ["Talento y cultura", 88]] as [string, number][],
    kpis: [["Ventas nuevas", 91], ["OTIF", 68], ["Rotación", 84]] as [string, number][],
    persona: "Karla Ruiz", puesto: "Gerente comercial · Región Norte",
    filas: [["Ventas nuevas", 30, 104], ["Margen bruto", 25, 97], ["Clientes activos", 25, 88], ["Cobranza a tiempo", 20, 71]] as [string, number, number][],
    peso: "Peso", avance: "Avance", cumplimiento: "Cumplimiento ponderado", aprobado: "Aprobado por su jefe directo",
    indicador: "OTIF · Región Norte", duenio: "Dueño: Diego", captura: "Captura del mes", metaPct: "Meta 95%",
    actualiza: "Se actualiza solo en", destinos: ["Scorecard de Diego", "Tablero de Operaciones", "Sesión mensual de dirección"],
    sesion: "Sesión mensual de dirección", fecha: "Septiembre · jue 9:00", lista: "Presentación lista",
    laminas: ["Resultados", "Desvíos", "Decisiones"], compromisos: "Compromisos",
    items: ["Plan de recuperación OTIF · Diego · 15 oct", "Abrir 2 rutas en Saltillo · Jorge · 30 oct", "Revisión de precios · Mariana · 12 oct"],
    bono: "Cierre del periodo", base: "Base objetiva del bono variable",
    personas: [["Karla Ruiz", 92, 100], ["Diego Salas", 78, 70], ["Mariana Gil", 104, 120]] as [string, number, number][],
    cumpl: "Cumpl.", pago: "Bono",
    avisos: [
      "2 indicadores fuera de meta: sus dueños ya recibieron aviso",
      "Scorecard enviado y aprobado sin correos de ida y vuelta",
      "Recordatorio automático a 14 responsables de captura",
      "La presentación de la sesión se armó sola con los datos del mes",
      "El cálculo del bono sale de los mismos datos de la estrategia",
    ],
    auto: "Automático",
  },
  en: {
    url: "app.metisalign.mx",
    meta: "Strategic ambition · #1 in the North by 2030", alineacion: "Alignment",
    baja: "The strategy reaches every role", contribuye: "Everyone understands how their work contributes.",
    laes: [["Market growth", 82], ["Operational excellence", 74], ["Talent and culture", 88]] as [string, number][],
    kpis: [["New sales", 91], ["OTIF", 68], ["Turnover", 84]] as [string, number][],
    persona: "Karla Ruiz", puesto: "Sales manager · North Region",
    filas: [["New sales", 30, 104], ["Gross margin", 25, 97], ["Active customers", 25, 88], ["On-time collections", 20, 71]] as [string, number, number][],
    peso: "Weight", avance: "Progress", cumplimiento: "Weighted achievement", aprobado: "Approved by her manager",
    indicador: "OTIF · North Region", duenio: "Owner: Diego", captura: "Monthly entry", metaPct: "Target 95%",
    actualiza: "Updates automatically in", destinos: ["Diego’s scorecard", "Operations dashboard", "Monthly leadership review"],
    sesion: "Monthly leadership review", fecha: "September · Thu 9:00", lista: "Deck ready",
    laminas: ["Results", "Gaps", "Decisions"], compromisos: "Action items",
    items: ["OTIF recovery plan · Diego · Oct 15", "Open 2 routes in Saltillo · Jorge · Oct 30", "Pricing review · Mariana · Oct 12"],
    bono: "Period close", base: "Objective basis for variable pay",
    personas: [["Karla Ruiz", 92, 100], ["Diego Salas", 78, 70], ["Mariana Gil", 104, 120]] as [string, number, number][],
    cumpl: "Achiev.", pago: "Bonus",
    avisos: [
      "2 KPIs off target: their owners have already been notified",
      "Scorecard submitted and approved, no email back-and-forth",
      "Automatic reminder sent to 14 data owners",
      "The review deck built itself from this month’s data",
      "Variable pay is calculated from the same strategy data",
    ],
    auto: "Automatic",
  },
};
type Tx = (typeof TX)["es"];

const tone = (p: number) => (p >= 100 ? "bg-sob" : p >= 85 ? "bg-sat" : "bg-min");
const toneText = (p: number) => (p >= 100 ? "text-sob" : p >= 85 ? "text-sat" : "text-min");
/** Quiénes participan en cada línea de acción (iniciales de ejemplo: Karla Ruiz, Jorge Mena, Diego Salas…). */
const EQUIPOS = [["KR", "JM"], ["DS", "AT", "LP"], ["MG"]];

const show = (on: boolean) => (on ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2");

function Estrategia({ tx, still }: { tx: Tx; still: boolean }) {
  const k = useSteps(7, 330, 200, still);
  const pct = useCount(81, 1400, 300, still);
  return (
    <div>
      <div className={clsx("mb-2.5 flex items-center gap-1.5 text-[10.5px] font-medium text-indigo transition-all duration-500", show(k >= 1))}><GitBranch size={12} /> {tx.baja}</div>
      <div className="grid grid-cols-[1fr_auto] gap-4">
        <div className="min-w-0">
          <div className={clsx("flex w-fit items-center gap-2 rounded-lg bg-indigo px-3 py-1.5 text-[11px] font-semibold text-white transition-all duration-500", show(k >= 1))}><Target size={12} /> {tx.meta}</div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {tx.laes.map(([l, p], i) => (
              <div key={l} className={clsx("rounded-lg border border-slate-100 bg-white p-2.5 transition-all duration-500", show(k >= 2 + i))}>
                <div className="min-h-[28px] text-[10.5px] font-medium leading-tight text-ink">{l}</div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo transition-all duration-1000 ease-out" style={{ width: k >= 2 + i ? `${p}%` : "0%" }} /></div>
                <div className="mt-1.5 flex items-center justify-between">
                  <div className="flex -space-x-1">
                    {EQUIPOS[i].map((ini, j) => (
                      <span key={ini} className={clsx("grid h-[18px] w-[18px] place-items-center rounded-full bg-indigo-soft text-[7.5px] font-semibold text-indigo ring-[1.5px] ring-white transition-all duration-300", k >= 6 ? "scale-100 opacity-100" : "scale-50 opacity-0")} style={{ transitionDelay: `${(i * 2 + j) * 80}ms` }}>{ini}</span>
                    ))}
                  </div>
                  <span className="text-[10px] tabular-nums text-slate-500">{p}%</span>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 space-y-1.5">
            {tx.kpis.map(([l, p], i) => (
              <div key={l} className={clsx("flex items-center gap-2 rounded-lg border border-slate-100 bg-white px-2.5 py-1.5 text-[10.5px] transition-all duration-500", show(k >= 5))} style={{ transitionDelay: `${i * 120}ms` }}>
                <span className={clsx("h-2 w-2 rounded-full", tone(p))} />
                <span className="flex-1 text-ink">{l}</span>
                <span className="tabular-nums text-slate-500">{p}%</span>
              </div>
            ))}
          </div>
        </div>
        <div className="flex w-[92px] flex-col items-center pt-1">
          <div className="relative h-[84px] w-[84px]">
            <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="#EEF0FA" strokeWidth="3.5" />
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="#4F3FE0" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${(pct / 100) * 97.4} 97.4`} />
            </svg>
            <div className="absolute inset-0 grid place-items-center text-[18px] font-semibold tabular-nums text-indigo">{pct}%</div>
          </div>
          <div className="mt-1.5 text-[10px] text-slate-400">{tx.alineacion}</div>
        </div>
      </div>
      <p className={clsx("mt-3 text-center text-[11px] text-slate-500 transition-opacity duration-500", k >= 7 ? "opacity-100" : "opacity-0")}>{tx.contribuye}</p>
    </div>
  );
}

function Scorecard({ tx, still }: { tx: Tx; still: boolean }) {
  const k = useSteps(6, 380, 200, still);
  const total = Math.round(tx.filas.reduce((a, [, w, p]) => a + (w * Math.min(p, 120)) / 100, 0));
  const v = useCount(total, 1600, 500, still);
  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-indigo-soft text-[11px] font-semibold text-indigo">KR</span>
        <div className="flex-1"><div className="text-[12px] font-semibold text-ink">{tx.persona}</div><div className="text-[10px] text-slate-400">{tx.puesto}</div></div>
        <div className="text-right"><div className="text-[9.5px] text-slate-400">{tx.cumplimiento}</div><div className="text-[20px] font-semibold tabular-nums text-indigo">{v}%</div></div>
      </div>
      <div className="mt-3 overflow-hidden rounded-lg border border-slate-100 bg-white">
        <div className="grid grid-cols-[1fr_44px_1fr_36px] gap-2 border-b border-slate-100 px-3 py-1.5 text-[9px] uppercase tracking-wider text-slate-400"><span /><span>{tx.peso}</span><span>{tx.avance}</span><span /></div>
        {tx.filas.map(([l, w, p], i) => (
          <div key={l} className={clsx("grid grid-cols-[1fr_44px_1fr_36px] items-center gap-2 border-b border-slate-50 px-3 py-2 text-[10.5px] transition-all duration-500 last:border-0", show(k >= 1 + i))}>
            <span className="text-ink">{l}</span>
            <span className="tabular-nums text-slate-500">{w}%</span>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={clsx("h-full rounded-full transition-all duration-1000 ease-out", tone(p))} style={{ width: k >= 1 + i ? `${Math.min(p, 100)}%` : "0%" }} /></div>
            <span className={clsx("text-right font-medium tabular-nums", toneText(p))}>{p}%</span>
          </div>
        ))}
      </div>
      <div className={clsx("mt-2.5 flex w-fit items-center gap-1.5 rounded-full bg-mint-soft px-2.5 py-1 text-[10px] font-medium text-sob transition-all duration-500", show(k >= 6))}><Check size={11} strokeWidth={3} /> {tx.aprobado}</div>
    </div>
  );
}

function Dato({ tx, still }: { tx: Tx; still: boolean }) {
  const full = "96.1";
  const [q, setQ] = useState(still ? full : "");
  useEffect(() => {
    if (still) return;
    let i = 0;
    const t = setInterval(() => { i++; setQ(full.slice(0, i)); if (i >= full.length) clearInterval(t); }, 260);
    return () => clearInterval(t);
  }, [still]);
  const done = q === full;
  const k = useSteps(3, 420, 1500, still);
  return (
    <div>
      <div className="rounded-lg border border-slate-100 bg-white p-3">
        <div className="flex items-center justify-between text-[11px]"><span className="font-semibold text-ink">{tx.indicador}</span><span className="rounded-full bg-indigo-soft px-2 py-0.5 text-[9.5px] font-medium text-indigo">{tx.duenio}</span></div>
        <div className="mt-1 text-[9.5px] uppercase tracking-wider text-slate-400">{tx.captura}</div>
        <div className="mt-1.5 flex items-center gap-2">
          <div className={clsx("flex-1 rounded-lg border px-3 py-2 text-[15px] tabular-nums transition-colors", done ? "border-mint/50 bg-mint-soft/40" : "border-indigo/30 ring-2 ring-indigo/10")}>
            {q}<span className={clsx("ml-px inline-block h-4 w-px bg-indigo align-middle", done ? "opacity-0" : "animate-pulse")} />%
          </div>
          <span className="whitespace-nowrap text-[10px] text-slate-400">{tx.metaPct}</span>
        </div>
      </div>
      <div className="relative mx-auto my-1.5 h-6 w-px bg-indigo/25">
        {done && !still && <span className="deck-dot absolute -left-[3px] h-[7px] w-[7px] rounded-full bg-indigo" />}
        <ArrowDown size={12} className="absolute -bottom-1.5 -left-[5.5px] text-indigo/50" />
      </div>
      <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">{tx.actualiza}</div>
      <div className="mt-1.5 space-y-1.5">
        {tx.destinos.map((d, i) => (
          <div key={d} className="flex items-center gap-2 rounded-lg border border-slate-100 bg-white px-3 py-1.5 text-[10.5px]">
            <span className="flex-1 text-ink">{d}</span>
            <span className="w-10 text-right tabular-nums text-slate-500">{k > i ? "96.1%" : "—"}</span>
            <span className={clsx("h-2 w-2 rounded-full transition-colors duration-500", k > i ? "bg-sat" : "bg-slate-200")} />
          </div>
        ))}
      </div>
    </div>
  );
}

function Ritmo({ tx, still }: { tx: Tx; still: boolean }) {
  const k = useSteps(7, 380, 200, still);
  return (
    <div>
      <div className="flex items-center justify-between rounded-lg bg-[#1E1A5E] px-3 py-2 text-white">
        <div><div className="text-[12px] font-semibold">{tx.sesion}</div><div className="text-[10px] text-white/60">{tx.fecha}</div></div>
        <span className={clsx("flex items-center gap-1 rounded-full bg-mint px-2 py-0.5 text-[9.5px] font-semibold text-[#0E1030] transition-all duration-500", show(k >= 4))}><Presentation size={10} /> {tx.lista}</span>
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        {tx.laminas.map((l, i) => (
          <div key={l} className={clsx("aspect-[16/10] rounded-md border border-slate-100 bg-white p-1.5 transition-all duration-500", k >= 1 + i ? "scale-100 opacity-100" : "scale-90 opacity-0")}>
            <div className="text-[8.5px] font-medium text-ink">{l}</div>
            <div className="mt-1 space-y-1">
              <div className="h-1 w-4/5 rounded-full bg-indigo/70" /><div className="h-1 w-3/5 rounded-full bg-slate-200" /><div className="h-1 w-2/3 rounded-full bg-slate-200" />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2.5 text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">{tx.compromisos}</div>
      <div className="mt-1 divide-y divide-slate-50 rounded-lg border border-slate-100 bg-white">
        {tx.items.map((t, i) => (
          <div key={t} className={clsx("flex items-center gap-2 px-3 py-1.5 text-[10.5px] transition-all duration-500", show(k >= 5 + Math.min(i, 2) * 0.5))}>
            <CalendarClock size={11} className="text-indigo" /><span className="flex-1 text-ink">{t}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Compensacion({ tx, still }: { tx: Tx; still: boolean }) {
  const k = useSteps(4, 450, 250, still);
  return (
    <div>
      <div className="flex items-center justify-between text-[11px]"><span className="font-semibold text-ink">{tx.bono}</span><span className="text-slate-400">{tx.base}</span></div>
      <div className="mt-2.5 space-y-2">
        {tx.personas.map(([n, c, b], i) => (
          <div key={n} className={clsx("rounded-lg border border-slate-100 bg-white px-3 py-2 transition-all duration-500", show(k >= 1 + i))}>
            <div className="flex items-center gap-2 text-[10.5px]">
              <Users size={11} className="text-slate-400" /><span className="flex-1 font-medium text-ink">{n}</span>
              <span className="text-slate-400">{tx.cumpl}</span><span className={clsx("w-9 text-right font-medium tabular-nums", toneText(c))}>{c}%</span>
              <span className="ml-2 text-slate-400">{tx.pago}</span><span className="w-10 text-right font-semibold tabular-nums text-indigo">{b}%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={clsx("h-full rounded-full transition-all duration-1000 ease-out", tone(c))} style={{ width: k >= 1 + i ? `${Math.min(c, 110) / 1.1}%` : "0%" }} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

const VIEWS = [Estrategia, Scorecard, Dato, Ritmo, Compensacion];
const ICONS = [Bell, Check, Bell, Sparkles, Sparkles];

/**
 * surface: color del fondo donde vive el componente. En la presentación es blanco (la pantalla activa
 * se marca en canvas); en el sitio va sobre canvas, así que la activa se marca en blanco.
 */
export function PlatformGlimpse({ lang, screens, still = false, surface = "white" }: { lang: Lang; screens: { id: string; name: string; text: string }[]; still?: boolean; surface?: "white" | "canvas" }) {
  const tx = TX[lang];
  const n = Math.min(screens.length, VIEWS.length);
  const [i, setI] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (still || paused || n < 2) return;
    const t = setTimeout(() => { setI((x) => (x + 1) % n); setCycle((c) => c + 1); }, MS);
    return () => clearTimeout(t);
  }, [i, cycle, paused, still, n]);
  const go = (j: number) => { setI(j); setCycle((c) => c + 1); };
  const View = VIEWS[i];
  const Icon = ICONS[i];
  const toast = useSteps(1, 10, 2600, still);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <ol className="order-2 space-y-1 lg:order-1">
        {screens.slice(0, n).map((s, j) => (
          <li key={s.id}>
            <button type="button" onClick={() => go(j)} disabled={still} className={clsx("group w-full rounded-xl px-3 py-2.5 text-left transition-colors", j === i ? (surface === "canvas" ? "bg-white shadow-sm ring-1 ring-slate-200/70" : "bg-canvas") : (surface === "canvas" ? "hover:bg-white/60" : "hover:bg-canvas/60"))} aria-current={j === i ? "true" : undefined}>
              <div className="flex items-center gap-3">
                <span className={clsx("text-[11px] tabular-nums", j === i ? "text-indigo" : "text-slate-300")}>{String(j + 1).padStart(2, "0")}</span>
                <span className={clsx("text-[clamp(14px,1.25vw,17px)] transition-colors", j === i ? "font-medium text-ink" : "text-slate-400 group-hover:text-slate-600")}>{s.name}</span>
              </div>
              {j === i && (
                <>
                  <p key={`p-${cycle}`} className="deck-fade ml-[30px] mt-1 text-[12.5px] font-light leading-snug text-slate-500 sm:text-[13.5px]">{s.text}</p>
                  {!still && (
                    <div className="ml-[30px] mt-2 h-[2px] overflow-hidden rounded-full bg-slate-200">
                      <div key={`b-${cycle}`} className="deck-progress h-full bg-indigo" style={{ animationDuration: `${MS}ms`, animationPlayState: paused ? "paused" : "running" }} />
                    </div>
                  )}
                </>
              )}
            </button>
          </li>
        ))}
      </ol>

      <div className="relative order-1 lg:order-2">
        <div aria-hidden className="pointer-events-none absolute -inset-6 rounded-[40px] bg-[radial-gradient(ellipse_at_center,rgba(109,93,246,.18),transparent_65%)]" />
        <div className={clsx("relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_30px_80px_-30px_rgba(23,26,58,.45)]", !still && "deck-float")}>
          <div className="flex items-center gap-1.5 border-b border-slate-100 bg-slate-50/80 px-3 py-2">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-200" /><span className="h-2.5 w-2.5 rounded-full bg-slate-200" /><span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
            <span className="mx-auto rounded-md bg-white px-3 py-0.5 text-[10px] text-slate-400">{tx.url}</span>
          </div>
          <div className="flex">
            <div className="hidden w-[46px] shrink-0 flex-col items-center gap-2 border-r border-slate-100 bg-[#0E1030] py-3 sm:flex">
              <Logo variant="icon" height={22} className="mb-1" />
              {screens.slice(0, n).map((s, j) => <span key={s.id} className={clsx("h-6 w-6 rounded-md transition-colors duration-500", j === i ? "bg-indigo" : "bg-white/10")} />)}
            </div>
            <div className="min-w-0 flex-1 bg-canvas p-4 pb-12">
              <div key={`t-${cycle}`} className="deck-fade mb-3 text-[12px] font-semibold text-ink">{screens[i]?.name}</div>
              <div key={`v-${cycle}`} className="deck-fade min-h-[248px]"><View tx={tx} still={still} /></div>
            </div>
          </div>
        </div>
        <div key={`a-${cycle}`} className={clsx("absolute -bottom-4 right-3 z-10 flex max-w-[78%] items-center gap-2.5 rounded-xl bg-ink px-3.5 py-2.5 text-white shadow-xl transition-all duration-500 sm:right-[-14px]", toast ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0")}>
          <span className={clsx("grid h-6 w-6 shrink-0 place-items-center rounded-full bg-indigo", !still && "deck-ping")}><Icon size={12} /></span>
          <span className="min-w-0"><span className="block text-[9px] font-semibold uppercase tracking-wider text-mint">{tx.auto}</span><span className="block text-[11px] leading-snug">{tx.avisos[i]}</span></span>
        </div>
      </div>
    </div>
  );
}
