"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import {
  Home, CalendarClock, Gauge, ListChecks, RotateCcw, AlertTriangle, X, Loader2, Shield, GraduationCap, Lock, Menu, Settings,
} from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { StrategyMapIcon } from "@/components/ui/StrategyMapIcon";
import { Avatar } from "@/components/ui/primitives";
import { useMetis } from "@/lib/store";
import { GlobalSearch, useFocusFromHash } from "@/components/app/GlobalSearch";
import { useAcademy } from "@/components/academy/AcademyProvider";
import { HelpGuide } from "@/components/app/HelpGuide";
import { toLoad } from "@/lib/domain/dataState";
import { calculatedEsIds } from "@/lib/domain/formulas";
import { activeTab, visibleSections, type NavSection, type NavTab, type SectionKey } from "@/lib/nav/sections";
import { SectionTabs } from "@/components/app/SectionTabs";
import { needsAttention } from "@/lib/sessions/unlock";
import { CrossIcon, SelectMenu, useRubberBand } from "@/components/ui/motion";

/** Ícono de cada sección de la barra superior. */
const ICON: Record<SectionKey, React.ElementType> = {
  inicio: Home, estrategia: StrategyMapIcon, desempeno: Gauge, ejecucion: CalendarClock, compromisos: ListChecks, config: Settings,
};

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const s = useMetis();
  const me = s.userOf(s.currentUserId);
  const real = s.mode === "supabase";
  useFocusFromHash();
  const academy = useAcademy();
  const router = useRouter();
  const locked = academy.locked;
  const onAcademy = path === "/academy" || path.startsWith("/academy/");
  useEffect(() => { if (locked && !onAcademy) router.replace("/academy"); }, [locked, onAcademy, router]);
  const canConfig = me.role === "admin" || me.role === "manager";
  const hasTeam = s.users.some((u) => u.managerId === me.id);

  const sections = visibleSections({ canConfig, hasTeam, cadence: !!s.tenant.features?.cadence });
  const current = activeTab(path, sections);
  const main = sections.filter((x) => x.key !== "config");
  const config = sections.find((x) => x.key === "config");

  const searchPages = [
    { href: "/academy", label: "Academy" },
    ...(locked ? [] : sections.flatMap((sec) => sec.tabs.map((t) => ({
      href: t.href,
      label: t.href === "/config/estrategia" ? "MEGA y LAE (Estrategia)" : t.label,
    })))),
    ...(s.isPlatformAdmin ? [{ href: "/consola", label: "Consola de clientes" }] : []),
  ];

  const pendingLoads = toLoad(s.results, s.scorecardItems, s.elementScopes.filter((es) => es.ownerUserId === me.id && !calculatedEsIds(s.formulas, s.elementScopes).has(es.id)).map((es) => es.id), s.year, s.month).length;
  // compromisos abiertos que vencen hoy o antes · sesiones esperando aprobación del líder
  const todayIso = new Date().toISOString().slice(0, 10);
  const dueCommitments = s.commitments.filter((c) => c.approved && c.status === "open" && c.ownerId === me.id && c.dueDate && c.dueDate <= todayIso).length;
  // por aprobar, abiertas o vencidas (la fecha pasó y no se presentó)
  // solo las que ya se desbloquearon: una sesión que falta mucho no cuenta como pendiente
  const nowDate = new Date();
  const sessionsToApprove = s.sessions.filter((x) => x.leaderId === me.id && needsAttention(x, s.sessions, nowDate)).length;

  const badgeOf = (t: NavTab) => (t.badge === "carga" ? pendingLoads : t.badge === "sesiones" ? sessionsToApprove : t.badge === "compromisos" ? dueCommitments : 0);
  const sectionBadge = (sec: NavSection) => sec.tabs.reduce((n, t) => n + badgeOf(t), 0);

  const [menu, setMenu] = useState(false);
  useEffect(() => { setMenu(false); }, [path]);

  // opción activa de la barra superior (sobre ella se desliza la cápsula morada)
  const onConsola = path === "/consola" || path.startsWith("/consola/");
  const activeHref = onAcademy ? "/academy" : onConsola ? "/consola" : current ? current.section.tabs[0].href : null;

  /** Opciones de la barra: secciones, Academy y, según el rol, Configuración y Consola de clientes. */
  const items: { href: string; label: string; icon: React.ElementType; badge: number; badgeTone: string }[] = [
    ...main.map((sec) => ({
      href: sec.tabs[0].href, label: sec.label, icon: ICON[sec.key], badge: sectionBadge(sec),
      badgeTone: sec.key === "ejecucion" && sessionsToApprove > 0 ? "bg-amber" : "bg-coral",
    })),
    { href: "/academy", label: "Academy", icon: GraduationCap, badge: 0, badgeTone: "bg-coral" },
    ...(config ? [{ href: config.tabs[0].href, label: config.label, icon: Settings, badge: 0, badgeTone: "bg-coral" }] : []),
    ...(s.isPlatformAdmin ? [{ href: "/consola", label: "Consola de clientes", icon: Shield, badge: 0, badgeTone: "bg-coral" }] : []),
  ];

  const nav = (vertical: boolean) => (
    <GlideNav label="Menú principal" active={activeHref} vertical={vertical}>
      {(target) => items.map(({ href, label, icon: Icon, badge, badgeTone }) => {
        const on = target === href;
        // en la barra superior sólo va el ícono (todos del mismo tamaño) y el nombre sale al pasar el mouse
        const base = clsx("relative z-10 flex items-center whitespace-nowrap rounded-full transition-colors duration-200",
          vertical ? "gap-2 px-4 py-2.5 text-[15px]" : "h-10 w-10 justify-center");
        const tip = vertical ? undefined : label;
        // Academy siempre abre; el resto espera a que se complete el curso
        if (locked && href !== "/academy") {
          return (
            <span key={href} data-tip={vertical ? undefined : `${label} · se desbloquea al completar mêtis Academy`} title={vertical ? "Se desbloquea al completar mêtis Academy" : undefined} aria-label={vertical ? undefined : label} className={clsx(base, "cursor-not-allowed select-none text-slate-300")}>
              <Icon size={vertical ? 16 : 18} className="shrink-0" /><span className={vertical ? "" : "sr-only"}>{label}</span><Lock size={vertical ? 12 : 9} className={vertical ? "ml-auto" : "absolute bottom-1.5 right-1.5"} />
            </span>
          );
        }
        return (
          <Link key={href} href={href} data-nav={href} data-tip={tip} aria-label={vertical ? undefined : label} aria-current={href === activeHref ? "page" : undefined}
            className={clsx(base, on ? "font-medium text-white" : "text-slate-500 hover:text-ink")}>
            <Icon size={vertical ? 16 : 19} strokeWidth={on ? 2 : 1.7} className="shrink-0" />
            <span className={vertical ? "" : "sr-only"}>{label}</span>
            {badge > 0 && <span className={clsx("grid place-items-center rounded-full font-semibold text-white", vertical ? "ml-auto h-[18px] min-w-[18px] px-1 text-[10px]" : "absolute -right-0.5 -top-0.5 h-4 min-w-4 px-1 text-[9px] ring-2 ring-white", vertical && on && "ring-2 ring-white/70", badgeTone)}>{badge}</span>}
          </Link>
        );
      })}
    </GlideNav>
  );

  const showTabs = !locked && !!current && current.section.tabs.length > 1;
  const mainRef = useRef<HTMLElement>(null);
  useRubberBand(mainRef);

  return (
    <div className="plataforma min-h-screen">
    <div className="stage-root flex min-h-screen flex-col">
      {menu && (
        <div className="no-print md:hidden fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Menú">
          <button className="detail-fade absolute inset-0 bg-[#0E1030]/40 backdrop-blur-[2px]" aria-label="Cerrar menú" onClick={() => setMenu(false)} />
          <div className="help-in absolute inset-y-0 left-0 flex w-[min(19rem,86vw)] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between px-5 pt-5 pb-4">
              <Link href="/inicio" className="flex items-center" aria-label="Ir a inicio"><Logo height={26} priority /></Link>
              <button onClick={() => setMenu(false)} className="grid h-9 w-9 place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-ink" aria-label="Cerrar menú"><X size={18} /></button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6">{nav(true)}</div>
          </div>
        </div>
      )}

      <header className="no-print sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="flex items-center gap-3 px-4 py-2.5 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr] md:gap-5">
          <button onClick={() => setMenu(true)} className="md:hidden -ml-1 grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-slate-100" aria-label="Abrir menú" aria-expanded={menu}><CrossIcon on={menu} a={<Menu size={20} />} b={<X size={20} />} /></button>
          <Link href="/inicio" className="flex w-fit shrink-0 items-center" aria-label="Ir a inicio"><Logo variant="icon" height={34} priority /></Link>
          {/* menú centrado en la barra; si el lado derecho crece, se recorre sin encimarse */}
          <div className="hidden min-w-0 overflow-x-auto py-0.5 md:block [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{nav(false)}</div>
          <div className="ml-auto flex shrink-0 items-center justify-end gap-2">
            <GlobalSearch pages={searchPages} overlay />
            {s.saving && <span className="hidden sm:inline-flex items-center gap-1 text-xs text-slate-400"><Loader2 size={12} className="animate-spin" /> Guardando…</span>}
            {s.tenants.length > 1 ? (
              <SelectMenu className="hidden sm:block" label="Empresa" title="Cambiar de empresa" value={s.tenant.id} onChange={(v) => s.switchTenant(v)} options={s.tenants.map((t) => ({ value: t.id, label: t.name }))} />
            ) : (
              <span className="hidden sm:inline-flex max-w-[13rem] items-center rounded-full border border-slate-200 bg-white py-1.5 px-4 text-sm text-ink" title="Empresa"><span className="truncate">{s.tenant.name}</span></span>
            )}
            {!real && (
              <SelectMenu className="hidden sm:block" label="Ver como" title="Modo demo · ver como" value={s.currentUserId} onChange={(v) => s.setCurrentUser(v)} options={s.users.map((u) => ({ value: u.id, label: u.name }))} />
            )}
            <span title={`${me.name}${me.email ? ` · ${me.email}` : ""}`}><Avatar initials={me.initials} /></span>
          </div>
        </div>
      </header>
      <div className="flex-1 min-w-0 flex flex-col">
        {!real && (
          <div className="no-print bg-amber-soft text-[#9A5B00] text-xs px-4 md:px-8 py-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span><strong>Modo demo</strong> · datos ficticios de Grupo Andes · los cambios se guardan sólo en este navegador.</span>
            <button onClick={s.reset} className="ml-auto inline-flex items-center gap-1 hover:underline"><RotateCcw size={12} /> Reiniciar demo</button>
          </div>
        )}
        {locked && !onAcademy && (
          <div className="no-print bg-indigo-soft text-indigo text-xs px-4 md:px-8 py-1.5">Abriendo mêtis Academy…</div>
        )}
        {s.syncError && (
          <div role="alert" className="no-print bg-coral/10 text-coral text-xs px-4 md:px-8 py-2 flex items-center gap-3">
            <AlertTriangle size={14} className="shrink-0" /><span>{s.syncError}</span>
            <button onClick={s.clearSyncError} className="ml-auto p-0.5 hover:opacity-70" aria-label="Cerrar"><X size={14} /></button>
          </div>
        )}
        <main ref={mainRef} className="flex-1 w-full px-4 sm:px-6 md:px-10 pt-6 md:pt-8 pb-24 max-w-[1400px] mx-auto">
          {locked && !onAcademy ? null : (
            <>
              {showTabs && current && (
                <div className="no-print mb-6 -mx-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
                  <SectionTabs section={current.section} active={current.tab.href} badgeOf={badgeOf} />
                </div>
              )}
              <div key={current?.tab.href ?? path} className="page-in">{children}</div>
            </>
          )}
        </main>
      </div>
    </div>
      <RailTooltip />
      <div id="metis-layer" />
      <HelpGuide />
    </div>
  );
}

