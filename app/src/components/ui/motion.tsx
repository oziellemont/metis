"use client";
/**
 * Movimiento de la plataforma en un solo lugar. Cada pieza es pequeña y respeta
 * «reducir movimiento» del sistema (ver globals.css):
 *
 *  ToggleBar     · barra de opciones con la cápsula deslizante de las pestañas (pill glide)
 *  PopMenu       · menú que nace de su botón (origin aware)
 *  SelectMenu    · selector con PopMenu en lugar del <select> del navegador
 *  Dropdown      · lista desplegable de formulario con el mismo efecto (flechas, Enter, buscador)
 *  CrossIcon     · cambio de ícono con desenfoque cruzado
 *  AvatarGroup   · personas encimadas que se abren al pasar el cursor
 *  Layer/Modal   · ventanas emergentes que ponen el foco al frente (stage the focus)
 *  Backdrop      · fondo de ventana emergente con el mismo efecto
 *  Reveal        · el título aparece palabra por palabra
 *  useRubberBand · la página se estira un poco al pasar el borde y regresa
 *  ExpandFrame   · la misma tarjeta crece a pantalla completa y regresa a su lugar
 */
import { Children, Fragment, cloneElement, isValidElement, memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement, ReactNode, RefObject } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { Check, ChevronDown, Search } from "lucide-react";

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

/* ───────────────────────────── useSombra ───────────────────────────── */

/**
 * Sombra tenue que sigue al cursor sobre una lista. Mueve el elemento directamente, sin pasar por React:
 * así el cursor no obliga a volver a dibujar la lista completa. El elemento lleva la clase «sombra».
 */
export function useSombra<E extends HTMLElement = HTMLSpanElement>() {
  const ref = useRef<E>(null);
  const visible = useRef(false);
  const mover = useCallback((transform: string, ancho?: number) => {
    const el = ref.current;
    if (!el) return;
    const entra = !visible.current;
    if (entra) el.style.transition = "none"; // aparece ya bajo el cursor, no viaja desde la última posición
    el.style.transform = transform;
    if (ancho !== undefined) el.style.width = `${ancho}px`;
    if (entra) { void el.offsetWidth; el.style.transition = ""; }
    el.style.opacity = "1";
    visible.current = true;
  }, []);
  const ocultar = useCallback(() => { if (ref.current) ref.current.style.opacity = "0"; visible.current = false; }, []);
  return { ref, mover, ocultar };
}

/* ───────────────────────────── ToggleBar ───────────────────────────── */

export type ToggleOption<T extends string> = { value: T; label: ReactNode; badge?: number };

