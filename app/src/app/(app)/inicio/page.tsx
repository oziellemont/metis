"use client";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Upload, ClipboardList, GitBranch, CalendarClock, CheckSquare } from "lucide-react";
import { useMetis } from "@/lib/store";
import { Stat, TrafficChip, StatusChip, Avatar } from "@/components/ui/primitives";
import { MONTHS, TRAFFIC } from "@/lib/labels";
import type { Traffic } from "@/lib/domain/types";
import { CommitmentRow } from "@/components/sessions/parts";
import { bucketOf, involves, sessionDateLabel, sessionTitle } from "@/lib/sessions/logic";
import { needsAttention } from "@/lib/sessions/unlock";
import { plural, toLoad } from "@/lib/domain/dataState";
import { calculatedEsIds } from "@/lib/domain/formulas";
import { ReviewsBanner } from "@/components/consulting/ReviewsBanner";

export default function Inicio() {
  const s = useMetis();
  const me = s.userOf(s.currentUserId);
  const sc = s.scorecards.find((x) => x.userId === me.id && x.year === s.year);
  const items = sc ? s.scorecardItems.filter((i) => i.scorecardId === sc.id) : [];
  const evals = items.map((i) => s.evaluate(i));
  const att = sc ? s.scorecardAttainment(sc.id) : { value: null, loaded: 0, total: 0 };

  const calcIds = calculatedEsIds(s.formulas, s.elementScopes);
  const myOwned = s.elementScopes.filter((es) => es.ownerUserId === me.id && !calcIds.has(es.id));
  const toLoadIds = new Set(toLoad(s.results, s.scorecardItems, myOwned.map((es) => es.id), s.year, s.month));
  const pending = myOwned.filter((es) => toLoadIds.has(es.id));

  const team = s.users.filter((u) => u.managerId === me.id);
  const teamScorecards = team.map((u) => ({ u, sc: s.scorecards.find((x) => x.userId === u.id && x.year === s.year) }));
  const toApprove = teamScorecards.filter((t) => t.sc?.status === "submitted");

  // Resumen organizacional (todos los items con dato en el mes)
  const counts: Record<Traffic, number> = { outstanding: 0, satisfactory: 0, minimum: 0, pending: 0 };
  s.scorecardItems.forEach((i) => { counts[s.evaluate(i).traffic]++; });
  const today = new Date();
  const myCommitments = s.commitments.filter((c) => c.approved && c.status === "open" && c.ownerId === me.id)
    .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
  const urgent = myCommitments.filter((c) => ["late", "today", "week"].includes(bucketOf(c, today)));
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString();
  const nextSession = s.sessions.filter((x) => involves(x, me) && x.status === "scheduled" && x.scheduledAt >= startToday)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
  const toReview = s.sessions.filter((x) => x.leaderId === me.id && x.status === "review" && needsAttention(x, s.sessions, today));
  const overdueSessions = s.sessions.filter((x) => x.leaderId === me.id && x.status !== "review" && needsAttention(x, s.sessions, today));
  const approvedPct = s.scorecards.length ? Math.round((s.scorecards.filter((x) => x.status === "approved").length / s.scorecards.length) * 100) : null;

  return (
    <>
      <section className="relative isolate overflow-hidden rounded-3xl bg-[#0E1030] text-white px-6 py-9 sm:px-10 sm:py-12 mb-6">
        <Image src="/sitio/cordillera-alba.webp" alt="" fill priority sizes="(min-width: 768px) 75vw, 100vw" className="-z-20 object-cover sitio-zoom" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0E1030]/90 via-[#0E1030]/60 to-[#0E1030]/20" />
        <div className="text-[11px] font-medium uppercase tracking-[0.22em] text-white/65">{MONTHS[s.month - 1]} {s.year}</div>
        <h1 className="mt-3 text-[2.2rem] sm:text-[2.8rem] leading-[1.1] font-light tracking-tight">Hola, <strong className="font-semibold">{me.name.split(" ")[0]}.</strong></h1>
        <p className="mt-2 text-[15px] text-white/75">{me.title}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          {pending.length > 0 ? (
            <Link href="/carga" className="group inline-flex items-center gap-2 rounded-full bg-white text-ink px-6 py-3 text-[15px] font-medium hover:bg-indigo-soft transition-colors">Cargar mis datos del mes <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" /></Link>
          ) : (
            <Link href="/scorecard" className="group inline-flex items-center gap-2 rounded-full bg-white text-ink px-6 py-3 text-[15px] font-medium hover:bg-indigo-soft transition-colors">Ver mi scorecard <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" /></Link>
          )}
          {nextSession && <Link href={`/sesiones/${nextSession.id}`} className="inline-flex items-center gap-2 rounded-full border border-white/40 px-6 py-3 text-[15px] font-medium text-white hover:bg-white/10 transition-colors"><CalendarClock size={16} /> Próxima sesión · {sessionDateLabel(nextSession.scheduledAt)}</Link>}
        </div>
      </section>
      <ReviewsBanner />

      <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
        <Stat label="Mi cumplimiento ponderado" value={att.value === null ? "—" : `${att.value}%`} sub={`${att.loaded} de ${att.total} elementos con dato`} tone={att.value !== null && att.value >= 100 ? "text-ink" : att.value !== null && att.value < 90 ? "text-coral" : ""} />
        <Stat label="Cargas pendientes este mes" value={myOwned.length === 0 ? "—" : pending.length}
          sub={myOwned.length === 0 ? "No tienes datos asignados para cargar" : pending.length ? `Eres Owner de ${plural(pending.length, "elemento")} sin dato` : `Todo cargado (${plural(myOwned.length, "elemento")})`}
          tone={myOwned.length === 0 ? "text-slate-300" : pending.length ? "text-coral" : "text-ink"} />
        <Stat label="Scorecards por aprobar" value={team.length === 0 ? "—" : toApprove.length} sub={team.length ? `${plural(team.length, "persona")} en tu equipo` : "Sin reportes directos"} tone={team.length === 0 ? "text-slate-300" : ""} />
        <Stat label="Avance de aprobación de scorecards" value={approvedPct === null ? "—" : `${approvedPct}%`} sub={s.scorecards.length ? `${s.scorecards.filter((x) => x.status === "approved").length} de ${plural(s.scorecards.length, "scorecard")} aprobados en la empresa` : "Aún no hay scorecards"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3 mt-6">
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[17px] font-medium">Mi scorecard · {MONTHS[s.month - 1]}</h2>
            <div className="flex items-center gap-2">{sc && <span className="hidden sm:inline-flex"><StatusChip s={sc.status} /></span>}<Link href="/scorecard" className="text-sm text-indigo inline-flex items-center gap-1">Ver todo <ArrowRight size={14} /></Link></div>
          </div>
          {evals.length === 0 ? <p className="text-sm text-slate-500">Aún no tienes scorecard. <Link className="text-indigo" href="/scorecard">Crea el tuyo</Link>.</p> : (
            <ul className="divide-y divide-slate-100">
              {evals.map((e) => {
                const es = s.esOf(e.item.elementScopeId);
                const el = s.elementOf(es.elementId);
                const sc_ = s.scopeOf(es.scopeId);
                return (
                  <li key={e.item.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium truncate">{el.name}</div>
                      <div className="text-xs text-slate-400">{sc_.name} · {e.weight}%</div>
                    </div>
                    <div className="text-sm font-medium tabular-nums">{s.fmt(e.value, el)}</div>
                    <span className="hidden sm:inline-flex"><TrafficChip t={e.traffic} /></span>
                    <span className="sm:hidden"><TrafficChip t={e.traffic} compact /></span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="text-[17px] font-medium mb-3">Pendientes</h2>
            <ul className="space-y-2 text-sm">
              {pending.map((es) => {
                const el = s.elementOf(es.elementId);
                const sc_ = s.scopeOf(es.scopeId);
                return (
                  <li key={es.id}>
                    <Link href="/carga" className="flex items-center gap-2 rounded-xl bg-coral-soft/60 px-3 py-2 hover:bg-coral-soft">
                      <Upload size={14} className="text-coral" /><span className="flex-1 truncate">Cargar {el.name} · {sc_.name}</span>
                    </Link>
                  </li>
                );
              })}
              {toApprove.map((t) => (
                <li key={t.u.id}>
                  <Link href={`/equipo/${t.u.id}`} className="flex items-center gap-2 rounded-xl bg-sky-soft/60 px-3 py-2 hover:bg-sky-soft">
                    <ClipboardList size={14} className="text-sky" /><span className="flex-1 truncate">Aprobar scorecard de {t.u.name}</span>
                  </Link>
                </li>
              ))}
              {toReview.map((x) => (
                <li key={x.id}>
                  <Link href={`/sesiones/${x.id}`} className="flex items-center gap-2 rounded-xl bg-amber-soft/70 px-3 py-2 hover:bg-amber-soft">
                    <CalendarClock size={14} className="text-amber" /><span className="flex-1 truncate">Aprobar compromisos de {sessionTitle(x, s.userOf(x.participantId).name)}</span>
                  </Link>
                </li>
              ))}
              {overdueSessions.map((x) => (
                <li key={x.id}>
                  <Link href={`/sesiones/${x.id}`} className="flex items-center gap-2 rounded-xl bg-coral-soft/60 px-3 py-2 hover:bg-coral-soft">
                    <CalendarClock size={14} className="text-coral" /><span className="flex-1 truncate">{x.status === "live" ? "Terminar" : "Sesión vencida:"} {sessionTitle(x, s.userOf(x.participantId).name)}</span>
                  </Link>
                </li>
              ))}
              {pending.length === 0 && toApprove.length === 0 && toReview.length === 0 && overdueSessions.length === 0 && <li className="text-slate-400">{myOwned.length === 0 && team.length === 0 ? "No tienes pendientes asignados por ahora." : "Nada pendiente. Estás al día."}</li>}
            </ul>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-[17px] font-medium">Mis compromisos</h2>
              <Link href="/sesiones#compromisos" className="text-sm text-indigo inline-flex items-center gap-1"><CheckSquare size={14} /> {plural(myCommitments.length, "abierto")}</Link>
            </div>
            {urgent.length === 0 ? <p className="text-sm text-slate-400">{myCommitments.length ? "Nada vence esta semana." : "Sin compromisos abiertos."}</p> : (
              <div className="divide-y divide-slate-100">{urgent.slice(0, 4).map((c) => <CommitmentRow key={c.id} c={c} showOwner={false} compact />)}</div>
            )}
            {nextSession && (
              <Link href={`/sesiones/${nextSession.id}`} className="mt-3 flex items-center gap-2 rounded-xl bg-indigo-soft/60 px-3 py-2 text-sm hover:bg-indigo-soft">
                <CalendarClock size={14} className="text-indigo" />
                <span className="min-w-0 flex-1 truncate">{sessionTitle(nextSession, s.userOf(nextSession.participantId).name)} · {sessionDateLabel(nextSession.scheduledAt)}</span>
                <ArrowRight size={14} className="text-indigo" />
              </Link>
            )}
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[17px] font-medium">Cierre de {MONTHS[s.month - 1]}</h2>
              <Link href="/mapa" className="text-sm text-indigo inline-flex items-center gap-1"><GitBranch size={14} /> Mapa</Link>
            </div>
            <div className="text-xs text-slate-500 mb-2">Elementos de scorecard por nivel de cumplimiento</div>
            <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100">
              {(["outstanding", "satisfactory", "minimum", "pending"] as Traffic[]).map((t) => (
                <div key={t} className={TRAFFIC[t].dot} style={{ width: `${s.scorecardItems.length ? (counts[t] / s.scorecardItems.length) * 100 : 0}%` }} />
              ))}
            </div>
            <div className="mt-3 grid grid-cols-4 gap-1 text-center">
              {(["outstanding", "satisfactory", "minimum", "pending"] as Traffic[]).map((t) => (
                <div key={t}><div className={`text-xl font-light tabular-nums ${TRAFFIC[t].text}`}>{counts[t]}</div><div className="text-[10px] text-slate-400 leading-tight">{TRAFFIC[t].label}</div></div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {team.length > 0 && (
        <div className="card p-5 mt-6">
          <h2 className="text-[17px] font-medium mb-3">Mi equipo</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {teamScorecards.map(({ u, sc }) => {
              const a = sc ? s.scorecardAttainment(sc.id) : null;
              return (
                <Link key={u.id} href={`/equipo/${u.id}`} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3 hover:bg-slate-50">
                  <Avatar initials={u.initials} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{u.name}</div>
                    <div className="text-xs text-slate-400 truncate">{u.title}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold">{a?.value ?? "—"}{a?.value !== null && a ? "%" : ""}</div>
                    {sc && <StatusChip s={sc.status} />}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
