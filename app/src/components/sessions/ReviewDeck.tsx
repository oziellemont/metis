"use client";
/**
 * WTM · Business Performance Review, Strategic Review y Strategy Review (modo presentación).
 * Mismo lenguaje visual que la WTW. Guion:
 *   portada con la montaña → pulso (¿cómo llegamos?) → tablero de indicadores y proyectos →
 *   una lámina por elemento con Key Takeaways y Key Actions (las escribe su Owner) →
 *   decisiones → focos / prioridades → cierre.
 * Lo que se captura aquí queda como BORRADOR; al terminar, la sesión pasa a «Por aprobar».
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, CheckCircle2, FolderKanban, Gauge, Plus, Quote, X } from "lucide-react";
import { useMetis } from "@/lib/store";
import { Layer } from "@/components/ui/motion";
import { Avatar } from "@/components/ui/primitives";
import { Logo } from "@/components/ui/Logo";
import { MONTHS, MONTHS_SHORT, TRAFFIC } from "@/lib/labels";
import type { Commitment, Session, Traffic, User } from "@/lib/domain/types";
import { sessionDateLabel, sessionTitle } from "@/lib/sessions/logic";
import { cadenceOf } from "@/lib/sessions/cadence";
import { CommitmentRow, QuickCapture } from "./parts";
import { DecisionList } from "./Decisions";
import { useDeck } from "./useDeck";
import { inCompliance, useReviewElements, type ReviewElement } from "./useReviewElements";
import { ReviewEditor } from "./ReviewEditor";
import { Kicker, Stat } from "./WtwDeck";

type Tone = "cover" | "white" | "purple";
type Slide = { key: string; label: string; tone: Tone; render: () => React.ReactNode };

/** Cada sesión con su montaña (la WTW usa la cumbre nevada). */
const COVER: Record<string, { src: string; pos: string; title: [string, string] }> = {
  wtm: { src: "/sitio/cordillera-alba.webp", pos: "object-center", title: ["Business Performance", "Review"] },
  qsr: { src: "/sitio/cumbres-rosa.webp", pos: "object-center", title: ["Strategic", "Review"] },
  asp: { src: "/sitio/cumbre-noche.webp", pos: "object-bottom", title: ["Strategy", "Review"] },
};

