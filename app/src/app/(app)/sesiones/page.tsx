"use client";
/**
 * Sesiones · el ritmo de gestión. Arriba lo que requiere atención, luego la próxima sesión, el ritmo
 * por tipo y una sola agenda cronológica (WTW, WTM, revisiones estratégicas y Revisiones Verticales 1 a 1).
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { AlertTriangle, ArrowRight, BellRing, CalendarClock, CalendarPlus, CalendarRange, CheckCircle2, ChevronDown, ClipboardCheck, MapPin, Play, Sparkles } from "lucide-react";
import { AvatarGroup, ToggleBar } from "@/components/ui/motion";
import { newId, useMetis } from "@/lib/store";
import { PageHeader } from "@/components/ui/primitives";
import { NewSessionDialog } from "@/components/sessions/NewSessionDialog";
import { Pct, SESSION_STATUS_UI } from "@/components/sessions/parts";
import type { Session, SessionKind, User } from "@/lib/domain/types";
import { cadenceOf, cadenceStatus, isStrategic, planCadence, type CadenceStatus } from "@/lib/sessions/cadence";
import { commitmentsOfSession, compliance, sessionDateLabel, sessionTitle, teamOf } from "@/lib/sessions/logic";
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
  const people = useMemo(() => (tab === "mine" ? [me, ...team] : hasBoss && boss ? [boss, ...teamOf(s.users, boss.id)] : []), [tab, me, team, hasBoss, boss, s.users]);
  const ids = new Set(people.map((p) => p.id));

  // sesiones del equipo (sin RV) y RV visibles: las mías con cada reporte o la mía con mi jefe
  const teamSessions = useMemo(() => s.sessions.filter((x) => x.leaderId === leaderId && x.kind !== "rv"), [s.sessions, leaderId]);
  const rvRows = useMemo(() => (tab === "mine"
    ? team.map((u) => ({ other: u, leaderId: me.id, participantId: u.id, mine: true }))
    : hasBoss && boss ? [{ other: boss, leaderId: boss.id, participantId: me.id, mine: false }] : []), [tab, team, me.id, hasBoss, boss]);
  const rvSessions = useMemo(() => s.sessions.filter((x) => x.kind === "rv" && rvRows.some((r) => r.leaderId === x.leaderId && r.participantId === x.participantId)), [s.sessions, rvRows]);
  const all = [...teamSessions, ...rvSessions].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));

  const isPending = (x: Session) => x.status === "live" || x.status === "review" || (x.status === "scheduled" && x.scheduledAt < startToday);
  const attention = tab === "mine" ? all.filter(isPending) : [];
  const next = teamSessions.filter((x) => x.status === "scheduled" && x.scheduledAt >= startToday).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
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
  const rhythm = tab === "mine" && isLeader ? cadenceStatus(s.sessions, me.id, now, myKinds) : [];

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

  return (
    <>
      <PageHeader
        title="Sesiones"
        subtitle="El ritmo de gestión del equipo: lo que importa es lo que se decide y se cumple."
        actions={tab === "mine" && isLeader ? <button className="btn-primary" onClick={() => setDialog(true)}><CalendarPlus size={16} /> Agendar sesión</button> : undefined}
      />

      {isLeader && hasBoss && (
        <ToggleBar className="-mt-3 mb-5" label="Sesiones" value={tab} onChange={setTab} options={[{ value: "mine", label: "Con mi equipo" }, { value: "boss", label: `Con ${boss!.name.split(" ")[0]} (mi jefe)` }]} />
      )}

      {!isLeader && !hasBoss ? (
        <div className="card p-8 text-center text-sm text-slate-500">Aún no tienes equipo ni jefe asignado. Pide a tu administrador que configure tu jefe directo en Usuarios.</div>
      ) : (
        <div className="space-y-5">
          {attention.length > 0 && (
            <section className="card overflow-hidden" aria-label="Requieren tu atención">
              <div className="flex items-center gap-2 border-b border-slate-100 bg-amber-soft/50 px-5 py-2.5">
                <AlertTriangle size={15} className="text-amber" />
                <h2 className="text-sm font-semibold">Requieren tu atención</h2>
                <span className="text-xs tabular-nums text-slate-500">{attention.length}</span>
              </div>
              <ul className="divide-y divide-slate-100">
                {attention.map((x) => (
                  <li key={x.id} className="flex items-center gap-3 px-5 py-2.5">
                    <KindBadge kind={x.kind} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{titleOf(x)}</div>
                      <div className="truncate text-xs text-[#9A5B00]">{hint(x)} · {sessionDateLabel(x.scheduledAt)}</div>
                    </div>
                    <StatusChip x={x} today={startToday} />
                    <Link href={`/sesiones/${x.id}`} className="btn-ghost !px-3 !py-1.5 text-xs">{x.status === "review" ? "Revisar" : x.kind === "rv" || x.status === "live" ? "Cerrar" : "Abrir"} <ArrowRight size={13} /></Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {next ? (
            <section className="card flex flex-wrap items-center gap-x-6 gap-y-4 px-5 py-4" aria-label="Próxima sesión">
              <div className="flex min-w-0 flex-1 items-center gap-3.5">
                <KindBadge kind={next.kind} large />
                <div className="min-w-0">
                  <div className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-indigo">Próxima sesión</div>
                  <div className="truncate text-lg font-semibold leading-tight">{sessionTitle(next)}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1"><CalendarClock size={12} /> {sessionDateLabel(next.scheduledAt)}</span>
                    {next.location && <span className="inline-flex items-center gap-1"><MapPin size={12} /> {next.location}</span>}
                  </div>
                </div>
              </div>
              <AvatarGroup people={people.map((p) => ({ id: p.id, name: p.name, initials: p.initials }))} max={6} />
              <dl className="flex items-center gap-5 text-center">
                <Metric label="Compromisos" value={openCommitments} />
                <Metric label="Apoyos" value={openSupports} />
                <Metric label="Cumplimiento" value={<Pct value={comp.pct} />} />
              </dl>
              <div className="flex gap-2">
                <Link href={`/sesiones/${next.id}`} className={clsx(tab === "mine" ? "btn-ghost" : "btn-primary", "!py-2")}><ClipboardCheck size={15} /> {tab === "mine" ? "Preparar" : "Ver"}</Link>
                {tab === "mine" && <Link href={`/sesiones/${next.id}?presentar=1`} className="btn-primary !py-2"><Play size={15} /> Presentar</Link>}
              </div>
            </section>
          ) : (
            <section className="card flex flex-wrap items-center gap-4 px-5 py-4">
              <CalendarClock className="text-slate-300" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">No hay sesiones de equipo agendadas</div>
                <p className="text-sm text-slate-500">{tab === "mine" ? "Agenda tu WTW semanal: mismo día, misma hora, 20–30 minutos." : `${boss?.name.split(" ")[0]} aún no agenda la próxima sesión.`}</p>
              </div>
              {tab === "mine" && <button className="btn-primary" onClick={() => setDialog(true)}><CalendarPlus size={16} /> Agendar sesión</button>}
            </section>
          )}

          {rhythm.length > 0 && <Rhythm rhythm={rhythm} onGenerate={generate} msg={planMsg} />}

          <section className="card overflow-hidden" aria-label="Agenda">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
              <h2 className="text-sm font-semibold">Agenda</h2>
              {rvRows.length > 0 && (
                <span className={clsx("chip", rvCfg.enabled ? "bg-mint-soft text-[#0B7F59]" : "bg-slate-100 text-slate-500")} title="Revisiones Verticales 1 a 1: 30 minutos, invitación a su calendario y recordatorios 3 días antes, 1 día antes y el mismo día.">
                  {rvCfg.enabled ? <><Sparkles size={12} /> 1:1 automáticas {rvCfg.cadenceWeeks === 8 ? "cada bimestre" : `cada ${rvCfg.cadenceWeeks} semanas`}</>
                    : me.role === "admin" ? <Link href="/config/notificaciones" className="hover:text-indigo">1:1 automáticas apagadas · activar</Link> : "1:1 automáticas apagadas"}
                </span>
              )}
            </div>
            {agenda.length === 0 ? <p className="px-5 py-6 text-sm text-slate-400">{next ? "Después de la próxima sesión no hay nada más agendado." : "Sin sesiones próximas."}</p> : (
              <>
                <div className="hidden grid-cols-[40px_minmax(0,1fr)_120px_64px_120px_108px_120px] items-center gap-3 border-b border-slate-100 px-5 py-2 lg:grid">
                  <span /><span className="th !p-0">Sesión</span><span className="th !p-0">Fecha</span><span className="th !p-0">Hora</span><span className="th !p-0">Participantes</span><span className="th !p-0">Estado</span><span />
                </div>
                <ul className="divide-y divide-slate-100">
                  {agenda.map((it) => it.type === "session" ? (
                    <AgendaRow key={it.x.id} x={it.x} title={titleOf(it.x)} people={participantsOf(it.x)} today={startToday} lead={tab === "mine"} />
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

          <section className="card overflow-hidden" aria-label="Historial">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
              <h2 className="text-sm font-semibold">Historial</h2>
              <span className="text-xs text-slate-400">{history.length} cerrada{history.length === 1 ? "" : "s"}</span>
            </div>
            {history.length === 0 ? <p className="px-5 py-6 text-sm text-slate-400">Aquí quedan las sesiones cerradas con su resumen y compromisos.</p> : (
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
        </div>
      )}

      <NewSessionDialog open={dialog} onClose={() => setDialog(false)} leaderId={me.id} />
    </>
  );
}

/** Estado de cada tipo de sesión, con un solo mensaje coherente (nunca «sin agendar» y «próxima» a la vez). */
function rhythmState(r: CadenceStatus): { text: string; tone: "ok" | "warn" | "bad"; href?: string } {
  if (r.pending.length) return { text: r.pending.length === 1 ? "1 por cerrar" : `${r.pending.length} por cerrar`, tone: "bad", href: `/sesiones/${r.pending[0].id}` };
  if (!r.next) return { text: "Sin agendar", tone: "warn" };
  if (r.due) return { text: `Hueco: la siguiente es ${sessionDateLabel(r.next.scheduledAt).split(" · ")[0]}`, tone: "warn", href: `/sesiones/${r.next.id}` };
  return { text: sessionDateLabel(r.next.scheduledAt), tone: "ok", href: `/sesiones/${r.next.id}` };
}

