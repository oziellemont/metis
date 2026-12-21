"use client";
/**
 * Piezas compartidas de Sesiones y Compromisos: fila de compromiso con check de un clic,
 * captura rápida (compromiso o solicitud de apoyo) y chips de estado.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Check, HandHelping, MoreHorizontal, Plus, Target, Trash2, Undo2, X } from "lucide-react";
import { newId, useMetis } from "@/lib/store";
import { Avatar } from "@/components/ui/primitives";
import { Dropdown, MenuItem, PopMenu, ToggleBar } from "@/components/ui/motion";
import { esOptions } from "@/components/ui/esOptions";
import { burst } from "@/components/ui/feedback";
import type { Commitment, User } from "@/lib/domain/types";
import { commitmentState, defaultDue, dueLabel, withStatus, type CommitmentState } from "@/lib/sessions/logic";
import { STEP_MAX, cleanStepTitle } from "@/lib/sessions/steps";

export const STATE_UI: Record<CommitmentState, { label: string; tone: string; dark: string }> = {
  open: { label: "Abierto", tone: "bg-slate-100 text-slate-600", dark: "bg-white/10 text-white/80" },
  late: { label: "Vencido", tone: "bg-coral-soft text-coral", dark: "bg-coral/20 text-[#FF9AA0]" },
  done: { label: "Cumplido", tone: "bg-mint-soft text-ink", dark: "bg-mint/20 text-mint-light" },
  missed: { label: "No cumplido", tone: "bg-amber-soft text-amber", dark: "bg-amber/20 text-amber" },
  cancelled: { label: "Cancelado", tone: "bg-slate-100 text-slate-400 line-through", dark: "bg-white/5 text-white/40 line-through" },
};

export function StateChip({ c, dark = false }: { c: Pick<Commitment, "status" | "dueDate">; dark?: boolean }) {
  const st = commitmentState(c, new Date());
  return <span className={clsx("chip", dark ? STATE_UI[st].dark : STATE_UI[st].tone)}>{STATE_UI[st].label}</span>;
}

/** ¿Puede el usuario actual cambiar el estado de este compromiso? */
export function useCanEditCommitment() {
  const s = useMetis();
  const me = s.userOf(s.currentUserId);
  return (c: Commitment) => {
    if (me.role === "admin") return true;
    if (c.ownerId === me.id || c.createdBy === me.id || c.requestedBy === me.id) return true;
    if (s.userOf(c.ownerId).managerId === me.id) return true;
    const ses = c.sessionId ? s.sessions.find((x) => x.id === c.sessionId) : undefined;
    return ses?.leaderId === me.id;
  };
}

