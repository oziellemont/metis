"use client";
/** Evidencia del encargo: citas, datos, documentos, observaciones y ligas. Privada por defecto; «compartida» la ve el aprobador del cliente. */
import { useState } from "react";
import { Eye, EyeOff, Link2, Plus, Trash2 } from "lucide-react";
import type { Evidence } from "@/lib/consulting/api";
import { clean, Empty, Err, Section, useWriter } from "./kit";

export const EVIDENCE_KIND: Record<Evidence["kind"], string> = { quote: "Cita", data: "Dato", document: "Documento", observation: "Observación", link: "Liga" };

export function EvidenceForm({ eng, activityId, onSaved, compact }: { eng: string; activityId?: string | null; onSaved: () => void; compact?: boolean }) {
  const w = useWriter("cw_evidence", eng, onSaved);
  const [f, setF] = useState({ kind: "quote" as Evidence["kind"], title: "", body: "", source: "", url: "", shared: false });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.title.trim()) { w.setError("Ponle un título a la evidencia."); return; }
    const ok = await w.insert({ activity_id: activityId ?? null, kind: f.kind, title: f.title.trim(), body: clean(f.body), source: clean(f.source), url: clean(f.url), visibility: f.shared ? "shared" : "private" });
    if (ok) setF({ ...f, title: "", body: "", source: "", url: "" });
  };
  return (
    <form onSubmit={save} className={"grid gap-3 " + (compact ? "" : "sm:grid-cols-[140px_1fr]")}>
      <select className="input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as Evidence["kind"] })} aria-label="Tipo">
        {Object.entries(EVIDENCE_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      <input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Qué muestra (p. ej. «Ventas 2025 por región no cuadran con el ERP»)" maxLength={200} aria-label="Título" />
      <textarea className="input sm:col-span-2 min-h-[64px]" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} placeholder={f.kind === "quote" ? "Cita textual" : "Detalle (opcional)"} maxLength={4000} aria-label="Detalle" />
      <input className="input" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} placeholder="Fuente (persona, archivo, sistema)" maxLength={200} aria-label="Fuente" />
      <input className="input" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://… (opcional)" aria-label="Liga" />
      <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.shared} onChange={(e) => setF({ ...f, shared: e.target.checked })} /> Compartir con el aprobador del cliente</label>
        <button className="btn-primary !py-1.5 text-sm ml-auto" disabled={w.busy}><Plus size={14} /> Guardar evidencia</button>
      </div>
      <Err msg={w.error} />
    </form>
  );
}

export function EvidenceList({ eng, items, onChange, filter }: { eng: string; items: Evidence[]; onChange: () => void; filter?: (e: Evidence) => boolean }) {
  const w = useWriter("cw_evidence", eng, onChange);
  const list = filter ? items.filter(filter) : items;
  if (list.length === 0) return <Empty>Sin evidencia todavía.</Empty>;
  return (
    <ul className="divide-y divide-slate-100">
      {list.map((e) => (
        <li key={e.id} className="py-2.5 flex items-start gap-3">
          <span className="chip bg-slate-100 text-slate-600 shrink-0">{EVIDENCE_KIND[e.kind]}</span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium">{e.title}</div>
            {e.body && <div className={"text-[13px] text-slate-600 mt-0.5 whitespace-pre-line " + (e.kind === "quote" ? "italic" : "")}>{e.kind === "quote" ? `«${e.body}»` : e.body}</div>}
            <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap gap-x-2">
              {e.source && <span>{e.source}</span>}
              {e.url && <a href={e.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-0.5 text-indigo hover:underline"><Link2 size={11} /> Abrir</a>}
            </div>
          </div>
          <button className={"btn-ghost !py-1 !px-2 text-xs " + (e.visibility === "shared" ? "text-sob" : "text-slate-500")} title={e.visibility === "shared" ? "La ve el aprobador del cliente" : "Sólo la ve el equipo consultor"}
            onClick={() => w.update(e.id, { visibility: e.visibility === "shared" ? "private" : "shared" })}>
            {e.visibility === "shared" ? <><Eye size={12} /> Compartida</> : <><EyeOff size={12} /> Privada</>}
          </button>
          <button className="p-1 text-slate-300 hover:text-coral" aria-label="Borrar evidencia" onClick={() => { if (confirm("¿Borrar esta evidencia?")) w.remove(e.id); }}><Trash2 size={14} /></button>
        </li>
      ))}
      <Err msg={w.error} />
    </ul>
  );
}

export function EvidenceLibrary({ eng, items, onChange }: { eng: string; items: Evidence[]; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Section title="Evidencia del encargo" hint="Todo hallazgo debe poder rastrearse a una cita, un dato o un documento. Lo privado sólo lo ve el equipo; lo compartido lo ve también quien valida del lado del cliente."
      action={<button className="btn-ghost !py-1.5 text-sm" onClick={() => setOpen(!open)}><Plus size={14} /> Agregar</button>}>
      {open && <div className="mb-4 rounded-xl bg-slate-50 p-3"><EvidenceForm eng={eng} onSaved={onChange} /></div>}
      <EvidenceList eng={eng} items={items} onChange={onChange} />
    </Section>
  );
}
