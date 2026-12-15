"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Image from "next/image";
import clsx from "clsx";
import {
  Home, ClipboardList, Upload, CalendarClock, CheckSquare, GitBranch, Gauge, FolderKanban, Users, BarChart3,
  BookOpen, MapPin, Ruler, UserCog, Bell, RotateCcw, Target, Building2, AlertTriangle, X, Loader2, Shield, GraduationCap, Lock, Menu, ArrowRight, Gavel, Settings, ChevronDown,
} from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { Avatar } from "@/components/ui/primitives";
import { useMetis } from "@/lib/store";
import { MONTHS } from "@/lib/labels";
import { GlobalSearch, useFocusFromHash } from "@/components/app/GlobalSearch";
import { useAcademy } from "@/components/academy/AcademyProvider";
import { HelpGuide, openHelp } from "@/components/app/HelpGuide";
import { toLoad } from "@/lib/domain/dataState";

type NavItem = { href: string; label: string; icon: React.ElementType; badge?: boolean; sesBadge?: boolean; comBadge?: boolean; soon?: boolean };

/** Menú en seis secciones (Inicio, Estrategia, Desempeño, Ejecución, Mi equipo, Academy). Las rutas y permisos no cambian. */
const INICIO: NavItem = { href: "/inicio", label: "Inicio", icon: Home };
const ESTRATEGIA: NavItem[] = [
  { href: "/config/estrategia", label: "MEGA y LAE", icon: Target },
  { href: "/mapa", label: "Mapa de alineación", icon: GitBranch },
  { href: "/indicadores", label: "Indicadores", icon: Gauge },
];
const DESEMPENO: NavItem[] = [
  { href: "/scorecard", label: "Mi Scorecard", icon: ClipboardList },
  { href: "/carga", label: "Carga mensual", icon: Upload, badge: true },
  { href: "/reportes", label: "Reportes", icon: BarChart3 },
];
const EJECUCION: NavItem[] = [
  { href: "/sesiones", label: "Sesiones", icon: CalendarClock, sesBadge: true },
  { href: "/compromisos", label: "Compromisos", icon: CheckSquare, comBadge: true },
  { href: "/proyectos", label: "Proyectos", icon: FolderKanban },
];
const DECISIONES: NavItem = { href: "/sesiones#decisiones", label: "Decisiones", icon: Gavel };
const EQUIPO: NavItem = { href: "/equipo", label: "Mi equipo", icon: Users };
/** Para el buscador: todas las páginas de trabajo, sin importar la sección. */
const MI_ESPACIO: NavItem[] = [INICIO, ...ESTRATEGIA, ...DESEMPENO, ...EJECUCION, EQUIPO];
const CONFIG: NavItem[] = [
  { href: "/config/catalogo", label: "Catálogo de elementos", icon: BookOpen },
  { href: "/config/alcances", label: "Alcances", icon: MapPin },
  { href: "/config/unidades", label: "Unidades de medida", icon: Ruler },
  { href: "/config/usuarios", label: "Usuarios y roles", icon: UserCog },
  { href: "/config/notificaciones", label: "Notificaciones", icon: Bell },
];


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
  const onConfig = path.startsWith("/config/") && path !== "/config/estrategia";
  const searchPages = [
    { href: "/academy", label: "mêtis Academy" },
    ...(locked ? [] : MI_ESPACIO),
    ...(locked ? [] : canConfig ? CONFIG : []),
    ...(s.isPlatformAdmin ? [{ href: "/consola", label: "Consola de clientes" }] : []),
  ];
  const pendingLoads = toLoad(s.results, s.scorecardItems, s.elementScopes.filter((es) => es.ownerUserId === me.id).map((es) => es.id), s.year, s.month).length;

  // compromisos abiertos que vencen hoy o antes · sesiones esperando aprobación del líder
  const todayIso = new Date().toISOString().slice(0, 10);
  const dueCommitments = s.commitments.filter((c) => c.approved && c.status === "open" && c.ownerId === me.id && c.dueDate && c.dueDate <= todayIso).length;
  const startTodayIso = new Date(new Date().setHours(0, 0, 0, 0)).toISOString();
  // por aprobar, abiertas o vencidas (la fecha pasó y no se presentó)
  const sessionsToApprove = s.sessions.filter((x) => x.leaderId === me.id && (x.status === "review" || x.status === "live" || (x.status === "scheduled" && x.scheduledAt < startTodayIso))).length;

  const Item = ({ href, label, icon: Icon, badge, soon, sesBadge, comBadge }: { href: string; label: string; icon: React.ElementType; badge?: boolean; soon?: boolean; sesBadge?: boolean; comBadge?: boolean }) => {
    const active = !href.includes("#") && (path === href || path.startsWith(href + "/"));
    if (locked && href !== "/academy") {
      return (
        <span title="Se desbloquea al completar mêtis Academy" className="flex items-center gap-3 rounded-full px-3.5 py-2 text-[14px] text-white/25 cursor-not-allowed select-none">
          <Icon size={16} className="shrink-0" /><span className="truncate">{label}</span><Lock size={12} className="ml-auto" />
        </span>
      );
    }
    return (
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={clsx("flex items-center gap-3 rounded-full px-3.5 py-2 text-[14px] transition-colors",
          active ? "bg-white/[0.12] text-white font-medium" : "text-white/60 hover:bg-white/[0.06] hover:text-white")}
      >
        <Icon size={16} strokeWidth={active ? 2 : 1.6} className={clsx("shrink-0", active ? "text-mint" : "")} />
        <span className="truncate">{label}</span>
        {badge && pendingLoads > 0 && <span className="ml-auto chip bg-coral text-white text-[10px] px-1.5">{pendingLoads}</span>}
        {soon && <span className="ml-auto text-[10px] text-white/40">v1</span>}
        {sesBadge && sessionsToApprove > 0 && <span className="ml-auto chip bg-amber text-white text-[10px] px-1.5" title="Sesiones por aprobar, abiertas o vencidas">{sessionsToApprove}</span>}
        {comBadge && dueCommitments > 0 && <span className="ml-auto chip bg-coral text-white text-[10px] px-1.5" title="Compromisos que vencen hoy o vencidos">{dueCommitments}</span>}
      </Link>
    );
  };

  const [menu, setMenu] = useState(false);
  useEffect(() => { setMenu(false); }, [path]);

  const nav = (
    <>
      <TenantBadge />
      <AcademyNav />
      <nav className="space-y-0.5"><Item {...INICIO} /></nav>
      <Group title="Estrategia">{ESTRATEGIA.map((i) => <Item key={i.href} {...i} />)}</Group>
      <Group title="Desempeño">{DESEMPENO.map((i) => <Item key={i.href} {...i} />)}</Group>
      <Group title="Ejecución">
        {EJECUCION.map((i) => <Item key={i.href} {...i} />)}
        {s.tenant.features?.cadence && <Item {...DECISIONES} />}
      </Group>
      {(hasTeam || canConfig) && <Group title="Mi equipo"><Item {...EQUIPO} /></Group>}
      {canConfig ? (
        <details className="group/cfg mt-7" open={onConfig || undefined}>
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.22em] text-white/40 hover:text-white/70 [&::-webkit-details-marker]:hidden">
            <Settings size={13} className="shrink-0" /> Configuración
            <ChevronDown size={13} className="ml-auto transition-transform group-open/cfg:rotate-180" />
          </summary>
          <nav className="mt-1 space-y-0.5">{CONFIG.map((i) => <Item key={i.href} {...i} />)}</nav>
        </details>
      ) : null}
      {s.isPlatformAdmin && (
        <>
          <div className="px-3.5 text-[10px] font-medium uppercase tracking-[0.22em] text-white/40 mt-7 mb-2">mêtis</div>
          <nav className="space-y-0.5"><Item href="/consola" label="Consola de clientes" icon={Shield} /></nav>
        </>
      )}
      <div className="mt-auto pt-8">
        <button onClick={openHelp} className="group w-full text-left border-t border-white/15 pt-5 px-1">
          <div className="text-[14px] font-medium text-white">¿Dudas con tu KPI?</div>
          <div className="text-[12px] leading-relaxed text-white/55 mt-1">Abre la guía de esta página o agenda 15 minutos con tu consultor mêtis.</div>
          <div className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-white"><span className="border-b border-white/40 pb-0.5 group-hover:border-white">Abrir guía</span><ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" /></div>
        </button>
      </div>
    </>
  );

  return (
    <div className="plataforma min-h-screen flex">
      <aside className="no-print hidden md:block w-[17rem] shrink-0">
        <div className="sticky top-0 h-screen"><SideNav>{nav}</SideNav></div>
      </aside>

      {menu && (
        <div className="no-print md:hidden fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Menú">
          <button className="detail-fade absolute inset-0 bg-[#0E1030]/50 backdrop-blur-[2px]" aria-label="Cerrar menú" onClick={() => setMenu(false)} />
          <div className="help-in absolute inset-y-0 left-0 w-[min(19rem,86vw)] shadow-2xl">
            <SideNav onClose={() => setMenu(false)}>{nav}</SideNav>
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200/70 bg-[#F7F7FB]/85 backdrop-blur px-4 md:px-8 py-3">
          <button onClick={() => setMenu(true)} className="md:hidden -ml-1 grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-slate-200/60" aria-label="Abrir menú" aria-expanded={menu}><Menu size={20} /></button>
          <Link href="/inicio" className="md:hidden flex items-center" aria-label="Ir a inicio"><Logo variant="icon" height={26} /></Link>
          <GlobalSearch pages={searchPages} />
          <div className="ml-auto flex items-center gap-2">
            <select className="input !w-auto !py-1.5 !rounded-full !pl-4 bg-white" value={s.month} onChange={(e) => s.setMonth(Number(e.target.value))} aria-label="Mes">
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m} {s.year}</option>)}
            </select>
            {s.saving && <span className="hidden sm:inline-flex items-center gap-1 text-xs text-slate-400"><Loader2 size={12} className="animate-spin" /> Guardando…</span>}
            {s.tenants.length > 1 ? (
              <select className="input !w-auto !py-1.5 !rounded-full !pl-4 hidden sm:block font-medium bg-white" value={s.tenant.id} onChange={(e) => s.switchTenant(e.target.value)} aria-label="Empresa" title="Cambiar de empresa">
                {s.tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            ) : (
              <span className="hidden lg:inline text-sm font-medium px-2">{s.tenant.name}</span>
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
        <main className="flex-1 px-4 sm:px-6 md:px-10 pt-8 md:pt-10 pb-24 max-w-[1400px] w-full mx-auto">{locked && !onAcademy ? null : children}</main>
      </div>
      <HelpGuide />
    </div>
  );
}

/** Acceso a mêtis Academy, siempre arriba del menú, con el avance del usuario. */
function AcademyNav() {
  const path = usePathname();
  const a = useAcademy();
  const active = path === "/academy" || path.startsWith("/academy/");
  const pct = Math.round((a.done / a.total) * 100);
  return (
    <Link href="/academy" aria-current={active ? "page" : undefined} className={clsx("mb-7 block rounded-2xl border px-3.5 py-3 transition-colors",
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
function TenantBadge() {
  const s = useMetis();
  const color = s.tenant.brandColor || "#4F3FE0";
  return (
    <div className="mb-4 flex items-center gap-3 border-t border-white/10 pt-5 px-1">
      {s.tenant.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={s.tenant.logoUrl} alt="" className="h-8 w-8 rounded-lg bg-white object-contain p-0.5" />
      ) : (
        <span className="h-8 w-8 rounded-lg grid place-items-center text-white" style={{ background: color }}><Building2 size={14} /></span>
      )}
      <div className="min-w-0">
        <div className="text-[14px] font-medium text-white truncate">{s.tenant.name}</div>
        <div className="text-[11px] text-white/45">{s.mode === "supabase" ? "Portal de la empresa" : "Demo"}</div>
      </div>
    </div>
  );
}

/** Sección del menú: etiqueta espaciada y sus opciones. */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <div className="px-3.5 text-[10px] font-medium uppercase tracking-[0.22em] text-white/40 mt-6 mb-2">{title}</div>
      <nav className="space-y-0.5">{children}</nav>
    </>
  );
}

/**
 * Menú lateral con el lenguaje del sitio: noche índigo con la cumbre al fondo, logo claro,
 * etiquetas espaciadas y la sección activa resaltada en blanco. Se usa fijo en escritorio
 * y como panel deslizable en celular.
 */
function SideNav({ children, onClose }: { children: React.ReactNode; onClose?: () => void }) {
  return (
    <div className="relative isolate flex h-full flex-col overflow-hidden bg-[#0E1030] text-white">
      <Image src="/sitio/cumbre-noche.webp" alt="" fill sizes="300px" className="-z-20 object-cover object-bottom opacity-60" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-[#0E1030] via-[#0E1030]/95 to-[#0E1030]/70" />
      <div className="flex items-center justify-between px-6 pt-6 pb-5">
        <Link href="/inicio" className="flex items-center" aria-label="Ir a inicio"><Logo variant="light" height={28} priority /></Link>
        {onClose && <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white" aria-label="Cerrar menú"><X size={18} /></button>}
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-6 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,.15)_transparent]">{children}</div>
    </div>
  );
}