export function CommitmentRow({ c, showOwner = true, dark = false, compact = false, onDelete }: {
  c: Commitment; showOwner?: boolean; dark?: boolean; compact?: boolean; onDelete?: () => void;
}) {
  const s = useMetis();
  const canEdit = useCanEditCommitment()(c);
  const [menu, setMenu] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setMenu(false), []);

  const st = commitmentState(c, new Date());
  const done = c.status === "done";
  const closed = c.status !== "open";
  const owner = s.userOf(c.ownerId);
  const kpi = c.elementScopeId ? s.elementOf(s.esOf(c.elementScopeId).elementId) : null;
  const checkBtn = useRef<HTMLButtonElement>(null);
  const [cheer, setCheer] = useState(0);
  const set = (status: Commitment["status"]) => {
    if (status === "done" && c.status !== "done") { burst(checkBtn.current); setCheer((n) => n + 1); }
    s.upsertCommitment(withStatus(c, status)); setMenu(false);
  };

  return (
    <div key={cheer ? "c" + cheer : undefined} className={clsx("group flex items-start gap-3 rounded-lg", compact ? "py-2" : "py-2.5", cheer > 0 && done && !dark && "row-done")}>
      <button
        ref={checkBtn}
        type="button"
        disabled={!canEdit}
        onClick={() => set(done ? "open" : "done")}
        title={done ? "Reabrir" : "Marcar como cumplido"}
        aria-label={done ? "Reabrir compromiso" : "Marcar como cumplido"}
        className={clsx(
          "tap mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border-2",
          done ? (dark ? "border-white bg-white text-ink" : "border-ink bg-ink text-white") : st === "missed" ? "border-amber bg-amber/10 text-amber" : dark ? "border-white/40 hover:border-white" : "border-slate-300 hover:border-ink",
          !canEdit && "cursor-default opacity-60",
        )}
      >
        {done ? <span key={cheer} className={clsx("grid place-items-center", cheer > 0 && "check-pop")}><Check size={13} strokeWidth={3} /></span> : st === "missed" ? <X size={12} strokeWidth={3} /> : null}
      </button>
      <div className="min-w-0 flex-1">
        <div className={clsx("text-sm leading-snug", closed && "line-through decoration-1", closed ? (dark ? "text-white/50" : "text-slate-400") : dark ? "text-white" : "text-ink")}>
          {c.kind === "support" && <HandHelping size={14} className={clsx("mr-1 inline -mt-0.5", dark ? "text-sky" : "text-sky")} />}
          {c.title}
        </div>
        <div className={clsx("mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs", dark ? "text-white/50" : "text-slate-400")}>
          {showOwner && <span className="inline-flex items-center gap-1"><Avatar initials={owner.initials} size="sm" className="!h-4 !w-4 !text-[8px]" />{owner.name.split(" ")[0]}</span>}
          {c.kind === "support" && c.requestedBy && <span>pedido por {s.userOf(c.requestedBy).name.split(" ")[0]}</span>}
          <span className={clsx(st === "late" && (dark ? "text-[#FF9AA0] font-medium" : "text-coral font-medium"))}>{dueLabel(c.dueDate, new Date())}</span>
          {kpi && kpi.id && <span className="inline-flex items-center gap-1"><Target size={11} />{kpi.name}</span>}
          {!c.approved && <span className={clsx("chip !py-0", dark ? "bg-white/10 text-white/70" : "bg-indigo-soft text-indigo")}>Borrador</span>}
          {c.note && <span className="italic">“{c.note}”</span>}
        </div>
      </div>
      {!compact && <StateChip c={c} dark={dark} />}
      {canEdit && (
        <div className="relative">
          <button ref={menuBtn} type="button" onClick={() => setMenu((v) => !v)} aria-label="Más opciones" aria-haspopup="menu" aria-expanded={menu} className={clsx("rounded-lg p-1 transition", dark ? "text-white/50 hover:bg-white/10" : "text-slate-400 hover:bg-slate-100 opacity-60 group-hover:opacity-100")}>
            <MoreHorizontal size={16} />
          </button>
          <PopMenu open={menu} onClose={closeMenu} anchor={menuBtn} label="Opciones del compromiso" className="right-0 top-8 w-52">
              {c.status !== "done" && <MenuItem icon={Check} onClick={() => set("done")}>Cumplido</MenuItem>}
              {c.status !== "missed" && <MenuItem icon={X} onClick={() => set("missed")}>No cumplido</MenuItem>}
              {c.status !== "cancelled" && <MenuItem icon={X} onClick={() => set("cancelled")}>Ya no aplica</MenuItem>}
              {c.status !== "open" && <MenuItem icon={Undo2} onClick={() => set("open")}>Reabrir</MenuItem>}
              {onDelete && <MenuItem icon={Trash2} danger onClick={() => { onDelete(); setMenu(false); }}>Borrar</MenuItem>}
          </PopMenu>
        </div>
      )}
    </div>
  );
}

/**
 * Captura rápida: «Qué · Quién · Para cuándo». Enter guarda y deja el cursor listo para el siguiente.
 * En modo apoyo se elige a quién se le pide y quién lo pide.
 */