/** Barra de opciones con el mismo diseño y efecto que las pestañas de cada sección. */
export function ToggleBar<T extends string>({ options, value, onChange, label, size = "md", className }: {
  options: ToggleOption<T>[]; value: T; onChange: (v: T) => void; label: string; size?: "sm" | "md"; className?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  const { ref: sombra, mover, ocultar } = useSombra();
  const [ready, setReady] = useState(false);

  useIso(() => {
    const find = () => wrap.current?.querySelector<HTMLElement>(`[data-opt="${CSS.escape(value)}"]`);
    const update = () => { const el = find(); setPill(el ? { x: el.offsetLeft, w: el.offsetWidth } : null); };
    update();
    const t = requestAnimationFrame(() => setReady(true));
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    if (wrap.current && ro) ro.observe(wrap.current);
    document.fonts?.ready.then(update).catch(() => {});
    return () => { cancelAnimationFrame(t); ro?.disconnect(); };
  }, [value, options.length]);

  return (
    <div ref={wrap} role="tablist" aria-label={label} onMouseLeave={ocultar}
      className={clsx("relative inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-slate-200/80 bg-slate-100/80 p-1 [scrollbar-width:none]", className)}>
      <span ref={sombra} aria-hidden className="sombra pointer-events-none absolute inset-y-1 left-0 rounded-full bg-white/60" />
      {pill && (
        <span aria-hidden className={clsx("pointer-events-none absolute inset-y-1 left-0 rounded-full bg-white shadow-[0_1px_2px_rgba(23,26,58,0.06),0_4px_14px_-6px_rgba(23,26,58,0.22)] ring-1 ring-slate-200/70", ready && "tab-glide")}
          style={{ transform: `translateX(${pill.x}px)`, width: pill.w }} />
      )}
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" role="tab" aria-selected={on} data-opt={o.value}
            onClick={() => onChange(o.value)}
            onMouseEnter={(e) => mover(`translateX(${e.currentTarget.offsetLeft}px)`, e.currentTarget.offsetWidth)}
            className={clsx("relative z-10 inline-flex items-center gap-2 whitespace-nowrap rounded-full transition-colors duration-200",
              size === "sm" ? "px-3 py-1.5 text-[13px]" : "px-4 py-2 text-[14px]",
              on ? "font-medium text-ink" : "text-slate-500 hover:text-ink")}>
            {o.label}
            {!!o.badge && o.badge > 0 && <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ink px-1 text-[10px] font-semibold text-white">{o.badge}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ───────────────────────────── PopMenu ───────────────────────────── */

/**
 * Menú que nace de su botón: el origen de la animación es el centro del botón que lo abrió,
 * así se lee de dónde salió. Se cierra con clic afuera o Esc.
 */
export function PopMenu({ open, onClose, anchor, className, children, label }: {
  open: boolean; onClose: () => void; anchor: RefObject<HTMLElement | null>; className?: string; children: ReactNode; label?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(open);
  const [leaving, setLeaving] = useState(false);
  const [origin, setOrigin] = useState("50% 0%");

  useEffect(() => {
    if (open) { setShown(true); setLeaving(false); return; }
    if (!shown) return;
    setLeaving(true);
    const t = setTimeout(() => { setShown(false); setLeaving(false); }, 120);
    return () => clearTimeout(t);
  }, [open, shown]);

  useIso(() => {
    if (!shown || !ref.current || !anchor.current) return;
    const m = ref.current.getBoundingClientRect();
    const a = anchor.current.getBoundingClientRect();
    setOrigin(`${Math.round(a.left + a.width / 2 - m.left)}px ${Math.round(a.top + a.height / 2 - m.top)}px`);
  }, [shown]);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anchor.current?.contains(t)) return;
      onClose();
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); anchor.current?.focus(); } };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key, true); };
  }, [open, onClose, anchor]);

  if (!shown) return null;
  return (
    <div ref={ref} role="menu" aria-label={label} style={{ ["--origin" as string]: origin }}
      className={clsx("absolute z-40 min-w-[12rem] rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-[0_12px_40px_-12px_rgba(23,26,58,0.28)]", leaving ? "menu-out" : "menu-pop", className)}>
      {children}
    </div>
  );
}

export function MenuItem({ icon: Icon, children, onClick, danger, selected }: {
  icon?: React.ElementType; children: ReactNode; onClick: () => void; danger?: boolean; selected?: boolean;
}) {
  return (
    <button type="button" role="menuitem" onClick={onClick}
      className={clsx("flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm",
        danger ? "text-coral hover:bg-coral/5" : "text-ink hover:bg-slate-100", selected && "font-medium")}>
      {Icon && <Icon size={15} className={clsx("shrink-0", danger ? "text-coral" : "text-slate-400")} />}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {selected && <Check size={14} className="shrink-0 text-ink" />}
    </button>
  );
}

