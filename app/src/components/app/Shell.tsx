"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import {
  Home, CalendarClock, Gauge, ListChecks, RotateCcw, AlertTriangle, X, Loader2, Shield, GraduationCap, Menu, Search, Settings,
} from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { StrategyMapIcon } from "@/components/ui/StrategyMapIcon";
import { BarraLateral, type OpcionMenu } from "@/components/app/BarraLateral";
import { useTema } from "@/components/app/Tema";
import { signOut } from "@/lib/auth";
import { useMetis } from "@/lib/store";
import { GlobalSearch, useFocusFromHash } from "@/components/app/GlobalSearch";
import { useAcademy } from "@/components/academy/AcademyProvider";
import { HelpGuide } from "@/components/app/HelpGuide";
import { toLoad } from "@/lib/domain/dataState";
import { autoEsIds } from "@/lib/domain/autoValues";
import { activeTab, visibleSections, type NavSection, type NavTab, type SectionKey } from "@/lib/nav/sections";
import { SectionTabs } from "@/components/app/SectionTabs";
import { needsAttention } from "@/lib/sessions/unlock";
import { useRubberBand } from "@/components/ui/motion";

/** Se recuerda si la barra lateral quedó abierta. */
const BARRA_KEY = "metis-barra";
const MOV_BARRA: KeyframeAnimationOptions = { duration: 280, easing: "cubic-bezier(.34,1.1,.5,1)" };
const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Ícono de cada sección del menú. */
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

  const pendingLoads = toLoad(s.results, s.scorecardItems, s.elementScopes.filter((es) => es.ownerUserId === me.id && !autoEsIds(s).has(es.id)).map((es) => es.id), s.year, s.month).length;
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

  // barra lateral: contraída (sólo íconos) o abierta; Ctrl/⌘ + B la alterna
  const [abierta, setAbierta] = useState(false);
  useEffect(() => { try { setAbierta(localStorage.getItem(BARRA_KEY) === "1"); } catch { /* sin almacenamiento */ } }, []);
  const lado = useRef<HTMLElement>(null), columna = useRef<HTMLDivElement>(null);
  const antes = useRef<{ x: number; ancho: number } | null>(null);
  const alternar = useCallback(() => {
    const b = lado.current?.querySelector(".vidrio-barra");
    if (b && columna.current) antes.current = { x: columna.current.getBoundingClientRect().left, ancho: b.getBoundingClientRect().width };
    setAbierta((v) => {
      try { localStorage.setItem(BARRA_KEY, v ? "0" : "1"); } catch { /* sin almacenamiento */ }
      return !v;
    });
  }, []);
  // La página se acomoda una sola vez, a su ancho final, y se desliza con transform. Animar el ancho de la columna
  // obligaba a recalcular toda la pantalla en cada cuadro.
  useIso(() => {
    const a = antes.current, c = columna.current, b = lado.current?.querySelector<HTMLElement>(".vidrio-barra");
    antes.current = null;
    if (!a || !c || !b || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    [c, b].forEach((el) => el.getAnimations().forEach((m) => m.cancel()));
    c.animate({ transform: [`translateX(${a.x - c.getBoundingClientRect().left}px)`, "translateX(0)"] }, MOV_BARRA);
    b.animate({ width: [`${a.ancho}px`, `${b.getBoundingClientRect().width}px`] }, MOV_BARRA);
  }, [abierta]);
  const [buscar, setBuscar] = useState(false);
  const cerrarBuscar = useCallback(() => setBuscar(false), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const escribe = e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable=true]") !== null;
      const k = e.key.toLowerCase(), mando = (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey;
      if (mando && k === "b" && !escribe) { e.preventDefault(); alternar(); }
      else if ((mando && k === "k") || (e.key === "/" && !escribe)) { e.preventDefault(); setMenu(false); setBuscar(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [alternar]);
  const { noche, alternar: cambiarTema } = useTema();

  // opción activa del menú (sobre ella se desliza la cápsula)
  const onConsola = path === "/consola" || path.startsWith("/consola/");
  const activeHref = onAcademy ? "/academy" : onConsola ? "/consola" : current ? current.section.tabs[0].href : null;

  /** Academy siempre abre; el resto espera a que se complete el curso. */
  const deSeccion = (sec: NavSection): OpcionMenu => ({
    href: sec.tabs[0].href, label: sec.label, icon: ICON[sec.key], badge: sectionBadge(sec), bloqueada: locked,
    tabs: sec.tabs.map((t) => ({ href: t.href, label: t.label, badge: badgeOf(t) })),
  });
  const suelta = (href: string, label: string, icon: React.ElementType, bloqueada: boolean): OpcionMenu => ({ href, label, icon, badge: 0, bloqueada, tabs: [] });
  const grupos: OpcionMenu[][] = [
    [...main.map(deSeccion), suelta("/academy", "Academy", GraduationCap, false)],
    [...(config ? [deSeccion(config)] : []), ...(s.isPlatformAdmin ? [suelta("/consola", "Consola de clientes", Shield, locked)] : [])],
  ];

  const barra = {
    grupos, activa: activeHref, tabActiva: current?.tab.href ?? null, noche, onTema: cambiarTema,
    onBuscar: () => { setMenu(false); setBuscar(true); },
    persona: { nombre: me.name, correo: me.email, iniciales: me.initials }, empresa: s.tenant.name,
    listas: [
      ...(s.tenants.length > 1 ? [{ titulo: "Cambiar de empresa", valor: s.tenant.id, opciones: s.tenants.map((t) => ({ value: t.id, label: t.name })), elegir: (v: string) => s.switchTenant(v) }] : []),
      ...(!real ? [{ titulo: "Demo · ver como", valor: s.currentUserId, opciones: s.users.map((u) => ({ value: u.id, label: u.name })), elegir: (v: string) => s.setCurrentUser(v) }] : []),
    ],
    onSalir: () => { signOut().finally(() => window.location.assign("/login")); },
  };
  const guardando = <><Loader2 size={12} className="animate-spin" /> Guardando…</>;

  const showTabs = !locked && !!current && current.section.tabs.length > 1;
  const mainRef = useRef<HTMLElement>(null);
  useRubberBand(mainRef);

  return (
    <div className="plataforma min-h-screen">
    <div className="stage-root flex min-h-screen overflow-x-clip">
      <aside ref={lado} className={clsx("no-print relative z-30 hidden shrink-0 md:block", abierta ? "w-[17.25rem]" : "w-[5.125rem]")}>
        <div className="sticky top-0 h-screen py-3 pl-3 [contain:layout_size]"><BarraLateral {...barra} abierta={abierta} onAlternar={alternar} /></div>
      </aside>

      {menu && (
        <div className="no-print md:hidden fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Menú">
          <button className="detail-fade absolute inset-0 bg-[#0E1030]/40 backdrop-blur-[2px]" aria-label="Cerrar menú" onClick={() => setMenu(false)} />
          <div className="absolute inset-y-0 left-0 w-[min(19rem,86vw)]"><BarraLateral {...barra} abierta onCerrar={() => setMenu(false)} /></div>
        </div>
      )}

      <div ref={columna} className="flex-1 min-w-0 flex flex-col">
        {/* en celular: barra breve con menú, logo y buscador; en computadora todo vive en la barra lateral */}
        <header className="vidrio-tope no-print sticky top-0 z-20 flex items-center gap-2 border-b border-slate-200/70 px-3 py-2 md:hidden">
          <button onClick={() => setMenu(true)} className="grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-slate-200/60" aria-label="Abrir menú" aria-expanded={menu}><Menu size={20} /></button>
          <Link href="/inicio" className="flex items-center" aria-label="Ir a inicio"><Logo height={28} priority className="solo-dia" /><Logo variant="mono" height={28} priority className="solo-noche" /></Link>
          <span className="ml-auto inline-flex items-center gap-1 text-xs text-slate-500">{s.saving && guardando}</span>
          <button onClick={() => setBuscar(true)} className="grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-slate-200/60" aria-label="Buscar"><Search size={18} /></button>
        </header>
        {s.saving && <div role="status" className="sup-solida no-print pointer-events-none fixed right-6 top-4 z-40 hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-500 shadow-card md:inline-flex">{guardando}</div>}
        {!real && (
          <div className="no-print bg-amber-soft text-ambar text-xs px-4 md:px-8 py-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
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
      {buscar && <GlobalSearch pages={searchPages} onClose={cerrarBuscar} />}
      <RailTooltip />
      <div id="metis-layer" />
      <HelpGuide />
    </div>
  );
}

/** Etiqueta flotante para cualquier elemento con data-tip. */
function RailTooltip() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number; side: boolean } | null>(null);
  useEffect(() => {
    let actual: HTMLElement | null = null;
    const over = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.("[data-tip]") as HTMLElement | null;
      if (el === actual) return; // sigue en el mismo elemento: nada que recalcular
      actual = el;
      if (!el) { setTip(null); return; }
      const r = el.getBoundingClientRect();
      // en el menú lateral la etiqueta sale a la derecha; en el resto, arriba y centrada
      const side = !!el.closest("aside");
      setTip(side ? { text: el.dataset.tip || "", x: r.right + 10, y: r.top + r.height / 2, side } : { text: el.dataset.tip || "", x: r.left + r.width / 2, y: r.top - 8, side });
    };
    const hide = () => setTip(null);
    document.addEventListener("mouseover", over);
    document.addEventListener("mousedown", hide);
    window.addEventListener("scroll", hide, true);
    return () => { document.removeEventListener("mouseover", over); document.removeEventListener("mousedown", hide); window.removeEventListener("scroll", hide, true); };
  }, []);
  if (!tip) return null;
  return (
    <div role="tooltip" className={clsx("detail-fade pointer-events-none fixed z-[80] whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium text-white shadow-lg", tip.side ? "-translate-y-1/2" : "-translate-x-1/2 -translate-y-full")}
      style={{ left: tip.x, top: tip.y }}>
      {tip.text}
    </div>
  );
}
