"use client";
/**
 * Carrusel del panel izquierdo de /login y /unirme: tres pantallas con las bondades de mêtis,
 * dentro de una tarjeta translúcida sobre la foto de montaña. Avanza solo cada 6 s, se pausa al
 * pasar el cursor o enfocar, y los puntos permiten saltar a cualquier pantalla.
 */
import { useEffect, useState, type ReactNode } from "react";

type Escena = { titulo: ReactNode; texto: string; visual: ReactNode };

const ESCENAS: Escena[] = [
  {
    titulo: <>La estrategia, en el trabajo <strong className="font-semibold">de cada persona.</strong></>,
    texto: "Del gran objetivo de la empresa a los indicadores de cada colaborador, todo conectado en un solo mapa.",
    visual: <VisualCascada />,
  },
  {
    titulo: <>Sabes cómo vas, <strong className="font-semibold">sin esperar al cierre.</strong></>,
    texto: "Cada mes tu scorecard te dice qué va bien, qué pide atención y quién es responsable.",
    visual: <VisualScorecard />,
  },
  {
    titulo: <>Reuniones que terminan <strong className="font-semibold">en compromisos.</strong></>,
    texto: "Cada sesión de seguimiento deja acuerdos con responsable y fecha, para que nada se pierda.",
    visual: <VisualSesion />,
  },
];

export const DURACION_ESCENA_MS = 6000;