function Rhythm({ rhythm, onGenerate, msg }: { rhythm: CadenceStatus[]; onGenerate: () => void; msg: string | null }) {
  const states = rhythm.map((r) => ({ r, st: rhythmState(r) }));
  const issues = states.filter((x) => x.st.tone !== "ok").length;
  return (
    <section className="card overflow-hidden" aria-label="Ritmo de gestión">
      <div className="flex flex-wrap items-stretch">
        <div className="flex min-w-[11rem] flex-col justify-center border-b border-slate-100 px-5 py-3 sm:border-b-0 sm:border-r">
          <div className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-indigo">Ritmo de gestión</div>
          <div className={clsx("mt-0.5 text-xs", issues ? "text-[#9A5B00]" : "text-slate-500")}>{issues ? `${issues} por atender` : "Todo agendado"}</div>
        </div>
        <ul className={clsx("grid flex-1 divide-slate-100", rhythm.length > 2 ? "grid-cols-2 lg:grid-cols-4 lg:divide-x" : "grid-cols-2 divide-x")}>
          {states.map(({ r, st }) => {
            const c = cadenceOf(r.kind);
            const body = (
              <>
                <div className="flex items-center gap-2">
                  <KindBadge kind={r.kind} small />
                  <span className="truncate text-sm font-medium">{c.name}</span>
                  <span className="hidden text-[11px] text-slate-400 xl:inline">{c.frequency}</span>
                </div>
                <div className={clsx("mt-1 flex items-center gap-1 truncate text-xs", st.tone === "bad" ? "text-coral" : st.tone === "warn" ? "text-[#9A5B00]" : "text-slate-500")}>
                  {st.tone === "ok" ? <CalendarClock size={12} className="shrink-0" /> : <BellRing size={12} className="shrink-0" />}<span className="truncate">{st.text}</span>
                </div>
              </>
            );
            return (
              <li key={r.kind} className="min-w-0">
                {st.href ? <Link href={st.href} className="block h-full px-4 py-3 transition-colors hover:bg-slate-50">{body}</Link> : <div className="px-4 py-3">{body}</div>}
              </li>
            );
          })}
        </ul>
        <div className="flex items-center border-t border-slate-100 px-4 py-2.5 sm:border-l sm:border-t-0">
          <button className="btn-ghost !py-1.5 text-xs" onClick={onGenerate} title="Agenda las próximas 12 semanas sin duplicar lo que ya existe"><CalendarRange size={14} /> Generar calendario</button>
        </div>
      </div>
      {msg && <p className="border-t border-slate-100 px-5 py-2 text-xs text-slate-500">{msg}</p>}
    </section>
  );
}