export function ReviewDeck({ session, onExit }: { session: Session; onExit: (finished: boolean) => void }) {
  const s = useMetis();
  const deck = useDeck(session);
  const elements = useReviewElements(session, deck);
  const [i, setI] = useState(0);
  const [notes, setNotes] = useState(session.notes ?? "");
  const [focus, setFocus] = useState<string[]>(() => [...(session.focus ?? []), "", "", ""].slice(0, 3));
  const me = s.userOf(s.currentUserId);
  const isLeader = session.leaderId === me.id || me.role === "admin";

  useEffect(() => {
    if (session.status === "scheduled") s.upsertSession({ ...session, status: "live" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveDraft = useCallback(() => {
    const cur = s.sessions.find((x) => x.id === session.id) ?? session;
    const f = focus.map((x) => x.trim()).filter(Boolean);
    if ((cur.notes ?? "") !== notes || JSON.stringify(cur.focus ?? []) !== JSON.stringify(f)) s.upsertSession({ ...cur, notes, focus: f });
  }, [s, session, notes, focus]);

  const finish = useCallback(() => {
    const cur = s.sessions.find((x) => x.id === session.id) ?? session;
    s.upsertSession({ ...cur, status: "review", notes, focus: focus.map((x) => x.trim()).filter(Boolean) });
    onExit(true);
  }, [s, session, notes, focus, onExit]);

  const cover = COVER[session.kind] ?? COVER.wtm;
  const cad = cadenceOf(session.kind);
  const title = sessionTitle(session, s.userOf(session.participantId).name);
  const period = session.kind === "qsr" ? "trimestre" : session.kind === "asp" ? "año" : "mes";
  const periodLabel = session.kind === "wtm" ? `Cierre de ${MONTHS[(deck?.month ?? 1) - 1].toLowerCase()}` : title.split(" · ")[1] ?? "";
  const kicker = session.kind === "wtm" ? `WTM · ${periodLabel}` : `${cad.name} · ${periodLabel}`;
  const deckName = `${cover.title[0]} ${cover.title[1]}`;

  const stats = useMemo(() => {
    const ok = elements.filter((e) => inCompliance(e.traffic)).length;
    const off = elements.filter((e) => e.traffic === "minimum").length;
    const none = elements.filter((e) => e.traffic === "pending").length;
    const scored = elements.filter((e) => e.attainment !== null);
    const avg = scored.length ? Math.round(scored.reduce((n, e) => n + Math.min(100, e.attainment ?? 0), 0) / scored.length) : null;
    const owners: User[] = [];
    for (const e of elements) if (!owners.some((o) => o.id === e.owner.id)) owners.push(e.owner);
    const captured = elements.filter((e) => (e.review?.takeaways.length ?? 0) + (e.review?.actions.length ?? 0) > 0).length;
    return { ok, off, none, avg, owners, captured };
  }, [elements]);

  const slides = useMemo<Slide[]>(() => {
    if (!deck) return [];
    const live = s.sessions.find((x) => x.id === session.id) ?? session;
    const list: Slide[] = [];
    const firstEl = 3; // portada, pulso, tablero
    const n = (k: number) => String(k).padStart(2, "0");

    list.push({
      key: "cover", label: "Portada", tone: "cover", render: () => (
        <div className="flex h-full flex-col justify-end pb-[6vh]">
          <div className="text-[11px] font-medium uppercase tracking-[0.32em] text-white/70">{kicker}</div>
          <h1 className="mt-4 text-[clamp(2.6rem,6vw,5rem)] font-light leading-[1.02] tracking-tight">{cover.title[0]}<br /><span className="font-semibold">{cover.title[1]}</span></h1>
          <div className="mt-5 h-px w-24 bg-white/50" />
          <div className="mt-5 text-lg text-white/85">{deck.leader.teamName ?? deck.leader.title}</div>
          <div className="mt-1 text-sm text-white/60">{sessionDateLabel(session.scheduledAt)}{session.location ? ` · ${session.location}` : ""}</div>
          <div className="mt-10 flex flex-wrap gap-2">
            {deck.people.map((p) => (
              <span key={p.id} className="inline-flex items-center gap-2 rounded-full bg-white/10 py-1 pl-1 pr-3.5 text-[13px] text-white/90 backdrop-blur-sm ring-1 ring-white/15">
                <Avatar initials={p.initials} size="sm" className="!bg-white !text-indigo" />{p.name}
              </span>
            ))}
          </div>
        </div>
      ),
    });

    list.push({
      key: "pulse", label: "Pulso", tone: "white", render: () => (
        <>
          <Kicker n="01" text="Pulso del equipo" />
          <h2 className="mt-3 text-[clamp(1.8rem,3.2vw,2.6rem)] font-light leading-tight tracking-tight text-ink">¿Cómo llegamos <span className="font-semibold">{period === "año" ? "este año" : `este ${period}`}</span>?</h2>
          <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-slate-200/70 ring-1 ring-slate-200/70 lg:grid-cols-4">
            <Stat value={stats.ok} label="En cumplimiento" sub={`de ${elements.length} indicadores y proyectos`} />
            <Stat value={stats.off} label="Fuera de cumplimiento" sub="debajo de la meta" accent={stats.off > 0} />
            <Stat value={stats.none} label="Sin dato" sub={stats.none ? "falta cargar el resultado" : "todo cargado"} />
            <Stat value={stats.avg === null ? "—" : `${stats.avg}%`} label="Cumplimiento promedio" sub={deck.compliance.pct === null ? undefined : `${deck.compliance.pct}% de compromisos cumplidos`} />
          </div>
          <table className="mt-8 w-full text-left">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-[0.16em] text-slate-400">
                <th className="py-2.5 font-medium">Owner</th>
                <th className="py-2.5 text-right font-medium">Elementos</th>
                <th className="py-2.5 text-right font-medium">En cumplimiento</th>
                <th className="py-2.5 text-right font-medium">Fuera</th>
                <th className="py-2.5 text-right font-medium">Sin dato</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stats.owners.map((u) => {
                const mine = elements.filter((e) => e.owner.id === u.id);
                const off = mine.filter((e) => e.traffic === "minimum").length;
                const none = mine.filter((e) => e.traffic === "pending").length;
                const first = elements.findIndex((e) => e.owner.id === u.id);
                return (
                  <tr key={u.id} className="cursor-pointer transition-colors hover:bg-indigo-soft/40" onClick={() => setI(firstEl + first)}>
                    <td className="py-3"><span className="flex items-center gap-3"><Avatar initials={u.initials} size="sm" /><span className="text-[15px] text-ink">{u.name}</span><span className="hidden text-sm text-slate-400 md:inline">{u.title}</span></span></td>
                    <td className="py-3 text-right text-[15px] tabular-nums text-ink">{mine.length}</td>
                    <td className="py-3 text-right text-[15px] tabular-nums text-ink">{mine.filter((e) => inCompliance(e.traffic)).length}</td>
                    <td className={clsx("py-3 text-right text-[15px] tabular-nums", off ? "font-semibold text-coral" : "text-slate-300")}>{off}</td>
                    <td className={clsx("py-3 text-right text-[15px] tabular-nums", none ? "text-ink" : "text-slate-300")}>{none}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {elements.length === 0 && <p className="mt-6 rounded-2xl bg-canvas p-6 text-slate-500 ring-1 ring-slate-100">El equipo aún no tiene indicadores ni proyectos en sus scorecards de este año.</p>}
        </>
      ),
    });

    list.push({
      key: "board", label: "Tablero", tone: "white", render: () => (
        <>
          <Kicker n="02" text="Tablero general" />
          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-[clamp(1.8rem,3.2vw,2.6rem)] font-light leading-tight tracking-tight text-ink">Indicadores <span className="font-semibold">y proyectos</span></h2>
            <Legend />
          </div>
          <div className="mt-7 space-y-8">
            {(["kpi", "project"] as const).map((t) => {
              const rows = elements.filter((e) => e.type === t);
              if (!rows.length) return null;
              return (
                <section key={t}>
                  <div className="flex items-baseline justify-between border-b-2 border-indigo pb-2">
                    <h3 className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.12em] text-ink">{t === "kpi" ? <Gauge size={15} className="text-indigo" /> : <FolderKanban size={15} className="text-indigo" />}{t === "kpi" ? "Indicadores" : "Proyectos"}</h3>
                    <span className="text-sm tabular-nums text-indigo">{rows.length}</span>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {rows.map((e) => (
                      <li key={e.esId}>
                        <button onClick={() => setI(firstEl + elements.indexOf(e))} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 rounded-lg px-1 py-3 text-left transition-colors hover:bg-indigo-soft/40 md:grid-cols-[auto_minmax(0,1fr)_10rem_8rem_7rem_7rem]">
                          <span className={clsx("h-3 w-3 rounded-full", TRAFFIC[e.traffic].dot)} aria-label={TRAFFIC[e.traffic].label} />
                          <span className="min-w-0"><span className="block truncate text-[15px] text-ink">{e.name}</span><span className="block truncate text-xs text-slate-400">{e.scope}</span></span>
                          <span className="hidden min-w-0 items-center gap-2 md:flex"><Avatar initials={e.owner.initials} size="sm" /><span className="truncate text-sm text-slate-500">{e.owner.name.split(" ")[0]}</span></span>
                          <Trend trend={e.trend} className="hidden md:flex" />
                          <span className="text-right text-[15px] font-medium tabular-nums text-ink">{e.value}</span>
                          <span className="hidden text-right text-xs tabular-nums text-slate-400 md:block">meta {e.target}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </>
      ),
    });

    elements.forEach((e, k) => {
      list.push({
        key: `el-${e.esId}`, label: shortName(e.name), tone: "white",
        render: () => <ElementSlide e={e} n={n(k + 3)} session={session} people={deck.people} period={period} month={deck.month}
          canEdit={e.owner.id === me.id || isLeader} fresh={deck.fresh.filter((c) => c.elementScopeId === e.esId)} />,
      });
    });

    let next = elements.length + 3;
    if (s.tenant.features?.cadence) {
      const dn = next;
      list.push({
        key: "decisions", label: "Decisiones", tone: "purple", render: () => (
          <>
            <Kicker n={n(dn)} text={session.kind === "wtm" ? "Acciones correctivas" : "Decidir"} light />
            <h2 className="mt-3 text-[clamp(1.8rem,3.2vw,2.6rem)] font-light leading-tight tracking-tight">{session.kind === "asp" ? <>¿Qué decisiones <span className="font-semibold">estratégicas tomamos</span>?</> : session.kind === "qsr" ? <>¿Qué aceleramos, <span className="font-semibold">pausamos o detenemos</span>?</> : <>¿Qué decidimos <span className="font-semibold">para corregir el rumbo</span>?</>}</h2>
            <div className="mt-8 grid gap-8 lg:grid-cols-5 [&>*]:min-w-0">
              <div className="lg:col-span-3"><DecisionList session={live} people={deck.people} canEdit dark /></div>
              <div className="lg:col-span-2">
                <div className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em] text-white/60">Para conversar</div>
                <ul className="space-y-2.5 text-[15px] text-white/80">{cad.questions.map((q) => <li key={q} className="flex gap-2.5"><span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-white/60" />{q}</li>)}</ul>
                <p className="mt-6 text-xs text-white/50">Una decisión es una elección explícita. Lo que alguien tiene que hacer después, captúralo como compromiso con responsable y fecha.</p>
              </div>
            </div>
          </>
        ),
      });
      next++;
    }

    const focusN = next;
    list.push({
      key: "focus", label: session.kind === "wtm" ? "Focos" : "Prioridades", tone: "white", render: () => (
        <>
          <Kicker n={n(focusN)} text={session.kind === "wtm" ? `Enfoque de ${MONTHS[deck.month % 12].toLowerCase()}` : session.kind === "qsr" ? "Siguiente trimestre" : "Siguiente año"} />
          <h2 className="mt-3 text-[clamp(1.8rem,3.2vw,2.6rem)] font-light leading-tight tracking-tight text-ink">{session.kind === "wtm" ? <>¿En qué 2 o 3 cosas <span className="font-semibold">nos enfocamos</span>?</> : session.kind === "qsr" ? <>Las 2 o 3 <span className="font-semibold">prioridades del trimestre</span></> : <>Las apuestas <span className="font-semibold">del próximo año</span></>}</h2>
          <div className="mt-8 max-w-3xl space-y-3">
            {focus.map((f, k) => (
              <div key={k} className="flex items-center gap-5 border-b border-slate-200 pb-3">
                <span className="w-6 text-4xl font-light tabular-nums text-indigo">{k + 1}</span>
                <input value={f} onChange={(ev) => setFocus((arr) => arr.map((x, j) => (j === k ? ev.target.value : x)))} onBlur={saveDraft}
                  aria-label={`Foco ${k + 1}`} placeholder={k === 2 ? "(opcional)" : session.kind === "wtm" ? "Ej. Recuperar OTIF de Saltillo arriba de 95%" : "Ej. Liberar el WMS en Monterrey"}
                  className="w-full bg-transparent text-xl text-ink placeholder:text-slate-300 focus:outline-none" />
              </div>
            ))}
          </div>
          <p className="mt-6 text-sm text-slate-400">Pocos, claros y medibles. Lo que no cabe aquí, no es foco.</p>
        </>
      ),
    });

    list.push({
      key: "close", label: "Cierre", tone: "white", render: () => (
        <>
          <Kicker n={n(focusN + 1)} text="Cierre" />
          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-[clamp(1.8rem,3.2vw,2.6rem)] font-light leading-tight tracking-tight text-ink">Lo que <span className="font-semibold">nos llevamos</span></h2>
            <div className="flex gap-10 text-right">
              <div><div className="text-5xl font-light tabular-nums text-indigo">{stats.captured}<span className="text-2xl text-slate-300">/{elements.length}</span></div><div className="text-xs text-slate-400">elementos con takeaways y acciones</div></div>
              <div><div className="text-5xl font-light tabular-nums text-indigo">{deck.fresh.length}</div><div className="text-xs text-slate-400">compromisos y apoyos nuevos</div></div>
            </div>
          </div>
          <div className="mt-8 grid gap-8 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              {deck.fresh.length === 0
                ? <p className="rounded-2xl bg-canvas p-6 text-slate-500 ring-1 ring-slate-100">Aún no se capturan compromisos nuevos. Puedes agregarlos en la lámina de cada indicador o proyecto.</p>
                : <div className="divide-y divide-slate-100 border-y border-slate-100">{deck.fresh.map((c) => <CommitmentRow key={c.id} c={c} compact onDelete={() => s.removeCommitment(c.id)} />)}</div>}
            </div>
            <div>
              <label htmlFor="rev-notes" className="mb-2 block text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">Notas y acuerdos</label>
              <textarea id="rev-notes" value={notes} onChange={(ev) => setNotes(ev.target.value)} onBlur={saveDraft} rows={6}
                placeholder="Acuerdos o contexto que quieras dejar registrado…" className="input !rounded-2xl !text-[15px]" />
              <button onClick={finish} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-indigo px-6 py-3.5 text-[15px] font-medium text-white transition-colors hover:bg-ink">
                <CheckCircle2 size={18} /> Terminar sesión y revisar borrador
              </button>
              <p className="mt-2 text-center text-xs text-slate-400">Nada se envía todavía: primero revisas y apruebas.</p>
            </div>
          </div>
        </>
      ),
    });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck, elements, stats, session, notes, focus, s.sessions, s.commitments, me.id, isLeader]);

  const exit = useCallback(() => { saveDraft(); onExit(false); }, [saveDraft, onExit]);
  const go = useCallback((d: number) => setI((x) => Math.max(0, Math.min(slides.length - 1, x + d))), [slides.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") go(1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") go(-1);
      if (e.key === "Escape") exit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, exit]);

  if (!deck || !slides.length) return null;
  const k = Math.min(i, slides.length - 1);
  const cur = slides[k];
  const dark = cur.tone !== "white";

  return (
    <Layer stage={false}>
    <div className={clsx("tema-fijo fixed inset-0 z-[70] flex flex-col transition-colors duration-500", cur.tone === "white" ? "bg-white text-ink" : cur.tone === "purple" ? "bg-[#2A1F86] text-white" : "bg-[#0E1030] text-white")} role="dialog" aria-label={`Modo presentación · ${deckName}`}>
      {cur.tone === "cover" && (
        <>
          <Image src={cover.src} alt="" fill priority sizes="100vw" className={clsx("sitio-zoom object-cover", cover.pos)} />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0E1030] via-[#0E1030]/55 to-[#0E1030]/10" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#1E1670]/70 via-transparent to-transparent" />
        </>
      )}
      {cur.tone === "purple" && <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(109,93,246,.55),transparent_60%)]" />}

      <div className="relative flex items-center gap-4 px-6 py-4 text-sm sm:px-10">
        <Logo variant={dark ? "mono" : "default"} height={22} />
        <span className={clsx("h-4 w-px", dark ? "bg-white/25" : "bg-slate-200")} />
        <span className={clsx("truncate text-[13px]", dark ? "text-white/70" : "text-slate-500")}>{deckName} · {periodLabel}</span>
        <span className={clsx("ml-2 hidden items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] sm:inline-flex", dark ? "bg-white/10 text-white/80" : "bg-indigo-soft text-indigo")}><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" /> En vivo</span>
        <span className={clsx("ml-auto text-[12px] tabular-nums", dark ? "text-white/50" : "text-slate-400")}>{String(k + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}</span>
        <button onClick={exit} className={clsx("inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] transition-colors", dark ? "text-white/70 hover:bg-white/10 hover:text-white" : "text-slate-500 hover:bg-slate-100 hover:text-ink")} aria-label="Salir del modo presentación"><X size={15} /> Salir</button>
      </div>

      <div key={cur.key} className="academy-in relative flex-1 overflow-y-auto overflow-x-hidden px-6 pb-8 sm:px-12 lg:px-20">
        <div className="mx-auto h-full max-w-6xl pt-4">{cur.render()}</div>
      </div>

      <div className={clsx("relative flex items-center gap-3 border-t px-6 py-3 sm:px-10", dark ? "border-white/10" : "border-slate-100")}>
        <button onClick={() => go(-1)} disabled={k === 0} className={clsx("inline-flex items-center gap-1 rounded-full px-3 py-2 text-sm transition-colors disabled:opacity-30", dark ? "text-white/75 hover:bg-white/10" : "text-slate-500 hover:bg-slate-100")}><ArrowLeft size={16} /> Anterior</button>
        <div className="flex flex-1 items-center justify-center gap-1 overflow-x-auto [scrollbar-width:none]">
          {slides.map((sl, j) => (
            <button key={sl.key} onClick={() => setI(j)} aria-current={j === k ? "step" : undefined} title={sl.label}
              className={clsx("whitespace-nowrap rounded-full px-3 py-1 text-xs transition-colors",
                j === k ? (dark ? "bg-white text-ink font-medium" : "bg-ink text-white font-medium") : dark ? "text-white/55 hover:bg-white/10" : "text-slate-400 hover:bg-slate-100 hover:text-ink")}>{sl.label}</button>
          ))}
        </div>
        {k < slides.length - 1
          ? <button onClick={() => go(1)} className={clsx("inline-flex items-center gap-1 rounded-full px-5 py-2 text-sm font-medium transition-colors", dark ? "bg-white text-ink hover:bg-indigo-soft" : "bg-indigo text-white hover:bg-ink")}>Siguiente <ArrowRight size={16} /></button>
          : <button onClick={finish} className="inline-flex items-center gap-1 rounded-full bg-indigo px-5 py-2 text-sm font-medium text-white hover:bg-ink"><CheckCircle2 size={16} /> Terminar</button>}
      </div>
    </div>
    </Layer>
  );
}

/** Lámina de un indicador o proyecto: banda morada con su resultado y, al lado, Key Takeaways y Key Actions. */
function ElementSlide({ e, n, session, people, period, month, canEdit, fresh }: {
  e: ReviewElement; n: string; session: Session; people: User[]; period: string; month: number; canEdit: boolean; fresh: Commitment[];
}) {
  const s = useMetis();
  const [adding, setAdding] = useState(false);
  const off = e.traffic === "minimum";
  return (
    <div className="grid gap-8 lg:grid-cols-[18rem_1fr] [&>*]:min-w-0">
      <aside className="relative self-start overflow-hidden rounded-3xl bg-[#2A1F86] p-6 text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(109,93,246,.6),transparent_65%)]" />
        <div className="relative">
          <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.2em] text-white/60">
            <span className="tabular-nums">{n}</span><span className="h-px w-6 bg-white/40" />{e.type === "kpi" ? "Indicador" : "Proyecto"}
          </div>
          <h2 className="mt-4 text-2xl font-semibold leading-tight">{e.name}</h2>
          <div className="mt-1 text-sm text-white/65">{e.scope}</div>
          <div className="mt-7 text-5xl font-light tabular-nums tracking-tight">{e.value}</div>
          <div className="mt-2 flex items-center gap-2 text-sm">
            <span className={clsx("h-2.5 w-2.5 rounded-full ring-2 ring-white/30", TRAFFIC[e.traffic].dot)} />
            <span className={clsx(off ? "font-semibold text-[#FFB3B7]" : "text-white/85")}>{e.traffic === "pending" ? "Sin dato" : inCompliance(e.traffic) ? "En cumplimiento" : "Fuera de cumplimiento"}</span>
          </div>
          <dl className="mt-7 space-y-3 border-t border-white/15 pt-5 text-sm">
            <div className="flex items-baseline justify-between gap-3"><dt className="text-white/65">Meta</dt><dd className="text-lg tabular-nums">{e.target}</dd></div>
            {e.attainment !== null && <div className="flex items-baseline justify-between gap-3"><dt className="text-white/65">Cumplimiento</dt><dd className={clsx("text-lg tabular-nums", off ? "font-semibold text-[#FFB3B7]" : "text-white")}>{Math.round(e.attainment)}%</dd></div>}
          </dl>
          <div className="mt-6">
            <div className="mb-2 text-[10px] font-medium uppercase tracking-[0.18em] text-white/50">Últimos meses</div>
            <Trend trend={e.trend} dark labels />
          </div>
          <div className="mt-7 flex items-center gap-3 border-t border-white/15 pt-5">
            <Avatar initials={e.owner.initials} className="!bg-white !text-indigo" />
            <div className="min-w-0"><div className="truncate text-sm font-medium">{e.owner.name}</div><div className="text-xs text-white/55">Owner</div></div>
          </div>
        </div>
      </aside>

      <div>
        {e.log && (
          <figure className="mb-7 flex gap-3 rounded-2xl bg-canvas px-5 py-4 ring-1 ring-slate-100">
            <Quote size={16} className="mt-0.5 shrink-0 text-indigo/60" />
            <div className="min-w-0"><blockquote className="text-[15px] leading-snug text-ink">{e.log}</blockquote><figcaption className="mt-1 text-xs text-slate-400">Bitácora de {MONTHS[month - 1].toLowerCase()} · {e.owner.name.split(" ")[0]}</figcaption></div>
          </figure>
        )}
        <ReviewEditor sessionId={session.id} esId={e.esId} review={e.review} canEdit={canEdit} ownerName={e.owner.name} period={period} />

        <div className="mt-8 border-t border-slate-100 pt-5">
          <div className="flex items-center gap-3">
            <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-indigo">Compromisos de esta lámina{fresh.length ? ` · ${fresh.length}` : ""}</div>
            {!adding && <button onClick={() => setAdding(true)} className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-1.5 text-sm text-ink transition-colors hover:border-indigo hover:text-indigo"><Plus size={14} /> Agregar compromiso o apoyo</button>}
          </div>
          {fresh.length > 0 && <div className="mt-2 divide-y divide-slate-100">{fresh.map((c) => <CommitmentRow key={c.id} c={c} compact onDelete={() => s.removeCommitment(c.id)} />)}</div>}
          {adding && <div className="mt-3"><QuickCapture people={people} defaultOwnerId={e.owner.id} defaultEsId={e.esId} sessionId={session.id} approved={false} autoFocus /></div>}
        </div>
      </div>
    </div>
  );
}

function Trend({ trend, dark = false, labels = false, className }: { trend: ReviewElement["trend"]; dark?: boolean; labels?: boolean; className?: string }) {
  return (
    <span className={clsx("flex items-end gap-1.5", className)}>
      {trend.map((t) => (
        <span key={t.month} className="flex flex-col items-center gap-1" title={`${MONTHS[t.month - 1]} · ${t.value} · ${TRAFFIC[t.traffic].label}`}>
          <span className={clsx("h-2.5 w-2.5 rounded-full", t.traffic === "pending" ? (dark ? "bg-white/20" : "bg-slate-200") : TRAFFIC[t.traffic].dot)} />
          {labels && <span className={clsx("text-[10px]", dark ? "text-white/45" : "text-slate-400")}>{MONTHS_SHORT[t.month - 1]}</span>}
        </span>
      ))}
    </span>
  );
}

function Legend() {
  const items: Traffic[] = ["outstanding", "satisfactory", "minimum", "pending"];
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
      {items.map((t) => <span key={t} className="inline-flex items-center gap-1.5"><span className={clsx("h-2 w-2 rounded-full", TRAFFIC[t].dot)} />{TRAFFIC[t].label}</span>)}
    </div>
  );
}

function shortName(name: string) {
  return name.length > 16 ? `${name.slice(0, 15).trimEnd()}…` : name;
}
