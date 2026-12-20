"use client";
/**
 * Métis Intelligence (P2) · panel del administrador en Consola › Consultoría.
 * Interruptor global, tope mensual global, modelo, tope por empresa, autorización con registro y medición de calidad y costo.
 * Todo lo valida la base (cw_ai_global_set, cw_ai_cap_set, cw_ai_set, cw_ai_admin): esta pantalla sólo lo refleja.
 */
import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { db } from "@/lib/consulting/api";
import { aiError, usd } from "@/lib/consulting/ai";
import type { supabaseBrowser } from "@/lib/supabase/client";

type Sb = NonNullable<ReturnType<typeof supabaseBrowser>>;
export interface AiAdminData {
  global: { enabled: boolean; cap_usd: number; model: string; tenant_default_usd: number; user_daily_runs: number; spent_usd: number; period: string };
  tenants: { tenant_id: string; name: string; enabled: boolean; cap_usd: number; spent_usd: number; authorized_at: string | null; note: string | null; authorized_by: string | null }[];
  quality: { runs: number; ok: number; errors: number; reviewed: number; useful: number; discarded: number; applied_items: number; cost_usd: number; avg_latency_ms: number };
}
const MODELS = [
  { id: "gpt-4.1-mini", label: "gpt-4.1-mini (recomendado)" },
  { id: "gpt-4o-mini", label: "gpt-4o-mini (más barato)" },
  { id: "gpt-4.1", label: "gpt-4.1 (más caro, para pruebas)" },
];
const when = (s: string | null) => s ? new Date(s).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "";

export function AiAdmin({ sb, onClose }: { sb: Sb; onClose: () => void }) {
  const [d, setD] = useState<AiAdminData | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const r = await db(sb).rpc("cw_ai_admin");
    if (r.error) setErr(aiError(r.error.message)); else { setD(r.data as AiAdminData); setErr(""); }
  }, [sb]);
  useEffect(() => { load(); }, [load]);
  const call = async (fn: string, args: Record<string, unknown>) => {
    const r = await db(sb).rpc(fn, args);
    if (r.error) { setErr(aiError(r.error.message)); return false; }
    setErr(""); load(); return true;
  };
  return <><AiAdminView d={d} err={err} onClose={onClose}
    onGlobal={(enabled, cap, model) => call("cw_ai_global_set", { p_enabled: enabled, p_cap: cap, p_model: model })}
    onCap={(t, cap) => call("cw_ai_cap_set", { p_tenant: t, p_cap: cap })}
    onSet={(t, on, note) => call("cw_ai_set", { p_tenant: t, p_enabled: on, p_note: note })} />
    <PitchAi sb={sb} /></>;
}

/** IA para pitches y propuestas (D4, 0038): interruptor y tope propio del equipo mêtis (no se cobra a ninguna empresa). */
export function PitchAi({ sb }: { sb: Sb }) {
  const [s, setS] = useState<{ enabled: boolean; cap_usd: number; spent_usd: number } | null | "missing">(null);
  const [cap, setCap] = useState("");
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const r = await db(sb).rpc("deck_ai_status", { p_type: "prospect", p_deck: null });
    if (r.error) { if (/deck_ai|PGRST202|could not find/i.test(r.error.message)) setS("missing"); else setErr(aiError(r.error.message)); return; }
    const d = r.data as { enabled: boolean; cap_usd: number; spent_usd: number };
    setS(d); setCap(String(d.cap_usd)); setErr("");
  }, [sb]);
  useEffect(() => { load(); }, [load]);
  const set = async (enabled: boolean) => {
    const r = await db(sb).rpc("deck_ai_set", { p_enabled: enabled, p_cap: Number(cap) });
    if (r.error) setErr(aiError(r.error.message)); else load();
  };
  return <PitchAiView s={s} cap={cap} setCap={setCap} err={err} onSet={set} />;
}

