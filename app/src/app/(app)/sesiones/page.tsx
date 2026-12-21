"use client";
/**
 * Ejecución · sesiones. Arriba la próxima sesión y, a su lado, «Lo que sigue»: lo pendiente y las
 * siguientes sesiones (se abre en grande con la agenda, el historial y los tipos de sesión). Abajo,
 * el calendario del mes y cómo prepararse para la sesión elegida. Los compromisos tienen su pestaña.
 */
import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, CalendarClock, CalendarDays, CalendarPlus, ChevronDown, ClipboardCheck, Flag, ListChecks, Rows3, Sparkles, X } from "lucide-react";
import { AvatarGroup, ExpandFrame, ToggleBar } from "@/components/ui/motion";
import { newId, useMetis } from "@/lib/store";
import { NewSessionDialog } from "@/components/sessions/NewSessionDialog";
import { KindCards, NextSessionCard } from "@/components/sessions/SessionsHero";
import { AgendaCard, SessionCalendar, type AgendaLine } from "@/components/sessions/SessionsAgenda";
import { AgendaRow, HistoryRow, KindBadge } from "@/components/sessions/agendaParts";
import { PrepPanel, prepTodos } from "@/components/sessions/PrepPanel";
import { EmptyState } from "@/components/ui/feedback";
import { Pct } from "@/components/sessions/parts";
import type { Session, SessionKind, User } from "@/lib/domain/types";
import { cadenceOf, cadenceStatus, isStrategic, planCadence } from "@/lib/sessions/cadence";
import { compliance, sessionDateLabel, sessionTitle, teamOf } from "@/lib/sessions/logic";
import { isLocked, needsAttention, sessionLock } from "@/lib/sessions/unlock";
import { DEFAULT_RV, lastClosedRvOf, openRvOf, planRvs } from "@/lib/sessions/rv";

const TZ_DEFAULT = "America/Monterrey";

type Item =
  | { type: "session"; x: Session }
  | { type: "rv-todo"; other: User; participantId: string; mine: boolean; last?: Session };

