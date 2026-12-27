"use client";
/**
 * Compromisos · tablero de seguimiento (pestaña propia dentro de Ejecución). Cada compromiso lleva una
 * barra de avance que se llena con sus subcompromisos (o al cumplirlo, si no tiene). Una sola fuente (los compromisos aprobados) vista como
 * Tabla, Kanban o Calendario; los mismos filtros aplican a las tres y cualquier cambio se refleja al instante.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { CalendarDays, Columns3, Plus, Rows3, Search, Users, X } from "lucide-react";
import { newId, useMetis } from "@/lib/store";
import { Avatar } from "@/components/ui/primitives";
import { Modal, SelectMenu, ToggleBar } from "@/components/ui/motion";
import { Pct, QuickCapture } from "@/components/sessions/parts";
import type { Commitment } from "@/lib/domain/types";
import {
  BOARD_GROUPS, boardCounts, canWrite, complianceHistory, dueForGroup, filterBoard, groupBoard, groupOf,
  type BoardGroup, type BoardSort, type BoardStatus, type BoardType,
} from "@/lib/sessions/board";
import { canAddTask, newTask } from "@/lib/domain/projects";
import { compliance, teamOf } from "@/lib/sessions/logic";
import { StatCards, type Focus } from "./StatCards";
import { BoardTable } from "./BoardTable";
import { BoardCalendar, BoardKanban } from "./BoardViews";
import { DetailPanel } from "./DetailPanel";
import { ProjectTasks } from "./ProjectTasks";
import { BOARD_STATUS_UI, useStatuses } from "./ui";
import { useSteps } from "./Steps";
import { commitmentsWithStepOwners, groupSteps, overallProgress } from "@/lib/sessions/steps";

type View = "table" | "kanban" | "calendar";

const FOCUS_GROUPS: Record<Focus, BoardGroup[]> = {
  all: BOARD_GROUPS, history: BOARD_GROUPS, open: ["late", "week", "next"], late: ["late"], closed: ["closed"],
};

export function CommitmentsBoard() {
  const s = useMetis();
  const me = s.userOf(s.currentUserId);
  const team = useMemo(() => teamOf(s.users, me.id), [s.users, me.id]);
  const isLeader = team.length > 0;
  const statuses = useStatuses();

  const [tab, setTab] = useState<"mine" | "team">("mine");
  const [who, setWho] = useState<string>("all");
  const [view, setView] = useState<View>("table");
  const [focus, setFocus] = useState<Focus>("all");
  const [type, setType] = useState<BoardType>("all");
  const [status, setStatus] = useState<BoardStatus | "all">("all");
  const [sort, setSort] = useState<BoardSort>("due");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 4200); return () => clearTimeout(t); }, [toast]);
  const onError = useCallback((m: string) => setToast(m), []);
  const closePanel = useCallback(() => setOpenId(null), []);

  const today = useMemo(() => new Date(), []);
  const ownerIds = useMemo(() => (tab === "mine" ? [me.id] : who === "all" ? team.map((u) => u.id) : [who]), [tab, who, me.id, team]);
  const people = useMemo(() => new Set(ownerIds), [ownerIds]);
  const nameOf = useCallback((id: string | null | undefined) => (id ? s.userOf(id).name : ""), [s]);

  // base de la vista (persona + tipo) para las tarjetas; encima van búsqueda y estado
  const stepsOn = !!s.tenant.features?.stepDetails;
  const allStepsRaw = s.commitmentSteps;
  const viaSteps = useMemo(() => (stepsOn ? commitmentsWithStepOwners(allStepsRaw ?? [], people) : undefined), [stepsOn, allStepsRaw, people]);
  const base = useMemo(() => filterBoard(s.commitments, { people, type, viaSteps }, nameOf), [s.commitments, people, type, viaSteps, nameOf]);
  const list = useMemo(() => filterBoard(s.commitments, { people, type, viaSteps, query, status, sort }, nameOf), [s.commitments, people, type, viaSteps, query, status, sort, nameOf]);
  const visibleGroups = FOCUS_GROUPS[focus];
  const focused = useMemo(() => list.filter((c) => visibleGroups.includes(groupOf(c, today))), [list, visibleGroups, today]);
  // tareas de proyecto: en la tabla van en su propia sección, una tarjeta por proyecto
  const projectsOn = !!s.tenant.features?.projects;
  const projectTasks = useMemo(() => (projectsOn ? focused.filter((c) => c.projectId) : []), [projectsOn, focused]);
  const groups = useMemo(() => groupBoard(projectsOn ? list.filter((c) => !c.projectId) : list, today), [projectsOn, list, today]);

  const counts = boardCounts(base, today);
  const st = useSteps();
  const allSteps = s.commitmentSteps;
  const stepMap = useMemo(() => groupSteps(allSteps ?? []), [allSteps]);
  const openList = useMemo(() => base.filter((c) => c.status === "open"), [base]);
  const avance = overallProgress(openList, stepMap);
  const comp = compliance(s.commitments, { from: new Date(today.getTime() - 28 * 86_400_000), to: today, today, ownerIds });
  const history = useMemo(() => complianceHistory(s.commitments, ownerIds, today, 8), [s.commitments, ownerIds, today]);

  const defaultOwner = tab === "team" ? (who !== "all" ? who : team[0]?.id ?? me.id) : me.id;
  const quickAdd = (group: BoardGroup, title: string, ownerId: string) => {
    const c: Commitment = {
      id: newId(), kind: "commitment", sessionId: null, ownerId, requestedBy: null, title, dueDate: dueForGroup(group, today),
      status: "open", elementScopeId: null, approved: true, createdBy: me.id, createdAt: new Date().toISOString(),
    };
    if (!canWrite(c, me, s.users, s.sessions, s.elementScopes)) { onError("Solo puedes crear compromisos para ti o para tu equipo."); return; }
    s.upsertCommitment(c);
  };
  const filtersOn = type !== "all" || status !== "all" || query.trim() !== "" || focus !== "all";
  const addTask = (projectId: string, t: { title: string; ownerId: string; dueDate: string }) => {
    const el = s.elementOf(projectId);
    if (!canAddTask(me, el, s.elementScopes, s.commitments, s.commitmentSteps)) { onError("Solo quienes participan en el proyecto pueden agregarle tareas."); return; }
    s.upsertCommitment(newTask(projectId, { id: newId(), ...t }, me.id));
    // si no va a verse en esta lista, se avisa que sí quedó
    if (!people.has(t.ownerId)) setToast(`Tarea agregada para ${s.userOf(t.ownerId).name}. La verá en sus Compromisos.`);
    else if (filtersOn) setToast("Tarea agregada. Si no la ves, limpia los filtros.");
  };
  const clear = () => { setType("all"); setStatus("all"); setQuery(""); setFocus("all"); };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {isLeader && (<>
          <ToggleBar label="Ver compromisos" value={tab} onChange={(v) => { setTab(v); setWho("all"); }} options={[{ value: "mine", label: "Mis compromisos" }, { value: "team", label: "Mi equipo" }]} />
          {tab === "team" && (
            <div className="flex flex-wrap gap-1">
              <Pill active={who === "all"} onClick={() => setWho("all")}><Users size={13} /> Todos</Pill>
              {team.map((u) => <Pill key={u.id} active={who === u.id} onClick={() => setWho(u.id)}><Avatar initials={u.initials} size="sm" className="!h-4 !w-4 !text-[8px]" /> {u.name.split(" ")[0]}</Pill>)}
            </div>
          )}
        </>)}
        <button className="btn-primary ml-auto" onClick={() => setAdding(true)}><Plus size={16} /> Nuevo compromiso</button>
      </div>

      <StatCards focus={focus} onFocus={setFocus} cards={[
        { key: "open", label: "Abiertos", value: counts.open,
          sub: counts.open ? `Avance ${avance.pct}%${counts.supports ? ` · ${counts.supports} apoyo${counts.supports === 1 ? "" : "s"}` : ""}` : "Pendientes por cumplir",
          bar: st.enabled && counts.open ? avance.pct : undefined },
        { key: "late", label: "Vencidos", value: counts.late, sub: counts.late ? "Ciérralos o renegocia la fecha" : "Todo a tiempo", tone: counts.late ? "text-coral" : undefined },
        { key: "history", label: "Cumplimiento 4 semanas", value: <Pct value={comp.pct} />, sub: comp.total ? `${comp.done} de ${comp.total} · ver historial` : "Ver historial" },
        { key: "closed", label: "Cerrados", value: counts.closed, sub: "Cumplidos, no cumplidos o cancelados" },
      ]} />

      <div className="fold" data-open={focus === "history" ? "1" : "0"}>
        <div><History weeks={history} /></div>
      </div>

      {/* barra de herramientas */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <label className="relative flex min-w-[12rem] flex-1 items-center sm:max-w-xs">
          <Search size={15} className="pointer-events-none absolute left-3 text-slate-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar compromiso o persona" aria-label="Buscar"
            className="input !h-9 w-full !rounded-full !pl-9 text-sm" />
          {query && <button type="button" aria-label="Limpiar búsqueda" onClick={() => setQuery("")} className="absolute right-2.5 text-slate-400 hover:text-ink"><X size={14} /></button>}
        </label>
        <SelectMenu label="Tipo" align="left" value={type} onChange={setType} options={[
          { value: "all", label: "Todo" }, { value: "commitments", label: "Compromisos" }, { value: "asked", label: "Apoyos solicitados" }, { value: "received", label: "Apoyos recibidos" },
        ]} />
        <SelectMenu label="Estado" align="left" value={status} onChange={setStatus} options={[{ value: "all", label: "Todos los estados" }, ...statuses.map((k) => ({ value: k, label: BOARD_STATUS_UI[k].label }))]} />
        {view === "table" && (
          <SelectMenu label="Ordenar" align="left" value={sort} onChange={setSort} options={[
            { value: "due", label: "Por fecha" }, { value: "status", label: "Por estado" }, { value: "owner", label: "Por responsable" }, { value: "recent", label: "Más recientes" }, { value: "title", label: "Alfabético" },
          ]} />
        )}
        {filtersOn && <button type="button" onClick={clear} className="rounded-full px-2.5 py-1.5 text-xs text-slate-500 transition-colors hover:bg-slate-100 hover:text-ink">Limpiar filtros</button>}
        <ToggleBar className="ml-auto" size="sm" label="Vista" value={view} onChange={setView} options={[
          { value: "table", label: <span className="inline-flex items-center gap-1.5"><Rows3 size={14} />Tabla</span> },
          { value: "kanban", label: <span className="inline-flex items-center gap-1.5"><Columns3 size={14} />Kanban</span> },
          { value: "calendar", label: <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} />Calendario</span> },
        ]} />
      </div>

      <div className="mt-3" key={view}>
        <div className="page-in">
          {view === "table" && (
            <BoardTable groups={groups} visible={visibleGroups} onOpen={setOpenId} onQuickAdd={quickAdd} onError={onError}
              defaultOwner={defaultOwner} showQuick={type === "all" || type === "commitments"}
              filtered={filtersOn && focus !== "history"} onNew={() => setAdding(true)} onClear={clear} />
          )}
          {view === "table" && <ProjectTasks list={projectTasks} onOpen={setOpenId} onError={onError} onAdd={addTask} defaultOwner={tab === "team" && who !== "all" ? who : me.id} />}
          {view === "kanban" && <BoardKanban list={focused} onOpen={setOpenId} onError={onError} />}
          {view === "calendar" && <BoardCalendar list={focused} onOpen={setOpenId} onError={onError} />}
        </div>
      </div>

      {openId && <DetailPanel id={openId} onClose={closePanel} onError={onError} />}

      {adding && (
        <Modal onClose={() => setAdding(false)} label="Nuevo compromiso" size="lg">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Nuevo compromiso</h2>
            <button type="button" className="btn-ghost !px-2.5 !py-1.5" aria-label="Cerrar" onClick={() => setAdding(false)}><X size={16} /></button>
          </div>
          <QuickCapture autoFocus withSteps people={[me, ...team]} defaultOwnerId={defaultOwner} approved onAdded={() => setAdding(false)} />
          <p className="mt-2 text-xs text-slate-400">El vínculo con un indicador es opcional. Se revisará en la siguiente sesión.</p>
        </Modal>
      )}

      {toast && (
        <div role="status" className="menu-pop fixed bottom-6 left-1/2 z-[70] flex max-w-md -translate-x-1/2 items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-white">
          {toast}<button type="button" aria-label="Cerrar aviso" onClick={() => setToast(null)} className="text-white/60 hover:text-white"><X size={14} /></button>
        </div>
      )}
    </>
  );
}

