/** Utilidades de animación de láminas. En el PDF (still) todo aparece en su estado final, sin movimiento. */
import { useEffect, useRef, useState, type CSSProperties } from "react";

/** Entrada escalonada: clase + retraso. */
export const rise = (ms: number, cls = "deck-rise"): { className: string; style: CSSProperties } => ({ className: cls, style: { ["--d" as string]: `${ms}ms` } as CSSProperties });

/** Revela n pasos uno tras otro. Con still devuelve n de inmediato. */
export function useSteps(n: number, every = 450, delay = 250, still = false) {
  const [k, setK] = useState(still ? n : 0);
  useEffect(() => {
    if (still) { setK(n); return; }
    setK(0);
    let t: ReturnType<typeof setInterval> | undefined;
    const t0 = setTimeout(() => {
      let i = 0;
      t = setInterval(() => { i++; setK(i); if (i >= n && t) clearInterval(t); }, every);
    }, delay);
    return () => { clearTimeout(t0); if (t) clearInterval(t); };
  }, [n, every, delay, still]);
  return k;
}

/** Cuenta de 0 a target. */
export function useCount(target: number, ms = 1100, delay = 200, still = false) {
  const [v, setV] = useState(still ? target : 0);
  const raf = useRef(0);
  useEffect(() => {
    if (still) { setV(target); return; }
    setV(0);
    let start = 0;
    const tick = (now: number) => {
      if (!start) start = now;
      const k = Math.min(1, (now - start) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf.current = requestAnimationFrame(tick);
    };
    const t = setTimeout(() => { raf.current = requestAnimationFrame(tick); }, delay);
    return () => { clearTimeout(t); cancelAnimationFrame(raf.current); };
  }, [target, ms, delay, still]);
  return v;
}

/** Respeta «reducir movimiento» del sistema. */
export function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!m) return;
    setR(m.matches);
    const f = () => setR(m.matches);
    m.addEventListener?.("change", f);
    return () => m.removeEventListener?.("change", f);
  }, []);
  return r;
}
