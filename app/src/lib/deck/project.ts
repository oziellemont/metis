/**
 * Presentación al día de un proyecto (para consulta de todos desde el Mapa de alineación).
 * Función pura: con los mismos datos, las mismas láminas. Nada se escribe a mano: objetivo, alcance,
 * fechas, avance, mecanismos y tareas salen de la ficha y de los compromisos ligados al proyecto.
 *
 *   Portada · De qué trata · Cómo va · Gantt · Cómo se gestiona · Lo que sigue · Cierre
 */
import type { Commitment, CommitmentStep, Element, User } from "@/lib/domain/types";
import {
  expectedProgress, ganttModel, mechanismSub, mechanismTitle, paceOf, PACE_LABEL, projectProgress, rangeLabel, tasksOf,
  type ProjectDetails,
} from "@/lib/domain/projects";
import { progressOf } from "@/lib/sessions/steps";
import { fit, longDate, plain } from "./text";
import type { Deck, DeckSlide, GanttData } from "./types";

export interface ProjectDeckInput {
  element: Pick<Element, "id" | "name" | "num">;
  laeName?: string;
  details?: ProjectDetails | null;
  commitments: Commitment[];
  steps: CommitmentStep[];
  users: Pick<User, "id" | "name">[];
  ownerIds: string[];
  now?: Date;
}

const first = (n: string) => n.split(" ")[0] || n;
const short = (iso: string) => rangeLabel(iso, null).replace(/^Desde /, "");

/** Datos del Gantt para la lámina (y para la ventana «Ver Gantt»). */
export function projectGantt(tasks: Commitment[], stepsById: Map<string, CommitmentStep[]>, details: ProjectDetails | null | undefined, nameOf: (id: string) => string, today: Date): GanttData | null {
  const g = ganttModel(tasks.filter((c) => c.status !== "cancelled"), stepsById, { startDate: details?.startDate, endDate: details?.endDate, today });
  if (!g) return null;
  return {
    months: g.months, today: g.today,
    bars: g.bars.map((b) => ({
      id: b.id, title: b.title, left: b.left, width: b.width, pct: b.pct, late: b.late, done: b.status === "done", milestone: b.milestone,
      sub: `${first(nameOf(b.ownerId))} · ${b.milestone ? short(b.end) : rangeLabel(b.start, b.end)}`,
    })),
  };
}

export function buildProjectDeck(x: ProjectDeckInput): Deck {
  const now = x.now ?? new Date();
  const nameOf = (id: string) => x.users.find((u) => u.id === id)?.name ?? "Sin responsable";
  const stepsById = new Map<string, CommitmentStep[]>();
  for (const s of x.steps) { const a = stepsById.get(s.commitmentId); if (a) a.push(s); else stepsById.set(s.commitmentId, [s]); }
  const tasks = tasksOf(x.commitments, x.element.id);
  const prog = projectProgress(tasks, stepsById, now);
  const d = x.details ?? null;
  const expected = expectedProgress(d?.startDate, d?.endDate, now);
  const pace = paceOf(prog.pct, expected);
  const name = plain(x.element.name);
  const owners = x.ownerIds.map((id) => nameOf(id));
  const cut = `Actualizado al ${longDate(now, "es")}.`;
  const slides: DeckSlide[] = [];

  slides.push({
    t: "cover", label: "Portada", photo: "monterrey-sierra",
    kicker: ["Proyecto", x.element.num ? `#${x.element.num}` : "", x.laeName ? `· ${plain(x.laeName)}` : ""].filter(Boolean).join(" "),
    title: `**${fit(name, 70)}**`,
    subtitle: d?.startDate || d?.endDate ? rangeLabel(d?.startDate, d?.endDate) : undefined,
    meta: [owners.length ? `Responsable: ${owners.join(", ")}` : "", cut].filter(Boolean).join(" · "),
  });

  slides.push(d?.objective
    ? { t: "statement", label: "De qué trata", kicker: "De qué trata", title: fit(plain(d.objective), 220), body: d.scope ? `Alcance: ${fit(plain(d.scope), 420)}` : undefined }
    : { t: "statement", label: "De qué trata", kicker: "De qué trata", title: "Aún **sin ficha.**", body: "El responsable del proyecto todavía no ha escrito el objetivo ni el alcance." });

  if (prog.pct !== null) {
    const done = prog.total ? Math.round((prog.done / prog.total) * 100) : 0;
    slides.push({
      t: "index", label: "Cómo va", kicker: "Cómo va",
      title: pace === "behind" ? "Va **atrasado.**" : pace === "ahead" ? "Va **adelantado.**" : pace === "on" ? "Va **a tiempo.**" : "Así **avanza.**",
      score: prog.pct, scoreLabel: "% de avance", level: PACE_LABEL[pace],
      dims: [
        { name: "Avance real", pct: prog.pct, weak: false },
        ...(expected !== null ? [{ name: "Esperado a hoy", pct: expected, weak: pace === "behind" }] : []),
        { name: `Tareas cumplidas (${prog.done} de ${prog.total})`, pct: done, weak: false },
      ],
      source: `El avance es el promedio de sus tareas.${prog.late ? ` ${prog.late} tarea${prog.late === 1 ? "" : "s"} vencida${prog.late === 1 ? "" : "s"}.` : ""} ${cut}`,
    });
  } else {
    slides.push({ t: "statement", label: "Cómo va", kicker: "Cómo va", title: "Aún **sin tareas.**", body: "En cuanto se carguen las tareas con sus responsables y fechas, el avance se calcula solo." });
  }

  const gantt = projectGantt(tasks, stepsById, d, nameOf, now);
  if (gantt && gantt.bars.length) {
    slides.push({ t: "gantt", label: "Gantt", kicker: "Plan de trabajo", title: "Las tareas **en el tiempo.**", gantt, source: `Cada barra va del inicio al fin de la tarea; el relleno es su avance. ${cut}` });
  }

  const mechs = d?.mechanisms ?? [];
  if (mechs.length) {
    slides.push({
      t: "blocks", label: "Gestión", kicker: "Cómo se gestiona", title: "Dónde se **revisa.**",
      blocks: mechs.slice(0, 6).map((m) => ({ label: mechanismTitle(m), text: [mechanismSub(m, nameOf), m.note].filter(Boolean).join("\n") })),
    });
  }

  const open = tasks.filter((c) => c.status === "open")
    .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"))
    .slice(0, 6);
  if (open.length) {
    slides.push({
      t: "grid", label: "Lo que sigue", kicker: "Lo que sigue", title: "Lo que **viene.**",
      items: open.map((c) => {
        const pct = progressOf(c, stepsById.get(c.id) ?? []).pct;
        const late = c.dueDate && c.dueDate < now.toISOString().slice(0, 10);
        return { title: fit(plain(c.title), 70), text: `${first(nameOf(c.ownerId))} · ${c.dueDate ? `${late ? "venció" : "vence"} ${short(c.dueDate)}` : "sin fecha"} · ${pct}%` };
      }),
      source: cut,
    });
  }

  slides.push({
    t: "closing", label: "Cierre", photo: "cumbre-nevada", kicker: name,
    title: prog.pct !== null ? `Hoy va al **${prog.pct}%.**` : "Listo para **arrancar.**",
    body: prog.pct !== null ? `${prog.done} de ${prog.total} tareas cumplidas${d?.endDate ? ` · termina el ${short(d.endDate)}` : ""}.` : undefined,
    signature: `mêtis · ${cut}`,
  });

  return { id: `project-${x.element.id}`, kind: "project", name: `${name} · presentación`, lang: "es", cutoff: now.toISOString(), slides };
}