export function PitchAiView({ s, cap, setCap, err, onSet }: {
  s: { enabled: boolean; cap_usd: number; spent_usd: number } | null | "missing"; cap: string; setCap: (v: string) => void; err: string; onSet: (enabled: boolean) => void;
}) {
  return (
    <div className="card p-5 mt-3">
      <h2 className="font-semibold">IA para pitches y propuestas</h2>
      <p className="text-sm text-slate-500 mt-1 max-w-3xl">Propone narrativa, orden, textos y notas del presentador según la audiencia. Sólo la usa el equipo mêtis en Prospectos y se paga del presupuesto de mêtis, no de una empresa. No agrega cifras ni precios y siempre queda como borrador. También necesita que la IA esté encendida para toda la plataforma.</p>
      {err && <p className="text-sm text-coral mt-2" role="alert">{err}</p>}
      {s === "missing" && <p className="text-sm text-amber-800 mt-3">Falta correr la migración 0038 en Supabase.</p>}
      {s === null && !err && <p className="text-sm text-slate-500 mt-3">Cargando…</p>}
      {s && s !== "missing" && (
        <div className="mt-3 grid gap-3 sm:grid-cols-[auto_200px_auto] items-end">
          <div><span className="label">Estado</span><span className={"chip " + (s.enabled ? "bg-mint-soft text-sob" : "bg-slate-100 text-slate-500")}>{s.enabled ? "Encendida" : "Apagada"}</span></div>
          <label><span className="label">Tope mensual (USD)</span><input className="input" type="number" min={0} max={1000} value={cap} onChange={(e) => setCap(e.target.value)} /></label>
          <div className="flex gap-2">
            <button className="btn-ghost !py-2 text-sm" onClick={() => onSet(s.enabled)}>Guardar</button>
            <button className={(s.enabled ? "btn-ghost" : "btn-primary") + " !py-2 text-sm"} onClick={() => onSet(!s.enabled)}>{s.enabled ? "Apagar" : "Encender"}</button>
          </div>
          <p className="sm:col-span-3 text-[12px] text-slate-500">Gasto de este mes: {usd(s.spent_usd)} de {usd(s.cap_usd)}.</p>
        </div>
      )}
    </div>
  );
}

