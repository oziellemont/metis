"use client";
/**
 * Tarjeta de vidrio ahumado del acceso. Se despeja al aparecer, cambia de tamaño con suavidad y,
 * al pasar de una pantalla a otra (`vista`), el contenido se disuelve como humo.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";

export function VidrioAhumado({ vista, children }: { vista?: string; children: ReactNode }) {
  const dentro = useRef<HTMLDivElement>(null);
  const [alto, setAlto] = useState<number>();
  useEffect(() => {
    const el = dentro.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setAlto(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="vidrio" onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`); e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`); }}>
      <div className="vidrio-alto" style={{ height: alto }}>
        <div ref={dentro}><div key={vista} className="vidrio-humo p-6 sm:p-9">{children}</div></div>
      </div>
    </div>
  );
}
