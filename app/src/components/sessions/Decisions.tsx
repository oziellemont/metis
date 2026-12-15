"use client";
/**
 * Registro de decisiones de una sesión: qué se decidió, por qué, quién la lleva y a qué indicador toca.
 * Se guarda dentro de la sesión (sessions.decisions). Solo el líder de la sesión o un admin las editan.
 */
import { useState } from "react";
import clsx from "clsx";
import { Gavel, Plus, Target, Trash2 } from "lucide-react";
import { newId, useMetis } from "@/lib/store";
import { Avatar } from "@/components/ui/primitives";
import type { Decision, Session, User } from "@/lib/domain/types";

export function DecisionList({ session, people, canEdit, dark = false, compact = false }: {
  session: Session; people: User[]; canEdit: boolean; dark?: boolean; compact?: boolean;
}) {
  const s = useMetis();
  const list = session.decisions ?? [];
  const remove = (id: string) => {
    const cur = s.sessions.find((x) => x.id === session.id) ?? session;
    s.upsertSession({ ...cur, decisions: (cur.decisions ?? []).filter((d) => d.id !== id) });
  };
  return (
    <div>
      {list.length === 0 ? (
        <p className={clsx("text-sm", dark ? "text-white/40" : "text-slate-400")}>{canEdit ? "Aún no hay decisiones registradas. Una decisión es una elección explícita: qué hacemos, qué dejamos de hacer o dónde movemos recursos." : "No se registraron decisiones."}</p>
      ) : (
        <ol className="space-y-2">
          {list.map((d, k) => <DecisionRow key={d.id} d={d} n={k + 1} dark={dark} onDelete={canEdit ? () => remove(d.id) : undefined} />)}
        </ol>
      )}
      {canEdit && !compact && <DecisionCapture session={session} people={people} dark={dark} />}
    </div>
  );
}

export function DecisionRow({ d, n, dark = false, onDelete, sessionLabel }: { d: Decision; n?: number; dark?: boolean; onDelete?: () => void; sessionLabel?: string }) {
  const s = useMetis();
  const owner = d.ownerId ? s.userOf(d.ownerId) : null;
  const es = d.elementScopeId ? s.esOf(d.elementScopeId) : null;
  const el = es?.id ? s.elementOf(es.elementId) : null;
  return (
    <li className={clsx("group flex gap-3 rounded-2xl p-3", dark ? "bg-white/[0.06] ring-1 ring-white/10" : "bg-white ring-1 ring-slate-100")}>
      <span className={clsx("mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold", dark ? "bg-mint/20 text-mint-light" : "bg-indigo-soft text-indigo")}>{n ?? <Gavel size={12} />}</span>
      <div className="min-w-0 flex-1">
        <div className={clsx("text-sm font-medium leading-snug", dark ? "text-white" : "text-ink")}>{d.text}</div>
        {d.why && <div className={clsx("mt-0.5 text-xs leading-relaxed", dark ? "text-white/55" : "text-slate-500")}>Por qué: {d.why}</div>}
        <div className={clsx("mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]", dark ? "text-white/45" : "text-slate-400")}>
          {owner?.id && <span className="inline-flex items-center gap-1.5"><Avatar initials={owner.initials} size="sm" className={clsx("!h-4 !w-4 !text-[8px]", dark && "!bg-white/20 !text-white")} />{owner.name}</span>}
          {el?.id && <span className="inline-flex items-center gap-1"><Target size={11} />{el.name}</span>}
          {sessionLabel && <span>{sessionLabel}</span>}
        </div>
      </div>
      {onDelete && <button onClick={onDelete} className={clsx("self-start rounded-lg p-1 opacity-0 transition group-hover:opacity-100 focus:opacity-100", dark ? "text-white/40 hover:bg-white/10" : "text-slate-300 hover:bg-slate-100 hover:text-coral")} aria-label="Quitar decisión"><Trash2 size={13} /></button>}
    </li>
  );
}

export function DecisionCapture({ session, people, dark = false }: { session: Session; people: User[]; dark?: boolean }) {
  const s = useMetis();
  const [text, setText] = useState("");
  const [why, setWhy] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [esId, setEsId] = useState("");
  const field = dark ? "rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-mint/40" : "input";
  const opt = dark ? "text-ink" : undefined;
  const add = () => {
    const t = text.trim();
    if (!t) return;
    const cur = s.sessions.find((x) => x.id === session.id) ?? session;
    const d: Decision = { id: newId(), text: t, why: why.trim() || undefined, ownerId: ownerId || null, elementScopeId: esId || null, createdAt: new Date().toISOString(), createdBy: s.currentUserId };
    s.upsertSession({ ...cur, decisions: [...(cur.decisions ?? []), d] });
    setText(""); setWhy(""); setEsId("");
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); add(); }} className={clsx("mt-3 space-y-2 rounded-2xl p-3", dark ? "bg-white/5 ring-1 ring-white/10" : "bg-canvas ring-1 ring-slate-100")}>
      <input value={text} onChange={(e) => setText(e.target.value)} className={clsx(field, "w-full")} placeholder="¿Qué decidimos? Ej. Pausar el piloto de Bajío y mover 2 personas al WMS" aria-label="Decisión" />
      <input value={why} onChange={(e) => setWhy(e.target.value)} className={clsx(field, "w-full")} placeholder="¿Por qué? (lo que la justifica)" aria-label="Por qué" />
      <div className="flex flex-wrap items-center gap-2">
        <select value={ownerId} onChange={(e) => setOwnerId(e.target.value)} className={clsx(field, "min-w-[10rem] flex-1")} aria-label="Quién la lleva">
          <option className={opt} value="">¿Quién la lleva? (opcional)</option>
          {people.map((u) => <option className={opt} key={u.id} value={u.id}>{u.name}</option>)}
        </select>
        <select value={esId} onChange={(e) => setEsId(e.target.value)} className={clsx(field, "min-w-[10rem] flex-1")} aria-label="Indicador relacionado">
          <option className={opt} value="">Indicador o proyecto (opcional)</option>
          {s.elementScopes.map((es) => <option className={opt} key={es.id} value={es.id}>{s.elementOf(es.elementId).name} · {s.scopeOf(es.scopeId).name}</option>)}
        </select>
        <button type="submit" disabled={!text.trim()} className={clsx("inline-flex shrink-0 items-center gap-1 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:opacity-40", dark ? "bg-mint text-white hover:bg-mint-light" : "bg-indigo text-white hover:bg-indigo-light")}>
          <Plus size={15} /> Registrar decisión
        </button>
      </div>
    </form>
  );
}