export function AiAdminView({ d, err, onClose, onGlobal, onCap, onSet }: {
  d: AiAdminData | null; err: string; onClose: () => void;
  onGlobal: (enabled: boolean, cap: number, model: string) => Promise<boolean>;
  onCap: (tenant: string, cap: number) => Promise<boolean>;
  onSet: (tenant: string, on: boolean, note: string | null) => Promise<boolean>;
}) {
  const [cap, setCap] = useState("");
  const [model, setModel] = useState("");
  const [caps, setCaps] = useState<Record<string, string>>({});
  const [authFor, setAuthFor] = useState<string | null>(null);
  const [note, setNote] = useState("");
  useEffect(() => { if (d) { setCap(String(d.global.cap_usd)); setModel(d.global.model); } }, [d]);
  const q = d?.quality;
  const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)} %` : "—");

  return (
    <div className="card p-5 mt-5 detail-in">
      <div className="flex items-center gap-2">
        <h2 className="font-semibold">Métis Intelligence</h2>
        <button className="ml-auto p-1 text-slate-400 hover:text-ink" onClick={onClose} aria-label="Cerrar"><X size={16} /></button>
      </div>
      <p className="text-sm text-slate-500 mt-1 max-w-3xl">Para que un consultor pueda usar la IA hacen falta tres cosas: que esté encendida aquí, que la empresa la autorice y que el servidor tenga la llave de OpenAI de Mêtis Align. La IA sólo lee y propone; nunca aprueba, publica ni cambia datos oficiales.</p>
      {err && <p className="text-sm text-coral mt-2" role="alert">{err}</p>}
      {!d && !err && <p className="text-sm text-slate-500 mt-3">Cargando…</p>}
      {d && (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-[auto_1fr_1fr_auto] items-end">
            <div>
              <span className="label">Toda la plataforma</span>
              <span className={"chip " + (d.global.enabled ? "bg-mint-soft text-sob" : "bg-slate-100 text-slate-500")}>{d.global.enabled ? "Encendida" : "Apagada"}</span>
            </div>
            <label><span className="label">Tope mensual global (USD)</span><input className="input" type="number" min={0} max={10000} value={cap} onChange={(e) => setCap(e.target.value)} /></label>
            <label><span className="label">Modelo</span>
              <select className="input" value={model} onChange={(e) => setModel(e.target.value)}>{MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
            <div className="flex gap-2">
              <button className="btn-ghost !py-2 text-sm" onClick={() => onGlobal(d.global.enabled, Number(cap), model)}>Guardar</button>
              <button className={(d.global.enabled ? "btn-ghost" : "btn-primary") + " !py-2 text-sm"} onClick={() => onGlobal(!d.global.enabled, Number(cap), model)}>{d.global.enabled ? "Apagar" : "Encender"}</button>
            </div>
          </div>
          <p className="text-[12px] text-slate-500 mt-2">Gasto de {d.global.period}: {usd(d.global.spent_usd)} de {usd(d.global.cap_usd)}. Tope por empresa si no se cambia: {usd(d.global.tenant_default_usd)}. Máximo {d.global.user_daily_runs} consultas por consultor al día.</p>

          <h3 className="font-semibold text-sm mt-6">Empresas</h3>
          {d.tenants.length === 0 && <p className="text-sm text-slate-500 mt-2">Todavía no hay empresas con encargo.</p>}
          {d.tenants.length > 0 && (
            <table className="w-full mt-2">
              <thead><tr><th className="th">Empresa</th><th className="th">Autorización</th><th className="th text-right">Gasto del mes</th><th className="th">Tope (USD)</th><th className="th"></th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {d.tenants.map((t) => (
                  <tr key={t.tenant_id}>
                    <td className="td font-medium">{t.name}</td>
                    <td className="td text-[12px]">
                      {t.enabled
                        ? <><span className="chip bg-mint-soft text-sob">Autorizada</span><div className="text-slate-500 mt-0.5">{t.authorized_by ? `${t.authorized_by}, ` : ""}{when(t.authorized_at)}</div>{t.note && <div className="text-slate-400 max-w-xs">{t.note}</div>}</>
                        : <span className="chip bg-slate-100 text-slate-500">Sin autorizar</span>}
                    </td>
                    <td className="td text-right tabular-nums text-sm">{usd(t.spent_usd)}</td>
                    <td className="td">
                      <div className="flex gap-1">
                        <input className="input !py-1 !w-20 text-sm" type="number" min={0} max={1000} value={caps[t.tenant_id] ?? String(t.cap_usd)} onChange={(e) => setCaps({ ...caps, [t.tenant_id]: e.target.value })} />
                        {caps[t.tenant_id] !== undefined && caps[t.tenant_id] !== String(t.cap_usd) &&
                          <button className="btn-ghost !py-1 text-[12px]" onClick={async () => { if (await onCap(t.tenant_id, Number(caps[t.tenant_id]))) setCaps(({ [t.tenant_id]: _, ...rest }) => rest); }}>Guardar</button>}
                      </div>
                    </td>
                    <td className="td text-right">
                      {t.enabled
                        ? <button className="btn-ghost !py-1 text-[12px]" onClick={() => onSet(t.tenant_id, false, null)}>Apagar</button>
                        : <button className="btn-ghost !py-1 text-[12px]" onClick={() => { setAuthFor(t.tenant_id); setNote(""); }}>Registrar autorización</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {authFor && (
            <div className="mt-3 rounded-xl border border-slate-200 p-4">
              <label><span className="label">¿Cómo autorizó el cliente? (quién, cuándo y por qué medio)</span>
                <textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej.: Ana López, directora general, por correo del 3 de marzo" /></label>
              <p className="text-[12px] text-slate-500 mt-1">Lo mejor es que el dueño del portal lo autorice él mismo en su pantalla de Validaciones. Usa esto sólo si te lo autorizó por otro medio.</p>
              <div className="flex gap-2 mt-2">
                <button className="btn-primary !py-1.5 text-sm" disabled={note.trim().length < 10} onClick={async () => { if (await onSet(authFor, true, note)) setAuthFor(null); }}>Autorizar</button>
                <button className="btn-ghost !py-1.5 text-sm" onClick={() => setAuthFor(null)}>Cancelar</button>
              </div>
            </div>
          )}

          {q && (
            <>
              <h3 className="font-semibold text-sm mt-6">Calidad y costo de este mes</h3>
              <div className="mt-2 grid grid-cols-2 sm:grid-cols-5 gap-3 text-sm">
                <Stat label="Consultas" value={String(q.runs)} hint={`${q.errors} con error`} />
                <Stat label="Revisadas por el consultor" value={pct(q.reviewed, q.ok)} hint={`${q.reviewed} de ${q.ok}`} />
                <Stat label="Útiles" value={pct(q.useful, q.reviewed)} hint={`${q.useful} útiles · ${q.discarded} descartadas`} />
                <Stat label="Puntos usados" value={String(q.applied_items)} hint="convertidos en hallazgo o marcados para usar" />
                <Stat label="Costo" value={usd(q.cost_usd)} hint={`${Math.round(q.avg_latency_ms / 100) / 10} s en promedio`} />
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="font-semibold text-lg tabular-nums">{value}</div>
      <div className="text-[11px] text-slate-400">{hint}</div>
    </div>
  );
}
