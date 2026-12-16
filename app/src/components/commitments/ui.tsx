"use client";
/**
 * Piezas del tablero de compromisos: estado (pastilla y selector de un clic), responsable,
 * fecha con el calendario nativo y vínculo estratégico. Todas respetan permisos (espejo de RLS).
 */
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import { Ban, CheckCircle2, ChevronDown, Circle, CircleDashed, MinusCircle, Search, Target, XCircle, FolderKanban } from "lucide-react";
import { useMetis } from "@/lib/store";
import { Avatar } from "@/components/ui/primitives";
import { MenuItem, PopMenu } from "@/components/ui/motion";
import type { Commitment, User } from "@/lib/domain/types";
import { BASE_STATUSES, BOARD_STATUSES, applyBoardStatus, boardStatus, canWrite, type BoardStatus } from "@/lib/sessions/board";
import { commitmentState, dueLabel } from "@/lib/sessions/logic";

export const BOARD_STATUS_UI: Record<BoardStatus, { label: string; tone: string; dot: string; icon: React.ElementType }> = {
  open: { label: "Abierto", tone: "bg-slate-100 text-slate-600", dot: "bg-slate-400", icon: Circle },
  in_progress: { label: "En curso", tone: "bg-amber-soft text-[#9A5B00]", dot: "bg-amber", icon: CircleDashed },
  blocked: { label: "Bloqueado", tone: "bg-coral-soft text-coral", dot: "bg-coral", icon: Ban },
  done: { label: "Cumplido", tone: "bg-mint-soft text-[#0B7F59]", dot: "bg-mint", icon: CheckCircle2 },
  missed: { label: "No cumplido", tone: "bg-coral-soft text-coral", dot: "bg-coral", icon: XCircle },
  cancelled: { label: "Cancelado", tone: "bg-slate-100 text-slate-400", dot: "bg-slate-300", icon: MinusCircle },
};

/** Estados disponibles (En curso y Bloqueado requieren la migración 0027). */
export function useStatuses(): BoardStatus[] {
  const s = useMetis();
  return s.tenant.features?.commitmentBoard ? BOARD_STATUSES : BASE_STATUSES;
}

/** Permisos y guardado seguro: nunca deja un compromiso en un estado que el usuario ya no podría guardar. */
export function useBoard() {
  const s = useMetis();
  const me = s.userOf(s.currentUserId);
  const can = useCallback((c: Commitment) => canWrite(c, me, s.users, s.sessions), [me, s.users, s.sessions]);
  const save = useCallback((next: Commitment): string | null => {
    if (!canWrite(next, me, s.users, s.sessions)) return "Con ese cambio ya no tendrías permiso para guardarlo. Pide a su jefe o al administrador que lo haga.";
    s.upsertCommitment(next);
    return null;
  }, [me, s]);
  return { me, can, save };
}

export function StatusPill({ st, size = "md", className }: { st: BoardStatus; size?: "sm" | "md"; className?: string }) {
  const ui = BOARD_STATUS_UI[st];
  const Icon = ui.icon;
  return (
    <span className={clsx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-medium", size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs", ui.tone, className)}>
      <Icon size={size === "sm" ? 11 : 12} strokeWidth={2.4} />{ui.label}
    </span>
  );
}

/** Estado con un clic: abre el menú de estados que nace de la pastilla. */
export function StatusPicker({ c, onError, full = false }: { c: Commitment; onError?: (m: string) => void; full?: boolean }) {
  const { can, save } = useBoard();
  const statuses = useStatuses();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const st = boardStatus(c);
  const editable = can(c);
  if (!editable) return <StatusPill st={st} />;
  return (
    <div className={clsx("relative", full && "w-full")}>
      <button ref={btn} type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} aria-label={`Estado: ${BOARD_STATUS_UI[st].label}. Cambiar`}
        className={clsx("group/st inline-flex items-center rounded-full transition hover:brightness-[.97]", full && "w-full")}>
        <StatusPill st={st} className={clsx(full && "w-full justify-center")} />
      </button>
      <PopMenu open={open} onClose={close} anchor={btn} label="Cambiar estado" className="left-0 top-full mt-1.5 w-48">
        {statuses.map((k) => {
          const ui = BOARD_STATUS_UI[k];
          return (
            <button key={k} type="button" role="menuitem" onClick={() => { const err = save(applyBoardStatus(c, k)); if (err) onError?.(err); setOpen(false); }}
              className={clsx("flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-slate-100", k === st && "font-medium")}>
              <span className={clsx("h-2 w-2 shrink-0 rounded-full", ui.dot)} />
              <span className="flex-1">{ui.label}</span>
              {k === st && <CheckCircle2 size={14} className="text-ink" />}
            </button>
          );
        })}
      </PopMenu>
    </div>
  );
}

