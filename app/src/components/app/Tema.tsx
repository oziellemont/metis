"use client";
/**
 * Modo nocturno de la plataforma. Vive en <html data-noche> (los colores están en globals.css) y se recuerda en este
 * navegador. Al salir de la plataforma (sitio, acceso, consola, métis CEO) la marca se quita: ahí no aplica.
 */
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { CLAVE_TEMA as CLAVE } from "./guionTema";

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

const guardado = () => { try { return localStorage.getItem(CLAVE) === "noche"; } catch { return false; } };
const marcar = (noche: boolean) => { const r = document.documentElement; if (noche) r.dataset.noche = ""; else delete r.dataset.noche; };

export function useTema() {
  const [noche, setNoche] = useState(false);
  useIso(() => {
    const leer = () => { const n = guardado(); setNoche(n); marcar(n); };
    leer();
    const otra = (e: StorageEvent) => { if (e.key === CLAVE) leer(); }; // cambio hecho en otra pestaña
    window.addEventListener("storage", otra);
    return () => { window.removeEventListener("storage", otra); marcar(false); };
  }, []);

  /** Cambia de modo; el nuevo se abre como un círculo desde el botón (si el navegador lo permite). */
  const alternar = useCallback((boton?: HTMLElement | null) => {
    const n = !document.documentElement.hasAttribute("data-noche");
    try { localStorage.setItem(CLAVE, n ? "noche" : "dia"); } catch { /* sin almacenamiento: sólo dura esta visita */ }
    const aplicar = () => { marcar(n); flushSync(() => setNoche(n)); };
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!boton || quieto || typeof document.startViewTransition !== "function") { aplicar(); return; }
    const root = document.documentElement, b = boton.getBoundingClientRect();
    const x = b.left + b.width / 2, y = b.top + b.height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.dataset.cambio = "";
    const t = document.startViewTransition(aplicar);
    t.ready.then(() => root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 620, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
    t.finished.finally(() => { delete root.dataset.cambio; });
  }, []);

  return { noche, alternar };
}
