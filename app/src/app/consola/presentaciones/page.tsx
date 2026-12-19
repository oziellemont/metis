"use client";
/** Consola → Presentaciones (D1): presentación corporativa oficial (ES/EN) y acceso a los prospectos. Sólo equipo mêtis. */
import { useMemo, useState } from "react";
import Link from "next/link";
import { Play, Printer, Users } from "lucide-react";
import { AdminGate } from "@/components/consola/AdminGate";
import { DeckPlayer } from "@/components/deck/DeckPlayer";
import { PrintDeck, printDeck } from "@/components/deck/PrintDeck";
import { buildCorporateDeck } from "@/lib/deck/build";
import type { Lang } from "@/lib/deck/types";

export default function Presentaciones() {
  return (
    <AdminGate section="Presentaciones" back={{ href: "/consola", label: "Volver a la Consola" }}>
      <Body />
    </AdminGate>
  );
}

function Body() {
  const [lang, setLang] = useState<Lang>("es");
  const [playing, setPlaying] = useState(false);
  const deck = useMemo(() => buildCorporateDeck(lang), [lang]);

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <h1 className="text-2xl font-semibold">Presentaciones</h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-500">Material para el equipo mêtis. No es visible para clientes ni crea portales.</p>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <section className="card p-6 lg:col-span-2">
          <div className="text-[11px] font-medium uppercase tracking-[.22em] text-indigo">Oficial</div>
          <h2 className="mt-2 text-xl font-semibold">Presentación corporativa</h2>
          <p className="mt-2 text-sm text-slate-500">Quiénes somos, las tres prácticas, el método, Growth y la plataforma. Se arma con los mismos textos del sitio metisalign.mx, así que siempre coincide con él. Se abre sin conexión a IA y no cambia sola.</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-full border border-slate-200 p-0.5 text-sm" role="group" aria-label="Idioma">
              {(["es", "en"] as const).map((l) => (
                <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l} className={"rounded-full px-4 py-1.5 transition-colors " + (lang === l ? "bg-ink text-white" : "text-slate-500 hover:text-ink")}>{l === "es" ? "Español" : "English"}</button>
              ))}
            </div>
            <button className="btn-primary" onClick={() => setPlaying(true)}><Play size={14} /> Presentar</button>
            <button className="btn-ghost" onClick={() => printDeck(deck.name)}><Printer size={14} /> Descargar PDF</button>
          </div>
          <p className="mt-4 text-xs text-slate-400">{deck.slides.length} láminas. En el PDF elige «Guardar como PDF» y desactiva «Encabezados y pies de página».</p>
        </section>

        <section className="card p-6">
          <div className="text-[11px] font-medium uppercase tracking-[.22em] text-indigo">Comercial</div>
          <h2 className="mt-2 text-xl font-semibold">Prospectos</h2>
          <p className="mt-2 text-sm text-slate-500">Cada persona que termina el Índice de Alineación en el sitio aparece aquí sola, con su presentación ya armada.</p>
          <Link href="/consola/prospectos" className="btn-primary mt-5 inline-flex"><Users size={14} /> Ver prospectos</Link>
        </section>
      </div>

      {playing && <DeckPlayer deck={deck} onExit={() => setPlaying(false)} onPrint={() => printDeck(deck.name)} />}
      <PrintDeck deck={deck} />
    </div>
  );
}
