/**
 * WTW · Operational Review: lo que se proyecta es la operación de cada persona, no sus indicadores.
 * Por colaborador: compromisos activos, los que se cerraron en la semana y las solicitudes de apoyo
 * (las que pidió y las que le pidieron). Los indicadores se revisan en la WTM (Business Performance Review).
 */
import type { Commitment, Session } from "@/lib/domain/types";
import { byDue, previousSession } from "./logic";

export interface WtwPerson {
  active: Commitment[];
  closed: Commitment[];
  /** Apoyos abiertos que esta persona pidió a alguien. */
  asked: Commitment[];
  /** Apoyos abiertos que le pidieron a esta persona. */
  owes: Commitment[];
}

const DAY = 86_400_000;

/** Desde cuándo cuenta «la semana»: la WTW anterior de la misma línea o, si no hay, 7 días antes. */
export function wtwSince(sessions: Session[], session: Session): string {
  const prev = previousSession(sessions, session);
  if (prev) return prev.scheduledAt;
  return new Date(new Date(session.scheduledAt).getTime() - 7 * DAY).toISOString();
}

/**
 * Compromisos de una persona para la WTW. Sólo cuenta lo aprobado (los borradores de esta sesión se
 * muestran aparte como «nuevos»).
 */
export function wtwPerson(commitments: Commitment[], userId: string, since: string): WtwPerson {
  const mine = commitments.filter((c) => c.approved);
  const active = mine.filter((c) => c.kind === "commitment" && c.ownerId === userId && c.status === "open").sort(byDue);
  const closed = mine
    .filter((c) => c.ownerId === userId && c.status !== "open" && (c.doneAt ?? "") >= since)
    .sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? ""));
  const asked = mine.filter((c) => c.kind === "support" && c.status === "open" && c.requestedBy === userId && c.ownerId !== userId).sort(byDue);
  const owes = mine.filter((c) => c.kind === "support" && c.status === "open" && c.ownerId === userId).sort(byDue);
  return { active, closed, asked, owes };
}

/** Todas las solicitudes de apoyo abiertas que involucran al equipo (para la lámina de apoyos). */
export function wtwSupports(commitments: Commitment[], teamIds: string[]): Commitment[] {
  const ids = new Set(teamIds);
  return commitments
    .filter((c) => c.approved && c.kind === "support" && c.status === "open" && (ids.has(c.ownerId) || (!!c.requestedBy && ids.has(c.requestedBy))))
    .sort(byDue);
}