/**
 * Barra de secciones con una cápsula morada que se desliza hasta la opción activa y una sombra tenue
 * que sigue al cursor (la misma animación «pill glide» de las pestañas de cada sección).
 * En el panel del celular se usa en vertical.
 */
function GlideNav({ label, active, vertical, children }: { label: string; active: string | null; vertical: boolean; children: (target: string | null) => React.ReactNode }) {
  const wrap = useRef<HTMLElement>(null);
  type Box = { y: number; x: number; w: number; h: number; key?: string };
  const [pill, setPill] = useState<Box | null>(null);
  const [hover, setHover] = useState<Box | null>(null);
  const [ready, setReady] = useState(false);
  // al dar clic la cápsula sale de inmediato hacia la opción, sin esperar a que cargue la página
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => { setPending(null); }, [active]);
  const target = pending ?? active;
  const box = (el: HTMLElement): Box => ({ y: el.offsetTop, x: el.offsetLeft, w: el.offsetWidth, h: el.offsetHeight });
  useLayoutEffect(() => {
    const find = () => (target ? wrap.current?.querySelector<HTMLElement>(`[data-nav="${CSS.escape(target)}"]`) : null);
    const update = () => { const el = find(); setPill(el ? box(el) : null); };
    update();
    // la primera vez se coloca sin animación; después se desliza
    const t = requestAnimationFrame(() => setReady(true));
    const ro = new ResizeObserver(update);
    if (wrap.current) ro.observe(wrap.current);
    document.fonts?.ready.then(update).catch(() => {});
    if (!vertical) find()?.scrollIntoView({ block: "nearest", inline: "nearest" });
    return () => { cancelAnimationFrame(t); ro.disconnect(); };
  }, [target, vertical]);
  const over = (e: React.MouseEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-nav]");
    if (el && wrap.current?.contains(el)) setHover({ ...box(el), key: el.dataset.nav });
  };
  // sobre la opción ya seleccionada no se dibuja sombra (igual que en las pestañas)
  const onActive = !!hover && hover.key === target;
  return (
    <nav ref={wrap} aria-label={label} onMouseOver={over} onMouseLeave={() => setHover(null)}
      className={clsx("relative", vertical ? "flex flex-col gap-1" : "inline-flex items-center gap-0.5 rounded-full border border-slate-200/80 bg-slate-50 p-1")}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; const el = (e.target as HTMLElement).closest<HTMLElement>("[data-nav]"); if (el?.dataset.nav) setPending(el.dataset.nav); }}>
      {hover && (
        <span aria-hidden className="nav-glide pointer-events-none absolute left-0 top-0 rounded-full bg-slate-200/60"
          style={{ transform: `translate(${hover.x}px, ${hover.y}px)`, width: hover.w, height: hover.h, opacity: onActive ? 0 : 1 }} />
      )}
      {pill && (
        <span aria-hidden className={clsx("pointer-events-none absolute left-0 top-0 rounded-full bg-indigo shadow-[0_6px_16px_-6px_rgba(79,63,224,0.55)]", ready && "nav-glide")}
          style={{ transform: `translate(${pill.x}px, ${pill.y}px)`, width: pill.w, height: pill.h }} />
      )}
      {children(target)}
    </nav>
  );
}