/** Personas a quienes se puede asignar: tú, tu equipo, tu jefe y luego el resto de la empresa. */
export function usePeopleOptions(): User[] {
  const s = useMetis();
  const me = s.userOf(s.currentUserId);
  return useMemo(() => {
    const first = [me, ...s.users.filter((u) => u.managerId === me.id), ...(me.managerId ? s.users.filter((u) => u.id === me.managerId) : [])];
    const seen = new Set(first.map((u) => u.id));
    return [...first, ...s.users.filter((u) => !seen.has(u.id)).sort((a, b) => a.name.localeCompare(b.name, "es"))].filter((u) => u.id);
  }, [s.users, me]);
}

/** Selector de persona con búsqueda (responsable o quien solicita). */
export function PersonPicker({ value, onChange, disabled, label, compact = false, align = "left" }: {
  value: string | null | undefined; onChange: (id: string) => void; disabled?: boolean; label: string; compact?: boolean; align?: "left" | "right";
}) {
  const s = useMetis();
  const people = usePeopleOptions();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const btn = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => { setOpen(false); setQ(""); }, []);
  const cur = value ? s.userOf(value) : null;
  const list = q ? people.filter((u) => u.name.toLowerCase().includes(q.toLowerCase())) : people;
  const face = (
    <span className="inline-flex min-w-0 items-center gap-2">
      {cur && cur.id ? <Avatar initials={cur.initials} size="sm" className="!h-6 !w-6 !text-[10px]" /> : <span className="h-6 w-6 rounded-full border border-dashed border-slate-300" />}
      <span className="truncate text-sm">{cur && cur.id ? (compact ? cur.name.split(" ")[0] : cur.name) : "Sin asignar"}</span>
    </span>
  );
  if (disabled) return <span className="inline-flex min-w-0 items-center">{face}</span>;
  return (
    <div className="relative min-w-0">
      <button ref={btn} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}
        className="-mx-1.5 inline-flex max-w-full items-center gap-1 rounded-lg px-1.5 py-1 transition-colors hover:bg-slate-100">
        {face}
      </button>
      <PopMenu open={open} onClose={close} anchor={btn} label={label} className={clsx("top-full mt-1 w-64", align === "right" ? "right-0" : "left-0")}>
        <div className="flex items-center gap-2 border-b border-slate-100 px-2.5 pb-2 pt-1">
          <Search size={14} className="text-slate-400" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar persona" aria-label="Buscar persona" className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400" />
        </div>
        <div className="max-h-64 overflow-y-auto pt-1">
          {list.map((u) => (
            <MenuItem key={u.id} selected={u.id === value} onClick={() => { onChange(u.id); close(); }}>
              <span className="inline-flex items-center gap-2"><Avatar initials={u.initials} size="sm" className="!h-5 !w-5 !text-[9px]" />{u.name}{u.id === s.currentUserId && <span className="text-xs text-slate-400">(tú)</span>}</span>
            </MenuItem>
          ))}
          {!list.length && <div className="px-3 py-2 text-sm text-slate-400">Sin resultados</div>}
        </div>
      </PopMenu>
    </div>
  );
}

/** Fecha límite: texto corto y, al dar clic, el calendario del sistema. Rojo si ya venció. */
export function DatePick({ c, value, onChange, disabled, className }: {
  c?: Pick<Commitment, "status" | "dueDate">; value: string | null | undefined; onChange: (v: string | null) => void; disabled?: boolean; className?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const late = c ? commitmentState(c, new Date()) === "late" : false;
  const label = <span className={clsx("whitespace-nowrap text-sm tabular-nums", !value ? "text-slate-400" : late ? "font-medium text-coral" : "text-ink")}>{dueLabel(value, new Date())}</span>;
  if (disabled) return <span className={className}>{label}</span>;
  const openPicker = () => {
    const el = ref.current;
    if (!el) return;
    try { (el as HTMLInputElement & { showPicker?: () => void }).showPicker?.(); } catch { el.focus(); }
  };
  return (
    <span className={clsx("relative inline-flex", className)}>
      <button type="button" onClick={openPicker} aria-label="Cambiar fecha límite" className="-mx-1.5 rounded-lg px-1.5 py-1 transition-colors hover:bg-slate-100">{label}</button>
      <input ref={ref} type="date" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} tabIndex={-1} aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full opacity-0" />
    </span>
  );
}