/** Selector en cápsula: abre un PopMenu que nace del botón. */
export function SelectMenu<T extends string | number>({ value, options, onChange, label, className, align = "right", title }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string; className?: string; align?: "left" | "right"; title?: string;
}) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const cur = options.find((o) => o.value === value);
  return (
    <div className={clsx("relative", className)}>
      <button ref={btn} type="button" aria-label={label} title={title} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1.5 pl-4 pr-3 text-sm text-ink transition-colors hover:border-slate-300">
        <span className="max-w-[14rem] truncate">{cur?.label ?? "—"}</span>
        <ChevronDown size={14} className={clsx("shrink-0 text-slate-400 transition-transform duration-300", open && "rotate-180")} />
      </button>
      <PopMenu open={open} onClose={close} anchor={btn} label={label}
        className={clsx("top-full mt-2 max-h-[60vh] overflow-y-auto", align === "right" ? "right-0" : "left-0")}>
        {options.map((o) => (
          <MenuItem key={String(o.value)} selected={o.value === value} onClick={() => { onChange(o.value); setOpen(false); btn.current?.focus(); }}>{o.label}</MenuItem>
        ))}
      </PopMenu>
    </div>
  );
}

/* ───────────────────────────── Dropdown ───────────────────────────── */

export type DropOption<T extends string | number> = { value: T; label: string; hint?: string; group?: string; icon?: React.ElementType; disabled?: boolean };

/**
 * Lista desplegable de formulario con el mismo efecto que los menús de la plataforma: la lista nace
 * de su botón (origin aware), se cierra con clic afuera o Esc y se maneja con flechas y Enter.
 * Se monta flotando sobre la página, así que nunca la recorta una tarjeta o una ventana.
 * Reemplaza al <select> del navegador. Con muchas opciones muestra un buscador.
 */
