"use client";
/**
 * Reproductor de presentaciones mêtis. Misma experiencia que las sesiones (WTW, WTM, Strategic Review):
 * pantalla completa, barra superior con logo, contador, pastillas por lámina, flechas y teclado, transición suave.
 * Recibe un Deck ya armado; no pide datos ni usa IA al abrirse.
 */
import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, Printer, X } from "lucide-react";
import { Layer } from "@/components/ui/motion";
import { Logo } from "@/components/ui/Logo";
import type { Deck } from "@/lib/deck/types";
import { SlideView, toneOf } from "./Slides";

const POS: Record<string, string> = { "cumbre-noche": "object-bottom", "cumbres-rosa": "object-center" };

export function DeckPlayer({ deck, onExit, onPrint, start = 0 }: { deck: Deck; onExit: () => void; onPrint?: () => void; start?: number }) {
  const [i, setI] = useState(Math.max(0, Math.min(start, deck.slides.length - 1)));
  const n = deck.slides.length;
  const go = useCallback((d: number) => setI((x) => Math.max(0, Math.min(n - 1, x + d))), [n]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); go(1); }
      if (e.key === "ArrowLeft" || e.key === "PageUp") go(-1);
      if (e.key === "Home") setI(0);
      if (e.key === "End") setI(n - 1);
      if (e.key === "Escape") onExit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, onExit, n]);

  const cur = deck.slides[i];
  const tone = toneOf(cur);
  const dark = tone !== "white";
  const photo = cur.t === "cover" || cur.t === "closing" ? cur.photo : null;
  const en = deck.lang === "en";

  return (
    <Layer stage={false}>
      <div className={clsx("tema-fijo no-print fixed inset-0 z-[70] flex flex-col transition-colors duration-500", tone === "white" ? "bg-white text-ink" : tone === "purple" ? "bg-[#2A1F86] text-white" : "bg-[#0E1030] text-white")} role="dialog" aria-label={`${en ? "Presentation mode" : "Modo presentación"} · ${deck.name}`}>
        {photo && (
          <>
            <Image key={photo} src={`/sitio/${photo}.webp`} alt="" fill priority sizes="100vw" className={clsx("sitio-zoom object-cover", POS[photo] ?? "object-center")} />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0E1030] via-[#0E1030]/60 to-[#0E1030]/8" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#1E1670]/70 via-transparent to-transparent" />
          </>
        )}
        {tone === "purple" && <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(109,93,246,.55),transparent_60%)]" />}

        <div className="relative flex items-center gap-4 px-6 py-4 text-sm sm:px-10">
          <Logo variant={dark ? "mono" : "default"} height={22} />
          <span className={clsx("h-4 w-px", dark ? "bg-white/25" : "bg-slate-200")} />
          <span className={clsx("min-w-0 flex-1 truncate text-[13px]", dark ? "text-white/70" : "text-slate-500")}>{deck.name}</span>
          <span className={clsx("shrink-0 whitespace-nowrap text-[12px] tabular-nums", dark ? "text-white/50" : "text-slate-400")}>{String(i + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}</span>
          {onPrint && <button onClick={onPrint} aria-label="PDF" className={clsx("inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] transition-colors", dark ? "text-white/70 hover:bg-white/10 hover:text-white" : "text-slate-500 hover:bg-slate-100 hover:text-ink")}><Printer size={14} /> <span className="hidden sm:inline">PDF</span></button>}
          <button onClick={onExit} className={clsx("inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[13px] transition-colors", dark ? "text-white/70 hover:bg-white/10 hover:text-white" : "text-slate-500 hover:bg-slate-100 hover:text-ink")} aria-label={en ? "Exit presentation mode" : "Salir del modo presentación"}><X size={15} /> <span className="hidden sm:inline">{en ? "Exit" : "Salir"}</span></button>
        </div>

        <div key={i} className="academy-in relative flex-1 overflow-y-auto overflow-x-hidden px-6 pb-6 sm:px-12 lg:px-20" aria-live="polite">
          <div className="mx-auto h-full max-w-6xl"><SlideView s={cur} n={i} /></div>
        </div>

        <div className={clsx("relative flex items-center gap-3 border-t px-6 py-3 sm:px-10", dark ? "border-white/10" : "border-slate-100")}>
          <button onClick={() => go(-1)} disabled={i === 0} className={clsx("inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-2 text-sm transition-colors disabled:opacity-30", dark ? "text-white/75 hover:bg-white/10" : "text-slate-500 hover:bg-slate-100")}><ArrowLeft size={16} /> {en ? "Previous" : "Anterior"}</button>
          <div className="flex flex-1 items-center justify-center gap-1 overflow-x-auto [scrollbar-width:none]">
            {deck.slides.map((sl, j) => (
              <button key={j} onClick={() => setI(j)} aria-current={j === i ? "step" : undefined} title={sl.label}
                className={clsx("whitespace-nowrap rounded-full px-3 py-1 text-xs transition-colors", j === i ? (dark ? "bg-white font-medium text-ink" : "bg-ink font-medium text-white") : dark ? "text-white/55 hover:bg-white/10" : "text-slate-400 hover:bg-slate-100 hover:text-ink")}>{sl.label}</button>
            ))}
          </div>
          {i < n - 1
            ? <button onClick={() => go(1)} className={clsx("inline-flex items-center gap-1 rounded-full px-5 py-2 text-sm font-medium transition-colors", dark ? "bg-white text-ink hover:bg-indigo-soft" : "bg-indigo text-white hover:bg-ink")}>{en ? "Next" : "Siguiente"} <ArrowRight size={16} /></button>
            : <button onClick={onExit} className="inline-flex items-center gap-1 rounded-full bg-indigo px-5 py-2 text-sm font-medium text-white hover:bg-ink">{en ? "Finish" : "Terminar"}</button>}
        </div>
      </div>
    </Layer>
  );
}