export default function SesionesPage() {
  const s = useMetis();
  const me = s.userOf(s.currentUserId);
  const team = teamOf(s.users, me.id);
  const isLeader = team.length > 0;
  const boss = me.managerId ? s.userOf(me.managerId) : null;
  const hasBoss = !!(boss && boss.id);
  const [tabRaw, setTab] = useState<"mine" | "boss" | null>(null);
  const tab = tabRaw ?? (isLeader ? "mine" : "boss");
  const [dialog, setDialog] = useState(false);
  const [planMsg, setPlanMsg] = useState<string | null>(null);
  const [allHistory, setAllHistory] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [agendaView, setAgendaView] = useState<"list" | "calendar">("list");
  const [picked, setPicked] = useState<string | null>(null);
  const cardEl = useRef<HTMLButtonElement | null>(null);
  const originOf = useCallback(() => cardEl.current?.getBoundingClientRect(), []);
  const closeAgenda = useCallback(() => setExpanded(false), []);
  const cadenceOn = !!s.tenant.features?.cadence;
  const rvCfg = s.tenant.rv ?? DEFAULT_RV;
  const tz = s.tenant.reminders?.timezone ?? TZ_DEFAULT;
  // Las revisiones estratégicas son para dirección: administradores, quien no tiene jefe,
  // quien dirige a otros líderes o quien ya tiene una agendada.
  const direction = me.role === "admin" || !me.managerId || team.some((t) => teamOf(s.users, t.id).length > 0) || s.sessions.some((x) => x.leaderId === me.id && isStrategic(x.kind));
  const myKinds: SessionKind[] = cadenceOn && direction ? ["wtw", "wtm", "qsr", "asp"] : ["wtw", "wtm"];

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const leaderId = tab === "mine" ? me.id : boss?.id ?? "";
  const people = tab === "mine" ? [me, ...team] : hasBoss && boss ? [boss, ...teamOf(s.users, boss.id)] : [];
  const ids = new Set(people.map((p) => p.id));

  // sesiones del equipo (sin RV) y RV visibles: las mías con cada reporte o la mía con mi jefe
  const teamSessions = s.sessions.filter((x) => x.leaderId === leaderId && x.kind !== "rv");
  const rvRows = tab === "mine"
    ? team.map((u) => ({ other: u, leaderId: me.id, participantId: u.id, mine: true }))
    : hasBoss && boss ? [{ other: boss, leaderId: boss.id, participantId: me.id, mine: false }] : [];
  const rvSessions = s.sessions.filter((x) => x.kind === "rv" && rvRows.some((r) => r.leaderId === x.leaderId && r.participantId === x.participantId));
  const all = [...teamSessions, ...rvSessions].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));

  // Solo cuenta lo que ya se puede trabajar: una sesión que falta mucho no es pendiente.
  const attention = tab === "mine" ? all.filter((x) => needsAttention(x, s.sessions, now)) : [];
  // la protagonista: la siguiente que ya se puede trabajar; si ninguna, la más próxima (bloqueada)
  const upcoming = teamSessions.filter((x) => x.status === "scheduled" && x.scheduledAt >= startToday).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const next = upcoming.find((x) => !isLocked(x, s.sessions, now)) ?? upcoming[0];
  const agendaSessions = all.filter((x) => x.status !== "closed" && x.id !== next?.id && !attention.includes(x));
  const rvTodo: Item[] = rvRows
    .filter((r) => !openRvOf(s.sessions, { leaderId: r.leaderId, participantId: r.participantId }))
    .map((r) => ({ type: "rv-todo", other: r.other, participantId: r.participantId, mine: r.mine, last: lastClosedRvOf(s.sessions, { leaderId: r.leaderId, participantId: r.participantId }) }));
  const agenda: Item[] = [...agendaSessions.map((x) => ({ type: "session" as const, x })), ...rvTodo];
  const history = all.filter((x) => x.status === "closed").sort((a, b) => (b.closedAt ?? b.scheduledAt).localeCompare(a.closedAt ?? a.scheduledAt));

  const four = { from: new Date(now.getTime() - 28 * 86_400_000), to: now, today: now };
  const comp = compliance(s.commitments, { ...four, ownerIds: [...ids] });
  const openCommitments = s.commitments.filter((c) => c.approved && c.status === "open" && c.kind === "commitment" && ids.has(c.ownerId)).length;
  const openSupports = s.commitments.filter((c) => c.approved && c.status === "open" && c.kind === "support" && (ids.has(c.ownerId) || (c.requestedBy && ids.has(c.requestedBy)))).length;
  const rhythm = tab === "mine" && isLeader
    ? cadenceStatus(s.sessions, me.id, now, myKinds).map((r) => ({ ...r, pending: r.pending.filter((x) => !isLocked(x, s.sessions, now)) }))
    : [];
  // tarjetas de tipos: con mi equipo, mis tipos; con mi jefe, las WTW y WTM que él conduce
  const kindItems = (rhythm.length ? rhythm : hasBoss && boss && tab === "boss" ? cadenceStatus(s.sessions, boss.id, now, ["wtw", "wtm"]) : [])
    .map((r) => ({ kind: r.kind, next: r.next }));

  const participantsOf = (x: Session) => (x.kind === "rv" ? [s.userOf(x.leaderId), s.userOf(x.participantId ?? "")].filter((u) => u.id) : people);
  const titleOf = (x: Session) => (x.kind === "rv" ? sessionTitle(x, s.userOf(x.participantId ?? "").name) : sessionTitle(x));

  const generate = () => {
    const plan = planCadence(s.sessions, me.id, now, { kinds: myKinds, weeks: 12, createdBy: me.id, newId });
    plan.forEach((x) => s.upsertSession(x));
    setPlanMsg(plan.length === 0 ? "Tu calendario ya estaba completo." : `Se ${plan.length === 1 ? "agregó 1 sesión" : `agregaron ${plan.length} sesiones`}. Puedes cambiar fecha u hora en cada una.`);
  };
  /** El jefe agenda la RV a mano (si la agenda automática está apagada o quiere adelantarla). */
  const scheduleRv = (participantId: string) => {
    const [p] = planRvs({ users: [{ id: me.id, managerId: null }, { id: participantId, managerId: me.id }], sessions: s.sessions, now, cadenceWeeks: rvCfg.cadenceWeeks, tz });
    if (!p) return;
    s.upsertSession({ id: newId(), kind: "rv", leaderId: me.id, participantId, scheduledAt: p.at.toISOString(), status: "scheduled", createdBy: me.id, focus: [] });
  };

  const hint = (x: Session) => x.status === "review" ? "Revisa el borrador y apruébalo para enviar las tareas"
    : x.status === "live" ? "Quedó abierta: termínala"
    : x.kind === "rv" ? "Ya pasó la fecha: ciérrala en mêtis" : "Ya pasó la fecha: preséntala o cámbiala de día";
  const scheduleBtn = tab === "mine" && isLeader ? <button className="btn-primary" onClick={() => setDialog(true)}><CalendarPlus size={16} /> Agendar sesión</button> : null;

  // «Lo que sigue»: primero lo que ya hay que atender, después las siguientes sesiones en orden
  const lines: AgendaLine[] = [
    ...attention.map((x) => ({ x, title: titleOf(x), hint: `${hint(x)} · ${sessionDateLabel(x.scheduledAt).split(" · ")[0]}` })),
    ...agendaSessions.map((x) => { const l = sessionLock(x, s.sessions, now); return { x, title: titleOf(x), locked: l.locked ? l.reason : undefined }; }),
  ];
  const calendarSessions = all.filter((x) => x.status !== "closed" || x.scheduledAt >= startToday);
  // qué preparar: la próxima sesión que ya se puede trabajar
  const prep = next && !isLocked(next, s.sessions, now) ? next : upcoming.find((x) => !isLocked(x, s.sessions, now));

  return (
    <>
      {(scheduleBtn || (isLeader && hasBoss)) && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          {isLeader && hasBoss ? (
            <ToggleBar label="Sesiones" value={tab} onChange={setTab} options={[{ value: "mine", label: "Con mi equipo" }, { value: "boss", label: `Con ${boss!.name.split(" ")[0]} (mi jefe)` }]} />
          ) : <span />}
          {scheduleBtn}
        </div>
      )}

      {!isLeader && !hasBoss ? (
        <div className="card mb-8 p-8 text-center text-sm text-slate-500">Aún no tienes equipo ni jefe asignado. Pide a tu administrador que configure tu jefe directo en Usuarios.</div>
      ) : (
        <div className="mb-10 grid gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
          <NextSessionCard next={next} lock={next ? sessionLock(next, s.sessions, now) : undefined} people={people} lead={tab === "mine"} bossName={boss?.name.split(" ")[0]} onSchedule={() => setDialog(true)}
            metrics={[
              { label: "Compromisos", value: openCommitments },
              { label: "Apoyos", value: openSupports },
              { label: "Cumplimiento", value: <Pct value={comp.pct} /> },
            ]} />
          <AgendaCard lines={lines} total={lines.length + rvTodo.length} badge={(k) => <KindBadge kind={k} />} onOpen={() => setExpanded(true)} cardRef={(el) => { cardEl.current = el; }} />
        </div>
      )}

      {(isLeader || hasBoss) && (() => {
        const chosen = (picked && calendarSessions.find((x) => x.id === picked)) || prep || next;
        const lock = chosen ? sessionLock(chosen, s.sessions, now) : undefined;
        const rvName = chosen?.kind === "rv" && chosen.leaderId === me.id ? s.userOf(chosen.participantId ?? "").name.split(" ")[0] : undefined;
        const owners = chosen?.kind === "rv" ? new Set([chosen.participantId ?? "", chosen.leaderId].filter(Boolean)) : ids;
        return (
          <section aria-label="Calendario de sesiones" className="grid gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
            <SessionCalendar sessions={calendarSessions} titleOf={titleOf} badge={(k) => <KindBadge kind={k} />} isLocked={(x) => isLocked(x, s.sessions, now)}
              selected={chosen?.id ?? null} onPick={(x) => setPicked(x.id)}
              title={<h2 className="text-[11px] font-medium uppercase tracking-[0.16em] text-indigo">Calendario</h2>} />
            <PrepPanel x={chosen} title={chosen ? titleOf(chosen) : ""} lead={tab === "mine"} lockReason={lock?.locked ? lock.reason : undefined}
              todos={chosen ? prepTodos(chosen, s.commitments, owners, rvName) : []} />
          </section>
        );
      })()}

      {expanded && (
        <ExpandFrame origin={originOf} onClosed={closeAgenda} label="Agenda de sesiones">
          {(close) => (
            <div className="min-h-full bg-canvas">
              <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-slate-200/70 bg-white/95 px-5 py-3 backdrop-blur sm:px-8">
                <h2 className="text-lg font-semibold tracking-tight">Agenda</h2>
                <ToggleBar size="sm" label="Vista de la agenda" value={agendaView} onChange={setAgendaView} options={[
                  { value: "list", label: <span className="inline-flex items-center gap-1.5"><Rows3 size={14} />Lista</span> },
                  { value: "calendar", label: <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} />Calendario</span> },
                ]} />
                <span className="ml-auto flex items-center gap-2">
                  {tab === "mine" && isLeader && <button className="btn-ghost !py-1.5 text-sm" onClick={() => setDialog(true)}><CalendarPlus size={15} /> Agendar</button>}
                  <button type="button" onClick={close} aria-label="Cerrar agenda" className="tap grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-ink hover:bg-slate-200"><X size={18} /></button>
                </span>
              </div>

              <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-8">
                {prep && <PrepCard x={prep} title={titleOf(prep)} lead={tab === "mine"} />}

                {agendaView === "calendar" ? (
                  <SessionCalendar sessions={calendarSessions} titleOf={titleOf} badge={(k) => <KindBadge kind={k} />} isLocked={(x) => isLocked(x, s.sessions, now)} />
                ) : (
                  <section className="card overflow-hidden" aria-label="Próximas sesiones">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
                      <h3 className="text-sm font-semibold">Próximas sesiones</h3>
                      {rvRows.length > 0 && (
                        <span className={clsx("chip", rvCfg.enabled ? "bg-mint-soft text-[#0B7F59]" : "bg-slate-100 text-slate-500")} title="Revisiones Verticales 1 a 1: 30 minutos, invitación a su calendario y recordatorios 3 días antes, 1 día antes y el mismo día.">
                          {rvCfg.enabled ? <><Sparkles size={12} /> 1:1 automáticas {rvCfg.cadenceWeeks === 8 ? "cada bimestre" : `cada ${rvCfg.cadenceWeeks} semanas`}</>
                            : me.role === "admin" ? <Link href="/config/notificaciones" className="hover:text-indigo">1:1 automáticas apagadas · activar</Link> : "1:1 automáticas apagadas"}
                        </span>
                      )}
                    </div>
                    {attention.length + agenda.length + (next ? 1 : 0) === 0 ? (
                      <EmptyState className="!py-9" icon={<CalendarClock size={24} />} title="Sin sesiones próximas" text="Cuando agendes sesiones, aparecerán aquí en orden."
                        action={tab === "mine" && isLeader && <button type="button" className="btn-ghost !py-1.5 text-sm" onClick={() => setDialog(true)}><CalendarPlus size={15} /> Agendar sesión</button>} />
                    ) : (
                      <>
                        <div className="hidden grid-cols-[40px_minmax(0,1fr)_120px_64px_120px_108px_120px] items-center gap-3 border-b border-slate-100 px-5 py-2 lg:grid">
                          <span /><span className="th !p-0">Sesión</span><span className="th !p-0">Fecha</span><span className="th !p-0">Hora</span><span className="th !p-0">Participantes</span><span className="th !p-0">Estado</span><span />
                        </div>
                        <ul className="divide-y divide-slate-100">
                          {[...attention, ...(next && !attention.includes(next) ? [next] : [])].map((x) => (
                            <AgendaRow key={x.id} x={x} lock={sessionLock(x, s.sessions, now)} title={titleOf(x)} people={participantsOf(x)} today={startToday} lead={tab === "mine"} />
                          ))}
                          {agenda.map((it) => it.type === "session" ? (
                            <AgendaRow key={it.x.id} x={it.x} lock={sessionLock(it.x, s.sessions, now)} title={titleOf(it.x)} people={participantsOf(it.x)} today={startToday} lead={tab === "mine"} />
                          ) : (
                            <li key={"todo-" + it.participantId} className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 px-5 py-2.5 lg:grid-cols-[40px_minmax(0,1fr)_120px_64px_120px_108px_120px]">
                              <KindBadge kind="rv" />
                              <div className="min-w-0">
                                <div className="truncate text-sm font-medium">Revisión Vertical · {it.other.name.split(" ")[0]}{!it.mine && <span className="ml-1 font-normal text-slate-400">(tu jefe)</span>}</div>
                                <div className="truncate text-xs text-slate-400">{it.last ? `Última: ${sessionDateLabel(it.last.closedAt ?? it.last.scheduledAt).split(" · ")[0]}` : "Aún no han tenido su primera RV"}</div>
                              </div>
                              <span className="hidden text-sm text-slate-400 lg:block">Por agendar</span><span className="hidden lg:block" />
                              <span className="hidden lg:block"><AvatarGroup people={[it.mine ? me : it.other, it.mine ? it.other : me].map((p) => ({ id: p.id, name: p.name, initials: p.initials }))} /></span>
                              <span className="hidden lg:block"><span className="chip bg-amber-soft text-[#9A5B00]">Sin agendar</span></span>
                              <span className="text-right">
                                {it.mine ? <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => scheduleRv(it.participantId)}><CalendarPlus size={13} /> Agendar</button>
                                  : <span className="text-xs text-slate-400">{rvCfg.enabled ? "Se agenda sola" : "La agenda tu jefe"}</span>}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </section>
                )}

                <section className="card overflow-hidden" aria-label="Historial">
                  <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                    <h3 className="text-sm font-semibold">Historial</h3>
                    <span className="text-xs text-slate-400">{history.length} cerrada{history.length === 1 ? "" : "s"}</span>
                  </div>
                  {history.length === 0 ? (
                    <EmptyState className="!py-9" icon={<ClipboardCheck size={24} />} title="Aún no hay sesiones cerradas" text="Aquí quedan las sesiones cerradas con su resumen, decisiones y compromisos." />
                  ) : (
                    <>
                      <ul className="divide-y divide-slate-100">{(allHistory ? history : history.slice(0, 5)).map((x) => <HistoryRow key={x.id} x={x} title={titleOf(x)} />)}</ul>
                      {history.length > 5 && (
                        <button type="button" onClick={() => setAllHistory((v) => !v)} className="flex w-full items-center justify-center gap-1 border-t border-slate-100 py-2.5 text-xs text-slate-500 transition-colors hover:bg-slate-50 hover:text-ink">
                          {allHistory ? "Ver menos" : `Ver las ${history.length}`} <ChevronDown size={13} className={clsx("transition-transform duration-300", allHistory && "rotate-180")} />
                        </button>
                      )}
                    </>
                  )}
                </section>

                {kindItems.length > 0 && <KindCards items={kindItems} badge={(k) => <KindBadge kind={k} />} onGenerate={tab === "mine" && isLeader ? generate : undefined} msg={planMsg} />}
              </div>
            </div>
          )}
        </ExpandFrame>
      )}

      <NewSessionDialog open={dialog} onClose={() => setDialog(false)} leaderId={me.id} />
    </>
  );
}

/** Qué preparar para la siguiente sesión: cuándo es, de qué se platica y qué debe salir. */
function PrepCard({ x, title, lead }: { x: Session; title: string; lead: boolean }) {
  const c = cadenceOf(x.kind);
  const [date, time] = sessionDateLabel(x.scheduledAt).split(" · ");
  return (
    <section aria-label="Qué preparar" className="card overflow-hidden">
      <div className="grid gap-5 p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:p-6">
        <div className="flex gap-4">
          <KindBadge kind={x.kind} large />
          <div className="min-w-0">
            <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-indigo">Prepárate para</div>
            <h3 className="mt-1 text-xl font-semibold tracking-tight">{title}</h3>
            <p className="mt-0.5 text-sm text-slate-500">{date} · {time} · {c.duration}</p>
            <Link href={`/sesiones/${x.id}`} className="btn-primary mt-4 !py-1.5 text-sm">{lead ? "Preparar" : "Ver"} <ArrowRight size={14} /></Link>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-slate-400"><ListChecks size={13} /> Qué se platica</div>
            <ol className="space-y-1.5">
              {c.agenda.map((a, i) => <li key={a} className="flex gap-2 text-sm text-ink"><span className="w-4 shrink-0 font-semibold tabular-nums text-indigo">{i + 1}</span>{a}</li>)}
            </ol>
          </div>
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-slate-400"><Flag size={13} /> Qué debe salir</div>
            <p className="text-sm text-slate-600">{c.expected}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
