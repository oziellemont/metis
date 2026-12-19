"use client";
/** Piezas de la agenda de sesiones: insignia por tipo, filas de agenda e historial. */
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, CheckCircle2, Lock, Play } from "lucide-react";
import { AvatarGroup } from "@/components/ui/motion";
import { useMetis } from "@/lib/store";
import { SESSION_STATUS_UI } from "@/components/sessions/parts";
import type { Session, SessionKind, User } from "@/lib/domain/types";
import { cadenceOf } from "@/lib/sessions/cadence";
import { commitmentsOfSession, sessionDateLabel } from "@/lib/sessions/logic";

export function StatusChip({ x, today }: { x: Session; today: string }) {
  if (x.status === "scheduled" && x.scheduledAt < today) return <span className="chip shrink-0 bg-coral-soft text-coral">Vencida</span>;
  return <span className={clsx("chip shrink-0", SESSION_STATUS_UI[x.status].tone)}>{SESSION_STATUS_UI[x.status].label}</span>;
}

export function AgendaRow({ x, title, people, today, lead, lock }: { x: Session; title: string; people: User[]; today: string; lead: boolean; lock: { locked: boolean; reason: string; short: string } }) {
  const [date, time] = sessionDateLabel(x.scheduledAt).split(" · ");
  const leads = lead;
  return (
    <li className={clsx("grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 px-5 py-2.5 transition-colors lg:grid-cols-[40px_minmax(0,1fr)_120px_64px_120px_108px_120px]", lock.locked ? "text-slate-500" : "hover:bg-slate-50/60")}>
      <span className={clsx(lock.locked && "opacity-60")}><KindBadge kind={x.kind} /></span>
      {(() => {
        const body = (
          <>
            <div className={clsx("truncate text-sm font-medium", !lock.locked && "hover:text-indigo")}>{title}</div>
            <div className="truncate text-xs text-slate-400"><span className="lg:hidden">{date} · {time}{x.location ? " · " : ""}</span>{x.location ?? <span className="hidden lg:inline">{cadenceOf(x.kind).long}</span>}</div>
          </>
        );
        return lock.locked ? <div className="min-w-0">{body}</div> : <Link href={`/sesiones/${x.id}`} className="min-w-0">{body}</Link>;
      })()}
      <span className="hidden text-sm lg:block">{date}</span>
      <span className="hidden text-sm tabular-nums text-slate-500 lg:block">{time}</span>
      <span className="hidden lg:block"><AvatarGroup people={people.map((p) => ({ id: p.id, name: p.name, initials: p.initials }))} max={4} /></span>
      <span className="hidden lg:block">{lock.locked ? <span className="chip whitespace-nowrap bg-slate-100 text-slate-500" title={lock.reason}><Lock size={11} /> {lock.short}</span> : <StatusChip x={x} today={today} />}</span>
      {lock.locked ? (
        <span className="flex justify-end"><span className="inline-flex items-center gap-1 text-xs text-slate-400 lg:hidden" title={lock.reason}><Lock size={12} /> {lock.short}</span></span>
      ) : <span className="flex justify-end gap-1">
        {leads && x.kind !== "rv" && x.status === "scheduled" && <Link href={`/sesiones/${x.id}?presentar=1`} className="btn-ghost !px-2.5 !py-1.5 text-xs" aria-label={`Presentar ${title}`}><Play size={13} /></Link>}
        <Link href={`/sesiones/${x.id}`} className="btn-ghost !px-3 !py-1.5 text-xs">{leads ? "Preparar" : "Ver"} <ArrowRight size={13} /></Link>
      </span>}
    </li>
  );
}

export function HistoryRow({ x, title }: { x: Session; title: string }) {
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

export function KindBadge({ kind, small, large }: { kind: SessionKind; small?: boolean; large?: boolean }) {
  return (
    <span title={cadenceOf(kind).name}
      className={clsx("grid shrink-0 place-items-center rounded-xl font-semibold tracking-tight", small ? "h-6 w-8 rounded-lg text-[9.5px]" : large ? "h-11 w-11 text-xs" : "h-9 w-9 text-[10.5px]", KIND_TONE[kind])}>
      {KIND_LABEL[kind]}
    </span>
  );
}
