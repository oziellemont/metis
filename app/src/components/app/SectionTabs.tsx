"use client";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import type { NavSection, NavTab } from "@/lib/nav/sections";

/**
 * Pestañas de una sección con efecto «pill glide»: una cápsula blanca se desliza bajo la pestaña
 * activa y una sombra tenue sigue al cursor. Se monta en el Shell (no en cada página), así que la
 * cápsula viaja de una pestaña a otra al navegar en lugar de reaparecer.
 */
export function SectionTabs({ section, active, badgeOf }: { section: NavSection; active: string | null; badgeOf: (t: NavTab) => number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  const [hover, setHover] = useState<{ x: number; w: number } | null>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const find = () => (active ? wrap.current?.querySelector<HTMLElement>(`[data-tab="${CSS.escape(active)}"]`) : null);
    const update = () => { const el = find(); setPill(el ? { x: el.offsetLeft, w: el.offsetWidth } : null); };
    update();
    // la primera vez se coloca sin animación; después se desliza
    const t = requestAnimationFrame(() => setReady(true));
    const ro = new ResizeObserver(update);
    if (wrap.current) ro.observe(wrap.current);
    document.fonts?.ready.then(update).catch(() => {});
    find()?.scrollIntoView({ block: "nearest", inline: "nearest" });
    return () => { cancelAnimationFrame(t); ro.disconnect(); };
  }, [active, section.key]);

  if (section.tabs.length < 2) return null;

  return (
    <div className="no-print -mx-1 mb-8 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <nav
        ref={wrap}
        aria-label={section.label}
        onMouseLeave={() => setHover(null)}
        className="relative inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1"
      >
        {hover && (
          <span aria-hidden className="tab-glide pointer-events-none absolute inset-y-1 left-0 rounded-full bg-white/60"
            style={{ transform: `translateX(${hover.x}px)`, width: hover.w }} />
        )}
        {pill && (
          <span aria-hidden className={clsx("pointer-events-none absolute inset-y-1 left-0 rounded-full bg-white shadow-[0_1px_2px_rgba(23,26,58,0.06),0_4px_14px_-6px_rgba(23,26,58,0.22)] ring-1 ring-slate-200/70", ready && "tab-glide")}
            style={{ transform: `translateX(${pill.x}px)`, width: pill.w }} />
        )}
        {section.tabs.map((t) => {
          const on = t.href === active;
          const n = badgeOf(t);
          return (
            <Link
              key={t.href}
              href={t.href}
              data-tab={t.href}
              aria-current={on ? "page" : undefined}
              onMouseEnter={(e) => setHover({ x: e.currentTarget.offsetLeft, w: e.currentTarget.offsetWidth })}
              className={clsx("relative z-10 inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-[14px] transition-colors duration-200",
                on ? "font-medium text-ink" : "text-slate-500 hover:text-ink")}
            >
              {t.label}
              {n > 0 && <span className={clsx("grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10px] font-semibold text-white", t.badge === "sesiones" ? "bg-amber" : "bg-coral")}>{n}</span>}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
