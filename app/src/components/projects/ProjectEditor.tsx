"use client";
/**
 * Editar proyecto (administrador o dueño): objetivo SMART, alcance, fechas, mecanismos de gestión
 * (SOLO reuniones: una sesión de la cadencia o una reunión propia) y tareas con responsable y fechas.
 * Cada tarea se guarda como un compromiso de su responsable ligado al proyecto: le aparece en
 * Compromisos y su avance llena el «% avance» del proyecto en el Scorecard.
 */
import { useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { CalendarDays, Plus, Trash2, X } from "lucide-react";
import { newId, useMetis } from "@/lib/store";
import { Avatar, Eyebrow } from "@/components/ui/primitives";
import { Dropdown, Modal } from "@/components/ui/motion";
import type { Commitment, Element, SessionKind } from "@/lib/domain/types";
import {
  FREQ_LABEL, MECH_MAX, OBJECTIVE_MAX, SCOPE_MAX, SESSION_MECH, sanitizeMechanisms, tasksOf,
  type Mechanism, type MeetingFreq,
} from "@/lib/domain/projects";

type Task = { id: string; title: string; ownerId: string; startDate: string; dueDate: string; isNew?: boolean };
type MechKind = SessionKind | "meeting";
const KIND_OPTS: { value: MechKind; label: string; hint?: string }[] = [
  ...(Object.keys(SESSION_MECH) as SessionKind[]).map((k) => ({ value: k, label: SESSION_MECH[k].label, hint: SESSION_MECH[k].text })),
  { value: "meeting", label: "Reunión propia", hint: "Con nombre y frecuencia" },
];

export function ProjectEditor({ el, onClose }: { el: Element; onClose: () => void }) {
  const s = useMetis();
  const me = s.userOf(s.currentUserId);
  const prev = s.projectDetails.find((x) => x.elementId === el.id);
  const original = useMemo(() => tasksOf(s.commitments, el.id), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [objective, setObjective] = useState(prev?.objective ?? "");
  const [scope, setScope] = useState(prev?.scope ?? "");
  const [start, setStart] = useState(prev?.startDate ?? "");
  const [end, setEnd] = useState(prev?.endDate ?? "");
  const [mechs, setMechs] = useState<Mechanism[]>(prev?.mechanisms ?? []);
  const [tasks, setTasks] = useState<Task[]>(original.filter((c) => c.status !== "cancelled").map((c) => ({ id: c.id, title: c.title, ownerId: c.ownerId, startDate: c.startDate ?? "", dueDate: c.dueDate ?? "" })));
  const [error, setError] = useState<string | null>(null);
  const people = useMemo(() => s.users.filter((u) => u.id && u.name).map((u) => ({ value: u.id, label: u.name, hint: u.title || undefined })), [s.users]);
  /** Cara del selector de persona: avatar y nombre, igual que en Compromisos. */
  const who = (id: string | null | undefined, prefix?: string) => {
    const u = s.userOf(id ?? "");
    return (
      <span className="flex min-w-0 flex-1 items-center gap-2">
        {u.id ? <Avatar initials={u.initials} size="sm" className="!h-5 !w-5 !text-[9px]" /> : <span className="h-5 w-5 shrink-0 rounded-full border border-dashed border-slate-300" />}
        <span className="truncate">{prefix}{u.id ? u.name : "Sin asignar"}</span>
      </span>
    );
  };
  const firstOwner = s.elementScopes.find((es) => es.elementId === el.id)?.ownerUserId ?? me.id;

  const patchTask = (id: string, p: Partial<Task>) => setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, ...p } : t)));
  const patchMech = (id: string, m: Mechanism) => setMechs((ms) => ms.map((x) => (x.id === id ? m : x)));
  const addMech = () => setMechs((ms) => [...ms, { id: newId(), kind: "wtw", leaderId: firstOwner }]);
  const addTask = () => setTasks((ts) => [...ts, { id: newId(), title: "", ownerId: firstOwner, startDate: "", dueDate: "", isNew: true }]);

  const save = () => {
    setError(null);
    if (start && end && end < start) return setError("La fecha de fin del proyecto no puede ser antes de la de inicio.");
    const live = tasks.filter((t) => t.title.trim());
    for (const t of live) {
      if (!t.dueDate) return setError(`Falta la fecha de fin de «${t.title.trim()}».`);
      if (t.startDate && t.startDate > t.dueDate) return setError(`En «${t.title.trim()}» el inicio es después del fin.`);
    }
    const bad = mechs.find((m) => m.kind === "meeting" && !m.name.trim());
    if (bad) return setError("Ponle nombre a cada reunión propia.");
    const r = s.upsertProjectDetails({
      id: prev?.id ?? newId(), elementId: el.id, objective: objective.trim().slice(0, OBJECTIVE_MAX), scope: scope.trim().slice(0, SCOPE_MAX),
      startDate: start || null, endDate: end || null, mechanisms: sanitizeMechanisms(mechs),
    });
    if (!r.ok) return setError(r.reason ?? "No se pudo guardar.");
    const now = new Date().toISOString();
    for (const t of live) {
      const old = original.find((c) => c.id === t.id);
      const next: Commitment = old
        ? { ...old, title: t.title.trim(), ownerId: t.ownerId, startDate: t.startDate || null, dueDate: t.dueDate }
        : { id: t.id, kind: "commitment", sessionId: null, ownerId: t.ownerId, requestedBy: null, title: t.title.trim(), dueDate: t.dueDate, startDate: t.startDate || null,
            status: "open", elementScopeId: null, approved: true, createdBy: me.id, createdAt: now, projectId: el.id };
      if (!old || old.title !== next.title || old.ownerId !== next.ownerId || (old.startDate ?? null) !== next.startDate || (old.dueDate ?? null) !== next.dueDate) s.upsertCommitment(next);
    }
    const keep = new Set(live.map((t) => t.id));
    for (const c of original) if (c.status !== "cancelled" && !keep.has(c.id)) s.removeCommitment(c.id);
    onClose();
  };

  return (
    <Modal onClose={onClose} label={`Editar ${el.name}`} size="lg" className="!max-w-4xl">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <Eyebrow>Editar proyecto</Eyebrow>
          <h2 className="mt-1 truncate text-lg font-semibold tracking-tight">{el.name}</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-ink hover:bg-slate-200"><X size={16} /></button>
      </div>

      <div className="mt-5 max-h-[66vh] space-y-7 overflow-y-auto pr-1">
        <Block title="Qué es">
          <label className="block">
            <span className="text-[12px] text-slate-500">Objetivo SMART · qué, cuánto y para cuándo</span>
            <textarea className="input mt-1 min-h-[72px]" maxLength={OBJECTIVE_MAX} value={objective} onChange={(e) => setObjective(e.target.value)}
              placeholder="Ej.: Operar el CEDIS al 100% con el nuevo WMS antes de diciembre, con 99.5% de exactitud de inventario." />
          </label>
          <label className="block">
            <span className="text-[12px] text-slate-500">Alcance · qué entra y qué no</span>
            <textarea className="input mt-1 min-h-[60px]" maxLength={SCOPE_MAX} value={scope} onChange={(e) => setScope(e.target.value)} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><span className="text-[12px] text-slate-500">Inicio</span><DateField label="Inicio del proyecto" value={start} max={end} onChange={setStart} className="mt-1 !py-2" /></div>
            <div><span className="text-[12px] text-slate-500">Fin</span><DateField label="Fin del proyecto" value={end} min={start} onChange={setEnd} className="mt-1 !py-2" /></div>
          </div>
        </Block>

        <Block title="Tareas" hint="Cada tarea le llega a su responsable en Compromisos. El avance del proyecto se calcula con ellas.">
          {tasks.length > 0 && (
            <div className="hidden grid-cols-[minmax(0,1fr)_176px_138px_138px_28px] gap-2 px-0.5 text-[11px] text-slate-400 sm:grid">
              <span>Tarea</span><span>Responsable</span><span>Inicio</span><span>Fin</span><span />
            </div>
          )}
          <ul className="space-y-2">
            {tasks.map((t) => (
              <li key={t.id} className="grid gap-2 rounded-xl border border-slate-100 p-2 sm:grid-cols-[minmax(0,1fr)_176px_138px_138px_28px] sm:items-center sm:border-0 sm:p-0">
                <input className="input !py-1.5" value={t.title} maxLength={200} placeholder="Qué se entrega" aria-label="Tarea" onChange={(e) => patchTask(t.id, { title: e.target.value })} autoFocus={t.isNew} />
                <Dropdown label="Responsable" className="input !py-1.5" value={t.ownerId} options={people} search face={who(t.ownerId)} menuMin={260} onChange={(v) => patchTask(t.id, { ownerId: v })} />
                <DateField label="Inicio" value={t.startDate} max={t.dueDate} onChange={(v) => patchTask(t.id, { startDate: v })} placeholder="Hito" compact />
                <DateField label="Fin" value={t.dueDate} min={t.startDate} onChange={(v) => patchTask(t.id, { dueDate: v })} compact />
                <button type="button" aria-label="Quitar tarea" onClick={() => setTasks((ts) => ts.filter((x) => x.id !== t.id))} className="grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-coral"><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
          <AddBtn onClick={addTask}>Agregar tarea</AddBtn>
          <p className="text-[11.5px] text-slate-400">Sin fecha de inicio, la tarea se ve como hito en el Gantt.</p>
        </Block>

        <Block title="Cómo se gestiona" hint="Solo reuniones: una sesión de la cadencia con su equipo o una reunión propia.">
          <ul className="space-y-2">
            {mechs.map((m) => (
              <li key={m.id} className="rounded-xl border border-slate-100 p-2.5">
                <div className="grid gap-2 sm:grid-cols-[190px_minmax(0,1fr)_28px] sm:items-center">
                  <Dropdown label="Tipo de reunión" className="input !py-1.5" value={m.kind} options={KIND_OPTS} menuMin={260} face={<span className="min-w-0 flex-1 truncate">{KIND_OPTS.find((o) => o.value === m.kind)?.label}</span>}
                    onChange={(k) => patchMech(m.id, k === "meeting" ? { id: m.id, kind: "meeting", name: "", freq: "weekly", participantIds: [] } : { id: m.id, kind: k, leaderId: m.kind === "meeting" ? firstOwner : m.leaderId ?? firstOwner })} />
                  {m.kind === "meeting" ? (
                    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_160px]">
                      <input className="input !py-1.5" placeholder="Nombre de la reunión" maxLength={80} value={m.name} aria-label="Nombre de la reunión" onChange={(e) => patchMech(m.id, { ...m, name: e.target.value })} />
                      <Dropdown label="Frecuencia" className="input !py-1.5" face={<span className="min-w-0 flex-1 truncate">{FREQ_LABEL[m.freq]}</span>} value={m.freq} options={(Object.keys(FREQ_LABEL) as MeetingFreq[]).map((f) => ({ value: f, label: FREQ_LABEL[f] }))} onChange={(f) => patchMech(m.id, { ...m, freq: f })} />
                    </div>
                  ) : (
                    <Dropdown label="Con el equipo de" className="input !py-1.5" value={m.leaderId ?? ""} options={people} search face={who(m.leaderId, "Con el equipo de ")} menuMin={260} onChange={(v) => patchMech(m.id, { ...m, leaderId: v })} />
                  )}
                  <button type="button" aria-label="Quitar mecanismo" onClick={() => setMechs((ms) => ms.filter((x) => x.id !== m.id))} className="grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-coral"><Trash2 size={14} /></button>
                </div>
                {m.kind === "meeting" && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {s.users.filter((u) => u.id && u.name).map((u) => {
                      const on = m.participantIds.includes(u.id);
                      return (
                        <button key={u.id} type="button" aria-pressed={on} onClick={() => patchMech(m.id, { ...m, participantIds: on ? m.participantIds.filter((x) => x !== u.id) : [...m.participantIds, u.id] })}
                          className={clsx("rounded-full px-2.5 py-1 text-[12px] transition-colors", on ? "bg-ink text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200")}>{u.name.split(" ")[0]}</button>
                      );
                    })}
                  </div>
                )}
              </li>
            ))}
          </ul>
          {mechs.length < MECH_MAX && <AddBtn onClick={addMech}>Agregar reunión</AddBtn>}
        </Block>
      </div>

      {error && <p role="alert" className="mt-4 rounded-xl bg-coral/10 px-3 py-2 text-[13px] text-coral">{error}</p>}
      <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
        <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
        <button type="button" className="btn-primary" onClick={save}>Guardar</button>
      </div>
    </Modal>
  );
}

