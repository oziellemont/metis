"use client";
/**
 * Vigila la inactividad en las pantallas con sesión (plataforma y consola). Avisa 2 minutos antes
 * y, si nadie responde, cierra la sesión de este navegador y manda al login. Reglas en lib/inactividad.ts.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { cerrarPorInactividad } from "@/lib/auth";
import { estadoDe, loginPorInactividad, marcarActividad, reloj, segundosRestantes, ultimaActividad } from "@/lib/inactividad";

/** Sin «scroll»: también lo disparan las animaciones, sin que haya nadie. */
const EVENTOS = ["pointerdown", "pointermove", "keydown", "wheel", "touchmove"] as const;
/** Cada cuánto se anota la actividad, para no escribir en cada movimiento del mouse. */
const ANOTAR_MS = 5000;

export function CierrePorInactividad() {
  const [resta, setResta] = useState<number | null>(null);
  const [cerrando, setCerrando] = useState(false);
  const saliendo = useRef(false);
  const dialogo = useRef<HTMLDialogElement>(null);

  const revisar = useCallback(() => {
    if (saliendo.current) return "vencida" as const;
    const ahora = Date.now(), ultima = ultimaActividad();
    const e = estadoDe(ultima, ahora);
    if (e === "vencida") {
      saliendo.current = true;
      setCerrando(true);
      const { pathname, search, hash } = window.location;
      cerrarPorInactividad().finally(() => window.location.replace(loginPorInactividad(pathname + search + hash)));
    } else setResta(e === "aviso" && ultima !== null ? segundosRestantes(ultima, ahora) : null);
    return e;
  }, []);

  useEffect(() => {
    // Al abrir: si la última actividad ya venció (navegador cerrado, equipo suspendido), sale de una vez.
    if (revisar() === "activa") marcarActividad();
    let anotada = Date.now();
    let x = NaN, y = NaN;
    const actividad = (e: Event) => {
      // El navegador emite «pointermove» con el mouse quieto cuando la página cambia debajo: no cuenta.
      if (e.type === "pointermove") {
        const p = e as PointerEvent, primero = Number.isNaN(x), igual = p.screenX === x && p.screenY === y;
        x = p.screenX; y = p.screenY;
        if (primero || igual) return;
      }
      const ahora = Date.now();
      if (ahora - anotada < ANOTAR_MS) return;
      // Primero se revisa: mover el mouse al volver no debe revivir una sesión vencida ni quitar el aviso.
      if (revisar() !== "activa") return;
      anotada = ahora;
      marcarActividad(ahora);
    };
    const op = { passive: true, capture: true };
    EVENTOS.forEach((n) => window.addEventListener(n, actividad, op));
    const alVolver = () => { revisar(); };
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alVolver);
    window.addEventListener("pageshow", alVolver);
    window.addEventListener("storage", alVolver); // actividad en otra pestaña
    const t = setInterval(revisar, 1000);
    return () => {
      clearInterval(t);
      EVENTOS.forEach((n) => window.removeEventListener(n, actividad, op));
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alVolver);
      window.removeEventListener("pageshow", alVolver);
      window.removeEventListener("storage", alVolver);
    };
  }, [revisar]);

  const abierto = resta !== null && !cerrando;
  useEffect(() => {
    if (!abierto) return;
    const d = dialogo.current, titulo = document.title;
    d?.showModal();
    document.title = "Tu sesión está por cerrarse";
    return () => { d?.close(); document.title = titulo; };
  }, [abierto]);

  const seguir = () => { if (revisar() === "vencida") return; marcarActividad(); setResta(null); };

  if (cerrando) return <div role="status" className="fixed inset-0 z-[100] grid place-items-center bg-[#0E1030] text-[15px] text-white/80">Cerrando tu sesión por inactividad…</div>;
  return (
    <dialog ref={dialogo} aria-labelledby="inactividad-titulo" aria-describedby="inactividad-texto" onCancel={(e) => { e.preventDefault(); seguir(); }}
      className="m-auto w-[min(23rem,calc(100vw-2rem))] rounded-3xl border-0 bg-white p-7 text-center text-ink shadow-2xl backdrop:bg-[#0E1030]/60 backdrop:backdrop-blur-sm">
      <h2 id="inactividad-titulo" className="text-xl font-light tracking-tight">¿Sigues <strong className="font-semibold">ahí?</strong></h2>
      <p id="inactividad-texto" className="mt-2 text-sm leading-relaxed text-slate-500">Llevas un rato sin actividad. Para proteger tu información, vamos a cerrar tu sesión. Lo que no hayas guardado se perderá.</p>
      <div role="timer" className="my-5 text-4xl font-light tabular-nums text-indigo">{reloj(resta ?? 0)}</div>
      <button type="button" autoFocus onClick={seguir} className="inline-flex w-full items-center justify-center rounded-full bg-ink px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-indigo focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo">Seguir en mi sesión</button>
    </dialog>
  );
}
