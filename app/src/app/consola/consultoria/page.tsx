"use client";
/**
 * Espacio de consultoría · cartera.
 * Con la migración 0032: encargos reales que la persona tiene asignados (metis.cw_portfolio).
 * El administrador métis además da de alta consultores, crea encargos y asigna líder y colaboradores,
 * y administra Métis Intelligence (P2: interruptor, topes, autorizaciones y medición).
 * Sin 0032 o sin Supabase: prototipo de demostración (P0).
 */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Building2, ChevronRight, Plus, Sparkles, UserPlus, Users, X } from "lucide-react";
import { ConsultingGate, useConsulting } from "@/components/consulting/Gate";
import { StageRoute } from "@/components/consulting/StageRoute";
import { DemoPortfolio } from "@/components/consulting/DemoPortfolio";
import { STAGE_LABEL, stageOf } from "@/lib/consulting/demo";
import { focusStage } from "@/lib/consulting/rules";
import { db, run, type PortfolioRow } from "@/lib/consulting/api";
import { AiAdmin } from "@/components/consulting/AiAdmin";

export default function Cartera() {
  return (
    <ConsultingGate back={{ href: "/consola", label: "Volver a clientes" }}>
      <Switch />
    </ConsultingGate>
  );
}

function Switch() {
  const { mode } = useConsulting();
  return mode === "live" ? <LivePortfolio /> : <DemoPortfolio />;
}

const when = (s: string | null) => s ? new Date(s).toLocaleDateString("es-MX", { day: "numeric", month: "short" }) : "—";
const ROLE: Record<string, string> = { lead: "Líder", collaborator: "Colaborador", admin: "Administrador" };