function Metric({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dd className="text-lg font-light leading-none tabular-nums">{value}</dd>
      <dt className="mt-1 text-[10.5px] text-slate-400">{label}</dt>
    </div>
  );
}

function StatusChip({ x, today }: { x: Session; today: string }) {
  if (x.status === "scheduled" && x.scheduledAt < today) return <span className="chip shrink-0 bg-coral-soft text-coral">Vencida</span>;
  return <span className={clsx("chip shrink-0", SESSION_STATUS_UI[x.status].tone)}>{SESSION_STATUS_UI[x.status].label}</span>;
}

function AgendaRow({ x, title, people, today, lead }: { x: Session; title: string; people: User[]; today: string; lead: boolean }) {
  const [date, time] = sessionDateLabel(x.scheduledAt).split(" · ");
  const leads = lead;
  return (
    <li className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 px-5 py-2.5 transition-colors hover:bg-slate-50/60 lg:grid-cols-[40px_minmax(0,1fr)_120px_64px_120px_108px_120px]">
      <KindBadge kind={x.kind} />
      <Link href={`/sesiones/${x.id}`} className="min-w-0">
        <div className="truncate text-sm font-medium hover:text-indigo">{title}</div>
        <div className="truncate text-xs text-slate-400"><span className="lg:hidden">{date} · {time}{x.location ? " · " : ""}</span>{x.location ?? <span className="hidden lg:inline">{cadenceOf(x.kind).long}</span>}</div>
      </Link>
      <span className="hidden text-sm lg:block">{date}</span>
      <span className="hidden text-sm tabular-nums text-slate-500 lg:block">{time}</span>
      <span className="hidden lg:block"><AvatarGroup people={people.map((p) => ({ id: p.id, name: p.name, initials: p.initials }))} max={4} /></span>
      <span className="hidden lg:block"><StatusChip x={x} today={today} /></span>
      <span className="flex justify-end gap-1">
        {leads && x.kind !== "rv" && x.status === "scheduled" && <Link href={`/sesiones/${x.id}?presentar=1`} className="btn-ghost !px-2.5 !py-1.5 text-xs" aria-label={`Presentar ${title}`}><Play size={13} /></Link>}
        <Link href={`/sesiones/${x.id}`} className="btn-ghost !px-3 !py-1.5 text-xs">{leads ? "Preparar" : "Ver"} <ArrowRight size={13} /></Link>
      </span>
    </li>
  );
}