export function Dropdown<T extends string | number>({
  value, options, onChange, label, placeholder = "Selecciona…", className = "input", menuClassName, id, name, disabled, search, dark, title, menuMin = 224, face,
}: {
  value: T; options: DropOption<T>[]; onChange: (v: T) => void; label: string; placeholder?: string; className?: string; menuClassName?: string;
  id?: string; name?: string; disabled?: boolean; search?: boolean; dark?: boolean; title?: string;
  /** ancho mínimo de la lista */ menuMin?: number;
  /** contenido propio del botón (en lugar de la opción elegida) */ face?: ReactNode;
}) {
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [q, setQ] = useState("");
  const [act, setAct] = useState(-1);
  const [pos, setPos] = useState<{ left: number; top: number; width: number; up: boolean; max: number; origin: string } | null>(null);
  const withSearch = search ?? options.length > 8;
  const cur = options.find((o) => o.value === value);
  const list = q ? options.filter((o) => `${o.label} ${o.hint ?? ""} ${o.group ?? ""}`.toLowerCase().includes(q.toLowerCase())) : options;

  const close = useCallback((focus = true) => { setOpen(false); if (focus) btn.current?.focus(); }, []);

  useEffect(() => {
    if (open) { setShown(true); setLeaving(false); return; }
    if (!shown) return;
    setLeaving(true);
    const t = setTimeout(() => { setShown(false); setLeaving(false); setQ(""); }, 120);
    return () => clearTimeout(t);
  }, [open, shown]);

  // posición: debajo del botón, o arriba si no cabe
  const place = useCallback(() => {
    const b = btn.current?.getBoundingClientRect();
    if (!b) return;
    const vh = window.innerHeight, vw = window.innerWidth;
    const below = vh - b.bottom - 12, above = b.top - 12;
    const up = below < 240 && above > below;
    const width = Math.min(Math.max(b.width, menuMin), vw - 16);
    const left = Math.max(8, Math.min(b.left, vw - width - 8));
    const max = Math.max(160, Math.min(360, up ? above : below));
    setPos({ left, top: up ? b.top - 6 : b.bottom + 6, width, up, max, origin: `${Math.round(b.left + b.width / 2 - left)}px ${up ? "100%" : "0%"}` });
  }, [menuMin]);

  useIso(() => { if (shown) place(); }, [shown, place]);

  useEffect(() => {
    if (!open) return;
    const i = list.findIndex((o) => o.value === value);
    setAct(i);
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (menu.current?.contains(t) || btn.current?.contains(t)) return;
      close(false);
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); close(); } };
    const move = (e: Event) => { if (menu.current && e.target instanceof Node && menu.current.contains(e.target)) return; place(); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key, true);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", move, true);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key, true);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", move, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => { if (open) setAct(q ? 0 : list.findIndex((o) => o.value === value)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [q]);
  // sólo con el teclado (o al abrir): si también corriera con el cursor, la lista se movería debajo de él
  const conCursor = useRef(false);
  useEffect(() => {
    if (conCursor.current) { conCursor.current = false; return; }
    listRef.current?.querySelector<HTMLElement>(`[data-i="${act}"]`)?.scrollIntoView({ block: "nearest" });
  }, [act]);
  useEffect(() => { if (open && !withSearch && pos) menu.current?.focus({ preventScroll: true }); }, [open, withSearch, shown, !!pos]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (o: DropOption<T>) => { if (o.disabled) return; onChange(o.value); close(); };
  const elegirRef = useRef(pick);
  elegirRef.current = pick;
  const elegir = useCallback((o: DropOption<string | number>) => elegirRef.current(o as DropOption<T>), []);
  const sobre = useCallback((i: number) => setAct((a) => { if (a === i) return a; conCursor.current = true; return i; }), []);
  const step = (d: number) => {
    if (!list.length) return;
    let i = act;
    for (let n = 0; n < list.length; n++) { i = (i + d + list.length) % list.length; if (!list[i].disabled) break; }
    setAct(i);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); step(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); step(-1); }
    else if (e.key === "Home" && !withSearch) { e.preventDefault(); setAct(0); }
    else if (e.key === "End" && !withSearch) { e.preventDefault(); setAct(list.length - 1); }
    else if (e.key === "Enter") { e.preventDefault(); if (list[act]) pick(list[act]); }
    else if (e.key === "Tab") close(false);
  };

  let lastGroup: string | undefined;
  const CurIcon = cur?.icon;
  return (
    <>
      {name && <input type="hidden" name={name} value={String(value ?? "")} />}
      <button ref={btn} id={id} type="button" disabled={disabled} title={title} aria-label={label} aria-haspopup="listbox" aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => { if (open) { if (e.key !== "Tab") onKey(e); return; } if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setOpen(true); } }}
        className={clsx(className, !/\binline-flex\b/.test(className) && "flex", "dropdown-face items-center gap-2 text-left disabled:cursor-not-allowed disabled:opacity-60", open && "dropdown-open")}>
        {face ?? (
          <>
            {CurIcon && <CurIcon size={14} className={clsx("shrink-0", dark ? "text-white/60" : "text-indigo")} />}
            <span className={clsx("min-w-0 flex-1 truncate", !cur && (dark ? "text-white/45" : "text-slate-400"))}>
              {cur ? cur.label : placeholder}
              {cur?.hint && <span className={dark ? "text-white/45" : "text-slate-400"}> · {cur.hint}</span>}
            </span>
          </>
        )}
        <ChevronDown size={14} className={clsx("shrink-0 transition-transform duration-300", dark ? "text-white/50" : "text-slate-400", open && "rotate-180")} />
      </button>
      {shown && pos && (
        <Layer stage={false}>
          <div ref={menu} tabIndex={-1} onKeyDown={onKey} aria-label={label}
            style={{ position: "fixed", left: pos.left, top: pos.top, width: pos.width, transform: pos.up ? "translateY(-100%)" : undefined, ["--origin" as string]: pos.origin }}
            className={clsx("z-[95] outline-none", menuClassName)}>
            <div className={clsx("rounded-2xl border border-slate-200/80 bg-white p-1.5 text-ink shadow-[0_12px_40px_-12px_rgba(23,26,58,0.28)]", leaving ? "menu-out" : "menu-pop")}>
              {withSearch && (
                <div className="mb-1 flex items-center gap-2 border-b border-slate-100 px-2.5 pb-2 pt-1">
                  <Search size={14} className="shrink-0 text-slate-400" />
                  <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar…" aria-label={`Buscar en ${label}`}
                    className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400" />
                </div>
              )}
              <div ref={listRef} role="listbox" aria-label={label} className="overflow-y-auto overscroll-contain" style={{ maxHeight: pos.max - (withSearch ? 52 : 12) }}>
                {list.map((o, i) => {
                  const head = o.group && o.group !== lastGroup ? o.group : null;
                  lastGroup = o.group;
                  const sel = o.value === value;
                  return (
                    <Fragment key={String(o.value)}>
                      {head && <div className="px-3 pb-1 pt-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{head}</div>}
                      <Opcion o={o} i={i} sel={sel} activa={i === act} sobre={sobre} elegir={elegir} />
                    </Fragment>
                  );
                })}
                {!list.length && <div className="px-3 py-2 text-sm text-slate-400">Sin resultados</div>}
              </div>
            </div>
          </div>
        </Layer>
      )}
    </>
  );
}