/** Etiqueta flotante para cualquier elemento con data-tip. */
function RailTooltip() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number; side: boolean; below?: boolean } | null>(null);
  useEffect(() => {
    const over = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.("[data-tip]") as HTMLElement | null;
      if (!el) { setTip(null); return; }
      const r = el.getBoundingClientRect();
      // en el menú lateral la etiqueta sale a la derecha; en el resto, arriba y centrada
      const side = !!el.closest("aside");
      const below = !side && !!el.closest("header");
      setTip(side ? { text: el.dataset.tip || "", x: r.right + 10, y: r.top + r.height / 2, side } : { text: el.dataset.tip || "", x: r.left + r.width / 2, y: below ? r.bottom + 8 : r.top - 8, side, below });
    };
    const hide = () => setTip(null);
    document.addEventListener("mouseover", over);
    window.addEventListener("scroll", hide, true);
    return () => { document.removeEventListener("mouseover", over); window.removeEventListener("scroll", hide, true); };
  }, []);
  if (!tip) return null;
  return (
    <div role="tooltip" className={clsx("detail-fade pointer-events-none fixed z-[80] whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium text-white shadow-lg", tip.side ? "-translate-y-1/2" : tip.below ? "-translate-x-1/2" : "-translate-x-1/2 -translate-y-full")}
      style={{ left: tip.x, top: tip.y }}>
      {tip.text}
    </div>
  );
}
