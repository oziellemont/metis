"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Image from "next/image";
import clsx from "clsx";
import {
  Home, CalendarClock, Gauge, Users, RotateCcw, Target, Building2, AlertTriangle, X, Loader2, Shield, GraduationCap, Lock, Menu, ArrowRight,
  Settings, ChevronRight, LifeBuoy, PanelLeftClose, PanelLeftOpen,
} from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { Avatar } from "@/components/ui/primitives";
import { useMetis } from "@/lib/store";
import { MONTHS } from "@/lib/labels";
import { GlobalSearch, useFocusFromHash } from "@/components/app/GlobalSearch";
import { useAcademy } from "@/components/academy/AcademyProvider";
import { HelpGuide, openHelp } from "@/components/app/HelpGuide";
import { toLoad } from "@/lib/domain/dataState";
import { activeTab, visibleSections, type NavSection, type NavTab, type SectionKey } from "@/lib/nav/sections";
import { SectionTabs } from "@/components/app/SectionTabs";

/** Ícono de cada sección del menú lateral. */
const ICON: Record<SectionKey, React.ElementType> = {
  inicio: Home, estrategia: Target, desempeno: Gauge, ejecucion: CalendarClock, equipo: Users, config: Settings,
};

const COMPACT_KEY = "metis-nav-compact";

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
    { href: "/academy", label: "mêtis Academy" },
    ...(locked ? [] : sections.flatMap((sec) => sec.tabs.map((t) => ({
      href: t.href,
      label: t.href === "/config/estrategia" ? "MEGA y LAE (Estrategia)" : t.label,
    })))),
    ...(s.isPlatformAdmin ? [{ href: "/consola", label: "Consola de clientes" }] : []),
  ];

  const pendingLoads = toLoad(s.results, s.scorecardItems, s.elementScopes.filter((es) => es.ownerUserId === me.id).map((es) => es.id), s.year, s.month).length;
  // compromisos abiertos que vencen hoy o antes · sesiones esperando aprobación del líder
  const todayIso = new Date().toISOString().slice(0, 10);
  const dueCommitments = s.commitments.filter((c) => c.approved && c.status === "open" && c.ownerId === me.id && c.dueDate && c.dueDate <= todayIso).length;
  const startTodayIso = new Date(new Date().setHours(0, 0, 0, 0)).toISOString();
  // por aprobar, abiertas o vencidas (la fecha pasó y no se presentó)
  const sessionsToApprove = s.sessions.filter((x) => x.leaderId === me.id && (x.status === "review" || x.status === "live" || (x.status === "scheduled" && x.scheduledAt < startTodayIso))).length;

  const badgeOf = (t: NavTab) => (t.badge === "carga" ? pendingLoads : t.badge === "sesiones" ? sessionsToApprove : t.badge === "compromisos" ? dueCommitments : 0);
  const sectionBadge = (sec: NavSection) => sec.tabs.reduce((n, t) => n + badgeOf(t), 0);

  // menú compacto (sólo íconos): se recuerda en este navegador; Ctrl/⌘ + B lo alterna
  const [compact, setCompact] = useState(false);
  useEffect(() => { try { setCompact(localStorage.getItem(COMPACT_KEY) === "1"); } catch { /* sin almacenamiento */ } }, []);
  const toggleCompact = () => setCompact((c) => {
    try { localStorage.setItem(COMPACT_KEY, c ? "0" : "1"); } catch { /* sin almacenamiento */ }
    return !c;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "b" || e.key === "B") && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) { e.preventDefault(); toggleCompact(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const [menu, setMenu] = useState(false);
  useEffect(() => { setMenu(false); }, [path]);

  /** Botón de una sección (o enlace suelto) del menú lateral. */
  const Btn = ({ href, label, icon: Icon, active, badge = 0, badgeTone = "bg-coral", rail }: {
    href: string; label: string; icon: React.ElementType; active: boolean; badge?: number; badgeTone?: string; rail: boolean;
  }) => {
    const base = clsx("relative flex items-center rounded-full text-[14px] transition-colors", rail ? "mx-auto h-10 w-10 justify-center" : "gap-3 px-3.5 py-2.5");
    if (locked) {
      return (
        <span data-tip={rail ? `${label} · se desbloquea al completar mêtis Academy` : undefined} title={rail ? undefined : "Se desbloquea al completar mêtis Academy"}
          className={clsx(base, "text-white/25 cursor-not-allowed select-none")}>
          <Icon size={17} className="shrink-0" />
          {!rail && <><span className="truncate">{label}</span><Lock size={12} className="ml-auto" /></>}
        </span>
      );
    }
    return (
      <Link href={href} aria-current={active ? "page" : undefined} aria-label={rail ? label : undefined} data-tip={rail ? label : undefined}
        className={clsx(base, active ? "bg-white/[0.12] text-white font-medium" : "text-white/60 hover:bg-white/[0.06] hover:text-white")}>
        {active && !rail && <span aria-hidden className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-mint" />}
        <Icon size={17} strokeWidth={active ? 2 : 1.6} className={clsx("shrink-0", active && "text-mint")} />
        {!rail && <span className="truncate">{label}</span>}
        {badge > 0 && (rail
          ? <span aria-hidden className={clsx("absolute right-1 top-1 h-2 w-2 rounded-full ring-2 ring-[#0E1030]", badgeTone)} />
          : <span className={clsx("ml-auto chip text-white text-[10px] px-1.5", badgeTone)}>{badge}</span>)}
      </Link>
    );
  };

  const nav = (rail: boolean) => (
    <>
      <TenantBadge rail={rail} />
      <AcademyNav rail={rail} />
      <nav className="space-y-1" aria-label="Secciones">
        {main.map((sec) => (
          <Btn key={sec.key} rail={rail} href={sec.tabs[0].href} label={sec.label} icon={ICON[sec.key]}
            active={current?.section.key === sec.key} badge={sectionBadge(sec)}
            badgeTone={sec.key === "ejecucion" && sessionsToApprove > 0 ? "bg-amber" : "bg-coral"} />
        ))}
      </nav>
      {(config || s.isPlatformAdmin) && (
        <>
          <div className={clsx("my-5 border-t border-white/10", rail ? "mx-2" : "mx-3.5")} />
          <nav className="space-y-1" aria-label="Administración">
            {config && <Btn rail={rail} href={config.tabs[0].href} label={config.label} icon={Settings} active={current?.section.key === "config"} />}
            {s.isPlatformAdmin && <Btn rail={rail} href="/consola" label="Consola de clientes" icon={Shield} active={path === "/consola" || path.startsWith("/consola/")} />}
          </nav>
        </>
      )}
      <div className="mt-auto pt-8">
        {rail ? (
          <button onClick={openHelp} data-tip="Abrir guía de esta página" aria-label="Abrir guía"
            className="mx-auto grid h-10 w-10 place-items-center rounded-full text-white/60 hover:bg-white/[0.06] hover:text-white">
            <LifeBuoy size={17} />
          </button>
        ) : (
          <button onClick={openHelp} className="group w-full text-left border-t border-white/15 pt-5 px-1">
            <div className="text-[14px] font-medium text-white">¿Dudas con tu KPI?</div>
            <div className="text-[12px] leading-relaxed text-white/55 mt-1">Abre la guía de esta página o agenda 15 minutos con tu consultor mêtis.</div>
            <div className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-white"><span className="border-b border-white/40 pb-0.5 group-hover:border-white">Abrir guía</span><ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" /></div>
          </button>
        )}
      </div>
    </>
  );

  const showTabs = !locked && !!current && current.section.tabs.length > 1;

  return (
    <div className="plataforma min-h-screen flex">
      <aside className={clsx("nav-rail no-print hidden md:block shrink-0", compact ? "w-[4.75rem]" : "w-[17rem]")}>
        <div className="sticky top-0 h-screen"><SideNav rail={compact} onToggle={toggleCompact}>{nav(compact)}</SideNav></div>
      </aside>
      <RailTooltip />

      {menu && (
        <div className="no-print md:hidden fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Menú">
          <button className="detail-fade absolute inset-0 bg-[#0E1030]/50 backdrop-blur-[2px]" aria-label="Cerrar menú" onClick={() => setMenu(false)} />
          <div className="help-in absolute inset-y-0 left-0 w-[min(19rem,86vw)] shadow-2xl">
            <SideNav rail={false} onClose={() => setMenu(false)}>{nav(false)}</SideNav>
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200/70 bg-[#F7F7FB]/85 backdrop-blur px-4 md:px-8 py-3">
          <button onClick={() => setMenu(true)} className="md:hidden -ml-1 grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-slate-200/60" aria-label="Abrir menú" aria-expanded={menu}><Menu size={20} /></button>
          <Link href="/inicio" className="md:hidden flex items-center" aria-label="Ir a inicio"><Logo variant="icon" height={26} /></Link>
          {current && !locked && (
            <div className="hidden md:flex min-w-0 items-center gap-1.5 text-sm">
              <span className={clsx("truncate", current.section.tabs.length > 1 ? "text-slate-400" : "font-semibold text-ink")}>{current.section.label}</span>
              {current.section.tabs.length > 1 && (
                <>
                  <ChevronRight size={14} className="shrink-0 text-slate-300" />
                  <span className="truncate font-semibold text-ink">{current.tab.label}</span>
                </>
              )}
            </div>
          )}
          <div className="ml-auto flex items-center gap-2">
            <GlobalSearch pages={searchPages} />
            <select className="input !w-auto !py-1.5 !rounded-full !pl-4 bg-white" value={s.month} onChange={(e) => s.setMonth(Number(e.target.value))} aria-label="Mes">
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m} {s.year}</option>)}
            </select>
            {s.saving && <span className="hidden sm:inline-flex items-center gap-1 text-xs text-slate-400"><Loader2 size={12} className="animate-spin" /> Guardando…</span>}
            {s.tenants.length > 1 ? (
              <select className="input !w-auto !py-1.5 !rounded-full !pl-4 hidden sm:block font-medium bg-white" value={s.tenant.id} onChange={(e) => s.switchTenant(e.target.value)} aria-label="Empresa" title="Cambiar de empresa">
                {s.tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            ) : (
              <span className="hidden xl:inline text-sm font-medium px-2">{s.tenant.name}</span>
            )}
            {!real && (
              <select className="input !w-auto !py-1.5 !rounded-full !pl-4 hidden sm:block bg-white" value={s.currentUserId} onChange={(e) => s.setCurrentUser(e.target.value)} aria-label="Ver como" title="Modo demo · ver como">
                {s.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            )}
            <span title={`${me.name}${me.email ? ` · ${me.email}` : ""}`}><Avatar initials={me.initials} /></span>
          </div>
        </header>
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
        <main className="flex-1 px-4 sm:px-6 md:px-10 pt-6 md:pt-8 pb-24 max-w-[1400px] w-full mx-auto">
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
      <HelpGuide />
    </div>
  );
}

/** Etiqueta flotante para los íconos del menú compacto (cualquier elemento con data-tip). */
function RailTooltip() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  useEffect(() => {
    const over = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.("[data-tip]") as HTMLElement | null;
      if (!el) { setTip(null); return; }
      const r = el.getBoundingClientRect();
      setTip({ text: el.dataset.tip || "", x: r.right + 10, y: r.top + r.height / 2 });
    };
    const hide = () => setTip(null);
    document.addEventListener("mouseover", over);
    window.addEventListener("scroll", hide, true);
    return () => { document.removeEventListener("mouseover", over); window.removeEventListener("scroll", hide, true); };
  }, []);
  if (!tip) return null;
  return (
    <div role="tooltip" className="detail-fade pointer-events-none fixed z-[70] -translate-y-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium text-white shadow-lg"
      style={{ left: tip.x, top: tip.y }}>
      {tip.text}
    </div>
  );
}

/** Acceso a mêtis Academy, siempre arriba del menú, con el avance del usuario. */
function AcademyNav({ rail }: { rail: boolean }) {
  const path = usePathname();
  const a = useAcademy();
  const active = path === "/academy" || path.startsWith("/academy/");
  const pct = Math.round((a.done / a.total) * 100);
  if (rail) {
    const C = 2 * Math.PI * 17;
    return (
      <Link href="/academy" aria-label="mêtis Academy" data-tip={`mêtis Academy · ${a.finished ? "Listo" : `${a.done}/${a.total}`}`}
        className={clsx("relative mx-auto mb-6 grid h-11 w-11 place-items-center rounded-full transition-colors", active ? "bg-white/[0.12]" : "hover:bg-white/[0.06]")}>
        <svg viewBox="0 0 40 40" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
          <circle cx="20" cy="20" r="17" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="2.5" />
          <circle cx="20" cy="20" r="17" fill="none" stroke="#2EE6A8" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - (a.finished ? 1 : pct / 100))} />
        </svg>
        <GraduationCap size={16} className="text-mint" />
      </Link>
    );
  }
  return (
    <Link href="/academy" aria-current={active ? "page" : undefined} className={clsx("mb-6 block rounded-2xl border px-3.5 py-3 transition-colors",
      active ? "border-white/25 bg-white/[0.12]" : "border-white/10 hover:border-white/25 hover:bg-white/[0.05]")}>
      <div className="flex items-center gap-2.5 text-[14px] font-medium text-white">
        <GraduationCap size={16} className="text-mint shrink-0" /> mêtis Academy
        {a.finished ? <span className="ml-auto text-[11px] font-medium text-mint">Listo</span> : <span className="ml-auto text-[11px] font-medium text-white/60 tabular-nums">{a.done}/{a.total}</span>}
      </div>
      {!a.finished && (
        <div className="mt-2.5 h-[3px] rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full bg-mint transition-all" style={{ width: `${pct}%` }} /></div>
      )}
    </Link>
  );
}

