"use client";
/**
 * Plantillas de lámina del motor de presentaciones. Cada una recibe sólo su contenido; el diseño es fijo:
 * Poppins ligera con una palabra en seminegrita, una idea por lámina, mucho blanco, una sola tinta en las gráficas
 * y violeta sólo para lo que importa. Fuente al pie. Sin íconos decorativos.
 */
import type { ReactNode } from "react";
import clsx from "clsx";
import { parseMarkup } from "@/lib/deck/text";
import type { DeckSlide } from "@/lib/deck/types";
import { rise, useCount } from "./motion";
import { PlatformGlimpse } from "./PlatformGlimpse";
import { GanttChart } from "@/components/projects/GanttChart";

export function Rich({ text }: { text: string }) {
  return <>{parseMarkup(text).map((p, i) => (p.bold ? <strong key={i} className="font-semibold">{p.text}</strong> : <span key={i}>{p.text}</span>))}</>;
}

export function Kick({ n, text, dark }: { n?: number; text: string; dark?: boolean }) {
  return (
    <div className={clsx("flex items-center gap-3.5 text-[11px] font-medium uppercase tracking-[.26em] sm:text-[12px]", dark ? "text-white/65" : "text-indigo")}>
      {n !== undefined && <span className="tabular-nums">{String(n).padStart(2, "0")}</span>}
      {n !== undefined && <span className={clsx("h-px w-9", dark ? "bg-white/40" : "bg-indigo/40")} />}
      <span>{text}</span>
    </div>
  );
}

const H = ({ children, dark, size = "lg" }: { children: ReactNode; dark?: boolean; size?: "lg" | "md" }) => (
  <h2 className={clsx("mt-5 max-w-[22ch] font-light leading-[1.07] tracking-[-.02em] [text-wrap:balance] sm:max-w-[26ch]", size === "lg" ? "text-[clamp(30px,4.4vw,58px)]" : "text-[clamp(26px,3.5vw,48px)]", dark ? "text-white" : "text-ink")}>{children}</h2>
);

const Src = ({ text, dark }: { text?: string; dark?: boolean }) => text ? <p className={clsx("mt-auto pt-6 text-[11px] leading-snug sm:text-[12px]", dark ? "text-white/45" : "text-slate-400")}>{text}</p> : null;

const Wrap = ({ children }: { children: ReactNode }) => <div className="flex min-h-full flex-col pb-2 pt-2 sm:pt-6">{children}</div>;

/** Envuelve un elemento con su entrada escalonada. */
const R = ({ d, children, cls, className }: { d: number; children: ReactNode; cls?: string; className?: string }) => {
  const r = rise(d, cls);
  return <div className={clsx(r.className, className)} style={r.style}>{children}</div>;
};

function Score({ v, still }: { v: number; still: boolean }) {
  const x = useCount(v, 1300, 250, still);
  return <>{x}</>;
}