/** Un renglón de la lista. Con memo: al mover el cursor sólo cambian el renglón que se deja y el que se toma. */
const Opcion = memo(function Opcion({ o, i, sel, activa, sobre, elegir }: {
  o: DropOption<string | number>; i: number; sel: boolean; activa: boolean; sobre: (i: number) => void; elegir: (o: DropOption<string | number>) => void;
}) {
  const Icon = o.icon;
  return (
    <div role="option" aria-selected={sel} aria-disabled={o.disabled || undefined} data-i={i} onMouseEnter={() => sobre(i)} onClick={() => elegir(o)}
      className={clsx("flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm", o.disabled ? "cursor-default text-slate-300" : activa ? "bg-slate-100" : "", sel && "font-medium")}>
      {Icon && <Icon size={15} className="shrink-0 text-slate-400" />}
      <span className="min-w-0 flex-1 truncate">{o.label}{o.hint && <span className="font-normal text-slate-400"> · {o.hint}</span>}</span>
      {sel && <Check size={14} className="shrink-0 text-ink" />}
    </div>
  );
});

/* ───────────────────────────── CrossIcon ───────────────────────────── */

/** Dos íconos en el mismo lugar; al cambiar, uno se desvanece con desenfoque mientras entra el otro. */
export function CrossIcon({ on, a, b }: { on: boolean; a: ReactNode; b: ReactNode }) {
  return (
    <span className="icon-x" data-on={on ? "1" : "0"} aria-hidden>
      <span>{a}</span>
      <span>{b}</span>
    </span>
  );
}

/* ───────────────────────────── AvatarGroup ───────────────────────────── */

export type Person = { id: string; name: string; initials: string; role?: string };

/** Personas encimadas; al pasar el cursor se separan y cada una muestra su nombre. */
export function AvatarGroup({ people, max = 4, size = "sm", ring = "ring-white", className }: {
  people: Person[]; max?: number; size?: "sm" | "md"; ring?: string; className?: string;
}) {
  if (people.length === 0) return null;
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  const dim = size === "sm" ? "h-6 w-6 text-[10px]" : "h-8 w-8 text-xs";
  return (
    <span className={clsx("avatar-group inline-flex items-center", className)} aria-label={people.map((p) => p.name).join(", ")}>
      {shown.map((p, i) => (
        <span key={p.id + i} data-tip={p.role ? `${p.name} · ${p.role}` : p.name}
          className={clsx("inline-flex shrink-0 items-center justify-center rounded-full bg-indigo-soft font-semibold text-indigo ring-2", dim, ring)}>
          {p.initials}
        </span>
      ))}
      {rest > 0 && (
        <span data-tip={people.slice(max).map((p) => p.name).join(", ")}
          className={clsx("inline-flex shrink-0 items-center justify-center rounded-full bg-slate-100 font-medium text-slate-600 ring-2", dim, ring)}>
          +{rest}
        </span>
      )}
    </span>
  );
}

/* ───────────────────────────── Layer / Modal / Backdrop ───────────────────────────── */

/**
 * Capa para ventanas emergentes. Mientras exista, la pantalla de atrás se aleja un poco y se
 * oscurece (stage the focus). Se monta en #metis-layer, fuera del escenario que se aleja.
 */