function HistoryRow({ x, title }: { x: Session; title: string }) {
  const s = useMetis();
  const mine = commitmentsOfSession(s.commitments, x.id);
  const done = mine.filter((c) => c.status === "done").length;
  return (
    <li>
      <Link href={`/sesiones/${x.id}`} className="flex items-center gap-3 px-5 py-2.5 transition-colors hover:bg-slate-50/70">
        <KindBadge kind={x.kind} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{title}</div>
          <div className="truncate text-xs text-slate-400">{x.summary || sessionDateLabel(x.scheduledAt)}</div>
        </div>
        {mine.length > 0 && <span className="hidden items-center gap-1 text-xs text-slate-400 sm:inline-flex" title="Compromisos cumplidos de esta sesión"><CheckCircle2 size={13} /> {done}/{mine.length}</span>}
        <span className="hidden text-xs text-slate-400 md:block">{sessionDateLabel(x.closedAt ?? x.scheduledAt).split(" · ")[0]}</span>
        <ArrowRight size={14} className="text-slate-300" />
      </Link>
    </li>
  );
}

const KIND_LABEL: Record<SessionKind, string> = { wtw: "WTW", wtm: "WTM", rv: "1:1", qsr: "SR", asp: "SY" };
const KIND_TONE: Record<SessionKind, string> = {
  wtw: "bg-indigo-soft text-indigo",
  wtm: "bg-ink text-white",
  rv: "bg-slate-100 text-ink",
  qsr: "bg-indigo text-white",
  asp: "bg-mint-soft text-[#0B7F59]",
};

function KindBadge({ kind, small, large }: { kind: SessionKind; small?: boolean; large?: boolean }) {
  return (
    <span title={cadenceOf(kind).name}
      className={clsx("grid shrink-0 place-items-center rounded-xl font-semibold tracking-tight", small ? "h-6 w-8 rounded-lg text-[9.5px]" : large ? "h-11 w-11 text-xs" : "h-9 w-9 text-[10.5px]", KIND_TONE[kind])}>
      {KIND_LABEL[kind]}
    </span>
  );
}
