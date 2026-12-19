"use client";
/**
 * PDF de una presentación (D1): una página horizontal 16:9 por lámina, con el mismo diseño de pantalla.
 * Se genera con la impresión del navegador («Guardar como PDF»); no hay IA ni servidor de por medio.
 * Se pinta sólo al imprimir (clase .deck-print-root en globals.css) y oculta el resto de la aplicación.
 */
import { createPortal } from "react-dom";
import clsx from "clsx";
import type { Deck } from "@/lib/deck/types";
import { SlideView, toneOf } from "./Slides";

export function PrintDeck({ deck }: { deck: Deck }) {
  if (typeof document === "undefined") return null;
  const n = deck.slides.length;
  return createPortal(
    <div className="deck-print-root" aria-hidden>
      {deck.slides.map((s, i) => {
        const tone = toneOf(s);
        const dark = tone !== "white";
        const photo = s.t === "cover" || s.t === "closing" ? s.photo : null;
        return (
          <section key={i} className={clsx("deck-page relative overflow-hidden", tone === "white" ? "bg-white text-ink" : tone === "purple" ? "bg-[#2A1F86] text-white" : "bg-[#0E1030] text-white")}>
            {photo && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/sitio/${photo}.webp`} alt="" className="absolute inset-0 h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0E1030] via-[#0E1030]/60 to-[#0E1030]/8" />
                <div className="absolute inset-0 bg-gradient-to-r from-[#1E1670]/70 via-transparent to-transparent" />
              </>
            )}
            {tone === "purple" && <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(109,93,246,.55),transparent_60%)]" />}
            <div className="relative flex h-full flex-col px-[14mm] pb-[9mm] pt-[8mm]">
              <div className={clsx("flex items-center gap-4 text-[9pt]", dark ? "text-white/60" : "text-slate-400")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={dark ? "/brand/logo-horizontal-blanco-mono.svg" : "/brand/logo-horizontal.svg"} alt="" style={{ height: "6mm" }} />
                <span>{deck.name}</span>
                <span className="ml-auto tabular-nums">{String(i + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}</span>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden"><SlideView s={s} n={i} still /></div>
            </div>
          </section>
        );
      })}
    </div>,
    document.body,
  );
}

/** Abre el diálogo de impresión con el nombre del PDF = nombre de la presentación. */
export function printDeck(name: string) {
  const root = document.documentElement, title = document.title;
  const done = () => { root.classList.remove("deck-printing"); document.title = title; window.removeEventListener("afterprint", done); };
  root.classList.add("deck-printing");
  document.title = name;
  window.addEventListener("afterprint", done);
  // Deja un instante para que se pinten las fotos antes de abrir el diálogo.
  setTimeout(() => window.print(), 150);
}