function LivePortfolio() {
  const { sb, isAdmin } = useConsulting();
  const [rows, setRows] = useState<PortfolioRow[] | null>(null);
  const [err, setErr] = useState("");
  const [panel, setPanel] = useState<"" | "consultants" | "new" | "ai">("");

  const load = useCallback(async () => {
    if (!sb) return;
    const r = await run<PortfolioRow[]>(db(sb).rpc("cw_portfolio"));
    if (r.ok) { setRows(r.data); setErr(""); } else setErr(r.error);
  }, [sb]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 page-in">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Mis encargos</h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">Ves sólo los encargos que tienes asignados. Asignarte un encargo no te da acceso al portal del cliente: trabajas aquí y lo oficial se publica cuando el cliente lo aprueba.</p>
        </div>
        {isAdmin && (
          <div className="ml-auto flex gap-2">
            <button className="btn-ghost !py-1.5 text-sm" onClick={() => setPanel(panel === "ai" ? "" : "ai")}><Sparkles size={14} className="text-indigo" /> IA</button>
            <button className="btn-ghost !py-1.5 text-sm" onClick={() => setPanel(panel === "consultants" ? "" : "consultants")}><Users size={14} /> Consultores</button>
            <button className="btn-primary !py-1.5 text-sm" onClick={() => setPanel(panel === "new" ? "" : "new")}><Plus size={14} /> Nuevo encargo</button>
          </div>
        )}
      </div>

      {isAdmin && panel === "ai" && sb && <AiAdmin sb={sb} onClose={() => setPanel("")} />}
      {isAdmin && panel === "consultants" && <ConsultantsPanel onClose={() => setPanel("")} />}
      {isAdmin && panel === "new" && <NewEngagement onClose={() => setPanel("")} onCreated={() => { setPanel(""); load(); }} />}

      {err && <div className="card p-4 mt-6 text-sm text-coral">{err}</div>}
      {rows === null && !err && <div className="text-sm text-slate-500 mt-6">Cargando…</div>}
      {rows && rows.length === 0 && (
        <div className="card p-8 mt-6 text-center">
          <div className="font-semibold">Todavía no tienes encargos asignados</div>
          <p className="text-sm text-slate-500 mt-1">{isAdmin ? "Crea un encargo para una empresa y asigna a su consultor líder." : "Cuando el administrador de métis te asigne un encargo, aparecerá aquí."}</p>
        </div>
      )}
      {rows && rows.length > 0 && (
        <div className="card overflow-x-auto mt-6">
          <table className="w-full min-w-[860px]">
            <thead className="border-b border-slate-100">
              <tr>
                <th className="th">Empresa y encargo</th>
                <th className="th">Ruta</th>
                <th className="th">Etapa prioritaria</th>
                <th className="th">Mi papel</th>
                <th className="th text-right">Validaciones</th>
                <th className="th">Último movimiento</th>
                <th className="th" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((e) => {
                const f = focusStage(e.stages);
                return (
                  <tr key={e.engagement_id} className="hover:bg-slate-50/60">
                    <td className="td">
                      <div className="flex items-center gap-2">
                        <Building2 size={14} className="text-slate-400 shrink-0" />
                        <div>
                          <div className="font-medium">{e.tenant_name}</div>
                          <div className="text-[12px] text-slate-500">{e.name} · {e.lead_name ?? "Sin líder"}{e.status !== "active" ? ` · ${e.status === "paused" ? "En pausa" : "Cerrado"}` : ""}</div>
                        </div>
                      </div>
                    </td>
                    <td className="td w-[200px]"><StageRoute stages={e.stages} compact /></td>
                    <td className="td">
                      <div className="font-medium">{stageOf(f).name}</div>
                      <div className="text-[11px] text-slate-400">{STAGE_LABEL[e.stages[f]]}</div>
                    </td>
                    <td className="td text-[13px] text-slate-600">{e.my_role ? ROLE[e.my_role] : "—"}</td>
                    <td className="td text-right whitespace-nowrap">
                      {Number(e.in_review) > 0 && <span className="chip bg-sky-soft text-sky mr-1">{e.in_review} por validar</span>}
                      {Number(e.changes) > 0 && <span className="chip bg-amber-soft text-amber-800">{e.changes} con cambios</span>}
                      {Number(e.in_review) + Number(e.changes) === 0 && <span className="text-slate-300">—</span>}
                    </td>
                    <td className="td text-[12px] text-slate-500">{when(e.last_move)}</td>
                    <td className="td text-right whitespace-nowrap">
                      <Link href={`/consola/consultoria/${e.engagement_id}`} className="btn-ghost !py-1 text-xs">Abrir <ChevronRight size={13} /></Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-[11px] text-slate-400 mt-3">Los puntos son estados reales de cada etapa: completada, en curso, pendiente o no contratada. No se muestran porcentajes de avance.</p>
    </div>
  );
}

interface Consultant { user_id: string; name: string | null; email: string | null; active: boolean; can_publish: boolean; engagements: number }

function ConsultantsPanel({ onClose }: { onClose: () => void }) {
  const { sb } = useConsulting();
  const [list, setList] = useState<Consultant[]>([]);
  const [email, setEmail] = useState("");
  const [pub, setPub] = useState(false);
  const [msg, setMsg] = useState("");
  const load = useCallback(async () => {
    if (!sb) return;
    const r = await run<Consultant[]>(db(sb).rpc("cw_consultant_list"));
    if (r.ok) setList(r.data); else setMsg(r.error);
  }, [sb]);
  useEffect(() => { load(); }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sb || !email.trim()) return;
    const r = await run(db(sb).rpc("cw_add_consultant", { p_email: email.trim(), p_can_publish: pub }));
    if (r.ok) { setEmail(""); setPub(false); setMsg(""); load(); } else setMsg(r.error);
  };
  const set = async (c: Consultant, patch: Partial<Pick<Consultant, "active" | "can_publish">>) => {
    if (!sb) return;
    const r = await run(db(sb).from("cw_consultants").update(patch).eq("user_id", c.user_id));
    if (r.ok) load(); else setMsg(r.error);
  };

  return (
    <div className="card p-5 mt-5 detail-in">
      <div className="flex items-center gap-2">
        <h2 className="font-semibold">Consultores</h2>
        <button className="ml-auto p-1 text-slate-400 hover:text-ink" onClick={onClose} aria-label="Cerrar"><X size={16} /></button>
      </div>
      <p className="text-sm text-slate-500 mt-1">Un consultor sólo ve los encargos que le asignes. Darlo de alta no lo hace administrador de ningún portal. «Puede publicar» le permite llevar al portal una versión ya aprobada por el cliente, y sólo en los encargos donde además sea líder con ese permiso.</p>
      <form onSubmit={add} className="flex flex-wrap items-end gap-3 mt-4">
        <label className="flex-1 min-w-[220px]"><span className="label">Correo de la persona</span>
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nombre@metisalign.mx" /></label>
        <label className="flex items-center gap-2 text-sm pb-2"><input type="checkbox" checked={pub} onChange={(e) => setPub(e.target.checked)} /> Puede publicar</label>
        <button className="btn-primary !py-2" type="submit"><UserPlus size={14} /> Dar de alta</button>
      </form>
      {msg && <p className="text-sm text-coral mt-2">{msg}</p>}
      <table className="w-full mt-4">
        <thead><tr><th className="th">Persona</th><th className="th text-right">Encargos</th><th className="th">Puede publicar</th><th className="th">Estado</th></tr></thead>
        <tbody className="divide-y divide-slate-100">
          {list.map((c) => (
            <tr key={c.user_id} className={c.active ? "" : "opacity-60"}>
              <td className="td"><div className="font-medium">{c.name ?? c.email}</div><div className="text-[12px] text-slate-500">{c.email}</div></td>
              <td className="td text-right tabular-nums">{c.engagements}</td>
              <td className="td"><input type="checkbox" checked={c.can_publish} onChange={(e) => set(c, { can_publish: e.target.checked })} aria-label="Puede publicar" /></td>
              <td className="td"><button className="btn-ghost !py-1 text-xs" onClick={() => set(c, { active: !c.active })}>{c.active ? "Desactivar" : "Reactivar"}</button></td>
            </tr>
          ))}
          {list.length === 0 && <tr><td className="td text-sm text-slate-500" colSpan={4}>Todavía no hay consultores dados de alta.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

interface Tenant { id: string; name: string }

function NewEngagement({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { sb } = useConsulting();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [cons, setCons] = useState<Consultant[]>([]);
  const [f, setF] = useState({ tenant: "", name: "", kind: "implementation", lead: "", leadPublish: false, collabs: [] as string[], evolve: false });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!sb) return;
    db(sb).rpc("platform_tenants").then((r) => setTenants(((r.data ?? []) as Tenant[]).map((t) => ({ id: t.id, name: t.name }))));
    db(sb).rpc("cw_consultant_list").then((r) => setCons(((r.data ?? []) as Consultant[]).filter((c) => c.active)));
  }, [sb]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sb) return;
    if (!f.tenant || !f.name.trim()) { setMsg("Elige la empresa y escribe el nombre del encargo."); return; }
    setBusy(true); setMsg("");
    const stages = { discover: "pending", design: "pending", align: "pending", execute: "pending", evolve: f.evolve ? "pending" : "not_contracted" };
    const r = await run<{ id: string }>(db(sb).from("cw_engagements").insert({ tenant_id: f.tenant, name: f.name.trim(), kind: f.kind, stages }).select("id").single());
    if (!r.ok) { setMsg(r.error); setBusy(false); return; }
    const as = [
      ...(f.lead ? [{ engagement_id: r.data.id, user_id: f.lead, role: "lead", can_publish: f.leadPublish }] : []),
      ...f.collabs.filter((c) => c !== f.lead).map((c) => ({ engagement_id: r.data.id, user_id: c, role: "collaborator", can_publish: false })),
    ];
    if (as.length) {
      const a = await run(db(sb).from("cw_assignments").insert(as));
      if (!a.ok) { setMsg("El encargo se creó, pero no se pudo asignar: " + a.error); setBusy(false); return; }
    }
    setBusy(false);
    onCreated();
  };

  return (
    <form onSubmit={save} className="card p-5 mt-5 detail-in">
      <div className="flex items-center gap-2">
        <h2 className="font-semibold">Nuevo encargo</h2>
        <button type="button" className="ml-auto p-1 text-slate-400 hover:text-ink" onClick={onClose} aria-label="Cerrar"><X size={16} /></button>
      </div>
      <div className="grid sm:grid-cols-2 gap-4 mt-4">
        <label><span className="label">Empresa</span>
          <select className="input" value={f.tenant} onChange={(e) => setF({ ...f, tenant: e.target.value })}>
            <option value="">Elige…</option>
            {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select></label>
        <label><span className="label">Nombre del encargo</span>
          <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Implementación 2026" maxLength={120} /></label>
        <label><span className="label">Tipo</span>
          <select className="input" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
            <option value="diagnosis">Diagnóstico</option><option value="implementation">Implementación</option><option value="growth">Growth</option><option value="other">Otro</option>
          </select></label>
        <label className="flex items-center gap-2 text-sm sm:pt-6"><input type="checkbox" checked={f.evolve} onChange={(e) => setF({ ...f, evolve: e.target.checked })} /> Incluye Evolve (Growth y revisiones)</label>
        <label><span className="label">Consultor líder</span>
          <select className="input" value={f.lead} onChange={(e) => setF({ ...f, lead: e.target.value })}>
            <option value="">Sin líder por ahora</option>
            {cons.map((c) => <option key={c.user_id} value={c.user_id}>{c.name ?? c.email}</option>)}
          </select></label>
        <label className="flex items-center gap-2 text-sm sm:pt-6"><input type="checkbox" checked={f.leadPublish} disabled={!f.lead} onChange={(e) => setF({ ...f, leadPublish: e.target.checked })} /> El líder puede publicar en este encargo</label>
      </div>
      {cons.length > 1 && (
        <div className="mt-4">
          <span className="label">Colaboradores</span>
          <div className="flex flex-wrap gap-2 mt-1">
            {cons.filter((c) => c.user_id !== f.lead).map((c) => {
              const on = f.collabs.includes(c.user_id);
              return <button type="button" key={c.user_id} onClick={() => setF({ ...f, collabs: on ? f.collabs.filter((x) => x !== c.user_id) : [...f.collabs, c.user_id] })}
                className={"chip " + (on ? "bg-indigo-soft text-indigo" : "bg-slate-100 text-slate-600")}>{c.name ?? c.email}</button>;
            })}
          </div>
        </div>
      )}
      {cons.length === 0 && <p className="text-sm text-slate-500 mt-3">Primero da de alta al menos un consultor en «Consultores».</p>}
      {msg && <p className="text-sm text-coral mt-3">{msg}</p>}
      <div className="flex justify-end gap-2 mt-4">
        <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn-primary" disabled={busy}>{busy ? "Creando…" : "Crear encargo"}</button>
      </div>
    </form>
  );
}
