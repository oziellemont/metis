"use client";
/**
 * Menú de la plataforma: una barra de vidrio esmerilado que flota a la izquierda. Contraída muestra sólo los íconos;
 * al abrirse se desliza, aparecen los nombres y las secciones se despliegan con sus pantallas. En celular el mismo
 * contenido entra como panel. Los íconos no cambian de lugar entre un estado y otro: sólo crece el ancho.
 */
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import { ChevronDown, ChevronRight, Lock, LogOut, Moon, Search, Sun, X } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { Avatar } from "@/components/ui/primitives";
import { CrossIcon, MenuItem, PopMenu, useSombra } from "@/components/ui/motion";

export type OpcionMenu = {
  href: string; label: string; icon: React.ElementType; badge: number; bloqueada?: boolean;
  /** pantallas de la sección (sólo si tiene más de una) */ tabs: { href: string; label: string; badge: number }[];
};
export type ListaCuenta = { titulo: string; valor: string; opciones: { value: string; label: string }[]; elegir: (v: string) => void };

type Props = {
  abierta: boolean; onAlternar?: () => void; onCerrar?: () => void;
  grupos: OpcionMenu[][]; activa: string | null; tabActiva: string | null;
  onBuscar: () => void; noche: boolean; onTema: (b: HTMLElement) => void;
  persona: { nombre: string; correo?: string; iniciales: string }; empresa: string; listas: ListaCuenta[]; onSalir: () => void;
};

const FILA = "relative z-10 flex h-11 w-full items-center rounded-full text-left text-[14px] transition-colors duration-100";
const Icono = ({ children }: { children: ReactNode }) => <span className="relative grid h-11 w-11 shrink-0 place-items-center">{children}</span>;
const Texto = ({ on, children, className }: { on: boolean; children: ReactNode; className?: string }) => <span className={clsx("barra-texto min-w-0 flex-1 truncate pr-3", className)} data-on={on ? "1" : "0"} aria-hidden={!on || undefined}>{children}</span>;
const Linea = () => <div role="separator" className="mx-2.5 my-2 h-px shrink-0 bg-slate-300/70" />;

