"use client";
/**
 * Campo de contraseña con la animación de entrada: al enviar, los puntos crecen hasta volverse casillas
 * (mientras el servidor responde) y, sólo si de verdad se pudo entrar, ruedan al centro y se
 * vuelven una palomita. Si falla, las casillas regresan a ser puntos y el campo se sacude.
 */
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Eye, EyeOff } from "lucide-react";
import { campoAcceso, etiquetaAcceso } from "./MarcoAcceso";

export type FaseClave = "quieto" | "cajas" | "listo" | "error";
export const CASILLAS = 8;
const PUNTOS_MAX = 16;
const LADO = 32;

/** Espera lo que dura un paso de la animación; casi nada si la persona pidió menos movimiento. */
export const pausa = (ms: number) => new Promise<void>((r) => setTimeout(r, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? Math.min(ms, 250) : ms));
export const MS_CAJAS = 700;
export const MS_LISTO = 1500;

export function CampoClave({ id, etiqueta, valor, onChange, fase, nueva, extra, placeholder = "Tu contraseña", autoFocus, invalido }: {
  id: string; etiqueta: string; valor: string; onChange: (v: string) => void; fase: FaseClave; nueva?: boolean; extra?: React.ReactNode; placeholder?: string; autoFocus?: boolean; invalido?: string;
}) {
  const [ver, setVer] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(360);
  const activa = fase === "cajas" || fase === "listo";
  useLayoutEffect(() => {
    const el = caja.current;
    if (!el) return;
    const medir = () => setAncho(el.clientWidth);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = Math.min(Math.max(valor.length, 1), PUNTOS_MAX);
  const casillas = Math.min(n, CASILLAS);
  const paso = Math.min((ancho - 24) / casillas, 46);
  const inicio = (ancho - paso * casillas) / 2 + paso / 2;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3"><label htmlFor={id} className={etiquetaAcceso}>{etiqueta}</label>{extra}</div>
      <div ref={caja} data-fase={fase} className={"clave relative mt-2 " + (fase === "error" ? "clave-no" : "")}>
        <input id={id} name="password" required type={ver && !activa ? "text" : "password"} autoComplete={nueva ? "new-password" : "current-password"} maxLength={72} readOnly={activa} autoFocus={autoFocus}
          aria-invalid={fase === "error" || undefined} aria-describedby={invalido}
          className={campoAcceso + " pr-12 " + (activa ? "!text-transparent !caret-transparent selection:bg-transparent" : "")} placeholder={placeholder} value={valor} onChange={(e) => onChange(e.target.value)} />
        {!activa && (
          <button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={ver} className="absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-white/50 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#9D8FFF]">
            {ver ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        )}
        {activa && (
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl">
            {Array.from({ length: n }, (_, i) => {
              const c = Math.min(i, casillas - 1);
              const x = inicio + c * paso;
              return <span key={i} className={"clave-pieza " + (i >= casillas ? "clave-sobra" : "")} style={{ "--de": `${19 + i * 8 - LADO / 2}px`, "--a": `${x - LADO / 2}px`, "--centro": `${ancho / 2 - LADO / 2}px`, "--giro": `${x < ancho / 2 ? 360 : -360}deg`, "--i": Math.min(i, casillas), "--r": Math.abs(c - (casillas - 1) / 2) } as CSSProperties}><i /></span>;
            })}
            {fase === "listo" && <span className="clave-check"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.6 4.6L19 7.6" pathLength={1} /></svg></span>}
          </div>
        )}
      </div>
      <span role="status" className="sr-only">{fase === "cajas" ? "Verificando" : fase === "listo" ? "Listo, entrando" : ""}</span>
    </div>
  );
}

/** Reglas de la contraseña nueva, que se van marcando al escribir. */
export function ReglasClave({ valor }: { valor: string }) {
  const reglas: [string, boolean][] = [["8 caracteres o más", valor.length >= 8], ["Letras y números", /\p{L}/u.test(valor) && /[0-9]/.test(valor)]];
  return (
    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px]">
      {reglas.map(([t, ok]) => <li key={t} className={"flex items-center gap-2 transition-colors " + (ok ? "text-white" : "text-white/55")}><span aria-hidden className={"h-1.5 w-1.5 rounded-full transition-colors " + (ok ? "bg-[#9D8FFF]" : "bg-white/25")} />{t}<span className="sr-only">{ok ? " (cumple)" : " (falta)"}</span></li>)}
    </ul>
  );
}
