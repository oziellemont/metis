"use client";
/** Ficha del prospecto: datos, contexto y su presentación (armada sola con lo que ya se sabe). Sólo equipo mêtis. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Play, Printer, Save, Trash2 } from "lucide-react";
import { AdminGate, useAdmin } from "@/components/consola/AdminGate";
import { DeckPlayer } from "@/components/deck/DeckPlayer";
import { PrintDeck, printDeck } from "@/components/deck/PrintDeck";
import { CommercialDecks } from "@/components/deck/CommercialDecks";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Dropdown } from "@/components/ui/motion";
import { buildProspectDeck, levelOf } from "@/lib/deck/build";
import { deleteProspect, getProspect, saveProspect, STATUSES, STATUS_LABEL, type ProspectEdit, type ProspectRow } from "@/lib/deck/prospects";
import { isUuid } from "@/lib/consulting/api";

export default function Ficha() {
  return (
    <AdminGate section="Prospectos" back={{ href: "/consola/prospectos", label: "Volver a prospectos" }}>
      <Body />
    </AdminGate>
  );
}

const toEdit = (r: ProspectRow): ProspectEdit => ({
  status: r.status, lang: r.lang, company: r.company, contact_name: r.contact_name ?? "", contact_email: r.contact_email ?? "", contact_title: r.contact_title ?? "",
  industry: r.industry ?? "", size: r.size ?? "", city: r.city ?? "", context: r.context ?? "", needs: r.needs ?? "", goals: r.goals ?? "", internal_notes: r.internal_notes ?? "",
});

function Body() {
  const { id } = useParams<{ id: string }>();
  const { sb } = useAdmin();
  const [row, setRow] = useState<ProspectRow | null | undefined>(undefined);
  const [f, setF] = useState<ProspectEdit | null>(null);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [del, setDel] = useState(false);
  const [versionOpen, setVersionOpen] = useState(false);

  const load = useCallback(async () => {
    if (!sb || !isUuid(id)) { setRow(null); return; }
    const r = await getProspect(sb, id);
    if (!r.ok) { setErr(r.error); setRow(null); return; }
    setRow(r.data); if (r.data) setF(toEdit(r.data));
  }, [sb, id]);
  useEffect(() => { load(); }, [load]);

  const dirty = useMemo(() => !!row && !!f && JSON.stringify(toEdit(row)) !== JSON.stringify(f), [row, f]);
  const deck = useMemo(() => (row ? buildProspectDeck(row) : null), [row]);

  const save = async () => {
    if (!sb || !f || !f.company.trim()) return;
    setBusy(true); setErr("");
    const r = await saveProspect(sb, id, f);
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    setSaved(true); setTimeout(() => setSaved(false), 2000);
    await load();
  };
  const remove = async () => {
    if (!sb) return;
    setBusy(true);
    const r = await deleteProspect(sb, id);
    setBusy(false);
    if (!r.ok) { setErr(r.error); setDel(false); return; }
    window.location.href = "/consola/prospectos";
  };

  if (row === undefined) return <div className="mx-auto max-w-6xl px-6 py-8 text-sm text-slate-500">Cargando…</div>;
  if (!row || !f || !deck) return (
    <div className="mx-auto max-w-6xl px-6 py-8"><div className="card p-8 text-center">
      <div className="text-lg font-semibold">No encontramos este prospecto</div>
      {err && <p className="mt-2 text-sm text-coral">{err}</p>}
      <Link href="/consola/prospectos" className="btn-ghost mt-4 inline-flex">Volver a prospectos</Link>
    </div></div>
  );

  const set = <K extends keyof ProspectEdit>(k: K, v: ProspectEdit[K]) => setF({ ...f, [k]: v });
  const field = (k: keyof ProspectEdit, label: string, o?: { rows?: number; max?: number; type?: string }) => (
    <div className={o?.rows ? "sm:col-span-2" : ""}>
      <label className="label" htmlFor={`f-${k}`}>{label}</label>
      {o?.rows
        ? <textarea id={`f-${k}`} className="input min-h-[88px]" rows={o.rows} maxLength={o.max} value={f[k]} onChange={(e) => set(k, e.target.value as never)} />
        : <input id={`f-${k}`} type={o?.type ?? "text"} className="input" maxLength={o?.max ?? 200} value={f[k]} onChange={(e) => set(k, e.target.value as never)} />}
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold">{row.company}</h1>
          <p className="mt-1 text-sm text-slate-500">{row.source === "indice" ? "Llegó por el Índice de Alineación del sitio" : "Alta manual"}{row.consent ? " · aceptó que lo contactemos" : " · sin consentimiento de contacto registrado"}</p>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <button className="btn-primary" onClick={() => setPlaying(true)} disabled={dirty} title={dirty ? "Guarda primero los cambios" : undefined}><Play size={14} /> Presentar</button>
          <button className="btn-ghost" onClick={() => printDeck(deck.name)} disabled={dirty}><Printer size={14} /> Descargar PDF</button>
        </div>
      </div>
      {err && <div role="alert" className="mt-4 rounded-xl bg-coral/10 px-4 py-2 text-sm text-coral">{err}</div>}
      {dirty && <p className="mt-3 text-xs text-amber-700">Hay cambios sin guardar. La presentación se actualiza cuando los guardas.</p>}

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <section className="card p-6 lg:col-span-2">
          <h2 className="font-semibold">Ficha</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {field("company", "Empresa")}
            {field("contact_name", "Contacto")}
            {field("contact_title", "Cargo")}
            {field("contact_email", "Correo", { type: "email" })}
            {field("industry", "Industria")}
            {field("size", "Tamaño (colaboradores)")}
            {field("city", "Ciudad")}
            <div><label className="label">Estado</label><Dropdown label="Estado" value={f.status} onChange={(v) => set("status", v)} options={STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} /></div>
            <div><label className="label">Idioma de la presentación</label><Dropdown label="Idioma" value={f.lang} onChange={(v) => set("lang", v)} options={[{ value: "es", label: "Español" }, { value: "en", label: "English" }]} /></div>
          </div>

          <h2 className="mt-8 font-semibold">Lo que sale en la presentación</h2>
          <p className="mt-1 text-xs text-slate-400">Se muestra tal como lo escribes (se recorta si es muy largo). No se agrega nada que no esté aquí.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {field("context", "Contexto de la empresa", { rows: 4, max: 4000 })}
            {field("needs", "Necesidades", { rows: 4, max: 4000 })}
            {field("goals", "Objetivos", { rows: 4, max: 4000 })}
          </div>

          <h2 className="mt-8 font-semibold">Notas internas <span className="chip ml-1 bg-slate-100 text-slate-500">privadas</span></h2>
          <p className="mt-1 text-xs text-slate-400">Sólo las ve el equipo mêtis. Nunca aparecen en la presentación.</p>
          <textarea className="input mt-3 min-h-[88px]" rows={4} maxLength={8000} aria-label="Notas internas" value={f.internal_notes} onChange={(e) => set("internal_notes", e.target.value)} />

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button className="btn-primary" onClick={save} disabled={busy || !dirty || !f.company.trim()}><Save size={14} /> {busy ? "Guardando…" : "Guardar"}</button>
            {saved && <span className="text-sm text-sob" role="status">Guardado</span>}
            <button className="ml-auto inline-flex items-center gap-1 text-sm text-slate-400 hover:text-coral" onClick={() => setDel(true)}><Trash2 size={14} /> Eliminar prospecto</button>
          </div>
        </section>

        <aside className="space-y-4">
          <section className="card p-6">
            <h2 className="font-semibold">Índice de Alineación</h2>
            {row.index_score === null ? <p className="mt-2 text-sm text-slate-500">Este prospecto no ha contestado el Índice. La presentación se arma sin esa parte.</p> : (
              <>
                <div className="mt-3 text-5xl font-extralight tabular-nums text-ink">{row.index_score}</div>
                <div className="mt-1 text-sm text-slate-500">{levelOf(row.index_score).name}</div>
                {row.index_retakes > 0 && row.index_prev !== null && <p className="mt-2 text-xs text-slate-400">Lo repitió {row.index_retakes} {row.index_retakes === 1 ? "vez" : "veces"}. Resultado anterior: {row.index_prev}.</p>}
                <p className="mt-3 text-xs text-slate-400">Autodiagnóstico de una sola persona, versión {row.index_version ?? "—"}. No sustituye un diagnóstico de la empresa.</p>
              </>
            )}
          </section>
          <section className="card p-6">
            <h2 className="font-semibold">El pitch en vivo</h2>
            <p className="mt-2 text-sm text-slate-500">{deck.slides.length} láminas, armadas con la ficha y el resultado del Índice, sin IA. Cambia cada vez que cambias la ficha; para editarla o mandarla, guarda una versión abajo.</p>
            <ol className="mt-3 space-y-1 text-sm text-slate-600">{deck.slides.map((s, i) => <li key={i} className="flex gap-2"><span className="w-5 text-right tabular-nums text-slate-300">{i + 1}</span>{s.label}</li>)}</ol>
          </section>
        </aside>
      </div>

      {sb && <div className="mt-4"><CommercialDecks sb={sb} prospect={row} dirty={dirty} onOpen={setVersionOpen} /></div>}

      <ConfirmDialog open={del} title="Eliminar prospecto" message={<>Se borra la ficha de <strong>{row.company}</strong>. La respuesta original del Índice se conserva.</>} confirmLabel="Eliminar" destructive busy={busy} onConfirm={remove} onCancel={() => setDel(false)} />
      {playing && <DeckPlayer deck={deck} onExit={() => setPlaying(false)} onPrint={() => printDeck(deck.name)} />}
      {!versionOpen && <PrintDeck deck={deck} />}
    </div>
  );
}