function History({ weeks }: { weeks: ReturnType<typeof complianceHistory> }) {
  const fmt = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("es-MX", { day: "numeric", month: "short" });
  return (
    <div className="card mt-3 px-5 py-4">
      <div className="mb-3 flex items-baseline justify-between">
        <span className="text-sm font-semibold">Cumplimiento por semana</span>
        <span className="text-xs text-slate-400">Cumplidos entre los que vencían cada semana</span>
      </div>
      <div className="grid h-36 grid-cols-8 items-end gap-2 sm:gap-4">
        {weeks.map((w) => (
          <div key={w.from} className="flex h-full flex-col items-center justify-end gap-1.5" title={`${fmt(w.from)} – ${fmt(w.to)}: ${w.done} de ${w.total}`}>
            <span className="text-xs tabular-nums"><Pct value={w.pct} /></span>
            <div className="relative w-full max-w-[44px] flex-1 overflow-hidden rounded-lg bg-slate-100">
              <div className={clsx("absolute inset-x-0 bottom-0 rounded-lg transition-[height] duration-700", w.pct === null ? "bg-transparent" : w.pct >= 85 ? "bg-mint" : w.pct >= 70 ? "bg-amber" : "bg-coral")}
                style={{ height: `${w.pct ?? 0}%` }} />
            </div>
            <span className="text-[10.5px] text-slate-400">{fmt(w.from)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className={clsx("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs transition", active ? "bg-ink text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50")}>{children}</button>;
}
