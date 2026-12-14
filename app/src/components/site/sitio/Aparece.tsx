"use client";
/**
 * Sitio público mêtis align: el contenido aparece suave una sola vez al entrar en pantalla.
 * Sin JavaScript o con «reducir movimiento» se ve todo desde el inicio.
 */
import { useEffect, useRef, useState, type ElementType, type ReactNode } from "react";

export function Aparece({ children, retraso = 0, como: Tag = "div", className = "" }: { children: ReactNode; retraso?: number; como?: ElementType; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const [estado, setEstado] = useState<"inicial" | "oculto" | "visible">("inicial");
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setEstado("visible"); return; }
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight * 0.92) { setEstado("visible"); return; }
    setEstado("oculto");
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setEstado("visible"); io.disconnect(); } }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const cls = estado === "oculto" ? "sitio-oculto" : estado === "visible" ? "sitio-in" : "";
  return (
    <Tag ref={ref} className={(className + " " + cls).trim()} style={estado === "visible" && retraso ? { animationDelay: `${retraso}ms` } : undefined}>
      {children}
    </Tag>
  );
}