export function Layer({ children, stage = true }: { children: ReactNode; stage?: boolean }) {
  const [host, setHost] = useState<HTMLElement | null>(() => (typeof document === "undefined" ? null : document.getElementById("metis-layer") ?? document.body));
  useEffect(() => { if (!host) setHost(document.getElementById("metis-layer") ?? document.body); }, [host]);
  useEffect(() => {
    if (!stage) return;
    const root = document.documentElement;
    root.dataset.stage = String(Number(root.dataset.stage || "0") + 1);
    root.classList.add("stage-on");
    return () => {
      const m = Math.max(0, Number(root.dataset.stage || "1") - 1);
      root.dataset.stage = String(m);
      if (m === 0) root.classList.remove("stage-on");
    };
  }, [stage]);
  if (!host) return null;
  return createPortal(children, host);
}

/** Fondo de ventana emergente con foco al frente: cierra al dar clic en el fondo (no en el contenido). */
export function Backdrop({ onClose, children, z = "z-50", center = true, className }: {
  onClose?: () => void; children: ReactNode; z?: string; center?: boolean; className?: string;
}) {
  useEffect(() => {
    if (!onClose) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  const outside = (e: React.MouseEvent) => { if (e.target === e.currentTarget) onClose?.(); };
  return (
    <Layer>
      <div className={clsx("stage-veil fixed inset-0 overflow-y-auto p-4", z, center && "flex items-center justify-center", className)} onMouseDown={outside}>
        <div className="stage-in flex w-full justify-center" onMouseDown={outside}>{children}</div>
      </div>
    </Layer>
  );
}

/** Ventana emergente estándar con foco al frente. */
export function Modal({ onClose, children, label, size = "md", busy, className }: {
  onClose: () => void; children: ReactNode; label: string; size?: "sm" | "md" | "lg"; busy?: boolean; className?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose, busy]);
  useEffect(() => { panel.current?.querySelector<HTMLElement>("[autofocus], input, textarea, select, button")?.focus(); }, []);
  const w = { sm: "max-w-sm", md: "max-w-md", lg: "max-w-2xl" }[size];
  return (
    <Layer>
      <div className="stage-veil fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto p-4"
        onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
        <div ref={panel} role="dialog" aria-modal="true" aria-label={label}
          className={clsx("stage-in w-full rounded-3xl border border-slate-200/70 bg-white p-6 shadow-[0_30px_80px_-30px_rgba(23,26,58,0.45)]", w, className)}>
          {children}
        </div>
      </div>
    </Layer>
  );
}

/* ───────────────────────────── Reveal ───────────────────────────── */

/** El texto aparece palabra por palabra (también dentro de <strong> y similares). */
export function Reveal({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  let i = 0;
  const words = (text: string, key: string) =>
    text.split(/(\s+)/).map((w, k) => {
      if (!w) return null;
      if (/^\s+$/.test(w)) return <Fragment key={`${key}-s${k}`}>{w}</Fragment>;
      const n = i++;
      return <span key={`${key}-${k}`} className="reveal-w"><span style={{ ["--i" as string]: n, ["--d" as string]: `${delay}ms` }}>{w}</span></span>;
    });
  const walk = (node: ReactNode, key: string): ReactNode => {
    if (typeof node === "string") return words(node, key);
    if (typeof node === "number") return words(String(node), key);
    if (Array.isArray(node)) return node.map((c, k) => walk(c, `${key}.${k}`));
    if (isValidElement(node)) {
      const el = node as ReactElement<{ children?: ReactNode }>;
      if (el.props.children === undefined) return el;
      return cloneElement(el, { key }, Children.map(el.props.children, (c, k) => walk(c, `${key}.${k}`)));
    }
    return node;
  };
  return <>{walk(children, "r")}</>;
}

/* ───────────────────────────── useRubberBand ───────────────────────────── */

/**
 * Al llegar al borde de la página y seguir desplazando, el contenido se estira un poco (con
 * resistencia) y regresa al soltar. Ignora contenedores internos que todavía pueden desplazarse.
 */
export function useRubberBand(ref: RefObject<HTMLElement | null>, enabled = true) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    const prevOB = root.style.overscrollBehaviorY;
    root.style.overscrollBehaviorY = "none";
    const MAX = 120;
    let pull = 0;
    let raw = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const damp = (d: number) => Math.sign(d) * MAX * (1 - Math.exp(-Math.abs(d) / (MAX * 2.2)));
    const apply = () => { el.style.transform = pull ? `translateY(${pull.toFixed(1)}px)` : ""; };
    const release = () => {
      raw = 0; pull = 0;
      el.classList.add("rubber-release");
      apply();
      setTimeout(() => el.classList.remove("rubber-release"), 520);
    };
    const atTop = () => window.scrollY <= 0;
    const atBottom = () => window.innerHeight + window.scrollY >= root.scrollHeight - 1;
    const innerScrollable = (target: EventTarget | null, dy: number) => {
      let n: HTMLElement | null = target instanceof HTMLElement ? target : null;
      while (n && n !== el) {
        const st = getComputedStyle(n);
        if (/(auto|scroll)/.test(st.overflowY) && n.scrollHeight > n.clientHeight + 1) {
          if (dy < 0 && n.scrollTop > 0) return true;
          if (dy > 0 && n.scrollTop + n.clientHeight < n.scrollHeight - 1) return true;
        }
        n = n.parentElement;
      }
      return false;
    };
    const inside = (t: EventTarget | null) => !!t && el.contains(t as Node);

    const wheel = (e: WheelEvent) => {
      if (!inside(e.target) || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (root.classList.contains("stage-on")) return;
      const up = e.deltaY < 0 && atTop();
      const down = e.deltaY > 0 && atBottom();
      if (!up && !down) { if (pull) release(); return; }
      if (innerScrollable(e.target, e.deltaY)) return; // lo más caro, sólo en el borde
      el.classList.remove("rubber-release");
      raw += -e.deltaY * 0.6;
      if ((up && raw < 0) || (down && raw > 0)) raw = 0;
      pull = damp(raw);
      apply();
      if (timer) clearTimeout(timer);
      timer = setTimeout(release, 140);
    };

    let startY = 0;
    let touching = false;
    const tStart = (e: TouchEvent) => { if (!inside(e.target)) return; startY = e.touches[0].clientY; touching = true; raw = 0; };
    const tMove = (e: TouchEvent) => {
      if (!touching) return;
      const dy = e.touches[0].clientY - startY;
      if (innerScrollable(e.target, -dy)) return;
      if ((dy > 0 && atTop()) || (dy < 0 && atBottom())) {
        el.classList.remove("rubber-release");
        raw = dy; pull = damp(raw); apply();
      } else if (pull) { pull = 0; apply(); }
    };
    const tEnd = () => { if (!touching) return; touching = false; if (pull) release(); };

    window.addEventListener("wheel", wheel, { passive: true });
    window.addEventListener("touchstart", tStart, { passive: true });
    window.addEventListener("touchmove", tMove, { passive: true });
    window.addEventListener("touchend", tEnd);
    window.addEventListener("touchcancel", tEnd);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("touchstart", tStart);
      window.removeEventListener("touchmove", tMove);
      window.removeEventListener("touchend", tEnd);
      window.removeEventListener("touchcancel", tEnd);
      el.style.transform = "";
      root.style.overscrollBehaviorY = prevOB;
    };
  }, [ref, enabled]);
}