export function BarraLateral(p: Props) {
  const { abierta, activa, tabActiva } = p;
  const panel = !!p.onCerrar;
  const [plegadas, setPlegadas] = useState<Record<string, boolean>>({});
  const tip = (t: string) => (abierta ? undefined : t);

  const opcion = (o: OpcionMenu, destino: string | null) => {
    const on = destino === o.href;
    if (o.bloqueada) return (
      <span key={o.href} data-tip={tip(`${o.label} · se desbloquea al completar mêtis Academy`)} title={abierta ? "Se desbloquea al completar mêtis Academy" : undefined} className={clsx(FILA, "cursor-not-allowed select-none text-slate-300")}>
        <Icono><o.icon size={19} strokeWidth={1.7} />{!abierta && <Lock size={9} className="absolute bottom-2 right-2" />}</Icono>
        <Texto on={abierta}>{o.label}</Texto>{abierta && <Lock size={12} className="mr-4 shrink-0" />}
      </span>
    );
    const conTabs = o.tabs.length > 1;
    // la sección a la que vas se abre sola, en el mismo instante en que sale la cápsula; las demás, cuando tú quieras
    const desplegada = abierta && conTabs && (plegadas[o.href] ?? on);
    return (
      <div key={o.href} data-seccion={o.href}>
        <div className="relative flex">
          <Link href={o.href} data-nav={o.href} data-tip={tip(o.label)} aria-label={o.badge > 0 ? `${o.label}, ${o.badge} pendientes` : o.label} aria-current={activa === o.href ? "page" : undefined}
            className={clsx(FILA, on ? "font-medium text-white" : "text-slate-600 hover:text-ink")}>
            <Icono>
              <o.icon size={19} strokeWidth={on ? 2 : 1.7} />
              {o.badge > 0 && <span aria-hidden data-sobre={on ? "1" : undefined} className={clsx("aviso absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full transition duration-200", abierta && "opacity-0")} />}
            </Icono>
            <Texto on={abierta}>{o.label}</Texto>
            {o.badge > 0 && abierta && !desplegada && <span data-sobre={on ? "1" : undefined} className={clsx("aviso grid h-[18px] min-w-[18px] shrink-0 place-items-center rounded-full px-1 text-[10px] font-semibold transition-colors duration-200", conTabs ? "mr-10" : "mr-3.5")}>{o.badge}</span>}
          </Link>
          {conTabs && abierta && (
            <button type="button" aria-label={`${desplegada ? "Plegar" : "Desplegar"} ${o.label}`} aria-expanded={desplegada} onClick={() => setPlegadas((x) => ({ ...x, [o.href]: !desplegada }))}
              className={clsx("absolute right-1.5 top-1.5 z-20 grid h-8 w-8 place-items-center rounded-full transition-colors", on ? "text-white/80 hover:bg-white/20 hover:text-white" : "text-slate-400 hover:bg-slate-200/70 hover:text-ink")}>
              <ChevronDown size={15} className={clsx("transition-transform duration-200", !desplegada && "-rotate-90")} />
            </button>
          )}
        </div>
        {conTabs && (
          <div className="fold" data-open={desplegada ? "1" : "0"} inert={!desplegada}>
            <div>
              <Pantallas tabs={o.tabs} activa={tabActiva} />
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={clsx("vidrio-barra relative flex h-full flex-col p-3 text-ink", panel ? "barra-panel w-full rounded-r-[30px]" : clsx(abierta ? "w-[16.5rem] rounded-[30px]" : "w-[4.375rem] rounded-[35px]"))}>
      <div className="flex h-11 shrink-0 items-center">
        {/* el mismo logo horizontal: contraída sólo asoma el símbolo */}
        <Link href="/inicio" aria-label="Ir a inicio" className="barra-ancho ml-[5px] block overflow-hidden" style={{ width: abierta ? 104 : 34 }}>
          <Logo height={34} priority className="solo-dia max-w-none" /><Logo variant="mono" height={34} priority className="solo-noche max-w-none" />
        </Link>
        {panel && <button type="button" onClick={p.onCerrar} aria-label="Cerrar menú" className="ml-auto grid h-10 w-10 place-items-center rounded-full text-slate-500 hover:bg-slate-200/60 hover:text-ink"><X size={18} /></button>}
      </div>
      {p.onAlternar && (
        <button type="button" onClick={p.onAlternar} aria-label={abierta ? "Contraer menú" : "Expandir menú"} aria-expanded={abierta} data-tip={`${abierta ? "Contraer" : "Expandir"} menú · Ctrl B`}
          className="tap absolute -right-3 top-[22px] z-30 grid h-6 w-6 place-items-center rounded-full bg-[#fff] text-[#171A3A] shadow-[0_2px_10px_rgba(14,16,48,0.28)] ring-1 ring-[#171A3A]/10">
          <ChevronRight size={14} strokeWidth={2.4} className={clsx("transition-transform duration-300", abierta && "rotate-180")} />
        </button>
      )}

      <button type="button" onClick={p.onBuscar} data-tip={tip("Buscar · Ctrl K")} aria-label="Buscar" className={clsx(FILA, "mt-2 shrink-0 text-slate-600 hover:bg-slate-200/60 hover:text-ink")}>
        <Icono><Search size={18} strokeWidth={1.8} /></Icono><Texto on={abierta}>Buscar</Texto>
      </button>
      <Linea />

      <div className="-mx-3 min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <Deslizante activa={activa}>{(destino) => p.grupos.filter((g) => g.length).map((g, i) => <div key={i} className="space-y-1">{i > 0 && <Linea />}{g.map((o) => opcion(o, destino))}</div>)}</Deslizante>
      </div>

      <Linea />
      <button type="button" role="switch" aria-checked={p.noche} aria-label="Modo nocturno" onClick={(e) => p.onTema(e.currentTarget)} data-tip={tip(p.noche ? "Cambiar a modo día" : "Cambiar a modo nocturno")}
        className={clsx(FILA, "shrink-0 text-slate-600 hover:bg-slate-200/60 hover:text-ink")}>
        <Icono><CrossIcon on={p.noche} a={<Sun size={19} strokeWidth={1.8} />} b={<Moon size={18} strokeWidth={1.8} />} /></Icono>
        <Texto on={abierta}>Modo nocturno</Texto>
        {abierta && <span aria-hidden className={clsx("relative mr-3 h-5 w-9 shrink-0 rounded-full transition-colors duration-300", p.noche ? "bg-indigo" : "bg-slate-300")}><span className={clsx("absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-[#fff] shadow transition-transform duration-300", p.noche && "translate-x-4")} /></span>}
      </button>
      <Cuenta {...p} />
    </div>
  );
}

/** Persona, empresa y salida. En la demo también permite ver la plataforma como otra persona. */
function Cuenta({ abierta, persona, empresa, listas, onSalir }: Props) {
  const [ver, setVer] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const cerrar = useRef(() => setVer(false)).current;
  return (
    <div className="relative mt-1 shrink-0">
      <button ref={boton} type="button" onClick={() => setVer((v) => !v)} aria-haspopup="menu" aria-expanded={ver} aria-label={`Tu cuenta: ${persona.nombre}`} data-tip={abierta || ver ? undefined : `${persona.nombre} · ${empresa}`}
        className={clsx(FILA, "hover:bg-slate-200/60")}>
        <Icono><Avatar initials={persona.iniciales} /></Icono>
        <Texto on={abierta} className="leading-tight"><span className="block truncate text-[13.5px] font-medium text-ink">{persona.nombre}</span><span className="block truncate text-[11.5px] text-slate-500">{empresa}</span></Texto>
      </button>
      <PopMenu open={ver} onClose={cerrar} anchor={boton} label="Tu cuenta" className={clsx("bottom-0 max-h-[70vh] w-64 overflow-y-auto", abierta ? "bottom-full left-0 mb-2" : "left-full ml-5")}>
        <div className="px-3 pb-2 pt-1.5">
          <div className="truncate text-sm font-medium text-ink">{persona.nombre}</div>
          {persona.correo && <div className="truncate text-xs text-slate-500">{persona.correo}</div>}
          <div className="mt-1 truncate text-xs text-slate-500">{empresa}</div>
        </div>
        {listas.map((l) => (
          <div key={l.titulo} className="border-t border-slate-100 py-1">
            <div className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{l.titulo}</div>
            {l.opciones.map((o) => <MenuItem key={o.value} selected={o.value === l.valor} onClick={() => { l.elegir(o.value); setVer(false); }}>{o.label}</MenuItem>)}
          </div>
        ))}
        <div className="border-t border-slate-100 pt-1"><MenuItem icon={LogOut} onClick={onSalir}>Cerrar sesión</MenuItem></div>
      </PopMenu>
    </div>
  );
}

/** Pantallas de una sección: el mismo deslizamiento de las pestañas (SectionTabs), en vertical. */
function Pantallas({ tabs, activa }: { tabs: OpcionMenu["tabs"]; activa: string | null }) {
  const [yendo, setYendo] = useState<string | null>(null);
  const { ref: sombra, mover, ocultar } = useSombra<HTMLLIElement>();
  useEffect(() => { setYendo(null); }, [activa]);
  const destino = yendo ?? activa;
  const n = tabs.findIndex((t) => t.href === destino);
  const FONDO = "pointer-events-none absolute inset-x-0 top-0 h-8 rounded-full";
  return (
    <div className="ml-[21px] border-l border-slate-300/70 py-1.5 pl-3">
      <ul className="relative" onMouseLeave={ocultar}>
        <li ref={sombra} aria-hidden className={clsx(FONDO, "sombra bg-slate-200/50")} />
        {n >= 0 && <li aria-hidden className={clsx(FONDO, "tab-glide bg-slate-200/80")} style={{ transform: `translateY(${n * 2}rem)` }} />}
        {tabs.map((t, i) => (
          <li key={t.href} className="relative" onMouseEnter={() => (i === n ? ocultar() : mover(`translateY(${i * 2}rem)`))}>
            <Link href={t.href} aria-current={activa === t.href ? "page" : undefined} onClick={(e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey) setYendo(t.href); }}
              className={clsx("flex h-8 items-center gap-2 whitespace-nowrap rounded-full px-3 text-[13px] transition-colors duration-100", destino === t.href ? "font-medium text-ink" : "text-slate-500 hover:text-ink")}>
              <span className="min-w-0 flex-1 truncate">{t.label}</span>
              {t.badge > 0 && <span className="aviso grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10px] font-semibold">{t.badge}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Lista con una cápsula que se desliza hasta la opción activa y una sombra tenue que sigue al cursor. */
function Deslizante({ activa, children }: { activa: string | null; children: (destino: string | null) => ReactNode }) {
  const wrap = useRef<HTMLElement>(null);
  const [y, setY] = useState<number | null>(null);
  const { ref: sombra, mover, ocultar } = useSombra();
  const enFila = useRef<string | undefined>(undefined); // fila bajo el cursor: no se vuelve a medir mientras no cambie
  const quitar = () => { enFila.current = undefined; ocultar(); };
  const [lista, setLista] = useState(false);
  // al dar clic la cápsula sale de inmediato, sin esperar a que cargue la página
  const [yendo, setYendo] = useState<string | null>(null);
  useEffect(() => { setYendo(null); }, [activa]);
  const destino = yendo ?? activa;
  // la fila vive dentro de un contenedor relativo: se mide contra la lista
  const alto = (el: HTMLElement) => el.getBoundingClientRect().top - wrap.current!.getBoundingClientRect().top;
  /** Dónde quedará la fila cuando terminen de abrirse o plegarse las secciones que tiene arriba. */
  const altoFinal = (el: HTMLElement) => {
    let y = alto(el);
    wrap.current!.querySelectorAll<HTMLElement>(".fold").forEach((f) => {
      if (f.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) y += (f.dataset.open === "1" ? f.firstElementChild!.scrollHeight : 0) - f.getBoundingClientRect().height;
    });
    return Math.round(y);
  };
  // en cada render: así la cápsula sale al mismo tiempo que la sección que se pliega, directo a su lugar final
  useLayoutEffect(() => {
    const el = destino ? wrap.current?.querySelector<HTMLElement>(`[data-nav="${CSS.escape(destino)}"]`) : null;
    setY(el ? altoFinal(el) : null);
  });
  useEffect(() => { const t = requestAnimationFrame(() => setLista(true)); return () => cancelAnimationFrame(t); }, []); // la primera vez se coloca sin animación
  const fila = (e: React.MouseEvent) => { const el = (e.target as HTMLElement).closest<HTMLElement>("[data-nav]"); return el && wrap.current?.contains(el) ? el : null; };
  return (
    <nav ref={wrap} aria-label="Menú principal" className="relative" onMouseLeave={quitar}
      onMouseOver={(e) => {
        const el = fila(e), key = el?.dataset.nav;
        if (!el) { if ((e.target as HTMLElement).closest(".fold")) quitar(); return; }
        if (key === enFila.current) return;
        if (key === destino) { quitar(); return; } // la activa ya tiene su cápsula
        enFila.current = key;
        mover(`translateY(${alto(el)}px)`);
      }}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; const sec = (e.target as HTMLElement).closest("a")?.closest<HTMLElement>("[data-seccion]")?.dataset.seccion; if (sec) setYendo(sec); quitar(); }}>
      <span ref={sombra} aria-hidden className="sombra pointer-events-none absolute inset-x-0 top-0 h-11 rounded-full bg-slate-200/60" />
      {y !== null && <span aria-hidden className={clsx("capsula pointer-events-none absolute inset-x-0 top-0 h-11 rounded-full", lista && "tab-glide")} style={{ transform: `translateY(${y}px)` }} />}
      {children(destino)}
    </nav>
  );
}
