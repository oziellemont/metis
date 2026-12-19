"use client";
/** Consola → Prospectos: quienes terminan el Índice de Alineación del sitio (alta automática) y altas manuales. Sólo equipo mêtis. */
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { AdminGate, useAdmin } from "@/components/consola/AdminGate";
import { Dropdown } from "@/components/ui/motion";
import { createManualProspect, listProspects, STATUSES, STATUS_LABEL, type ProspectRow, type ProspectStatus } from "@/lib/deck/prospects";
import { levelOf } from "@/lib/deck/build";

const day = (s: string) => new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Monterrey" }).format(new Date(s)).replace(/\./g, "");

export default function Prospectos() {
  return (
    <AdminGate section="Prospectos" back={{ href: "/consola/presentaciones", label: "Presentaciones" }}>
      <Body />
    </AdminGate>
  );
}

function Body() {
  const { sb, userId } = useAdmin();
  const [rows, setRows] = useState<ProspectRow[] | null>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [st, setSt] = useState<"all" | ProspectStatus>("all");
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ company: "", contact_name: "", contact_email: "", industry: "", lang: "es" as "es" | "en" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!sb) return;
    const r = await listProspects(sb);
    if (r.ok) { setRows(r.data); setErr(""); } else { setRows([]); setErr(r.error); }
  }, [sb]);
  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (rows ?? []).filter((r) => (st === "all" || r.status === st) && (!t || [r.company, r.contact_name, r.contact_email, r.industry].some((x) => (x ?? "").toLowerCase().includes(t))));
  }, [rows, q, st]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sb) return;
    setBusy(true);
    const r = await createManualProspect(sb, f, userId);
    setBusy(false);
    if (!r.ok) { setErr(r.error); return; }
    window.location.href = `/consola/prospectos/${r.data}`;
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Prospectos</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">Llegan solos cuando alguien termina el Índice de Alineación en el sitio. No tienen portal ni usuario. Sólo los ve el equipo mêtis.</p>
        </div>
        <button className="btn-primary ml-auto" onClick={() => setAdding((v) => !v)}><Plus size={14} /> Agregar a mano</button>
      </div>

      {err && <div role="alert" className="mt-4 rounded-xl bg-coral/10 px-4 py-2 text-sm text-coral">{err}</div>}

      {adding && (
        <form onSubmit={add} className="card mt-5 grid gap-3 p-5 sm:grid-cols-2">
          <div><label className="label" htmlFor="pm-emp">Empresa</label><input id="pm-emp" className="input" required maxLength={200} value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} /></div>
          <div><label className="label" htmlFor="pm-nom">Contacto</label><input id="pm-nom" className="input" value={f.contact_name} onChange={(e) => setF({ ...f, contact_name: e.target.value })} /></div>
          <div><label className="label" htmlFor="pm-cor">Correo</label><input id="pm-cor" type="email" className="input" value={f.contact_email} onChange={(e) => setF({ ...f, contact_email: e.target.value })} /></div>
          <div><label className="label" htmlFor="pm-ind">Industria</label><input id="pm-ind" className="input" value={f.industry} onChange={(e) => setF({ ...f, industry: e.target.value })} /></div>
          <div><label className="label">Idioma de la presentación</label><Dropdown label="Idioma" value={f.lang} onChange={(v) => setF({ ...f, lang: v })} options={[{ value: "es", label: "Español" }, { value: "en", label: "English" }]} /></div>
          <div className="flex items-end"><button className="btn-primary" disabled={busy || !f.company.trim()}>{busy ? "Creando…" : "Crear y abrir ficha"}</button></div>
        </form>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <label className="relative">
          <span className="sr-only">Buscar</span>
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input !pl-9" placeholder="Buscar empresa o persona" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <Dropdown label="Estado" value={st} onChange={(v) => setSt(v as "all" | ProspectStatus)} options={[{ value: "all", label: "Todos los estados" }, ...STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))]} />
        {rows && <span className="text-sm text-slate-400">{shown.length} de {rows.length}</span>}
      </div>

      <div className="card mt-4 overflow-x-auto">
        {rows === null ? <div className="p-6 text-sm text-slate-500">Cargando…</div> : shown.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">{rows.length === 0 ? "Todavía no hay prospectos. Aparecerán aquí cuando alguien termine el Índice en el sitio." : "Ningún prospecto coincide con la búsqueda."}</div>
        ) : (
          <table className="w-full min-w-[760px] text-sm">
            <thead><tr className="border-b border-slate-100 text-left text-xs text-slate-400"><th className="px-4 py-3 font-medium">Empresa</th><th className="px-4 py-3 font-medium">Contacto</th><th className="px-4 py-3 font-medium">Índice</th><th className="px-4 py-3 font-medium">Estado</th><th className="px-4 py-3 font-medium">Llegó</th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60">
                  <td className="px-4 py-3"><Link href={`/consola/prospectos/${r.id}`} className="font-medium text-ink hover:text-indigo">{r.company}</Link><div className="text-xs text-slate-400">{[r.industry, r.city].filter(Boolean).join(" · ")}</div></td>
                  <td className="px-4 py-3 text-slate-600">{r.contact_name ?? "—"}<div className="text-xs text-slate-400">{r.contact_email ?? ""}</div></td>
                  <td className="px-4 py-3">{r.index_score === null ? <span className="text-slate-400">—</span> : <><span className="text-base font-light tabular-nums">{r.index_score}</span><span className="ml-2 text-xs text-slate-400">{levelOf(r.index_score).name}</span>{r.index_retakes > 0 && <span className="ml-2 chip bg-slate-100 text-slate-500">repitió {r.index_retakes}</span>}</>}</td>
                  <td className="px-4 py-3"><span className={"chip " + (r.status === "new" ? "bg-indigo-soft text-indigo" : "bg-slate-100 text-slate-600")}>{STATUS_LABEL[r.status]}</span></td>
                  <td className="px-4 py-3 text-slate-500">{day(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
