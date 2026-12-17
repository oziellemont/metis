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
import { Avatar, Eyebrow } from "@/components/ui/primitives";
import { AvatarGroup, Dropdown, ExpandFrame, Reveal, SelectMenu, type Person } from "@/components/ui/motion";
import { RESP } from "@/lib/labels";
import { MONTHS, TRAFFIC, TYPE } from "@/lib/labels";
import { traffic as trafficOf } from "@/lib/domain/scoring";
import type { Element, ElementScope, Traffic, User } from "@/lib/domain/types";
import {
  cascadeOf, driversOf, downstream, effectsOf, linksInFocus, pathToTop, sanitizeLinks, upstream, verb, wouldCycle, type CausalLink,
} from "@/lib/strategy/causal";
import { commitmentState, dueLabel } from "@/lib/sessions/logic";

type Box = { x: number; y: number; w: number; h: number };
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

  /* posiciones de los nodos para dibujar las relaciones */
  const canvasRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef(new Map<string, HTMLElement>());
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const [size, setSize] = useState({ w: 0, h: 0 });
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
        <div ref={canvasRef} className="mapa-lienzo relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-8" onMouseLeave={() => setHover(null)}>
          {/* Relaciones causa-efecto */}
          {showLinks && size.w > 0 && (
            <svg className="pointer-events-none absolute inset-0 z-[1] hidden md:block" width={size.w} height={size.h} aria-hidden>
              <defs>
                <marker id="mapa-punta" viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 z" fill="#4F3FE0" /></marker>
                <marker id="mapa-punta-tenue" viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 z" fill="#C7CBE3" /></marker>
              </defs>
              {visibleLinks.map((l, i) => {
                const on = !!focus?.links.has(l.id);
                const dim = !!focus && !on;
                const p = curve(boxes[l.from], boxes[l.to]);
                return (
                  <g key={l.id} style={{ opacity: dim ? 0.1 : 1, transition: "opacity .35s" }}>
                    <path d={p} pathLength={1} fill="none" stroke={on ? "#4F3FE0" : "#C7CBE3"} strokeWidth={on ? 1.75 : 1.25} markerEnd={on ? "url(#mapa-punta)" : "url(#mapa-punta-tenue)"} className="mapa-trazo" style={d(1000 + i * 70)} />
                    {on && <path d={p} pathLength={1} fill="none" stroke="#8E84F0" strokeWidth={2.25} strokeLinecap="round" className="mapa-flujo" />}
                  </g>
                );
              })}
            </svg>
          )}

          {/* MEGA */}
          <div className="relative z-[2] mx-auto max-w-2xl">
            <div className="tree-drop relative overflow-hidden rounded-2xl bg-[#0E1030] px-6 py-5 text-center text-white" style={d(0)}>
              <div aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_120%_at_50%_0%,rgba(109,93,246,.45),transparent_60%)]" />
              <div className="relative">
                <div className="text-[10.5px] font-medium uppercase tracking-[0.24em] text-mint-light">MEGA{mega.horizon ? ` · ${mega.horizon}` : ""}</div>
                <div className="mt-2 text-[17px] font-light leading-snug sm:text-[1.3rem]">{mega.name}</div>
              </div>
            </div>
            <div className="tree-grow-y mx-auto h-6 w-px bg-slate-300" style={d(300)} aria-hidden />
          </div>

          {/* Líneas de acción y sus elementos */}
          <div className={clsx("relative z-[2] grid gap-x-6 gap-y-8", GRID[cols])}>
            {laes.map((l, li) => {
              const els = s.elements.filter((e) => e.laeId === l.id && nodes.has(e.id));
              const ts = els.flatMap((e) => nodes.get(e.id)!.rows.map((r) => r.t)).filter((t) => t !== "pending");
              const good = ts.filter((t) => t !== "minimum").length;
              const laeDim = !!focus && !els.some((e) => focus.ids.has(e.id));
              return (
                <section key={l.id} className="min-w-0 transition-opacity duration-300" style={{ opacity: laeDim ? 0.35 : 1 }}>
                  <div className="tree-pop mb-3 border-t-2 pt-3" style={{ borderColor: l.color ?? "#4F3FE0", ...d(450 + li * 110) }}>
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="text-[10.5px] font-medium uppercase tracking-[0.2em] text-slate-400">Línea {li + 1}</div>
                      {ts.length > 0 && <div className="text-[11px] tabular-nums text-slate-400" title="Mediciones en meta de las que tienen dato">{good}/{ts.length} en meta</div>}
                    </div>
                    <div className="mt-1 text-[15px] font-medium text-ink">{l.name}</div>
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
  const open = s.commitments.filter((c) => c.approved && c.elementScopeId && esIds.has(c.elementScopeId) && c.status === "open").slice(0, 5);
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
              <span className="h-2 w-2 rounded-full" style={{ background: lae.color ?? "#4F3FE0" }} /> {lae.name} · {TYPE[el.type]}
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
              <Step i={path.length + 2} title={mega?.name ?? "MEGA"} sub={`MEGA${mega?.horizon ? ` · ${mega.horizon}` : ""}`} dot="#0E1030" strong />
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