export function SlideView({ s, n, still = false }: { s: DeckSlide; n: number; still?: boolean }) {
  switch (s.t) {
    case "cover":
      return (
        <div className="flex min-h-full flex-col justify-end pb-6 sm:pb-12">
          <R d={150}><Kick text={s.kicker} dark /></R>
          <R d={300}><h1 className="mt-6 max-w-[16ch] text-[clamp(38px,7vw,96px)] font-light leading-[1.04] tracking-[-.02em] text-white [text-wrap:balance]"><Rich text={s.title} /></h1></R>
          <R d={650} cls="deck-grow"><div className="mt-8 h-px w-24 bg-white/50" /></R>
          {s.subtitle && <R d={800}><p className="mt-6 max-w-2xl text-[clamp(15px,1.6vw,22px)] font-light leading-snug text-white/85">{s.subtitle}</p></R>}
          {s.meta && <R d={950}><p className="mt-2 text-[14px] text-white/55">{s.meta}</p></R>}
        </div>
      );
    case "statement": {
      const dark = s.tone === "violet";
      return (
        <Wrap>
          <div className={clsx(!s.body || s.body.length < 260 ? "mt-[8vh]" : "mt-[4vh]")}>
            <R d={100}><Kick n={n} text={s.kicker} dark={dark} /></R>
            <R d={250}><H dark={dark}><Rich text={s.title} /></H></R>
            {s.body && <R d={500}><p className={clsx("mt-7 max-w-3xl text-[clamp(15px,1.5vw,22px)] font-light leading-relaxed", dark ? "text-white/75" : "text-slate-500")}>{s.body}</p></R>}
          </div>
          <Src text={s.source} dark={dark} />
        </Wrap>
      );
    }
    case "columns":
      return (
        <Wrap>
          <R d={80}><Kick n={n} text={s.kicker} /></R>
          <R d={200}><H size="md"><Rich text={s.title} /></H></R>
          <div className={clsx("mt-[5vh] grid gap-x-10 gap-y-8 border-t border-slate-200", s.items.length >= 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
            {s.items.map((it, j) => (
              <R key={it.title} d={420 + j * 160} className="pt-7">
                <h3 className="text-[clamp(20px,2.2vw,32px)] font-medium text-ink">{it.title}</h3>
                {it.lead && <p className="mt-3 text-[clamp(15px,1.4vw,21px)] font-light leading-snug text-ink">{it.lead}</p>}
                {it.text && <p className="mt-3 text-[clamp(14px,1.2vw,17px)] font-light leading-relaxed text-slate-500">{it.text}</p>}
                {it.bullets && <ul className="mt-5">{it.bullets.map((b, q) => <li key={b} {...rise(700 + j * 160 + q * 90, "deck-fade")} className="deck-fade flex gap-3 border-t border-slate-200 py-2.5 text-[14px] font-light text-slate-500 sm:text-[16px]"><span className="text-indigo">—</span>{b}</li>)}</ul>}
              </R>
            ))}
          </div>
          <Src text={s.source} />
        </Wrap>
      );
    case "route":
      return (
        <Wrap>
          <R d={80}><Kick n={n} text={s.kicker} /></R>
          <R d={200}><H size="md"><Rich text={s.title} /></H></R>
          <div className="relative mt-[7vh] grid sm:grid-cols-5">
            <div {...rise(300, "deck-grow")} className="deck-grow absolute inset-x-0 top-0 hidden h-px bg-slate-200 sm:block" />
            {s.steps.map((st, i) => {
              const on = s.active.includes(i);
              const r = rise(450 + i * 170);
              return (
                <div key={st.name} style={r.style} className={clsx(r.className, "relative pb-4 pr-5 sm:pb-0 sm:pt-6", on ? "border-l-[3px] border-indigo pl-4 sm:-mt-px sm:border-l-0 sm:border-t-[3px] sm:pl-0" : "pl-[19px] sm:pl-0")}>
                  <div className="text-[13px] tabular-nums text-indigo">{String(i + 1).padStart(2, "0")}</div>
                  <h3 className={clsx("mt-3 text-[clamp(19px,1.9vw,28px)]", on ? "font-medium text-ink" : "font-medium text-ink/80")}>{st.name}</h3>
                  <p className="mt-2.5 text-[14px] font-light leading-relaxed text-slate-500 sm:text-[16px]">{st.text}</p>
                </div>
              );
            })}
          </div>
          <Src text={s.source} />
        </Wrap>
      );
    case "index":
      return (
        <Wrap>
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between sm:gap-6">
            <div className="min-w-0 flex-1">
              <R d={80}><Kick n={n} text={s.kicker} /></R>
              <R d={200}><H size="md"><Rich text={s.title} /></H></R>
            </div>
            <div {...rise(250, "deck-fade")} className="deck-fade sm:text-right">
              <div className="text-[clamp(72px,10vw,150px)] font-extralight leading-none tracking-[-.05em] text-ink tabular-nums"><Score v={s.score} still={still} /></div>
              <div className="mt-1 text-[14px] text-slate-500">{s.scoreLabel} · {s.level}</div>
            </div>
          </div>
          <div className="mt-[4vh] grid max-w-5xl gap-5 sm:gap-6">
            {s.dims.map((d, j) => (
              <div key={d.name} {...rise(450 + j * 120)} className={clsx("deck-rise grid items-center gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,300px)_1fr_64px]", d.weak ? "font-medium text-indigo" : "text-ink")}>
                <span className="text-[clamp(15px,1.4vw,20px)]">{d.name}</span>
                <div className="relative h-2.5 rounded-full bg-canvas" role="img" aria-label={`${d.name}: ${d.pct}`}>
                  <span className={clsx("deck-grow absolute inset-y-0 left-0 rounded-full", d.weak ? "bg-indigo" : "bg-ink")} style={{ width: `${d.pct}%`, ["--d" as string]: `${650 + j * 120}ms` }} />
                </div>
                <span className="text-right text-[clamp(20px,2vw,30px)] font-light tabular-nums">{d.pct}</span>
              </div>
            ))}
          </div>
          <Src text={s.source} />
        </Wrap>
      );
    case "grid":
      return (
        <Wrap>
          <R d={80}><Kick n={n} text={s.kicker} /></R>
          <R d={200}><H size="md"><Rich text={s.title} /></H></R>
          <div className={clsx("mt-[5vh] grid gap-x-10 border-t border-slate-200 sm:grid-cols-3")}>
            {s.items.map((it, j) => (
              <R key={it.title} d={380 + j * 110} cls="deck-pop" className="border-b border-slate-200 py-5 sm:py-6">
                <h3 className="text-[clamp(16px,1.6vw,22px)] font-medium text-ink">{it.title}</h3>
                <p className="mt-2 text-[13px] font-light leading-relaxed text-slate-500 sm:text-[15px]">{it.text}</p>
              </R>
            ))}
          </div>
          <Src text={s.source} />
        </Wrap>
      );
    case "blocks":
      return (
        <Wrap>
          <R d={80}><Kick n={n} text={s.kicker} /></R>
          <R d={200}><H size="md"><Rich text={s.title} /></H></R>
          <div className={clsx("mt-[5vh] grid gap-x-12 gap-y-8 border-t border-slate-200", s.blocks.length >= 3 ? "sm:grid-cols-3" : s.blocks.length === 2 ? "sm:grid-cols-2" : "")}>
            {s.blocks.map((b, j) => (
              <R key={b.label} d={420 + j * 180} className="pt-6">
                <div className="text-[11px] font-medium uppercase tracking-[.22em] text-indigo sm:text-[12px]">{b.label}</div>
                <p className="mt-3 whitespace-pre-line text-[clamp(15px,1.35vw,20px)] font-light leading-relaxed text-ink">{b.text}</p>
              </R>
            ))}
          </div>
          <Src text={s.source} />
        </Wrap>
      );
    case "platform":
      return (
        <Wrap>
          <div className="grid gap-x-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div>
              <R d={80}><Kick n={n} text={s.kicker} /></R>
              <R d={200}><H size="md"><Rich text={s.title} /></H></R>
            </div>
            {s.body && <R d={350} className="lg:max-w-sm"><p className="mt-4 text-[clamp(14px,1.2vw,17px)] font-light leading-relaxed text-slate-500 lg:mt-0">{s.body}</p></R>}
          </div>
          <R d={450} cls="deck-fade" className="mt-[4vh]"><PlatformGlimpse lang={s.lang} screens={s.screens} still={still} /></R>
          {(s.also || s.source) && <p className="mt-auto pt-8 text-[11px] leading-snug text-slate-400 sm:text-[12px]">{[s.also, s.source].filter(Boolean).join(" ")}</p>}
        </Wrap>
      );
    case "gantt":
      return (
        <Wrap>
          <R d={80}><Kick n={n} text={s.kicker} /></R>
          <R d={200}><H size="md"><Rich text={s.title} /></H></R>
          <R d={420} cls="deck-fade" className="mt-[5vh]"><GanttChart data={s.gantt} large max={10} /></R>
          <Src text={s.source} />
        </Wrap>
      );
    case "closing":
      return (
        <div className="flex min-h-full flex-col justify-end pb-6 sm:pb-12">
          <R d={150}><Kick text={s.kicker} dark /></R>
          <R d={300}><h2 className="mt-6 max-w-[18ch] text-[clamp(32px,5.4vw,76px)] font-light leading-[1.06] tracking-[-.02em] text-white [text-wrap:balance]"><Rich text={s.title} /></h2></R>
          {s.body && <R d={600}><p className="mt-6 max-w-2xl text-[clamp(15px,1.5vw,21px)] font-light leading-relaxed text-white/80">{s.body}</p></R>}
          <R d={900} cls="deck-fade"><p className="mt-10 text-[13px] tracking-wide text-white/60">{s.signature}</p></R>
        </div>
      );
  }
}

/** Tono de fondo de cada plantilla. */
export function toneOf(s: DeckSlide): "cover" | "white" | "purple" {
  if (s.t === "cover" || s.t === "closing") return "cover";
  if (s.t === "statement" && s.tone === "violet") return "purple";
  return "white";
}