/** Identidad del portal: nombre (y logo/color si los tiene) de la empresa activa. */
function TenantBadge({ rail }: { rail: boolean }) {
  const s = useMetis();
  const color = s.tenant.brandColor || "#4F3FE0";
  const mark = s.tenant.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={s.tenant.logoUrl} alt="" className="h-8 w-8 rounded-lg bg-white object-contain p-0.5" />
  ) : (
    <span className="h-8 w-8 rounded-lg grid place-items-center text-white" style={{ background: color }}><Building2 size={14} /></span>
  );
  if (rail) return <div className="mb-4 flex justify-center border-t border-white/10 pt-5" data-tip={s.tenant.name}>{mark}</div>;
  return (
    <div className="mb-4 flex items-center gap-3 border-t border-white/10 pt-5 px-1">
      {mark}
      <div className="min-w-0">
        <div className="text-[14px] font-medium text-white truncate">{s.tenant.name}</div>
        <div className="text-[11px] text-white/45">{s.mode === "supabase" ? "Portal de la empresa" : "Demo"}</div>
      </div>
    </div>
  );
}

/**
 * Menú lateral con el lenguaje del sitio: noche índigo con la cumbre al fondo, logo claro y la
 * sección activa resaltada. En escritorio puede contraerse a sólo íconos; en celular es un panel.
 */
