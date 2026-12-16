"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, BellRing, CalendarClock, CalendarPlus, CalendarRange, CheckCircle2, ClipboardCheck, Gavel, MapPin, Play, Users } from "lucide-react";
import { newId, useMetis } from "@/lib/store";
import { Avatar, PageHeader } from "@/components/ui/primitives";
import { NewSessionDialog } from "@/components/sessions/NewSessionDialog";
import { RvPanel } from "@/components/sessions/RvPanel";
import { Pct, SESSION_STATUS_UI } from "@/components/sessions/parts";
import type { Session, SessionKind } from "@/lib/domain/types";
import { cadenceOf, cadenceStatus, decisionLog, isStrategic, planCadence } from "@/lib/sessions/cadence";
import { commitmentsOfSession, compliance, sessionDateLabel, sessionTitle, teamOf } from "@/lib/sessions/logic";

export default function SesionesPage() {
  const s = useMetis();
  const me = s.userOf(s.currentUserId);
  const team = teamOf(s.users, me.id);
  const isLeader = team.length > 0;
  const boss = me.managerId ? s.userOf(me.managerId) : null;
  const [tabRaw, setTab] = useState<"mine" | "boss" | null>(null);
  const tab = tabRaw ?? (isLeader ? "mine" : "boss");
  const [dialog, setDialog] = useState(false);
  const [planMsg, setPlanMsg] = useState<string | null>(null);
  const cadenceOn = !!s.tenant.features?.cadence;
  // Las revisiones estratégicas son para dirección: administradores, quien no tiene jefe,
  // quien dirige a otros líderes o quien ya tiene una agendada.
  const direction = me.role === "admin" || !me.managerId || team.some((t) => teamOf(s.users, t.id).length > 0) || s.sessions.some((x) => x.leaderId === me.id && isStrategic(x.kind));
  const myKinds: SessionKind[] = cadenceOn && direction ? ["wtw", "wtm", "qsr", "asp"] : ["wtw", "wtm"];

  const leaderId = tab === "mine" ? me.id : boss?.id ?? "";
  const list = useMemo(() => s.sessions.filter((x) => x.leaderId === leaderId && x.kind !== "rv").sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)), [s.sessions, leaderId]);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const pendingReview = list.filter((x) => x.status === "review" || x.status === "live");
  const upcoming = list.filter((x) => x.status === "scheduled" && x.scheduledAt >= startToday);
  const overdue = list.filter((x) => x.status === "scheduled" && x.scheduledAt < startToday);
  const history = list.filter((x) => x.status === "closed").reverse();
  const next = upcoming[0];

  const people = tab === "mine" ? [me, ...team] : boss && boss.id ? [boss, ...teamOf(s.users, boss.id)] : [];
  const ids = new Set(people.map((p) => p.id));
  const four = { from: new Date(now.getTime() - 28 * 86_400_000), to: now, today: now };
  const comp = compliance(s.commitments, { ...four, ownerIds: [...ids] });
  const openC = s.commitments.filter((c) => c.approved && c.status === "open" && ids.has(c.ownerId));
  const rhythm = tab === "mine" && isLeader ? cadenceStatus(s.sessions, me.id, now, myKinds) : [];
  const dueKinds = rhythm.filter((r) => r.due);
  const decisions = cadenceOn ? decisionLog(list) : [];

  const generate = () => {
    const plan = planCadence(s.sessions, me.id, now, { kinds: myKinds, weeks: 12, createdBy: me.id, newId });
    plan.forEach((x) => s.upsertSession(x));
    setPlanMsg(plan.length === 0 ? "Tu calendario ya estaba completo: no se agregó nada." : `Se ${plan.length === 1 ? "agregó 1 sesión" : `agregaron ${plan.length} sesiones`} al calendario. Puedes cambiar fecha u hora en cada una.`);
  };

  return (
    <>
      <PageHeader
        title="Sesiones"
        subtitle={cadenceOn ? "El ritmo de gestión: cada semana (WTW) la operación, cada mes (WTM) el desempeño, cada trimestre la Strategic Review, cada año la Strategy Review y, con cada persona, su Revisión Vertical 1 a 1. Lo que importa es lo que se decide y se cumple." : "El ritmo del equipo: cada semana (WTW), cómo se cerró y qué sigue; cada mes (WTM), el cierre y el enfoque. Y con cada persona, su Revisión Vertical 1 a 1."}
        actions={tab === "mine" && isLeader ? <button className="btn-primary" onClick={() => setDialog(true)}><CalendarPlus size={16} /> Agendar sesión</button> : undefined}
      />

      {isLeader && boss && boss.id && (
        <div className="mb-5 inline-flex rounded-xl bg-white p-1 ring-1 ring-slate-100">
          {([["mine", "Con mi equipo"], ["boss", `Con ${boss.name.split(" ")[0]} (mi jefe)`]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={clsx("rounded-lg px-3 py-1.5 text-sm transition", tab === k ? "bg-indigo text-white font-medium" : "text-slate-500 hover:text-ink")}>{l}</button>
          ))}
        </div>
      )}

      {!isLeader && !(boss && boss.id) ? (
        <div className="card p-8 text-center text-sm text-slate-500">Aún no tienes equipo ni jefe asignado. Pide a tu administrador que configure tu jefe directo en Usuarios.</div>
      ) : (
        <>
        {rhythm.length > 0 && (
          <div className="card mb-5 p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo">Ritmo de gestión</div>
                <div className="mt-0.5 text-sm text-slate-500">{dueKinds.length === 0 ? "Todo tu ritmo está agendado." : `Falta agendar: ${dueKinds.map((r) => cadenceOf(r.kind).name).join(", ")}.`}</div>
              </div>
              <button className="btn-ghost" onClick={generate}><CalendarRange size={16} /> Generar calendario</button>
            </div>
            <div className={clsx("grid gap-3", rhythm.length > 2 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2")}>
              {rhythm.map((r) => {
                const c = cadenceOf(r.kind);
                return (
                  <div key={r.kind} className={clsx("rounded-xl p-3 ring-1", r.due ? "bg-amber/5 ring-amber/30" : "bg-slate-50 ring-slate-100")}>
                    <div className="flex items-center gap-2">
                      <KindBadge kind={r.kind} small />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{c.name}</div>
                        <div className="text-[11px] text-slate-400">{c.frequency} · {c.duration}</div>
                      </div>
                    </div>
                    <div className="mt-2 text-xs text-slate-600">
                      {r.next ? <Link href={`/sesiones/${r.next.id}`} className="hover:text-indigo">Próxima: {sessionDateLabel(r.next.scheduledAt)}</Link> : <span className="inline-flex items-center gap-1 text-amber-700"><BellRing size={12} /> Sin agendar</span>}
                    </div>
                    {r.pending.length > 0 && <div className="mt-1 text-[11px] text-coral">{r.pending.length === 1 ? "1 pendiente de cerrar" : `${r.pending.length} pendientes de cerrar`}</div>}
                  </div>
                );
              })}
            </div>
            {planMsg && <p className="mt-3 text-xs text-slate-500">{planMsg}</p>}
          </div>
        )}
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            {next ? (
              <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#141735] via-[#1E1A5E] to-[#2B1F8A] p-6 text-white shadow-card">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-mint-light">Próxima sesión</div>
                    <div className="mt-1 text-2xl font-semibold">{sessionTitle(next)}</div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/70">
                      <span className="inline-flex items-center gap-1.5"><CalendarClock size={14} /> {sessionDateLabel(next.scheduledAt)}</span>
                      {next.location && <span className="inline-flex items-center gap-1.5"><MapPin size={14} /> {next.location}</span>}
                    </div>
                  </div>
                  <div className="flex -space-x-2">{people.slice(0, 6).map((p) => <Avatar key={p.id} initials={p.initials} className="ring-2 ring-[#1E1A5E]" />)}</div>
                </div>
                <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                  <MiniStat label="Compromisos abiertos" value={String(openC.filter((c) => c.kind === "commitment").length)} />
                  <MiniStat label="Apoyos abiertos" value={String(s.commitments.filter((c) => c.approved && c.status === "open" && c.kind === "support" && (ids.has(c.ownerId) || (c.requestedBy && ids.has(c.requestedBy)))).length)} />
                  <MiniStat label="Cumplimiento (4 sem.)" value={comp.pct === null ? "—" : `${comp.pct}%`} />
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Link href={`/sesiones/${next.id}`} className="btn bg-white text-ink hover:bg-white/90"><ClipboardCheck size={16} /> {tab === "mine" ? "Preparar" : "Ver"}</Link>
                  {tab === "mine" && <Link href={`/sesiones/${next.id}?presentar=1`} className="btn-mint"><Play size={16} /> Presentar</Link>}
                </div>
              </div>
            ) : (
              <div className="card p-6 text-center">
                <CalendarClock className="mx-auto text-slate-300" />
                <div className="mt-2 font-semibold">No hay sesiones agendadas</div>
                <p className="mt-1 text-sm text-slate-500">{tab === "mine" ? "Agenda tu WTW semanal: misma hora, mismo día, 20–30 minutos." : `${boss?.name.split(" ")[0]} aún no agenda la próxima sesión.`}</p>
                {tab === "mine" && <button className="btn-primary mt-4" onClick={() => setDialog(true)}><CalendarPlus size={16} /> Agendar sesión</button>}
              </div>
            )}

            {(pendingReview.length > 0 || overdue.length > 0) && tab === "mine" && (
              <div className="card border-amber/30 p-5">
                <h2 className="mb-3 font-semibold">Requieren tu atención</h2>
                <ul className="divide-y divide-slate-100">
                  {[...pendingReview, ...overdue].map((x) => <SessionRow key={x.id} x={x} hint={x.status === "scheduled" ? "Ya pasó la fecha: preséntala o cámbiala de día" : x.status === "live" ? "Quedó abierta: termínala" : "Revisa el borrador y apruébalo para enviar las tareas"} />)}
                </ul>
              </div>
            )}

            <div className="card p-5">
              <h2 className="mb-3 font-semibold">Agenda</h2>
              {upcoming.length === 0 ? <p className="text-sm text-slate-400">Sin sesiones próximas.</p> : (
                <ul className="divide-y divide-slate-100">{upcoming.map((x) => <SessionRow key={x.id} x={x} />)}</ul>
              )}
            </div>

            <div className="card p-5">
              <h2 className="mb-3 font-semibold">Historial</h2>
              {history.length === 0 ? <p className="text-sm text-slate-400">Aquí quedan las sesiones cerradas con su resumen y compromisos.</p> : (
                <ul className="divide-y divide-slate-100">{history.map((x) => <SessionRow key={x.id} x={x} showSummary />)}</ul>
              )}
            </div>

            {cadenceOn && (
              <div id="decisiones" className="card p-5 scroll-mt-24">
                <div className="mb-1 flex items-center gap-2"><Gavel size={16} className="text-indigo" /><h2 className="font-semibold">Decisiones recientes</h2><Link href="/decisiones" className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-indigo hover:underline">Ver bitácora <ArrowRight size={12} /></Link></div>
                <p className="mb-3 text-xs text-slate-400">Lo que se decidió en cada sesión, con su porqué y responsable. Es la memoria de la dirección.</p>
                {decisions.length === 0 ? <p className="text-sm text-slate-400">Aún no hay decisiones registradas. Se capturan al revisar una WTM, Strategic Review o Strategy Review.</p> : (
                  <ul className="divide-y divide-slate-100">
                    {decisions.slice(0, 5).map(({ decision: d, session: x }) => {
                      const owner = d.ownerId ? s.userOf(d.ownerId) : null;
                      return (
                        <li key={`${x.id}-${d.id}`} className="py-3">
                          <div className="text-sm font-medium text-ink">{d.text}</div>
                          {d.why && <div className="mt-0.5 text-xs text-slate-500">{d.why}</div>}
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                            <Link href={`/sesiones/${x.id}`} className="hover:text-indigo">{sessionTitle(x)}</Link>
                            {owner && owner.id && <span>Responsable: {owner.name}</span>}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="space-y-5">
            <RvPanel me={me} />
            <div className="card p-5">
              <div className="mb-3 flex items-center gap-2"><Users size={16} className="text-indigo" /><h2 className="font-semibold">Equipo natural</h2></div>
              <ul className="space-y-2.5">
                {people.map((p, i) => {
                  const pc = compliance(s.commitments, { ...four, ownerIds: [p.id] });
                  const open = openC.filter((c) => c.ownerId === p.id).length;
                  return (
                    <li key={p.id} className="flex items-center gap-3">
                      <Avatar initials={p.initials} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{p.name}{i === 0 && <span className="ml-1.5 text-xs font-normal text-slate-400">· líder</span>}</div>
                        <div className="text-xs text-slate-400">{open} abierto{open === 1 ? "" : "s"}</div>
                      </div>
                      <Pct value={pc.pct} className="text-sm font-semibold tabular-nums" />
                    </li>
                  );
                })}
              </ul>
              <p className="mt-4 text-xs text-slate-400">% = compromisos cumplidos de los que vencían en las últimas 4 semanas.</p>
              <Link href="/compromisos" className="mt-3 inline-flex items-center gap-1 text-sm text-indigo">Ver compromisos <ArrowRight size={14} /></Link>
            </div>
            <div className="card p-5 text-sm text-slate-600">
              <div className="mb-3 font-semibold text-ink">Cómo funciona</div>
              <ol className="space-y-2.5">
                <li className="flex gap-2"><Step n={1} /> mêtis arma la presentación: marcador, compromisos de la sesión anterior y apoyos abiertos.</li>
                <li className="flex gap-2"><Step n={2} /> En la junta capturas compromisos y apoyos: qué, quién y para cuándo.</li>
                <li className="flex gap-2"><Step n={3} /> Al terminar revisas el borrador y lo apruebas: cada quien lo recibe como tarea.</li>
                <li className="flex gap-2"><Step n={4} /> En la siguiente WTW aparece si se cumplió o no.</li>
              </ol>
            </div>
          </div>
        </div>
        </>
      )}

      <NewSessionDialog open={dialog} onClose={() => setDialog(false)} leaderId={me.id} />
    </>
  );
}

function Step({ n }: { n: number }) {
  return <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-indigo-soft text-[11px] font-semibold text-indigo">{n}</span>;
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/10 px-2 py-3">
      <div className="text-xl font-semibold">{value}</div>
      <div className="text-[11px] leading-tight text-white/60">{label}</div>
    </div>
  );
}

function SessionRow({ x, hint, showSummary }: { x: Session; hint?: string; showSummary?: boolean }) {
  const s = useMetis();
  const mine = commitmentsOfSession(s.commitments, x.id);
  const done = mine.filter((c) => c.status === "done").length;
  return (
    <li>
      <Link href={`/sesiones/${x.id}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-slate-50">
        <KindBadge kind={x.kind} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium">{sessionTitle(x)}</span>
            {x.status === "scheduled" && new Date(x.scheduledAt).getTime() < new Date().setHours(0, 0, 0, 0)
              ? <span className="chip shrink-0 bg-coral-soft text-coral">Vencida</span>
              : <span className={clsx("chip shrink-0", SESSION_STATUS_UI[x.status].tone)}>{SESSION_STATUS_UI[x.status].label}</span>}
          </div>
          <div className="truncate text-xs text-slate-400">{hint ?? (showSummary && x.summary ? x.summary : `${sessionDateLabel(x.scheduledAt)}${x.location ? ` · ${x.location}` : ""}`)}</div>
        </div>
        {mine.length > 0 && <span className="hidden items-center gap-1 text-xs text-slate-400 sm:inline-flex" title="Compromisos cumplidos de esta sesión"><CheckCircle2 size={13} /> {done}/{mine.length}</span>}
        <ArrowRight size={15} className="text-slate-300" />
      </Link>
    </li>
  );
}

const KIND_LABEL: Record<SessionKind, string> = { wtw: "WTW", wtm: "WTM", rv: "1:1", qsr: "Trim.", asp: "Anual" };

const KIND_TONE: Record<SessionKind, string> = {
  wtw: "bg-indigo-soft text-indigo",
  wtm: "bg-ink text-white",
  rv: "bg-mint-soft text-mint",
  qsr: "bg-gradient-to-br from-indigo to-[#2B1F8A] text-white",
  asp: "bg-gradient-to-br from-[#141735] to-[#2B1F8A] text-mint-light",
};

function KindBadge({ kind, small }: { kind: SessionKind; small?: boolean }) {
  return <div title={cadenceOf(kind).name} className={clsx("grid shrink-0 place-items-center rounded-xl font-bold", small ? "h-8 w-8 text-[10px]" : "h-10 w-10 text-[11px]", KIND_TONE[kind], isStrategic(kind) && "tracking-tight")}>{KIND_LABEL[kind]}</div>;
}
