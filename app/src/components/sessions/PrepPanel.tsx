"use client";
/**
 * Cómo prepararte · acompaña al calendario de Ejecución. Para la sesión elegida (por omisión, la
 * siguiente que ya se puede trabajar) dice cuándo es, qué se platica, qué llevar pensado, qué debe
 * salir y qué dejar listo antes (compromisos que vencen antes, carga del mes, scorecard).
 */
import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, CalendarClock, Flag, ListChecks, Lock, MessageCircleQuestion } from "lucide-react";
import type { Commitment, Session } from "@/lib/domain/types";
import { cadenceOf } from "@/lib/sessions/cadence";
import { isoDate, sessionDateLabel } from "@/lib/sessions/logic";
import { KindBadge } from "./agendaParts";
import { countdown } from "./SessionsHero";

interface Todo { text: string; href: string }

export function prepTodos(x: Session, commitments: Commitment[], ownerIds: Set<string>, rvPersonName?: string): Todo[] {
  const day = isoDate(new Date(x.scheduledAt));
  const due = commitments.filter((c) => c.approved && c.status === "open" && ownerIds.has(c.ownerId) && (!c.dueDate || c.dueDate <= day)).length;
  const out: Todo[] = [];
  if (due) out.push({ text: `Actualiza ${due === 1 ? "1 compromiso abierto que vence" : `${due} compromisos abiertos que vencen`} antes de la sesión`, href: "/compromisos" });
  if (x.kind === "wtm" || x.kind === "qsr" || x.kind === "asp") out.push({ text: "Captura los resultados del mes para que el marcador esté al día", href: "/scorecard" });
  if (x.kind === "rv") out.push({ text: rvPersonName ? `Revisa el scorecard de ${rvPersonName}` : "Revisa tu scorecard", href: rvPersonName ? "/equipo" : "/scorecard" });
  if (x.kind === "wtw") out.push({ text: "Anota qué necesitas de tu equipo o de otras áreas (solicitudes de apoyo)", href: "/compromisos" });
  return out;
}

export function PrepPanel({ x, title, lead, lockReason, todos }: { x: Session | undefined; title: string; lead: boolean; lockReason?: string; todos: Todo[] }) {
  if (!x) {
    return (
      <aside aria-label="Cómo prepararte" className="card flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
        <CalendarClock size={22} className="text-slate-300" />
        <p className="text-sm font-medium text-ink">Sin sesiones próximas</p>
        <p className="text-xs text-slate-500">Cuando haya una sesión agendada, aquí verás cómo prepararte.</p>
      </aside>
    );
  }
  const c = cadenceOf(x.kind);
  const [date, time] = sessionDateLabel(x.scheduledAt).split(" · ");
  const past = x.status === "closed";
  return (
    <aside aria-label="Cómo prepararte" className="card flex h-full flex-col overflow-hidden">
      <div className="border-b border-slate-100 px-5 pb-4 pt-4">
        <div className="text-[11px] font-medium uppercase tracking-[0.16em] text-indigo">{past ? "Sesión cerrada" : "Cómo prepararte"}</div>
        <div className="mt-3 flex items-start gap-3">
          <KindBadge kind={x.kind} />
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold leading-snug tracking-tight text-ink">{title}</h3>
            <p className="mt-0.5 text-xs text-slate-500">{date} · {time} · {c.duration}</p>
            {!past && <p className="mt-0.5 text-xs text-slate-400">{countdown(x.scheduledAt)}</p>}
          </div>
        </div>
        {lockReason && <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-500"><Lock size={12} /> {lockReason}</p>}
      </div>

      <div className="flex-1 space-y-4 px-5 py-4">
        {todos.length > 0 && !past && (
          <Block icon={<ListChecks size={13} />} label="Antes de la sesión">
            <ul className="space-y-1.5">
              {todos.map((t) => (
                <li key={t.text}>
                  <Link href={t.href} className="group flex items-start gap-2 text-[13px] leading-snug text-ink hover:text-indigo">
                    <span className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-indigo/60" />
                    <span className="flex-1">{t.text}</span>
                    <ArrowRight size={13} className="mt-[3px] shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-indigo" />
                  </Link>
                </li>
              ))}
            </ul>
          </Block>
        )}
        <Block icon={<ListChecks size={13} />} label="Qué se platica">
          <ol className="space-y-1">
            {c.agenda.map((a, i) => <li key={a} className="flex gap-2 text-[13px] text-ink"><span className="w-3.5 shrink-0 font-semibold tabular-nums text-indigo">{i + 1}</span>{a}</li>)}
          </ol>
        </Block>
        <Block icon={<MessageCircleQuestion size={13} />} label="Llévalo pensado">
          <ul className="space-y-1">
            {c.questions.map((q) => <li key={q} className="text-[13px] leading-snug text-slate-600">{q}</li>)}
          </ul>
        </Block>
        <Block icon={<Flag size={13} />} label="Qué debe salir">
          <p className="text-[13px] leading-snug text-slate-600">{c.expected}</p>
        </Block>
      </div>

      {!lockReason && (
        <Link href={`/sesiones/${x.id}`} className={clsx("flex items-center justify-center gap-1.5 border-t border-slate-100 py-2.5 text-xs font-medium transition-colors hover:bg-slate-50",
          past ? "text-slate-500 hover:text-ink" : "text-indigo")}>
          {past ? "Ver resumen" : lead ? "Preparar la sesión" : "Ver la sesión"} <ArrowRight size={12} />
        </Link>
      )}
    </aside>
  );
}

function Block({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-slate-400">{icon} {label}</div>
      {children}
    </section>
  );
}