export function CarruselAcceso() {
  const [i, setI] = useState(0);
  const [pausa, setPausa] = useState(false);

  useEffect(() => {
    if (pausa) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setI((n) => (n + 1) % ESCENAS.length), DURACION_ESCENA_MS);
    return () => clearTimeout(t);
  }, [i, pausa]);

  return (
    <div
      className="relative w-full max-w-[30rem] rounded-[28px] border border-white/15 bg-white/[0.07] p-7 xl:p-8 backdrop-blur-xl shadow-[0_30px_80px_-30px_rgba(5,6,30,0.8)]"
      onMouseEnter={() => setPausa(true)} onMouseLeave={() => setPausa(false)}
      onFocus={() => setPausa(true)} onBlur={() => setPausa(false)}
      role="region" aria-roledescription="carrusel" aria-label="Qué es mêtis"
    >
      <div className="relative grid">
        {ESCENAS.map((e, n) => (
          <div
            key={n}
            aria-hidden={n !== i}
            role="group" aria-roledescription="pantalla" aria-label={`${n + 1} de ${ESCENAS.length}`}
            className={"col-start-1 row-start-1 transition-all duration-700 ease-out " + (n === i ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3 pointer-events-none")}
          >
            <div className="h-[15.5rem] xl:h-[17rem] rounded-2xl border border-white/10 bg-[#0E1030]/40 p-5 overflow-hidden">{e.visual}</div>
            <p className="mt-7 text-[1.65rem] xl:text-[1.9rem] leading-[1.15] font-light tracking-tight text-white">{e.titulo}</p>
            <p className="mt-3 text-[15px] leading-relaxed text-white/70">{e.texto}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 flex items-center justify-center gap-2">
        {ESCENAS.map((_, n) => (
          <button
            key={n} type="button" onClick={() => setI(n)}
            aria-label={`Ver pantalla ${n + 1}`} aria-current={n === i}
            className={"h-2 rounded-full transition-all duration-500 " + (n === i ? "w-7 bg-white" : "w-2 bg-white/35 hover:bg-white/60")}
          />
        ))}
      </div>
    </div>
  );
}

/* ---------- Ilustraciones: piezas de la propia interfaz, no fotos ---------- */

function Chip({ children, tono = "white" }: { children: ReactNode; tono?: "white" | "mint" | "indigo" }) {
  const c = tono === "mint" ? "bg-mint/15 text-mint" : tono === "indigo" ? "bg-[#8B7FF8]/20 text-[#C9C2FF]" : "bg-white/10 text-white/70";
  return <span className={"inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] " + c}>{children}</span>;
}

function VisualCascada() {
  const lineas = ["Crecimiento", "Operación", "Cliente"];
  return (
    <div className="flex h-full flex-col items-center">
      <div className="w-[80%] rounded-xl bg-gradient-to-br from-[#2B1F8A] to-[#4F3FE0] px-4 py-3 text-center">
        <div className="text-[9.5px] font-semibold uppercase tracking-[0.2em] text-mint">MEGA · 2032</div>
        <div className="mt-1 text-[12.5px] font-medium leading-snug text-white">Duplicar el EBITDA con el mejor servicio de la región</div>
      </div>
      <div className="h-4 w-px bg-white/25" />
      <div className="h-px w-[68%] bg-white/25" />
      <div className="grid w-full grid-cols-3 gap-2">
        {lineas.map((l, n) => (
          <div key={l} className="flex flex-col items-center">
            <div className="h-3 w-px bg-white/25" />
            <div className="w-full rounded-lg border border-white/10 bg-white/[0.06] px-2 py-2 text-center">
              <div className="text-[8.5px] uppercase tracking-[0.18em] text-white/45">Línea {n + 1}</div>
              <div className="text-[11px] font-medium text-white">{l}</div>
            </div>
            <div className="h-3 w-px bg-white/25" />
            <div className="flex w-full items-center gap-1.5 rounded-md bg-white/[0.05] px-2 py-1.5">
              <span className={"h-1.5 w-1.5 rounded-full " + (n === 1 ? "bg-amber-400" : "bg-mint")} />
              <span className="h-1 flex-1 rounded-full bg-white/20" />
            </div>
            <div className="mt-1 flex w-full items-center gap-1.5 rounded-md bg-white/[0.05] px-2 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-mint" />
              <span className="h-1 w-2/3 rounded-full bg-white/20" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function VisualScorecard() {
  const filas: [string, string, string, string][] = [
    ["Entregas a tiempo", "96.1%", "bg-mint", "M0 14 L10 11 L20 12 L30 7 L40 8 L50 3"],
    ["Venta a nuevas cuentas", "$4.9M", "bg-mint", "M0 13 L10 12 L20 9 L30 10 L40 6 L50 5"],
    ["Costo logístico", "5.9%", "bg-amber-400", "M0 5 L10 7 L20 6 L30 10 L40 9 L50 12"],
  ];
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between">
        <div className="text-[12.5px] font-medium text-white">Mi scorecard</div>
        <Chip tono="mint">Septiembre</Chip>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {[["Al día", "8"], ["Atención", "2"], ["Avance", "84%"]].map(([k, v]) => (
          <div key={k} className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-2">
            <div className="text-[8.5px] uppercase tracking-[0.16em] text-white/45">{k}</div>
            <div className="text-[18px] font-light tabular-nums text-white">{v}</div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex-1 space-y-1.5">
        {filas.map(([n, v, c, d]) => (
          <div key={n} className="flex items-center gap-3 rounded-lg bg-white/[0.05] px-3 py-2">
            <span className={"h-2 w-2 shrink-0 rounded-full " + c} />
            <span className="flex-1 truncate text-[11.5px] text-white/85">{n}</span>
            <svg width="50" height="16" viewBox="0 0 50 16" aria-hidden><path d={d} fill="none" stroke="currentColor" strokeWidth="1.5" className={c === "bg-mint" ? "text-mint" : "text-amber-400"} /></svg>
            <span className="w-12 text-right text-[11.5px] font-medium tabular-nums text-white">{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function VisualSesion() {
  const acuerdos: [string, string, string, boolean][] = [
    ["Ajustar ruta Saltillo", "DP", "12 oct", true],
    ["Plan de retención", "KM", "18 oct", true],
    ["Revisar costo logístico", "LR", "25 oct", false],
  ];
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[12.5px] font-medium text-white">Sesión de seguimiento</div>
          <div className="text-[10.5px] text-white/50">Excelencia operativa · 30 min</div>
        </div>
        <Chip tono="indigo">Cerrada</Chip>
      </div>
      <div className="mt-4 text-[8.5px] uppercase tracking-[0.18em] text-white/45">Compromisos</div>
      <div className="mt-2 flex-1 space-y-1.5">
        {acuerdos.map(([t, p, f, ok]) => (
          <div key={t} className="flex items-center gap-3 rounded-lg bg-white/[0.05] px-3 py-2">
            <span className={"grid h-4 w-4 shrink-0 place-items-center rounded-full border " + (ok ? "border-mint bg-mint" : "border-white/40")}>
              {ok && <svg width="9" height="9" viewBox="0 0 12 12" aria-hidden><path d="M2.5 6.5 5 9l4.5-6" fill="none" stroke="#0E1030" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
            </span>
            <span className={"flex-1 truncate text-[11.5px] " + (ok ? "text-white/60 line-through decoration-white/30" : "text-white/90")}>{t}</span>
            <span className="grid h-5 w-5 place-items-center rounded-full bg-white/10 text-[8.5px] font-semibold text-white/80">{p}</span>
            <span className="w-11 text-right text-[10.5px] tabular-nums text-white/55">{f}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10"><div className="h-full w-2/3 rounded-full bg-mint" /></div>
        <span className="text-[10.5px] tabular-nums text-white/60">2 de 3 cumplidos</span>
      </div>
    </div>
  );
}