export function QuickCapture({ people, defaultOwnerId, defaultEsId, sessionId, approved, dark = false, onAdded, autoFocus = false, withSteps = false }: {
  people: User[]; defaultOwnerId?: string; defaultEsId?: string; sessionId?: string | null; approved: boolean; dark?: boolean; onAdded?: (c: Commitment) => void; autoFocus?: boolean;
  /** Permite dividirlo en subcompromisos antes de agregarlo (tablero de Compromisos, migración 0039). */
  withSteps?: boolean;
}) {
  const s = useMetis();
  const [kind, setKind] = useState<Commitment["kind"]>("commitment");
  const [title, setTitle] = useState("");
  const [ownerId, setOwnerId] = useState(defaultOwnerId ?? people[0]?.id ?? s.currentUserId);
  const [requestedBy, setRequestedBy] = useState(defaultOwnerId ?? s.currentUserId);
  const [due, setDue] = useState(defaultDue(new Date()));
  const [esId, setEsId] = useState(defaultEsId ?? "");
  const [showKpi, setShowKpi] = useState(false);
  // subcompromisos en borrador: sin responsable o fecha propios toman los del compromiso
  const [steps, setSteps] = useState<{ t: string; owner: string | null; due: string | null }[]>([]);
  const [stepDraft, setStepDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const stepsOn = withSteps && !!s.tenant.features?.commitmentSteps;
  const stepDetails = stepsOn && !!s.tenant.features?.stepDetails;

  useEffect(() => {
    if (defaultOwnerId) { setOwnerId(defaultOwnerId); setRequestedBy(defaultOwnerId); }
  }, [defaultOwnerId]);

  // KPIs de la persona (como Owner) para ligar el compromiso, si quieren
  const forKpi = kind === "support" ? requestedBy : ownerId;
  const kpis = s.elementScopes.filter((es) => es.ownerUserId === forKpi);

  const add = () => {
    const t = title.trim();
    if (!t) { input.current?.focus(); return; }
    const c: Commitment = {
      id: newId(), kind, sessionId: sessionId ?? null, ownerId, requestedBy: kind === "support" ? requestedBy : null, title: t,
      dueDate: due || null, status: "open", elementScopeId: esId || null, approved, createdBy: s.currentUserId, createdAt: new Date().toISOString(),
    };
    s.upsertCommitment(c);
    if (stepsOn) {
      const pending = [...steps, { t: stepDraft, owner: null, due: null }].map((x) => ({ ...x, t: cleanStepTitle(x.t) })).filter((x) => x.t).slice(0, STEP_MAX);
      const at = new Date().toISOString();
      pending.forEach((x, i) => s.upsertStep({
        id: newId(), commitmentId: c.id, title: x.t, done: false, doneAt: null, sortOrder: i, createdBy: s.currentUserId, createdAt: at,
        ...(stepDetails ? { ownerId: x.owner ?? ownerId, dueDate: x.due ?? (due || null) } : {}),
      }));
      setSteps([]); setStepDraft("");
    }
    onAdded?.(c);
    setTitle(""); setEsId(defaultEsId ?? ""); setShowKpi(false);
    input.current?.focus();
  };

  const field = dark ? "rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-mint/40" : "input";

  return (
    <div className={clsx("rounded-2xl p-3", dark ? "bg-white/5 ring-1 ring-white/10" : "bg-canvas ring-1 ring-slate-100")}>
      <div className="mb-2 flex items-center gap-1">
        {!dark ? (
          <ToggleBar size="sm" label="Tipo" value={kind} onChange={setKind} options={[{ value: "commitment", label: "Compromiso" }, { value: "support", label: "Solicitud de apoyo" }]} />
        ) : (["commitment", "support"] as const).map((k) => (
          <button key={k} type="button" onClick={() => setKind(k)}
            className={clsx("rounded-full px-3 py-1 text-xs font-medium transition",
              kind === k ? (dark ? "bg-white text-ink" : "bg-ink text-white") : dark ? "text-white/60 hover:bg-white/10" : "text-slate-500 hover:bg-white")}>
            {k === "commitment" ? "Compromiso" : "Solicitud de apoyo"}
          </button>
        ))}
        <span className={clsx("ml-auto hidden text-[11px] sm:block", dark ? "text-white/40" : "text-slate-400")}>Enter para agregar</span>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); add(); }} className="space-y-2">
        <input ref={input} autoFocus={autoFocus} value={title} onChange={(e) => setTitle(e.target.value)} className={clsx(field, "w-full")}
          placeholder={kind === "commitment" ? "¿Qué se compromete a hacer? (algo verificable)" : "¿Qué apoyo necesita?"} aria-label="Descripción" />
        <div className="flex flex-wrap items-center gap-2">
          {kind === "support" ? (
            <div className="flex min-w-[16rem] flex-1 items-center gap-2">
              <div className="min-w-0 flex-1"><Dropdown label="Quién lo pide" title="Quién lo pide" dark={dark} className={clsx(field, "w-full")} value={requestedBy} onChange={setRequestedBy}
                options={people.map((u) => ({ value: u.id, label: u.name.split(" ")[0] }))} /></div>
              <span className={clsx("shrink-0 whitespace-nowrap text-xs", dark ? "text-white/50" : "text-slate-400")}>pide a</span>
              <div className="min-w-0 flex-1"><Dropdown label="A quién se le pide" dark={dark} className={clsx(field, "w-full")} value={ownerId} onChange={setOwnerId}
                options={s.users.map((u) => ({ value: u.id, label: u.name }))} /></div>
            </div>
          ) : (
            <div className="min-w-[10rem] flex-1"><Dropdown label="Responsable" dark={dark} className={clsx(field, "w-full")} value={ownerId} onChange={setOwnerId}
              options={people.map((u) => ({ value: u.id, label: u.name }))} /></div>
          )}
          <div className="ml-auto flex items-center gap-2">
            <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={clsx(field, "!w-auto", dark && "[color-scheme:dark]")} aria-label="Fecha compromiso" />
            <button type="submit" className={clsx("inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition", dark ? "bg-mint text-white hover:bg-mint-light" : "bg-ink text-white hover:bg-indigo")}>
              <Plus size={15} /> Agregar
            </button>
          </div>
        </div>
      </form>
      {stepsOn && (
        <div className="mt-3 rounded-xl bg-white px-3 py-2 ring-1 ring-slate-100">
          <div className="mb-1 flex items-baseline justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-slate-400">Subcompromisos</span>
            <span className="text-[11px] text-slate-400">{stepDetails ? "Opcional · cada uno con responsable y fecha" : "Opcional · llenan la barra de avance"}</span>
          </div>
          {steps.length > 0 && (
            <ul className="mb-0.5">
              {steps.map((x, i) => (
                <li key={i} className="group/sd flex flex-wrap items-center gap-x-2.5 gap-y-1 py-1 text-[13px] text-ink">
                  <span className="h-4 w-4 shrink-0 rounded-[5px] border-[1.5px] border-slate-300" />
                  <span className="min-w-0 flex-1 basis-[10rem]">{x.t}</span>
                  {stepDetails && (<>
                    <div className="w-[9.5rem]"><Dropdown label="Responsable del subcompromiso" className="input w-full !py-1 text-xs" value={x.owner ?? ownerId}
                      onChange={(v) => setSteps((a) => a.map((y, j) => (j === i ? { ...y, owner: v } : y)))}
                      options={(kind === "support" ? s.users : people).map((u) => ({ value: u.id, label: u.name }))} /></div>
                    <input type="date" value={x.due ?? due} max={due || undefined} aria-label="Fecha del subcompromiso"
                      onChange={(e) => setSteps((a) => a.map((y, j) => (j === i ? { ...y, due: e.target.value || null } : y)))}
                      className="input !w-auto !py-1 text-xs" />
                  </>)}
                  <button type="button" aria-label={`Quitar: ${x.t}`} onClick={() => setSteps((a) => a.filter((_, j) => j !== i))} className="text-slate-300 hover:text-coral"><X size={13} /></button>
                </li>
              ))}
            </ul>
          )}
          {steps.length < STEP_MAX && (
            <form onSubmit={(e) => { e.preventDefault(); const t = cleanStepTitle(stepDraft); if (t) { setSteps((a) => [...a, { t, owner: null, due: null }]); setStepDraft(""); } }} className="flex items-center gap-2.5 py-1">
              <Plus size={14} className="shrink-0 text-slate-400" />
              <input value={stepDraft} onChange={(e) => setStepDraft(e.target.value)} maxLength={200} aria-label="Nuevo subcompromiso"
                placeholder={steps.length ? "Otro subcompromiso · Enter" : "Divídelo en pasos · Enter para agregar cada uno"}
                className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-slate-400" />
            </form>
          )}
        </div>
      )}
      <div className="mt-2">
        {!showKpi ? (
          kpis.length > 0 && <button type="button" onClick={() => setShowKpi(true)} className={clsx("inline-flex items-center gap-1 text-xs", dark ? "text-white/50 hover:text-white" : "text-slate-400 hover:text-indigo")}><Target size={12} /> Ligar a un indicador (opcional)</button>
        ) : (
          <div className="w-full max-w-sm"><Dropdown label="Indicador relacionado" dark={dark} className={clsx(field, "w-full !py-1 text-xs")} value={esId} onChange={setEsId} search
            options={esOptions(s, kpis, "Sin indicador")} /></div>
        )}
      </div>
    </div>
  );
}

export function Pct({ value, className }: { value: number | null; className?: string }) {
  return (
    <span className={clsx(value === null ? "text-slate-400" : value >= 85 ? "text-ink" : value >= 70 ? "text-amber" : "text-coral", className)}>
      {value === null ? "—" : `${value}%`}
    </span>
  );
}

export const SESSION_STATUS_UI: Record<"scheduled" | "live" | "review" | "closed", { label: string; tone: string }> = {
  scheduled: { label: "Agendada", tone: "bg-slate-100 text-slate-600" },
  live: { label: "En curso", tone: "bg-mint-soft text-ink" },
  review: { label: "Por aprobar", tone: "bg-amber-soft text-amber" },
  closed: { label: "Cerrada", tone: "bg-indigo-soft text-indigo" },
};