function Block({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <div className="text-[13px] font-semibold text-ink">{title}</div>
        {hint && <p className="text-[12px] text-slate-400">{hint}</p>}
      </div>
      {children}
    </section>
  );
}
const AddBtn = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => (
  <button type="button" onClick={onClick} className="inline-flex items-center gap-1.5 rounded-full px-1 text-[12.5px] text-indigo hover:text-ink"><Plus size={14} /> {children}</button>
);

const MON = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const fmtDate = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${MON[m - 1]} ${y}`; };

/** Fecha con el mismo look que los selectores: «28 sep 2026» y, al dar clic, el calendario. */
function DateField({ value, onChange, label, min, max, placeholder = "Elegir fecha", className, compact }: {
  value: string; onChange: (v: string) => void; label: string; min?: string; max?: string; placeholder?: string; className?: string; compact?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const open = () => { const el = ref.current; if (!el) return; try { (el as HTMLInputElement & { showPicker?: () => void }).showPicker?.(); } catch { el.focus(); } };
  return (
    <span className={clsx("input group relative flex items-center gap-2 !py-1.5 transition-colors hover:border-slate-300", className)}>
      <button type="button" onClick={open} aria-label={`${label}: ${value ? fmtDate(value) : "sin fecha"}`} className="flex min-w-0 flex-1 items-center gap-2 text-left">
        <CalendarDays size={14} className="shrink-0 text-slate-400" />
        <span className={clsx("truncate tabular-nums", value ? "text-ink" : "text-slate-400")}>{value ? fmtDate(value) : placeholder}</span>
      </button>
      {value && <button type="button" aria-label={`Quitar ${label.toLowerCase()}`} onClick={() => onChange("")} className={clsx("shrink-0 text-slate-300 hover:text-ink", compact && "absolute right-1.5 rounded-full bg-white p-0.5 opacity-0 group-hover:opacity-100 focus:opacity-100")}><X size={12} /></button>}
      <input ref={ref} type="date" value={value} min={min || undefined} max={max || undefined} onChange={(e) => onChange(e.target.value)} tabIndex={-1} aria-hidden
        className="pointer-events-none absolute bottom-0 left-0 h-0 w-full opacity-0" />
    </span>
  );
}