/* ───────────────────────────── ExpandFrame ───────────────────────────── */

type Box = { top: number; left: number; width: number; height: number; radius: number };

/**
 * La misma tarjeta crece hasta ocupar la pantalla y, al cerrar, regresa a su lugar.
 * `origin` devuelve el rectángulo actual de la tarjeta (se vuelve a medir al cerrar).
 */
export function ExpandFrame({ origin, onClosed, label, children }: {
  origin: () => DOMRect | null | undefined; onClosed: () => void; label: string; children: (close: () => void) => ReactNode;
}) {
  const full = (): Box => {
    const m = window.innerWidth < 640 ? 0 : 16;
    return { top: m, left: m, width: window.innerWidth - m * 2, height: window.innerHeight - m * 2, radius: m ? 28 : 0 };
  };
  // El marco siempre mide la pantalla completa; el viaje desde la tarjeta se hace sólo con transform,
  // que lo resuelve la tarjeta gráfica sin volver a acomodar el contenido en cada cuadro.
  const [box, setBox] = useState<Box>(() => (typeof window === "undefined" ? { top: 0, left: 0, width: 0, height: 0, radius: 0 } : full()));
  const frame = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const closingRef = useRef(false);
  const EASE = "cubic-bezier(.22,.9,.24,1)";

  const fromCard = useCallback((): string => {
    const r = origin();
    const f = full();
    if (!r || !r.width || !r.height) return "translate(0px, 24px) scale(.96)";
    return `translate(${r.left - f.left}px, ${r.top - f.top}px) scale(${r.width / f.width}, ${r.height / f.height})`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [origin]);

  const still = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  useIso(() => {
    const el = frame.current;
    if (el && el.animate && !still()) {
      el.animate([{ transform: fromCard() }, { transform: "none" }], { duration: 380, easing: EASE });
      // un velo blanco sencillo se desvanece encima del contenido: animar la opacidad de todo el
      // contenido mientras crece costaba cuadros; el velo es una capa plana y no cuesta nada.
      cover.current?.animate([{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], { duration: 380, easing: "ease-out", fill: "forwards" });
      veil.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
    }
    const resize = () => { if (!closingRef.current) setBox(full()); };
    window.addEventListener("resize", resize);
    const root = document.documentElement;
    const prev = root.style.overflow, prevPad = root.style.paddingRight;
    // compensa la barra de scroll para que el mapa de atrás no se reacomode al abrir
    const bar = window.innerWidth - root.clientWidth;
    root.style.overflow = "hidden";
    if (bar > 0) root.style.paddingRight = `${bar}px`;
    // la pantalla de atrás queda tapada por el marco: no se desenfoca (el desenfoque se repintaba
    // en cada movimiento del cursor dentro de las ventanas que se abren encima y se sentía lento)
    root.dataset.expand = String(Number(root.dataset.expand || "0") + 1);
    return () => {
      window.removeEventListener("resize", resize); root.style.overflow = prev; root.style.paddingRight = prevPad;
      const n = Math.max(0, Number(root.dataset.expand || "1") - 1);
      if (n) root.dataset.expand = String(n); else delete root.dataset.expand;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    const el = frame.current;
    if (!el || !el.animate || still()) { onClosed(); return; }
    cover.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: "ease-out", fill: "forwards" });
    veil.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: "ease-out", fill: "forwards" });
    const anim = el.animate([{ transform: "none" }, { transform: fromCard() }], { duration: 340, easing: EASE, fill: "forwards" });
    anim.onfinish = () => onClosed();
  }, [onClosed, fromCard]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // si hay otra ventana abierta encima (Gantt, editor, presentación), Escape cierra sólo esa
      const above = [...document.querySelectorAll<HTMLElement>("[role=dialog]")].some((d) => d !== frame.current && !frame.current?.contains(d));
      if (!above) close();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [close]);

  return (
    <Layer stage={false}>
      <div ref={veil} className="fixed inset-0 z-[55] bg-[rgb(14_16_48/0.32)]" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }} />
      <div ref={frame} role="dialog" aria-modal="true" aria-label={label}
        className="expand-frame fixed z-[56] overflow-hidden border border-slate-200/70 bg-white shadow-[0_40px_120px_-40px_rgba(23,26,58,0.5)]"
        style={{ top: box.top, left: box.left, width: box.width, height: box.height, borderRadius: box.radius }}>
        <div className="h-full overflow-y-auto overscroll-contain">{children(close)}</div>
        <div ref={cover} aria-hidden className="pointer-events-none absolute inset-0 bg-white opacity-0" />
      </div>
    </Layer>
  );
}
