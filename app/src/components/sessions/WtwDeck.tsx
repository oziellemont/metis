"use client";
/**
 * WTW · Operational Review (modo presentación).
 * Lo que se proyecta son los compromisos de cada quien, no los indicadores (eso es la WTM).
 * Guion: portada con la cumbre → pulso del equipo → una lámina por colaborador
 * (activos · cerrados en la semana · solicitudes de apoyo) → solicitudes de apoyo → cierre.
 * Lo que se captura aquí queda como BORRADOR; al terminar, la sesión pasa a «Por aprobar».
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, ArrowUpRight, CheckCircle2, HandHelping, Plus, X } from "lucide-react";
import { useMetis } from "@/lib/store";
import { Layer } from "@/components/ui/motion";
import { Avatar } from "@/components/ui/primitives";
import { Logo } from "@/components/ui/Logo";
import type { Commitment, Session, User } from "@/lib/domain/types";
import { commitmentState, sessionDateLabel, sessionTitle } from "@/lib/sessions/logic";
import { wtwPerson, wtwSince, wtwSupports, type WtwPerson } from "@/lib/sessions/wtw";
import { CommitmentRow, QuickCapture } from "./parts";
import { useDeck } from "./useDeck";

type Tone = "cover" | "white" | "purple";
type Slide = { key: string; label: string; tone: Tone; render: () => React.ReactNode };

export function WtwDeck({ session, onExit }: { session: Session; onExit: (finished: boolean) => void }) {
  const s = useMetis();
  const deck = useDeck(session);
  const [i, setI] = useState(0);
  const [notes, setNotes] = useState(session.notes ?? "");

  useEffect(() => {
    if (session.status === "scheduled") s.upsertSession({ ...session, status: "live" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveDraft = useCallback(() => {
    const cur = s.sessions.find((x) => x.id === session.id) ?? session;
    if ((cur.notes ?? "") !== notes) s.upsertSession({ ...cur, notes });
  }, [s, session, notes]);

  const finish = useCallback(() => {
    const cur = s.sessions.find((x) => x.id === session.id) ?? session;
    s.upsertSession({ ...cur, status: "review", notes });
    onExit(true);
  }, [s, session, notes, onExit]);

  const data = useMemo(() => {
    if (!deck) return null;
    const since = wtwSince(s.sessions, session);
    const people = deck.people.map((u) => ({ user: u, ...wtwPerson(s.commitments, u.id, since) }));
    const supports = wtwSupports(s.commitments, deck.people.map((p) => p.id));
    const today = new Date();
    const late = people.reduce((n, p) => n + p.active.filter((c) => commitmentState(c, today) === "late").length, 0);
    const closed = people.flatMap((p) => p.closed).filter((c) => c.kind === "commitment");
    return { since, people, supports, late, active: people.reduce((n, p) => n + p.active.length, 0), done: closed.filter((c) => c.status === "done").length, missed: closed.filter((c) => c.status === "missed").length };
  }, [deck, s.sessions, s.commitments, session]);

  const title = sessionTitle(session, s.userOf(session.participantId).name);
  const week = title.replace(/^WTW · /, "");

  const slides = useMemo<Slide[]>(() => {
    if (!deck || !data) return [];
    const list: Slide[] = [];

    list.push({
      key: "cover", label: "Portada", tone: "cover", render: () => (
        <div className="flex h-full flex-col justify-end pb-[6vh]">
          <div className="text-[11px] font-medium uppercase tracking-[0.32em] text-white/70">WTW · {week}</div>
          <h1 className="mt-4 text-[clamp(2.6rem,6vw,5rem)] font-light leading-[1.02] tracking-tight">Operational<br /><span className="font-semibold">Review</span></h1>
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
          <h2 className="mt-3 text-[clamp(1.8rem,3.2vw,2.6rem)] font-light leading-tight tracking-tight text-ink">¿Cómo llegamos a <span className="font-semibold">esta semana</span>?</h2>
          <div className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-slate-200/70 ring-1 ring-slate-200/70 lg:grid-cols-4">
            <Stat value={data.active} label="Compromisos activos" />
            <Stat value={data.done} label="Cumplidos en la semana" sub={data.missed ? `${data.missed} no cumplido${data.missed === 1 ? "" : "s"}` : undefined} />
            <Stat value={data.late} label="Vencidos" accent={data.late > 0} />
            <Stat value={data.supports.length} label="Solicitudes de apoyo abiertas" />
          </div>
          <table className="mt-8 w-full text-left">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-[0.16em] text-slate-400">
                <th className="py-2.5 font-medium">Colaborador</th>
                <th className="py-2.5 text-right font-medium">Activos</th>
                <th className="py-2.5 text-right font-medium">Vencidos</th>
                <th className="py-2.5 text-right font-medium">Cerrados</th>
                <th className="py-2.5 text-right font-medium">Apoyos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.people.map((p, k) => {
                const late = p.active.filter((c) => commitmentState(c, new Date()) === "late").length;
                return (
                  <tr key={p.user.id} className="cursor-pointer transition-colors hover:bg-indigo-soft/40" onClick={() => setI(2 + k)}>
                    <td className="py-3"><span className="flex items-center gap-3"><Avatar initials={p.user.initials} size="sm" /><span className="text-[15px] text-ink">{p.user.name}</span><span className="hidden text-sm text-slate-400 md:inline">{p.user.title}</span></span></td>
                    <td className="py-3 text-right text-[15px] tabular-nums text-ink">{p.active.length}</td>
                    <td className={clsx("py-3 text-right text-[15px] tabular-nums", late ? "font-semibold text-coral" : "text-slate-300")}>{late}</td>
                    <td className="py-3 text-right text-[15px] tabular-nums text-ink">{p.closed.length}</td>
                    <td className="py-3 text-right text-[15px] tabular-nums text-indigo">{p.asked.length + p.owes.length}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      ),
    });

    data.people.forEach((p, k) => {
      list.push({ key: `p-${p.user.id}`, label: p.user.name.split(" ")[0], tone: "white", render: () => <PersonSlide p={p} n={k + 1} total={data.people.length} session={session} people={deck.people} fresh={deck.fresh.filter((c) => c.ownerId === p.user.id || c.requestedBy === p.user.id)} /> });
    });

    list.push({
      key: "support", label: "Apoyos", tone: "purple", render: () => {
        const fresh = deck.fresh.filter((c) => c.kind === "support");
        return (
          <>
            <Kicker n={String(data.people.length + 3).padStart(2, "0")} text="Solicitudes de apoyo" light />
            <h2 className="mt-3 text-[clamp(1.8rem,3.2vw,2.6rem)] font-light leading-tight tracking-tight">¿Qué apoyo necesitamos <span className="font-semibold">y de quién</span>?</h2>
            <div className="mt-8 grid gap-8 lg:grid-cols-5 [&>*]:min-w-0">
              <div className="lg:col-span-3">
                {data.supports.length === 0 ? <p className="rounded-2xl bg-white/[0.07] p-6 text-white/70 ring-1 ring-white/15">No hay solicitudes de apoyo abiertas.</p> : (
                  <ul className="divide-y divide-white/15 border-y border-white/15">
                    {data.supports.map((c) => <SupportLine key={c.id} c={c} />)}
                  </ul>
                )}
              </div>
              <div className="lg:col-span-2">
                <div className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em] text-white/60">Nuevas en esta sesión</div>
                {fresh.length > 0 && <div className="mb-3 divide-y divide-white/10">{fresh.map((c) => <CommitmentRow key={c.id} c={c} dark compact onDelete={() => s.removeCommitment(c.id)} />)}</div>}
                <QuickCapture dark people={deck.people} sessionId={session.id} approved={false} />
              </div>
            </div>
          </>
        );
      },
    });

    list.push({
      key: "close", label: "Cierre", tone: "white", render: () => (
        <>
          <Kicker n={String(data.people.length + 4).padStart(2, "0")} text="Cierre" />
          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-[clamp(1.8rem,3.2vw,2.6rem)] font-light leading-tight tracking-tight text-ink">Lo que <span className="font-semibold">nos llevamos</span></h2>
            <div className="text-right"><div className="text-5xl font-light tabular-nums text-indigo">{deck.fresh.length}</div><div className="text-xs text-slate-400">compromisos y apoyos nuevos</div></div>
          </div>
          <div className="mt-8 grid gap-8 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              {deck.fresh.length === 0
                ? <p className="rounded-2xl bg-canvas p-6 text-slate-500 ring-1 ring-slate-100">Aún no se capturan compromisos nuevos. Regresa a la lámina de cada persona para agregarlos.</p>
                : <div className="divide-y divide-slate-100 border-y border-slate-100">{deck.fresh.map((c) => <CommitmentRow key={c.id} c={c} compact onDelete={() => s.removeCommitment(c.id)} />)}</div>}
            </div>
            <div>
              <label htmlFor="wtw-notes" className="mb-2 block text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">Notas y acuerdos</label>
              <textarea id="wtw-notes" value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={saveDraft} rows={6}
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
  }, [deck, data, session, notes, s.commitments]);

  const exit = useCallback(() => { saveDraft(); onExit(false); }, [saveDraft, onExit]);
  const go = useCallback((d: number) => setI((x) => Math.max(0, Math.min(slides.length - 1, x + d))), [slides.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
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
    <div className={clsx("fixed inset-0 z-[70] flex flex-col transition-colors duration-500", cur.tone === "white" ? "bg-white text-ink" : cur.tone === "purple" ? "bg-[#2A1F86] text-white" : "bg-[#0E1030] text-white")} role="dialog" aria-label="Modo presentación · Operational Review">
      {cur.tone === "cover" && (
        <>
          <Image src="/sitio/cumbre-nevada.webp" alt="" fill priority sizes="100vw" className="sitio-zoom object-cover" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0E1030] via-[#0E1030]/55 to-[#0E1030]/10" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#1E1670]/70 via-transparent to-transparent" />
        </>
      )}
      {cur.tone === "purple" && <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(109,93,246,.55),transparent_60%)]" />}

      <div className="relative flex items-center gap-4 px-6 py-4 text-sm sm:px-10">
        <Logo variant={dark ? "mono" : "default"} height={22} />
        <span className={clsx("h-4 w-px", dark ? "bg-white/25" : "bg-slate-200")} />
        <span className={clsx("truncate text-[13px]", dark ? "text-white/70" : "text-slate-500")}>Operational Review · {week}</span>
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
            <button key={sl.key} onClick={() => setI(j)} aria-current={j === k ? "step" : undefined}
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

/** Lámina de un colaborador: banda morada con su identidad y tres columnas de compromisos. */
function PersonSlide({ p, n, total, session, people, fresh }: {
  p: WtwPerson & { user: User }; n: number; total: number; session: Session; people: User[]; fresh: Commitment[];
}) {
  const s = useMetis();
  const [adding, setAdding] = useState(false);
  const today = new Date();
  const late = p.active.filter((c) => commitmentState(c, today) === "late").length;
  const done = p.closed.filter((c) => c.status === "done").length;
  return (
    <div className="grid gap-8 lg:grid-cols-[17rem_1fr] [&>*]:min-w-0">
      <aside className="relative overflow-hidden rounded-3xl bg-[#2A1F86] p-6 text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(109,93,246,.6),transparent_65%)]" />
        <div className="relative">
          <div className="text-[11px] font-medium uppercase tracking-[0.22em] text-white/60">Colaborador {n} de {total}</div>
          <Avatar initials={p.user.initials} size="lg" className="mt-6 !h-16 !w-16 !bg-white !text-xl !text-indigo" />
          <h2 className="mt-4 text-2xl font-semibold leading-tight">{p.user.name}</h2>
          <div className="mt-1 text-sm text-white/65">{p.user.title}</div>
          <dl className="mt-8 space-y-3 border-t border-white/15 pt-5 text-sm">
            <Row label="Activos" value={p.active.length} />
            <Row label="Vencidos" value={late} strong={late > 0} />
            <Row label="Cumplidos en la semana" value={done} />
            <Row label="Apoyos en juego" value={p.asked.length + p.owes.length} />
          </dl>
        </div>
      </aside>

      <div>
        <div className="grid gap-x-8 gap-y-6 xl:grid-cols-3 [&>*]:min-w-0">
          <Column title="Compromisos activos" count={p.active.length} empty="Sin compromisos abiertos.">
            {p.active.map((c) => <CommitmentRow key={c.id} c={c} showOwner={false} compact />)}
          </Column>
          <Column title="Cerrados en la semana" count={p.closed.length} empty="Nada se cerró esta semana.">
            {p.closed.map((c) => <CommitmentRow key={c.id} c={c} showOwner={false} compact />)}
          </Column>
          <Column title="Solicitudes de apoyo" count={p.asked.length + p.owes.length} empty="Sin solicitudes de apoyo.">
            {p.asked.length > 0 && <SubHead>Pidió</SubHead>}
            {p.asked.map((c) => <SupportMini key={c.id} c={c} who={s.userOf(c.ownerId).name} dir="a" />)}
            {p.owes.length > 0 && <SubHead>Le pidieron</SubHead>}
            {p.owes.map((c) => <SupportMini key={c.id} c={c} who={c.requestedBy ? s.userOf(c.requestedBy).name : "—"} dir="de" />)}
          </Column>
        </div>

        <div className="mt-8 border-t border-slate-100 pt-5">
          <div className="flex items-center gap-3">
            <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-indigo">Nuevos en esta sesión{fresh.length ? ` · ${fresh.length}` : ""}</div>
            {!adding && <button onClick={() => setAdding(true)} className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-1.5 text-sm text-ink transition-colors hover:border-indigo hover:text-indigo"><Plus size={14} /> Agregar compromiso o apoyo</button>}
          </div>
          {fresh.length > 0 && <div className="mt-2 divide-y divide-slate-100">{fresh.map((c) => <CommitmentRow key={c.id} c={c} showOwner={c.ownerId !== p.user.id} compact onDelete={() => s.removeCommitment(c.id)} />)}</div>}
          {adding && <div className="mt-3"><QuickCapture people={people} defaultOwnerId={p.user.id} sessionId={session.id} approved={false} autoFocus /></div>}
        </div>
      </div>
    </div>
  );
}

function Kicker({ n, text, light = false }: { n: string; text: string; light?: boolean }) {
  return (
    <div className={clsx("flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.24em]", light ? "text-white/65" : "text-indigo")}>
      <span className="tabular-nums">{n}</span><span className={clsx("h-px w-8", light ? "bg-white/40" : "bg-indigo/40")} /><span>{text}</span>
    </div>
  );
}
function Stat({ value, label, sub, accent = false }: { value: number; label: string; sub?: string; accent?: boolean }) {
  return (
    <div className="bg-white p-6">
      <div className={clsx("text-5xl font-light tabular-nums tracking-tight", accent ? "text-coral" : "text-ink")}>{value}</div>
      <div className="mt-2 text-sm text-slate-500">{label}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-400">{sub}</div>}
    </div>
  );
}
function Row({ label, value, strong = false }: { label: string; value: number; strong?: boolean }) {
  return <div className="flex items-baseline justify-between gap-3"><dt className="text-white/65">{label}</dt><dd className={clsx("text-lg tabular-nums", strong ? "font-semibold text-[#FFB3B7]" : "text-white")}>{value}</dd></div>;
}
function Column({ title, count, empty, children }: { title: string; count: number; empty: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="flex items-baseline justify-between border-b-2 border-indigo pb-2">
        <h3 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-ink">{title}</h3>
        <span className="text-sm tabular-nums text-indigo">{count}</span>
      </div>
      {count === 0 ? <p className="py-4 text-sm text-slate-400">{empty}</p> : <div className="divide-y divide-slate-100">{children}</div>}
    </section>
  );
}
function SubHead({ children }: { children: React.ReactNode }) {
  return <div className="pt-3 pb-1 text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400">{children}</div>;
}
function SupportMini({ c, who, dir }: { c: Commitment; who: string; dir: "a" | "de" }) {
  const late = commitmentState(c, new Date()) === "late";
  return (
    <div className="flex items-start gap-2.5 py-2">
      <HandHelping size={15} className="mt-0.5 shrink-0 text-indigo" />
      <div className="min-w-0">
        <div className="text-sm leading-snug text-ink">{c.title}</div>
        <div className="mt-0.5 text-xs text-slate-400">{dir} {who.split(" ")[0]}{c.dueDate ? <> · <span className={clsx(late && "font-medium text-coral")}>{dueText(c.dueDate)}</span></> : null}</div>
      </div>
    </div>
  );
}
function SupportLine({ c }: { c: Commitment }) {
  const s = useMetis();
  const from = c.requestedBy ? s.userOf(c.requestedBy) : null;
  const to = s.userOf(c.ownerId);
  const late = commitmentState(c, new Date()) === "late";
  return (
    <li className="flex items-center gap-4 py-3.5">
      <div className="flex shrink-0 items-center gap-1.5">
        {from && <Avatar initials={from.initials} size="sm" className="!bg-white/15 !text-white" />}
        <ArrowUpRight size={14} className="text-white/50" />
        <Avatar initials={to.initials} size="sm" className="!bg-white !text-indigo" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[15px] leading-snug">{c.title}</div>
        <div className="mt-0.5 text-xs text-white/60">{from ? `${from.name.split(" ")[0]} pide a ` : "Para "}{to.name}</div>
      </div>
      <div className={clsx("shrink-0 text-right text-xs tabular-nums", late ? "font-semibold text-[#FFB3B7]" : "text-white/60")}>{c.dueDate ? dueText(c.dueDate) : "Sin fecha"}</div>
    </li>
  );
}
const MON = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
function dueText(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const due = new Date(y, m - 1, d);
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const diff = Math.round((due.getTime() - t.getTime()) / 86_400_000);
  if (diff < 0) return `Vencido · ${d} ${MON[m - 1]}`;
  if (diff === 0) return "Hoy";
  return `${d} ${MON[m - 1]}`;
}
