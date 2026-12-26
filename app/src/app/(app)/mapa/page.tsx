"use client";
/**
 * Mapa de alineación · explorador interactivo.
 *
 *   MEGA → Líneas de acción → KPIs y proyectos, con sus relaciones causa-efecto dibujadas encima.
 *   Al elegir un elemento se ilumina su cadena completa (lo que lo impulsa y a lo que contribuye)
 *   y se abre el panel con: por qué importa (la historia hasta la MEGA), quién responde en cada
 *   alcance, qué lo impulsa, qué se pone en riesgo si no mejora y los compromisos abiertos.
 *
 * La lógica (rutas, cadenas, despliegue por alcance) vive en `lib/strategy/causal.ts`.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, ArrowUpRight, Link2, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useMetis, newId } from "@/lib/store";
import { Avatar, ElNum, Eyebrow } from "@/components/ui/primitives";
import { AvatarGroup, Dropdown, ExpandFrame, Reveal, SelectMenu, type Person } from "@/components/ui/motion";
import { RESP } from "@/lib/labels";
import { MONTHS, TRAFFIC, TYPE } from "@/lib/labels";
import { traffic as trafficOf } from "@/lib/domain/scoring";
import type { Element, ElementScope, Traffic, User } from "@/lib/domain/types";
import {
  cascadeOf, driversOf, downstream, effectsOf, linksInFocus, pathToTop, sanitizeLinks, upstream, verb, wouldCycle, type CausalLink,
} from "@/lib/strategy/causal";
import { commitmentState, dueLabel } from "@/lib/sessions/logic";
import { ProjectOverview } from "@/components/projects/ProjectCard";

type Box = { x: number; y: number; w: number; h: number };
type Tree = { mx: number; my: number; y: number; xs: number[]; dots: { id: string; x: number; y: number }[] };
type EsEval = { es: ElementScope; value: number | null; t: Traffic; owner: User; contributors: User[] };
type Row = EsEval & { depth: number; scopeName: string };
type NodeInfo = { el: Element; rows: Row[]; head: Row };

const TONE: Record<Traffic, string> = { outstanding: "#0FA36F", satisfactory: "#14C98E", minimum: "#F5A524", pending: "#CBD5E1" };
const d = (ms: number) => ({ animationDelay: `${ms}ms` });
const GRID: Record<number, string> = { 1: "md:grid-cols-1", 2: "md:grid-cols-2", 3: "md:grid-cols-3", 4: "md:grid-cols-2 xl:grid-cols-4", 5: "md:grid-cols-3 xl:grid-cols-5" };

export default function Mapa() {
  const s = useMetis();
  const me = s.userOf(s.currentUserId);
  const isAdmin = me.role === "admin";
  const [scopeFilter, setScopeFilter] = useState("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [showLinks, setShowLinks] = useState(true);
  const [hoverLae, setHoverLae] = useState<string | null>(null);

  const elementIds = useMemo(() => new Set(s.elements.map((e) => e.id)), [s.elements]);
  const links = useMemo(() => sanitizeLinks(s.tenant.causal ?? [], elementIds), [s.tenant.causal, elementIds]);

  /* alcance visible (incluye descendientes) */
  const scopeIds = useMemo(() => {
    if (scopeFilter === "all") return null;
    const set = new Set<string>();
    const walk = (id: string) => { set.add(id); s.scopes.filter((x) => x.parentId === id).forEach((c) => walk(c.id)); };
    walk(scopeFilter);
    return set;
  }, [scopeFilter, s.scopes]);

  /* evaluación de cada elemento-alcance en el mes */
  const evalEs = useCallback((es: ElementScope): EsEval => {
    const el = s.elementOf(es.elementId);
    const items = s.scorecardItems.filter((i) => i.elementScopeId === es.id);
    const ownerItem = items.find((i) => i.responsibility === "owner") ?? items[0];
    const r = s.results.find((x) => x.elementScopeId === es.id && x.month === s.month && x.year === s.year);
    const value = r?.value ?? null;
    const t: Traffic = ownerItem ? trafficOf(value, ownerItem.targets, el.direction) : "pending";
    const contributors = items.filter((i) => i.responsibility === "contributor").map((i) => s.userOf(s.scorecardOf(i.scorecardId).userId)).filter((u) => u.id);
    return { es, value, t, owner: s.userOf(es.ownerUserId), contributors };
  }, [s]);

  /** Por elemento: su despliegue visible por alcance; el primero (el más alto) da el número del nodo. */
  const nodes = useMemo(() => {
    const out = new Map<string, NodeInfo>();
    for (const el of s.elements) {
      const rows = cascadeOf(el.id, s.elementScopes, s.scopes)
        .filter((r) => !scopeIds || scopeIds.has(r.es.scopeId))
        .map((r) => ({ ...evalEs(r.es), depth: r.depth, scopeName: r.scope.name }));
      if (rows.length) out.set(el.id, { el, rows, head: rows[0] });
    }
    return out;
  }, [s.elements, s.elementScopes, s.scopes, scopeIds, evalEs]);

  const mega = s.objectives[0];
  const laes = mega && s.objectives.length === 1 ? s.laes.filter((l) => l.objectiveId === mega.id) : s.laes;
  const totals: Record<Traffic, number> = { outstanding: 0, satisfactory: 0, minimum: 0, pending: 0 };
  nodes.forEach((n) => n.rows.forEach((r) => totals[r.t]++));
  const esCount = [...nodes.values()].reduce((a, n) => a + n.rows.length, 0);

  /* foco: cadena completa del elemento en hover o elegido */
  const focusId = hover ?? selected;
  const focus = useMemo(() => {
    if (!focusId) return null;
    const up = upstream(links, focusId), down = downstream(links, focusId);
    return { ids: new Set([focusId, ...up, ...down]), links: linksInFocus(links, focusId), up, down };
  }, [focusId, links]);

  const activeLae = focusId ? s.elementOf(focusId).laeId : hoverLae;

  /* MEGA magnética: se acerca unos pixeles hacia el cursor (sin re-render) */
  const onCanvasMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const m = megaRef.current;
    if (!m || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = m.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const dist = Math.hypot(dx, dy), reach = 520;
    const k = Math.max(0, 1 - dist / reach);
    m.style.transform = `translate3d(${(dx / (dist || 1)) * 10 * k}px, ${(dy / (dist || 1)) * 6 * k}px, 0)`;
  }, []);
  const onCanvasLeave = useCallback(() => { setHover(null); setHoverLae(null); if (megaRef.current) megaRef.current.style.transform = ""; }, []);

  /* posiciones de los nodos para dibujar las relaciones */
  const canvasRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef(new Map<string, HTMLElement>());
  const laeRefs = useRef(new Map<string, HTMLElement>());
  const megaRef = useRef<HTMLDivElement>(null);
  const megaDotRef = useRef<HTMLSpanElement>(null);
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [tree, setTree] = useState<Tree | null>(null);
  const measure = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    const cr = c.getBoundingClientRect();
    const next: Record<string, Box> = {};
    nodeRefs.current.forEach((n, id) => {
      const r = n.getBoundingClientRect();
      next[id] = { x: r.left - cr.left, y: r.top - cr.top, w: r.width, h: r.height };
    });
    setBoxes(next);
    setSize({ w: cr.width, h: cr.height });
    /* ramas del árbol: solo hacia los puntos de la primera fila de líneas */
    const md = megaDotRef.current?.getBoundingClientRect();
    const dots = [...laeRefs.current.entries()].map(([id, n]) => { const r = n.getBoundingClientRect(); return { id, x: r.left - cr.left + r.width / 2, y: r.top - cr.top - 4 }; });
    if (md && dots.length) {
      const top = Math.min(...dots.map((t) => t.y));
      const row = dots.filter((t) => Math.abs(t.y - top) < 6);
      const mx = md.left - cr.left + md.width / 2, my = md.bottom - cr.top + 4;
      setTree({ mx, my, y: my + Math.max(12, (top - my) / 2), xs: [...row.map((t) => t.x), mx], dots: row });
    } else setTree(null);
  }, []);
  useLayoutEffect(() => { measure(); }, [measure, nodes, laes.length]);
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(c);
    const t = setTimeout(measure, 1200); // tras la animación de entrada
    return () => { ro.disconnect(); clearTimeout(t); };
  }, [measure]);

  /** Personas de una tarjeta: dueños por alcance y después quienes contribuyen. */
  const crewOf = (n: NodeInfo): Person[] => {
    const seen = new Set<string>();
    const out: Person[] = [];
    for (const r of n.rows) if (r.owner.id && !seen.has(r.owner.id)) { seen.add(r.owner.id); out.push({ id: r.owner.id, name: r.owner.name, initials: r.owner.initials, role: `${RESP.owner.code} · ${r.scopeName}` }); }
    for (const r of n.rows) for (const u of r.contributors) if (!seen.has(u.id)) { seen.add(u.id); out.push({ id: u.id, name: u.name, initials: u.initials, role: `${RESP.contributor.code} · ${r.scopeName}` }); }
    return out;
  };
  // la tarjeta abierta (para que el marco regrese a su lugar al cerrar)
  const [opened, setOpened] = useState<string | null>(null);
  const originOf = useCallback(() => nodeRefs.current.get(opened ?? "")?.getBoundingClientRect(), [opened]);
  const closeFrame = useCallback(() => { setOpened(null); setSelected(null); }, []);

  const setLaeRef = (id: string) => (n: HTMLElement | null) => { if (n) laeRefs.current.set(id, n); else laeRefs.current.delete(id); };
  const setRef = (id: string) => (n: HTMLElement | null) => { if (n) nodeRefs.current.set(id, n); else nodeRefs.current.delete(id); };
  const visibleLinks = links.filter((l) => nodes.has(l.from) && nodes.has(l.to) && boxes[l.from] && boxes[l.to]);
  const cols = Math.min(Math.max(laes.length, 1), 5);

  return (
    <>
      {/* Encabezado */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <Eyebrow className="mb-3">Mapa de alineación · {MONTHS[s.month - 1]} {s.year}</Eyebrow>
          <h1 className="text-[1.9rem] font-light leading-[1.15] tracking-tight text-ink sm:text-[2.2rem]">Cómo se conecta <strong className="font-semibold">la estrategia.</strong></h1>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-500">Elige cualquier KPI o proyecto: verás quién responde por él, qué lo impulsa y por qué lograrlo acerca a la empresa a su MEGA.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button" onClick={() => setShowLinks((v) => !v)} aria-pressed={showLinks}
            className={clsx("inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition", showLinks ? "border-ink bg-ink text-white" : "border-slate-300 bg-white text-ink hover:border-ink")}
          >
            <Link2 size={14} /> Causa y efecto
          </button>
          <SelectMenu label="Alcance" value={scopeFilter} onChange={(v) => { setScopeFilter(v); setSelected(null); }}
            options={[{ value: "all", label: "Toda la empresa" }, ...s.scopes.map((sc) => ({ value: sc.id, label: sc.name }))]} />
        </div>
      </div>

      {/* Lectura rápida */}
      <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-slate-200/80 py-3 text-sm">
        <span className="text-slate-500"><span className="font-medium tabular-nums text-ink">{esCount}</span> mediciones</span>
        {(["outstanding", "satisfactory", "minimum", "pending"] as Traffic[]).map((t) => (
          <span key={t} className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: TONE[t] }} /><span className="tabular-nums text-ink">{totals[t]}</span><span className="text-slate-400">{TRAFFIC[t].label}</span></span>
        ))}
        <span className="ml-auto hidden items-center gap-2 text-xs text-slate-400 lg:inline-flex"><span className="h-px w-6 bg-indigo/50" /> {links.length} relaciones causa-efecto</span>
      </div>

      {!mega ? (
        <div className="card p-10 text-center">
          <Eyebrow>Primero, la MEGA</Eyebrow>
          <p className="mx-auto mt-3 max-w-md text-[15px] text-slate-500">El mapa parte de la meta grande de la empresa. Defínela en Configuración → Estrategia y aquí verás cómo se conecta todo.</p>
          <Link href="/config/estrategia" className="btn-primary mt-6 inline-flex">Ir a Estrategia <ArrowRight size={14} /></Link>
        </div>
      ) : (
        <div ref={canvasRef} className="mapa-lienzo relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-8" onMouseMove={onCanvasMove} onMouseLeave={onCanvasLeave}>
          {/* Relaciones causa-efecto */}
          {showLinks && size.w > 0 && (
            <svg className="pointer-events-none absolute inset-0 z-[1] hidden md:block" width={size.w} height={size.h} aria-hidden>
              <defs>
                <marker id="mapa-punta" viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 z" fill="rgb(var(--trazo-on))" /></marker>
                <marker id="mapa-punta-tenue" viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 z" fill="rgb(var(--trazo))" /></marker>
              </defs>
              {visibleLinks.map((l, i) => {
                const on = !!focus?.links.has(l.id);
                const dim = !!focus && !on;
                const p = curve(boxes[l.from], boxes[l.to]);
                return (
                  <g key={l.id} style={{ opacity: dim ? 0.1 : 1, transition: "opacity .35s" }}>
                    <path d={p} pathLength={1} fill="none" stroke={on ? "rgb(var(--trazo-on))" : "rgb(var(--trazo))"} strokeWidth={on ? 1.75 : 1.25} markerEnd={on ? "url(#mapa-punta)" : "url(#mapa-punta-tenue)"} className="mapa-trazo" style={d(1000 + i * 70)} />
                    {on && <path d={p} pathLength={1} fill="none" stroke="#8E84F0" strokeWidth={2.25} strokeLinecap="round" className="mapa-flujo" />}
                  </g>
                );
              })}
            </svg>
          )}

          {/* MEGA · editorial, embebida en el lienzo; se acerca un poco al cursor */}
          <div className="relative z-[2] mx-auto max-w-3xl pt-6 text-center sm:pt-10">
            <div ref={megaRef} className="mapa-iman">
              <div className="tree-drop text-[11px] font-medium uppercase tracking-[0.32em] text-indigo" style={d(0)}>MEGA{mega.horizon ? ` · ${mega.horizon}` : ""}</div>
              <h2 className="tree-drop mt-4 text-[1.7rem] font-light leading-[1.15] tracking-tight text-ink sm:text-[2.4rem]" style={d(120)}><MegaText text={mega.name} /></h2>
              <div className="tree-grow-x mx-auto mt-6 h-[3px] w-16 rounded-full bg-indigo" style={d(260)} aria-hidden />
            </div>
          </div>

          {/* Árbol: de la MEGA a cada línea */}
          <div className="relative z-[2] mt-10 hidden justify-center md:flex" aria-hidden>
            <span ref={megaDotRef} className="tree-pop mapa-pulso relative h-3 w-3 rounded-full bg-indigo ring-4 ring-indigo-soft" style={d(360)} />
          </div>
          {size.w > 0 && tree && (
            <svg className="pointer-events-none absolute inset-0 z-[1] hidden md:block" width={size.w} height={size.h} aria-hidden>
              <g className="tree-pop" style={d(420)}>
                <path d={`M${tree.mx},${tree.my} V${tree.y}`} stroke="rgb(var(--t-300))" strokeWidth={1} fill="none" />
                {tree.xs.length > 1 && <path d={`M${Math.min(...tree.xs)},${tree.y} H${Math.max(...tree.xs)}`} stroke="rgb(var(--t-300))" strokeWidth={1} fill="none" />}
                {tree.dots.map((t) => (
                  <path key={t.id} d={`M${t.x},${tree.y} V${t.y}`} stroke={t.id === activeLae ? "rgb(var(--trazo-on))" : "rgb(var(--t-300))"} strokeWidth={t.id === activeLae ? 1.5 : 1} fill="none" style={{ transition: "stroke .3s" }} />
                ))}
              </g>
            </svg>
          )}

          {/* Líneas de acción y sus elementos */}
          <div className={clsx("relative z-[2] mt-8 grid gap-x-6 gap-y-10", GRID[cols])}>
            {laes.map((l, li) => {
              const els = s.elements.filter((e) => e.laeId === l.id && nodes.has(e.id));
              const ts = els.flatMap((e) => nodes.get(e.id)!.rows.map((r) => r.t)).filter((t) => t !== "pending");
              const good = ts.filter((t) => t !== "minimum").length;
              const laeDim = !!focus && !els.some((e) => focus.ids.has(e.id));
              return (
                <section key={l.id} className="min-w-0 transition-opacity duration-300" style={{ opacity: laeDim ? 0.35 : 1 }} onMouseEnter={() => setHoverLae(l.id)} onMouseLeave={() => setHoverLae(null)}>
                  <div className="tree-pop mb-4" style={d(450 + li * 110)}>
                    <span ref={setLaeRef(l.id)} aria-hidden className={clsx("mb-4 block h-2.5 w-2.5 rounded-full ring-4 transition-colors duration-300", l.id === activeLae ? "bg-indigo ring-indigo-soft" : "bg-indigo-light/70 ring-indigo-soft/70")} />
                    <div className="flex items-baseline justify-between gap-2">
                      <div className={clsx("text-[11px] font-medium uppercase tracking-[0.22em] transition-colors duration-300", l.id === activeLae ? "text-indigo" : "text-slate-400")}>Línea {li + 1}</div>
                      {ts.length > 0 && <div className="text-[11px] tabular-nums text-slate-400" title="Mediciones en meta de las que tienen dato">{good}/{ts.length} en meta</div>}
                    </div>
                    <div className={clsx("mt-2 min-h-[2.6em] text-[15px] leading-snug transition-colors duration-300", l.id === activeLae ? "font-medium text-ink" : "text-slate-500")}>{l.name}</div>
                    <div aria-hidden className="relative mt-4 h-px bg-slate-200">
                      <span className={clsx("absolute inset-x-0 -top-px h-[2px] origin-left rounded-full bg-indigo transition-transform duration-500", l.id === activeLae ? "scale-x-100" : "scale-x-0")} />
                    </div>
                  </div>
                  {els.length === 0 ? <p className="text-xs text-slate-400">Sin KPIs ni proyectos en esta vista.</p> : (
                    <ul className="space-y-3">
                      {els.map((el, ei) => {
                        const n = nodes.get(el.id)!;
                        const isSel = selected === el.id;
                        const isOpen = opened === el.id;
                        const inFocus = !focus || focus.ids.has(el.id);
                        const role = focus && focusId !== el.id ? (focus.up.has(el.id) ? "Lo impulsa" : focus.down.has(el.id) ? "Contribuye a" : null) : null;
                        const minCount = n.rows.filter((r) => r.t === "minimum").length;
                        return (
                          <li key={el.id} className="tree-pop" style={d(700 + li * 110 + ei * 70)}>
                            <button
                              ref={setRef(el.id)} type="button"
                              onClick={() => { setSelected(el.id); setOpened(el.id); setHover(null); }}
                              onMouseEnter={() => setHover(el.id)} onFocus={() => setHover(el.id)} onBlur={() => setHover(null)}
                              aria-pressed={isSel}
                              className={clsx(
                                "group relative block w-full rounded-2xl border bg-white px-3.5 py-3 text-left transition-all duration-300",
                                isSel ? "border-ink shadow-[0_12px_30px_-14px_rgba(23,26,58,.45)]" : "border-slate-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_10px_24px_-16px_rgba(23,26,58,.35)]",
                                !inFocus && "opacity-30",
                                isOpen && "!opacity-0",
                              )}
                            >
                              <div className="flex items-center gap-2">
                                <span className={clsx("rounded-full px-1.5 py-px text-[9.5px] font-semibold uppercase tracking-[0.12em]", el.type === "kpi" ? "bg-indigo-soft text-indigo" : "bg-sky-soft text-sky")}>{TYPE[el.type]}</span>
                                <ElNum num={el.num} className="!text-[10.5px]" />
                                {role && <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-indigo">{role}</span>}
                                <span className="ml-auto h-2 w-2 shrink-0 rounded-full" style={{ background: TONE[n.head.t] }} title={TRAFFIC[n.head.t].label} />
                              </div>
                              <div className="mt-2 text-[13.5px] font-medium leading-snug text-ink">{el.name}</div>
                              <div className="mt-2.5 flex items-end justify-between gap-2">
                                <AvatarGroup people={crewOf(n)} max={3} />
                                <div className="text-right">
                                  <div className="text-[17px] font-light leading-none tabular-nums text-ink">{s.fmt(n.head.value, el)}</div>
                                  <div className="mt-1 text-[10.5px] text-slate-400">{n.head.scopeName}{n.rows.length > 1 ? ` · ${n.rows.length} alcances` : ""}</div>
                                </div>
                              </div>
                              {minCount > 0 && n.rows.length > 1 && <div className="mt-2 text-[10.5px] text-slate-500">{minCount} {minCount === 1 ? "alcance" : "alcances"} en mínimo</div>}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>

          <p className="academy-in relative z-[2] mt-8 flex items-center justify-center gap-2 text-center text-xs text-slate-400" style={d(1500)}>
            <Sparkles size={13} className="text-indigo" /> Pasa el cursor por un elemento para ver su cadena; haz clic para explorarlo.
          </p>
        </div>
      )}

      {opened && selected && nodes.get(selected) && (
        <ExpandFrame origin={originOf} onClosed={closeFrame} label={`Detalle de ${nodes.get(selected)!.el.name}`}>
          {(close) => <Panel key={selected} node={nodes.get(selected)!} links={links} nodes={nodes} isAdmin={isAdmin} onClose={close} onGo={(id) => setSelected(id)} />}
        </ExpandFrame>
      )}
    </>
  );
}

/** La MEGA con su cifra resaltada en tono tenue (p. ej. «Crecer EBITDA 40% a 2028»). */
function MegaText({ text }: { text: string }) {
  const m = text.match(/\$\s?\d[\d.,]*\s?(MM|M|mdp|mil millones)?|\d[\d.,]*\s?%/);
  if (!m || m.index === undefined) return <>{text}</>;
  return <>{text.slice(0, m.index)}<span className="font-normal text-slate-300">{m[0].trimEnd()}</span>{text.slice(m.index + m[0].trimEnd().length)}</>;
}

/** Curva entre dos nodos: de lado a lado si están en columnas distintas; si están en la misma, un arco por la izquierda. */
function curve(a: Box, b: Box): string {
  if (Math.abs(a.x - b.x) < 24) {
    const x = a.x, y1 = a.y + a.h / 2, y2 = b.y + b.h / 2;
    const bulge = Math.min(40, 16 + Math.abs(y2 - y1) / 6);
    return `M${x},${y1} C${x - bulge},${y1} ${x - bulge},${y2} ${x - 2},${y2}`;
  }
  const right = b.x > a.x;
  const x1 = right ? a.x + a.w : a.x, y1 = a.y + a.h / 2;
  const x2 = right ? b.x - 2 : b.x + b.w + 2, y2 = b.y + b.h / 2;
  const dx = Math.max(40, Math.abs(x2 - x1) / 2);
  return `M${x1},${y1} C${x1 + (right ? dx : -dx)},${y1} ${x2 + (right ? -dx : dx)},${y2} ${x2},${y2}`;
}

/* ================================================================ Panel de exploración */

function Panel({ node, links, nodes, isAdmin, onClose, onGo }: {
  node: NodeInfo; links: CausalLink[]; nodes: Map<string, NodeInfo>; isAdmin: boolean; onClose: () => void; onGo: (id: string) => void;
}) {
  const s = useMetis();
  const { el, rows, head } = node;
  const lae = s.laeOf(el.laeId);
  const mega = s.objectives[0];
  const path = pathToTop(links, el.id);
  const drivers = driversOf(links, el.id);
  const effects = effectsOf(links, el.id);
  const risk = [...downstream(links, el.id)].map((id) => s.elementOf(id)).filter((e) => e.id);
  const weak = rows.some((r) => r.t === "minimum");
  const esIds = new Set(rows.map((r) => r.es.id));
  const today = new Date();
  const isProject = el.type === "project" && !!s.tenant.features?.projects;
  const open = s.commitments.filter((c) => c.approved && c.status === "open" && ((c.elementScopeId && esIds.has(c.elementScopeId)) || (isProject && c.projectId === el.id)))
    .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999")).slice(0, 5);
  const [adding, setAdding] = useState(false);

  const save = (next: CausalLink[]) => s.updateCausal(next);
  const finalEl = path.length ? s.elementOf(path[path.length - 1].to) : el;
  const finalLae = s.laeOf(finalEl.laeId);

  return (
    <div className="flex min-h-full flex-col">
        {/* Cabecera */}
        <div className="border-b border-slate-100 px-6 pb-7 pt-6 sm:px-10 sm:pt-8">
        <div className="mx-auto max-w-6xl">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-[10.5px] font-medium uppercase tracking-[0.2em] text-slate-400">
              <span className="h-2 w-2 rounded-full" style={{ background: lae.color ?? "#4F3FE0" }} /> {lae.name} · {TYPE[el.type]}{el.num ? ` · #${el.num}` : ""}
            </div>
            <button onClick={onClose} className="-mr-2 -mt-1 inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-[12.5px] text-slate-500 transition-colors hover:border-ink hover:text-ink" aria-label="Cerrar y regresar al mapa"><X size={14} /> Regresar al mapa</button>
          </div>
          <h2 className="mt-4 max-w-4xl text-[1.7rem] font-light leading-tight tracking-tight text-ink sm:text-[2.3rem]"><Reveal delay={360}>{el.name}</Reveal></h2>
          {el.formula && <p className="mt-1.5 text-[12.5px] text-slate-400">{el.formula}</p>}
          <div className="mt-5 flex items-end gap-4">
            <div className="text-[2.3rem] font-light leading-none tabular-nums text-ink">{s.fmt(head.value, el)}</div>
            <div className="pb-1 text-[12px] text-slate-500">
              <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: TONE[head.t] }} />{TRAFFIC[head.t].label}</div>
              <div className="text-slate-400">{head.scopeName} · {MONTHS[s.month - 1]} · mejor si {verb(el)}</div>
            </div>
          </div>
        </div>
        </div>

        <div className="flex-1 px-6 py-8 sm:px-10">
        <div className="mx-auto grid max-w-6xl gap-x-14 gap-y-10 lg:grid-cols-2 [&>*]:min-w-0">
          {isProject && <ProjectOverview el={el} />}
          {/* Por qué importa: la historia hasta la MEGA */}
          <section>
            <Eyebrow>Por qué importa</Eyebrow>
            <ol className="relative mt-4">
              <span aria-hidden className="absolute bottom-4 left-[7px] top-4 w-px bg-gradient-to-b from-indigo/50 via-indigo/25 to-ink/40" />
              <Step i={0} title={el.name} value={s.fmt(head.value, el)} current />
              {path.map((l, i) => {
                const n = nodes.get(l.to);
                const to = s.elementOf(l.to);
                return [
                  <Why key={`w-${l.id}`} i={i} lead={`Si ${verb(s.elementOf(l.from))}, ${to.name} ${verb(to)}.`} text={l.why} />,
                  <Step key={`s-${l.id}`} i={i + 1} title={to.name} value={n ? s.fmt(n.head.value, to) : "—"} t={n?.head.t ?? "pending"} onClick={() => onGo(l.to)} />,
                ];
              })}
              <Why i={path.length} text={finalLae.description ?? `Es uno de los resultados con los que se mide ${finalLae.name}.`} />
              <Step i={path.length + 1} title={finalLae.name} sub="Línea de acción" dot={finalLae.color ?? "#4F3FE0"} />
              <Why i={path.length + 1} text="Cada línea de acción es un pilar de la meta grande." />
              <Step i={path.length + 2} title={mega?.name ?? "MEGA"} sub={`MEGA${mega?.horizon ? ` · ${mega.horizon}` : ""}`} dot="rgb(var(--t-ink))" strong />
            </ol>
            {path.length === 0 && (
              <p className="mt-3 text-xs text-slate-400">Aún no se ha dicho a qué otro resultado contribuye.{isAdmin ? " Conéctalo abajo para contar la historia completa." : ""}</p>
            )}
          </section>

          {/* Riesgo si no mejora */}
          {weak && risk.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="text-[10.5px] font-medium uppercase tracking-[0.2em] text-slate-500">Si no mejora</div>
              <p className="mt-2 text-[13.5px] leading-relaxed text-ink">Está en mínimo{rows.length > 1 ? " en al menos un alcance" : ""}. Eso pone presión sobre <strong className="font-medium">{risk.map((e) => e.name).join(", ")}</strong>.</p>
            </section>
          )}

          {/* Quién responde, por alcance */}
          <section>
            <Eyebrow>Quién responde</Eyebrow>
            <ul className="mt-4 divide-y divide-slate-100 border-y border-slate-100">
              {rows.map((r) => (
                <li key={r.es.id} className="py-3" style={{ paddingLeft: r.depth * 18 }}>
                  <div className="flex items-center gap-3">
                    <Avatar initials={r.owner.initials} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-medium text-ink">{r.owner.name}</div>
                      <div className="truncate text-[11.5px] text-slate-400">{r.depth > 0 && "↳ "}{r.scopeName} · dueño del resultado</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[13.5px] tabular-nums text-ink">{s.fmt(r.value, el)}</div>
                      <div className="flex items-center justify-end gap-1 text-[10.5px] text-slate-400"><span className="h-1.5 w-1.5 rounded-full" style={{ background: TONE[r.t] }} />{TRAFFIC[r.t].label}</div>
                    </div>
                  </div>
                  {r.contributors.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-9 text-[11.5px] text-slate-500">
                      <span className="text-slate-400">Contribuyen:</span>
                      {r.contributors.map((u) => <span key={u.id} className="rounded-full bg-slate-100 px-2 py-0.5">{u.name.split(" ")[0]}</span>)}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {/* Lo impulsan */}
          {drivers.length > 0 && (
            <section>
              <Eyebrow>Lo impulsan</Eyebrow>
              <ul className="mt-4 space-y-2">
                {drivers.map((l) => (
                  <LinkRow key={l.id} title={s.elementOf(l.from).name} why={l.why} t={nodes.get(l.from)?.head.t} onClick={() => onGo(l.from)}
                    onRemove={isAdmin ? () => save(links.filter((x) => x.id !== l.id)) : undefined} />
                ))}
              </ul>
            </section>
          )}

          {/* Contribuye a */}
          <section>
            <div className="flex items-center justify-between">
              <Eyebrow>Contribuye a</Eyebrow>
              {isAdmin && !adding && <button onClick={() => setAdding(true)} className="inline-flex items-center gap-1 text-[12.5px] text-indigo hover:text-ink"><Plus size={13} /> Conectar</button>}
            </div>
            {effects.length === 0 && !adding && <p className="mt-3 text-[13px] text-slate-400">Aterriza directo en {lae.name}.</p>}
            {effects.length > 0 && (
              <ul className="mt-4 space-y-2">
                {effects.map((l) => (
                  <LinkRow key={l.id} title={s.elementOf(l.to).name} why={l.why} t={nodes.get(l.to)?.head.t} onClick={() => onGo(l.to)}
                    onRemove={isAdmin ? () => save(links.filter((x) => x.id !== l.id)) : undefined} />
                ))}
              </ul>
            )}
            {adding && <AddLink from={el} links={links} onCancel={() => setAdding(false)} onSave={(l) => { save([...links, l]); setAdding(false); }} />}
          </section>

          {/* Compromisos abiertos */}
          <section>
            <div className="flex items-center justify-between">
              <Eyebrow>Compromisos abiertos</Eyebrow>
              <Link href="/compromisos" className="inline-flex items-center gap-1 text-[12.5px] text-slate-500 hover:text-ink">Ver todos <ArrowUpRight size={13} /></Link>
            </div>
            {open.length === 0 ? <p className="mt-3 text-[13px] text-slate-400">Nada abierto ligado a este {el.type === "kpi" ? "indicador" : "proyecto"}.</p> : (
              <ul className="mt-4 divide-y divide-slate-100 border-y border-slate-100">
                {open.map((c) => {
                  const late = commitmentState(c, today) === "late";
                  const o = s.userOf(c.ownerId);
                  return (
                    <li key={c.id} className="flex items-center gap-3 py-2.5">
                      <Avatar initials={o.initials} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-[13px] text-ink">{c.title}</span>
                      <span className={clsx("shrink-0 text-[11.5px] tabular-nums", late ? "text-coral" : "text-slate-400")}>{dueLabel(c.dueDate, today)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
        </div>
    </div>
  );
}

function Step({ i, title, value, t, sub, dot, current, strong, onClick }: {
  i: number; title: string; value?: string; t?: Traffic; sub?: string; dot?: string; current?: boolean; strong?: boolean; onClick?: () => void;
}) {
  const body = (
    <>
      <span
        className={clsx("relative z-[1] mt-[3px] grid h-[15px] w-[15px] shrink-0 place-items-center rounded-full border-2", current ? "border-ink bg-white" : "border-white")}
        style={!current ? { background: dot ?? TONE[t ?? "pending"] } : undefined}
      >
        {current && <span className="h-1.5 w-1.5 rounded-full bg-ink" />}
      </span>
      <span className="min-w-0 flex-1">
        {sub && <span className="block text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400">{sub}</span>}
        <span className={clsx("block leading-snug text-ink", current || strong ? "text-[14px] font-medium" : "text-[13.5px]")}>{title}</span>
      </span>
      {value && <span className="shrink-0 text-[13px] tabular-nums text-slate-500">{value}</span>}
    </>
  );
  return (
    <li className="mapa-paso" style={d(80 + i * 130)}>
      {onClick
        ? <button type="button" onClick={onClick} className="-mx-2 flex w-[calc(100%+1rem)] items-start gap-3 rounded-xl px-2 py-1.5 text-left transition hover:bg-slate-50">{body}</button>
        : <div className="flex items-start gap-3 py-1.5">{body}</div>}
    </li>
  );
}

function Why({ i, text, lead }: { i: number; text: string; lead?: string }) {
  return (
    <li className="mapa-paso py-1 pl-[27px]" style={d(140 + i * 130)}>
      <p className="text-[12.5px] leading-relaxed text-slate-500">
        {lead && <span className="mr-1 font-medium text-indigo">{lead}</span>}
        {text || "—"}
      </p>
    </li>
  );
}

function LinkRow({ title, why, t, onClick, onRemove }: { title: string; why: string; t?: Traffic; onClick: () => void; onRemove?: () => void }) {
  return (
    <li className="group flex items-start gap-2 rounded-2xl border border-slate-200 p-3 transition hover:border-slate-300">
      <button type="button" onClick={onClick} className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-2 text-[13.5px] font-medium text-ink"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: TONE[t ?? "pending"] }} />{title}</div>
        {why && <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">{why}</p>}
      </button>
      {onRemove && <button type="button" onClick={onRemove} className="rounded-full p-1.5 text-slate-300 opacity-0 transition hover:bg-coral-soft hover:text-coral focus:opacity-100 group-hover:opacity-100" aria-label={`Quitar relación con ${title}`}><Trash2 size={13} /></button>}
    </li>
  );
}

function AddLink({ from, links, onCancel, onSave }: { from: Element; links: CausalLink[]; onCancel: () => void; onSave: (l: CausalLink) => void }) {
  const s = useMetis();
  const options = s.elements.filter((e) => e.id !== from.id && !links.some((l) => l.from === from.id && l.to === e.id) && !wouldCycle(links, from.id, e.id));
  const [to, setTo] = useState(options[0]?.id ?? "");
  const [why, setWhy] = useState("");
  const target = s.elementOf(to);
  if (options.length === 0) return <p className="mt-3 text-[13px] text-slate-400">No hay más elementos que se puedan conectar sin crear un círculo. <button className="text-indigo" onClick={onCancel}>Cerrar</button></p>;
  return (
    <div className="mt-4 rounded-2xl border border-slate-200 p-4">
      <label className="block text-[12px] font-medium text-slate-600" htmlFor="mapa-to">Cuando mejora «{from.name}», también mejora…</label>
      <div className="mt-2"><Dropdown id="mapa-to" label="Elemento que también mejora" value={to} onChange={setTo} options={options.map((e) => ({ value: e.id, label: e.name, hint: s.laeOf(e.laeId).name }))} /></div>
      <label className="mt-4 block text-[12px] font-medium text-slate-600" htmlFor="mapa-why">¿Por qué? En una frase de negocio.</label>
      <textarea id="mapa-why" rows={2} className="input mt-2 resize-none" placeholder={`Si ${verb(from)} ${from.name}, ${target.name} ${verb(target)} porque…`} value={why} onChange={(e) => setWhy(e.target.value)} />
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onCancel}>Cancelar</button>
        <button className="btn-primary" disabled={!to || why.trim().length < 8} onClick={() => onSave({ id: newId(), from: from.id, to, why: why.trim() })}>Guardar relación</button>
      </div>
    </div>
  );
}
