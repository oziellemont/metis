"use client";
/**
 * Panel lateral de un compromiso: todo lo editable en un solo lugar (título, descripción, responsable,
 * estado, fecha, quién lo pide, vínculo estratégico), con comentarios, ligas y el historial de cambios.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { CalendarClock, ExternalLink, HandHelping, Link2, MessageSquare, Trash2, X, LayoutList, Send } from "lucide-react";
import { useMetis } from "@/lib/store";
import { Avatar } from "@/components/ui/primitives";
import { Layer, ToggleBar } from "@/components/ui/motion";
import type { Commitment, CommitmentEvent } from "@/lib/domain/types";
import { validLink, type BoardStatus } from "@/lib/sessions/board";
import { sessionTitle } from "@/lib/sessions/logic";
import { BOARD_STATUS_UI, DatePick, PersonPicker, StatusPicker, StrategicPicker, useBoard, useStrategic } from "./ui";
import { ProgressBar, StepList, useSteps } from "./Steps";

const FIELD_LABEL: Record<string, string> = {
  title: "el título", status: "el estado", progress: "el avance", ownerId: "el responsable", requestedBy: "quién lo pide",
  dueDate: "la fecha límite", elementScopeId: "el vínculo estratégico", sessionId: "la sesión de origen", note: "la descripción", approved: "la aprobación",
};
const PROGRESS_LABEL: Record<string, string> = { in_progress: "En curso", blocked: "Bloqueado" };

function when(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("es-MX", { day: "numeric", month: "short" }) + " · " + d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
}

export function DetailPanel({ id, onClose, onError }: { id: string; onClose: () => void; onError: (m: string) => void }) {
  const s = useMetis();
  const { can, save } = useBoard();
  const c = s.commitments.find((x) => x.id === id);
  const [tab, setTab] = useState<"comments" | "history">("comments");
  const st = useSteps();

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  useEffect(() => { if (!c) onClose(); }, [c, onClose]);
  if (!c) return null;

  const editable = can(c);
  const set = (patch: Partial<Commitment>) => { const err = save({ ...c, ...patch }); if (err) onError(err); };
  const ses = c.sessionId ? s.sessions.find((x) => x.id === c.sessionId) : undefined;
  const feature = !!s.tenant.features?.commitmentBoard;

  return (
    <Layer stage={false}>
      <div className="side-veil fixed inset-0 z-[55]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <aside role="dialog" aria-modal="true" aria-label="Detalle del compromiso"
          className="side-in absolute inset-y-0 right-0 flex w-full max-w-[520px] flex-col border-l border-slate-200/80 bg-white">
          <header className="flex items-center gap-2 border-b border-slate-100 px-5 py-3">
            {c.kind === "support" ? <span className="chip bg-sky/10 text-sky"><HandHelping size={12} /> Solicitud de apoyo</span> : <span className="chip bg-slate-100 text-slate-600">Compromiso</span>}
            <div className="ml-auto flex items-center gap-1">
              {editable && (
                <button type="button" className="btn-ghost !px-2.5 !py-1.5 text-coral" aria-label="Eliminar compromiso"
                  onClick={() => { if (confirm("¿Eliminar este compromiso? Se borra también su historial.")) { s.removeCommitment(c.id); onClose(); } }}>
                  <Trash2 size={15} />
                </button>
              )}
              <button type="button" className="btn-ghost !px-2.5 !py-1.5" aria-label="Cerrar" onClick={onClose}><X size={16} /></button>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            <TitleEdit value={c.title} disabled={!editable} onSave={(title) => set({ title })} />
            <NoteEdit value={c.note ?? ""} disabled={!editable} onSave={(note) => set({ note: note || undefined })} />

            <dl className="mt-4 grid grid-cols-[110px_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 text-sm">
              <dt className="text-slate-400">Estado</dt>
              <dd><StatusPicker c={c} onError={onError} /></dd>
              <dt className="text-slate-400">Responsable</dt>
              <dd className="min-w-0"><PersonPicker value={c.ownerId} disabled={!editable} label="Responsable" onChange={(ownerId) => set({ ownerId })} /></dd>
              {c.kind === "support" && (<>
                <dt className="text-slate-400">Lo pide</dt>
                <dd className="min-w-0"><PersonPicker value={c.requestedBy} disabled={!editable} label="Quién lo pide" onChange={(requestedBy) => set({ requestedBy })} /></dd>
              </>)}
              <dt className="text-slate-400">Fecha límite</dt>
              <dd><DatePick c={c} value={c.dueDate} disabled={!editable} onChange={(dueDate) => set({ dueDate })} /></dd>
              <dt className="text-slate-400">Origen</dt>
              <dd className="min-w-0">
                {ses ? (
                  <Link href={`/sesiones/${ses.id}`} className="inline-flex max-w-full items-center gap-1.5 text-indigo hover:underline">
                    <CalendarClock size={14} className="shrink-0" /><span className="truncate">{sessionTitle(ses, s.userOf(ses.participantId ?? "").name)}</span>
                  </Link>
                ) : <span className="inline-flex items-center gap-1.5 text-slate-500"><LayoutList size={14} /> Creado en el tablero</span>}
              </dd>
              <dt className="text-slate-400">Vínculo</dt>
              <dd className="min-w-0"><StrategicPicker value={c.elementScopeId} disabled={!editable} ownerId={c.ownerId} onChange={(elementScopeId) => set({ elementScopeId })} /></dd>
            </dl>
            <StrategicContext esId={c.elementScopeId} />

            <section aria-label="Subcompromisos" className="mt-6 border-t border-slate-100 pt-4">
              <div className="mb-2 flex items-center justify-between gap-3">
                <h3 className="text-[11px] font-medium uppercase tracking-[0.16em] text-slate-400">Subcompromisos</h3>
                {st.progress(c).fromSteps && <span className="text-xs tabular-nums text-slate-500">{st.progress(c).done} de {st.progress(c).total}</span>}
              </div>
              <ProgressBar p={st.progress(c)} className="mb-2" />
              {st.enabled ? (
                <>
                  <div className="-mx-1.5"><StepList c={c} onError={onError} /></div>
                  {!st.of(c.id).length && c.status === "open" && <p className="mt-1 text-xs text-slate-400">Sin subcompromisos, la barra se llena cuando el compromiso se marca como cumplido.</p>}
                </>
              ) : (
                <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-500">Los subcompromisos se activan cuando el administrador aplique la actualización de la base de datos.</p>
              )}
            </section>
            {!editable && <p className="mt-3 text-xs text-slate-400">Solo lo pueden editar el responsable, quien lo pidió o creó, su jefe, el líder de la sesión o un administrador.</p>}

            <div className="mt-6 border-t border-slate-100 pt-4">
              <ToggleBar size="sm" label="Actividad" value={tab} onChange={setTab}
                options={[{ value: "comments", label: "Comentarios y ligas" }, { value: "history", label: "Historial" }]} />
              <div className="mt-3">
                {!feature ? (
                  <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-500">Los comentarios y el historial se activan cuando el administrador aplique la actualización de la base de datos.</p>
                ) : tab === "comments" ? <Notes c={c} onError={onError} /> : <Timeline c={c} />}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </Layer>
  );
}

function TitleEdit({ value, disabled, onSave }: { value: string; disabled: boolean; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  if (disabled) return <h2 className="text-lg font-semibold leading-snug text-ink">{value}</h2>;
  const commit = () => { const t = v.trim(); if (t && t !== value) onSave(t); else setV(value); };
  return (
    <textarea value={v} rows={2} onChange={(e) => setV(e.target.value)} onBlur={commit} aria-label="Título"
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); (e.target as HTMLTextAreaElement).blur(); } if (e.key === "Escape") { setV(value); } }}
      className="-mx-2 w-[calc(100%+1rem)] resize-none rounded-xl px-2 py-1 text-lg font-semibold leading-snug text-ink outline-none transition hover:bg-slate-50 focus:bg-slate-50 focus:ring-2 focus:ring-indigo/20" />
  );
}

function NoteEdit({ value, disabled, onSave }: { value: string; disabled: boolean; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  if (disabled) return value ? <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{value}</p> : null;
  return (
    <textarea value={v} rows={2} onChange={(e) => setV(e.target.value)} onBlur={() => { if (v.trim() !== value) onSave(v.trim()); }}
      placeholder="Agrega una descripción o el criterio para darlo por cumplido" aria-label="Descripción"
      className="-mx-2 mt-1 w-[calc(100%+1rem)] resize-none rounded-xl px-2 py-1.5 text-sm text-slate-600 outline-none transition placeholder:text-slate-400 hover:bg-slate-50 focus:bg-slate-50 focus:ring-2 focus:ring-indigo/20" />
  );
}

function StrategicContext({ esId }: { esId: string | null | undefined }) {
  const info = useStrategic()(esId);
  if (!info || !info.lae) return null;
  return (
    <div className="ml-[122px] mt-1 space-y-0.5 text-xs text-slate-500">
      <div className="truncate">Línea de acción: {info.lae.name}</div>
      {info.objective && <div className="truncate">MEGA: {info.objective.name}</div>}
    </div>
  );
}

function Notes({ c, onError }: { c: Commitment; onError: (m: string) => void }) {
  const s = useMetis();
  const me = s.userOf(s.currentUserId);
  const [mode, setMode] = useState<"comment" | "link">("comment");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const notes = useMemo(() => s.commitmentEvents.filter((e) => e.commitmentId === c.id && e.kind !== "change").sort((a, b) => a.createdAt.localeCompare(b.createdAt)), [s.commitmentEvents, c.id]);

  const send = () => {
    if (mode === "comment") {
      const b = text.trim();
      if (!b) return;
      s.addCommitmentNote(c.id, { kind: "comment", body: b });
      setText("");
    } else {
      const u = url.trim();
      if (!validLink(u)) { onError("La liga debe empezar con http:// o https://"); return; }
      s.addCommitmentNote(c.id, { kind: "link", url: u, body: text.trim() || undefined });
      setUrl(""); setText("");
    }
  };

  return (
    <div>
      {notes.length === 0 && <p className="mb-3 text-sm text-slate-400">Aún no hay comentarios ni ligas.</p>}
      <ul className="space-y-3">
        {notes.map((e) => {
          const u = e.actorId ? s.userOf(e.actorId) : null;
          const mine = e.actorId === me.id || me.role === "admin";
          return (
            <li key={e.id} className="group flex gap-2.5">
              <Avatar initials={u?.initials || "?"} size="sm" className="!h-7 !w-7 !text-[10px]" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="font-medium text-slate-600">{u?.name || "Alguien"}</span><span>{when(e.createdAt)}</span>
                  {mine && <button type="button" aria-label="Borrar" onClick={() => s.removeCommitmentNote(e.id)} className="ml-auto opacity-0 transition hover:text-coral focus:opacity-100 group-hover:opacity-100"><Trash2 size={13} /></button>}
                </div>
                {e.kind === "link" && e.url ? (
                  <a href={e.url} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-flex max-w-full items-center gap-1.5 text-sm text-indigo hover:underline">
                    <Link2 size={13} className="shrink-0" /><span className="truncate">{e.body || e.url}</span><ExternalLink size={12} className="shrink-0" />
                  </a>
                ) : <p className="mt-0.5 whitespace-pre-wrap text-sm text-ink">{e.body}</p>}
              </div>
            </li>
          );
        })}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="mt-4 rounded-2xl border border-slate-200 p-2 transition-colors focus-within:border-indigo/40">
        {mode === "link" && (
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://… (Drive, SharePoint, documento)" aria-label="Liga"
            className="mb-1 w-full rounded-lg px-2 py-1.5 text-sm outline-none placeholder:text-slate-400" />
        )}
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} aria-label={mode === "link" ? "Nombre de la liga" : "Comentario"}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); } }}
          placeholder={mode === "link" ? "Nombre de la liga (opcional)" : "Escribe un comentario"}
          className="w-full resize-none rounded-lg px-2 py-1 text-sm outline-none placeholder:text-slate-400" />
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setMode("comment")} className={clsx("inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs transition", mode === "comment" ? "bg-slate-100 text-ink" : "text-slate-500 hover:bg-slate-50")}><MessageSquare size={13} />Comentario</button>
          <button type="button" onClick={() => setMode("link")} className={clsx("inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs transition", mode === "link" ? "bg-slate-100 text-ink" : "text-slate-500 hover:bg-slate-50")}><Link2 size={13} />Liga o archivo</button>
          <button type="submit" className="btn-primary ml-auto !px-3 !py-1.5 text-xs"><Send size={13} /> Enviar</button>
        </div>
      </form>
    </div>
  );
}

function Timeline({ c }: { c: Commitment }) {
  const s = useMetis();
  const events = useMemo(() => s.commitmentEvents.filter((e) => e.commitmentId === c.id && e.kind === "change").sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [s.commitmentEvents, c.id]);
  const name = (id?: string | null) => (id ? s.userOf(id).name || "alguien" : "nadie");
  const value = (e: CommitmentEvent, v?: string | null) => {
    if (v == null || v === "") return "vacío";
    switch (e.field) {
      case "status": return BOARD_STATUS_UI[v as BoardStatus]?.label ?? v;
      case "progress": return PROGRESS_LABEL[v] ?? "Abierto";
      case "ownerId": case "requestedBy": return name(v);
      case "dueDate": return new Date(v + "T12:00:00").toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
      case "elementScopeId": { const es = s.esOf(v); return es.id ? s.elementOf(es.elementId).name : "otro"; }
      case "sessionId": { const ses = s.sessions.find((x) => x.id === v); return ses ? sessionTitle(ses, s.userOf(ses.participantId ?? "").name) : "otra sesión"; }
      default: return v;
    }
  };
  const text = (e: CommitmentEvent) => {
    const f = FIELD_LABEL[e.field ?? ""] ?? e.field;
    if (e.field === "note") return <>cambió la descripción</>;
    if (e.field === "approved") return <>aprobó el compromiso</>;
    if (e.field === "progress" && !e.newValue) return <>lo regresó a <b className="font-medium">Abierto</b></>;
    return <>cambió {f}{e.oldValue != null && e.oldValue !== "" && e.field !== "title" ? <> de <b className="font-medium">{value(e, e.oldValue)}</b></> : null} a <b className="font-medium">{value(e, e.newValue)}</b></>;
  };
  return (
    <ol className="relative ml-1 space-y-3 border-l border-slate-100 pl-4">
      {events.map((e) => (
        <li key={e.id} className="relative text-sm">
          <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-slate-300 ring-4 ring-white" />
          <span className="font-medium text-ink">{e.actorId ? name(e.actorId) : "El sistema"}</span> <span className="text-slate-600">{text(e)}</span>
          <div className="text-xs text-slate-400">{when(e.createdAt)}</div>
        </li>
      ))}
      <li className="relative text-sm">
        <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-indigo ring-4 ring-white" />
        <span className="font-medium text-ink">{c.createdBy ? name(c.createdBy) : "Alguien"}</span> <span className="text-slate-600">lo creó</span>
        <div className="text-xs text-slate-400">{when(c.createdAt)}</div>
      </li>
    </ol>
  );
}
