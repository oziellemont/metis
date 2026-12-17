"use client";
/**
 * Retroalimentación visual compartida.
 *
 *  burst(el)    · partículas que salen del elemento al completar una tarea (un festejo breve).
 *  EmptyState   · el lugar de una lista vacía: una ilustración tranquila, un mensaje y una acción.
 *  .tap (CSS)   · todo lo que se pica (checks, botones de estado) se hunde y rebota al soltar.
 *
 * Todo respeta «reducir movimiento» del sistema: sin animación, el cambio se ve igual de claro.
 */
import type { ReactNode } from "react";
import clsx from "clsx";

const COLORS = ["#14C98E", "#2EE6A8", "#4F3FE0", "#6D5DF6", "#F5A524", "#2FA7F5"];

const still = () => typeof window === "undefined" || !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Festejo de tarea cumplida: un anillo y unas partículas que salen del centro del elemento. */
export function burst(el: Element | null | undefined, opts: { count?: number } = {}) {
  if (!el || still() || typeof document === "undefined") return;
  const r = el.getBoundingClientRect();
  if (!r.width && !r.height) return;
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = `position:fixed;left:${cx}px;top:${cy}px;width:0;height:0;pointer-events:none;z-index:90;`;
  document.body.appendChild(layer);

  const ring = document.createElement("span");
  ring.style.cssText = "position:absolute;left:-14px;top:-14px;width:28px;height:28px;border-radius:999px;border:2px solid #14C98E;";
  layer.appendChild(ring);
  ring.animate([{ transform: "scale(.4)", opacity: 0.9 }, { transform: "scale(1.9)", opacity: 0 }], { duration: 520, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });

  const n = opts.count ?? 14;
  let longest = 520;
  for (let i = 0; i < n; i++) {
    const p = document.createElement("span");
    const size = 4 + Math.random() * 4;
    const round = Math.random() > 0.35;
    p.style.cssText = `position:absolute;left:${-size / 2}px;top:${-size / 2}px;width:${size}px;height:${round ? size : size * 0.45}px;border-radius:${round ? "999px" : "2px"};background:${COLORS[i % COLORS.length]};`;
    layer.appendChild(p);
    const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.6;
    const dist = 26 + Math.random() * 26;
    const dx = Math.cos(angle) * dist, dy = Math.sin(angle) * dist;
    const spin = (Math.random() - 0.5) * 360;
    const duration = 560 + Math.random() * 260;
    longest = Math.max(longest, duration);
    p.animate([
      { transform: "translate(0,0) scale(1) rotate(0deg)", opacity: 1 },
      { transform: `translate(${dx * 0.8}px, ${dy * 0.8}px) scale(1) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy + 10}px) scale(.4) rotate(${spin}deg)`, opacity: 0 },
    ], { duration, easing: "cubic-bezier(.15,.75,.3,1)", fill: "forwards" });
  }
  window.setTimeout(() => layer.remove(), longest + 60);
}

/** Lista vacía: ocupa el lugar de la lista con calma, nunca un hueco en blanco. */
export function EmptyState({ icon, title, text, action, tone = "calm", className }: {
  icon: ReactNode; title: string; text?: ReactNode; action?: ReactNode; tone?: "calm" | "done"; className?: string;
}) {
  return (
    <div className={clsx("empty-in flex flex-col items-center px-6 py-12 text-center", className)}>
      <div className="relative mb-4 grid h-20 w-20 place-items-center">
        <span aria-hidden className={clsx("empty-halo absolute inset-0 rounded-full", tone === "done" ? "bg-mint-soft" : "bg-indigo-soft")} />
        <span aria-hidden className={clsx("absolute inset-3 rounded-full", tone === "done" ? "bg-mint/15" : "bg-indigo/10")} />
        <span className={clsx("empty-float relative", tone === "done" ? "text-[#0B7F59]" : "text-indigo")}>{icon}</span>
      </div>
      <div className="text-[15px] font-semibold text-ink">{title}</div>
      {text && <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
