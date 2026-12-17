"use client";
/**
 * Indicadores y proyectos que se revisan en una WTM, Strategic Review o Strategy Review:
 * los que tienen como Owner a alguien del equipo de la sesión (cada quien presenta lo suyo).
 * Si nadie del equipo es Owner de nada, se usan todos los de los scorecards del equipo.
 */
import { useMemo } from "react";
import { useMetis } from "@/lib/store";
import type { ElementReview, ElementType, Session, Traffic, User } from "@/lib/domain/types";
import type { useDeck } from "./useDeck";

export interface ReviewElement {
  esId: string;
  name: string;
  scope: string;
  type: ElementType;
  owner: User;
  value: string;
  target: string;
  traffic: Traffic;
  attainment: number | null;
  log?: string;
  /** Últimos meses (hasta 6) para ver la tendencia. */
  trend: { month: number; traffic: Traffic; value: string }[];
  review?: ElementReview;
}

export const inCompliance = (t: Traffic) => t === "outstanding" || t === "satisfactory";

export function useReviewElements(session: Session | undefined, deck: ReturnType<typeof useDeck>) {
  const s = useMetis();
  return useMemo(() => {
    if (!session || !deck) return [] as ReviewElement[];
    const ids = new Set(deck.people.map((p) => p.id));
    // un renglón por elemento-alcance; se evalúa con la meta del scorecard de su Owner si está ahí
    const byEs = new Map<string, { itemId: string; ownerItem: boolean }>();
    for (const p of deck.slides) {
      for (const k of p.kpis) {
        const mine = k.ownerId === p.user.id;
        const prev = byEs.get(k.esId);
        if (!prev || (mine && !prev.ownerItem)) byEs.set(k.esId, { itemId: k.id, ownerItem: mine });
      }
    }
    const all = [...byEs.entries()];
    const owned = all.filter(([esId]) => ids.has(s.esOf(esId).ownerUserId));
    const pick = owned.length ? owned : all;
    const order = new Map(deck.people.map((p, i) => [p.id, i]));
    const rank: Record<Traffic, number> = { minimum: 0, pending: 1, satisfactory: 2, outstanding: 3 };
    const reviews = (s.elementReviews ?? []).filter((r) => r.sessionId === session.id);

    const list: ReviewElement[] = [];
    for (const [esId, { itemId }] of pick) {
      const item = s.scorecardItems.find((i) => i.id === itemId);
      if (!item) continue;
      const es = s.esOf(esId);
      const el = s.elementOf(es.elementId);
      const ev = s.evaluate(item, deck.month);
      const r = s.results.find((x) => x.elementScopeId === esId && x.year === s.year && x.month === deck.month);
      const trend: ReviewElement["trend"] = [];
      for (let m = Math.max(1, deck.month - 5); m <= deck.month; m++) {
        const e = s.evaluate(item, m);
        trend.push({ month: m, traffic: e.traffic, value: s.fmt(e.value, el) });
      }
      list.push({
        esId, name: el.name, scope: s.scopeOf(es.scopeId).name, type: el.type, owner: s.userOf(es.ownerUserId),
        value: s.fmt(ev.value, el), target: s.fmt(item.targets.sat, el), traffic: ev.traffic, attainment: ev.attainment, log: r?.log,
        trend, review: reviews.find((x) => x.elementScopeId === esId),
      });
    }
    return list.sort((a, b) => (order.get(a.owner.id) ?? 99) - (order.get(b.owner.id) ?? 99)
      || (a.type === b.type ? 0 : a.type === "kpi" ? -1 : 1) || rank[a.traffic] - rank[b.traffic] || a.name.localeCompare(b.name));
  }, [s, session, deck]);
}
