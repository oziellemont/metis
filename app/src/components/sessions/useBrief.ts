"use client";
/** Reporte preparado de una sesión, con los datos vivos del portal. */
import { useMemo } from "react";
import { useMetis } from "@/lib/store";
import type { Session } from "@/lib/domain/types";
import { buildBrief } from "@/lib/sessions/brief";
import { quarterMonths } from "@/lib/sessions/cadence";
import { teamOf, wtmPeriod } from "@/lib/sessions/logic";
import { sanitizeLinks } from "@/lib/strategy/causal";

/** Meses que revisa cada tipo de sesión. */
export function briefMonths(session: Session, currentMonth: number): number[] {
  if (session.kind === "wtm") return [session.periodMonth ?? wtmPeriod(session.scheduledAt).month];
  if (session.kind === "qsr") {
    const q = session.periodQuarter ?? Math.floor(new Date(session.scheduledAt).getMonth() / 3) + 1;
    return quarterMonths(q);
  }
  if (session.kind === "asp") return Array.from({ length: currentMonth }, (_, i) => i + 1);
  return [currentMonth];
}

export function useBrief(session: Session | undefined) {
  const s = useMetis();
  return useMemo(() => {
    if (!session) return null;
    const months = briefMonths(session, s.month).filter((m) => m >= 1 && m <= 12);
    const team = session.kind === "rv" ? [s.userOf(session.participantId)] : teamOf(s.users, session.leaderId);
    const peopleIds = new Set([session.leaderId, ...team.map((u) => u.id)]);
    // Estratégicas: toda la empresa. WTW/WTM: los indicadores donde el equipo es Owner.
    const strategic = session.kind === "qsr" || session.kind === "asp";
    const scopeIds = strategic ? undefined : new Set(s.elementScopes.filter((es) => peopleIds.has(es.ownerUserId)).map((es) => es.scopeId));
    const elementIds = new Set(s.elements.map((e) => e.id));
    return buildBrief({
      year: session.kind === "qsr" && session.periodYear ? session.periodYear : s.year, months, elements: s.elements, elementScopes: strategic ? s.elementScopes : s.elementScopes.filter((es) => peopleIds.has(es.ownerUserId)),
      scopes: s.scopes, laes: s.laes, results: s.results, scorecardItems: s.scorecardItems, commitments: s.commitments,
      links: sanitizeLinks(s.tenant.causal ?? [], elementIds), scopeIds, peopleIds: strategic ? undefined : peopleIds, today: new Date(),
    });
  }, [s, session]);
}