/** Texto del vínculo estratégico: «KPI · alcance» con su LAE y objetivo. */
export function useStrategic() {
  const s = useMetis();
  return useCallback((esId: string | null | undefined) => {
    if (!esId) return null;
    const es = s.esOf(esId);
    if (!es.id) return null;
    const el = s.elementOf(es.elementId);
    const lae = el.laeId ? s.laeOf(el.laeId) : null;
    const obj = lae?.objectiveId ? s.objectives.find((o) => o.id === lae.objectiveId) : undefined;
    return { es, el, scope: s.scopeOf(es.scopeId), lae: lae && lae.id ? lae : null, objective: obj ?? null, type: el.type };
  }, [s]);
}

/** Selector del vínculo estratégico (indicador o proyecto en un alcance). Opcional. */
export function StrategicPicker({ value, onChange, disabled, ownerId }: { value: string | null | undefined; onChange: (id: string | null) => void; disabled?: boolean; ownerId?: string }) {
  const s = useMetis();
  const info = useStrategic()(value);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const btn = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => { setOpen(false); setQ(""); }, []);
  const options = useMemo(() => {
    const all = s.elementScopes.map((es) => ({ es, el: s.elementOf(es.elementId), scope: s.scopeOf(es.scopeId) })).filter((o) => o.el.id);
    // primero los de la persona responsable
    return all.sort((a, b) => Number(b.es.ownerUserId === ownerId) - Number(a.es.ownerUserId === ownerId) || a.el.name.localeCompare(b.el.name, "es"));
  }, [s, ownerId]);
  const list = q ? options.filter((o) => `${o.el.name} ${o.scope.name}`.toLowerCase().includes(q.toLowerCase())) : options;
  const face: ReactNode = info ? (
    <span className="inline-flex min-w-0 items-center gap-2 text-sm">
      {info.type === "project" ? <FolderKanban size={14} className="shrink-0 text-indigo" /> : <Target size={14} className="shrink-0 text-indigo" />}
      <span className="truncate">{info.el.name} <span className="text-slate-400">· {info.scope.name}</span></span>
    </span>
  ) : <span className="text-sm text-slate-400">Sin vínculo</span>;
  if (disabled) return face as React.ReactElement;
  return (
    <div className="relative min-w-0">
      <button ref={btn} type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} aria-label="Vínculo estratégico"
        className="-mx-1.5 inline-flex max-w-full items-center gap-1 rounded-lg px-1.5 py-1 transition-colors hover:bg-slate-100">
        {face}<ChevronDown size={13} className="shrink-0 text-slate-400" />
      </button>
      <PopMenu open={open} onClose={close} anchor={btn} label="Vínculo estratégico" className="right-0 top-full mt-1 w-80">
        <div className="flex items-center gap-2 border-b border-slate-100 px-2.5 pb-2 pt-1">
          <Search size={14} className="text-slate-400" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar indicador o proyecto" aria-label="Buscar indicador o proyecto" className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400" />
        </div>
        <div className="max-h-72 overflow-y-auto pt-1">
          {value && <MenuItem onClick={() => { onChange(null); close(); }}>Quitar vínculo</MenuItem>}
          {list.slice(0, 80).map((o) => (
            <MenuItem key={o.es.id} icon={o.el.type === "project" ? FolderKanban : Target} selected={o.es.id === value} onClick={() => { onChange(o.es.id); close(); }}>
              {o.el.name} <span className="text-slate-400">· {o.scope.name}</span>
            </MenuItem>
          ))}
          {!list.length && <div className="px-3 py-2 text-sm text-slate-400">Sin resultados</div>}
        </div>
      </PopMenu>
    </div>
  );
}