function SideNav({ children, onClose, rail, onToggle }: { children: React.ReactNode; onClose?: () => void; rail: boolean; onToggle?: () => void }) {
  return (
    <div className="relative isolate flex h-full flex-col overflow-hidden bg-[#0E1030] text-white">
      <Image src="/sitio/cumbre-noche.webp" alt="" fill sizes="300px" className="-z-20 object-cover object-bottom opacity-60" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-[#0E1030] via-[#0E1030]/95 to-[#0E1030]/70" />
      <div className={clsx("flex items-center pt-6 pb-5", rail ? "flex-col gap-3 px-2" : "justify-between px-6")}>
        <Link href="/inicio" className="flex items-center" aria-label="Ir a inicio">
          {rail ? <Logo variant="icon" height={28} priority /> : <Logo variant="light" height={28} priority />}
        </Link>
        {onToggle && (
          <button onClick={onToggle} data-tip={rail ? "Expandir menú (Ctrl B)" : undefined} title={rail ? undefined : "Contraer menú (Ctrl B)"}
            aria-label={rail ? "Expandir menú" : "Contraer menú"}
            className="grid h-8 w-8 place-items-center rounded-full text-white/55 hover:bg-white/10 hover:text-white">
            {rail ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        )}
        {onClose && <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white" aria-label="Cerrar menú"><X size={18} /></button>}
      </div>
      <div className={clsx("flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden pb-6 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,.15)_transparent]", rail ? "px-2" : "px-4")}>{children}</div>
    </div>
  );
}
