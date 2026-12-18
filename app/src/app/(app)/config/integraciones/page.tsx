"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { KeyRound, Plus, Copy, CheckCircle2, Ban, PlugZap, AlertTriangle } from "lucide-react";
import { useMetis } from "@/lib/store";
import { PageHeader } from "@/components/ui/primitives";
import { supabaseBrowser } from "@/lib/supabase/client";
import { hashKey, keyPrefix, newApiKey } from "@/lib/api/keys";

type KeyRow = { id: string; name: string; prefix: string; created_at: string; last_used_at: string | null; revoked_at: string | null };

const fmtDate = (d: string | null) => (d ? new Date(d).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" }) : "—");

export default function Integraciones() {
  const s = useMetis();
  const live = s.mode === "supabase";
  const ready = live && s.tenant.features?.api === true;
  const me = s.users.find((u) => u.id === s.currentUserId);
  const isAdmin = !live || me?.dbRole === "owner" || me?.dbRole === "admin";
  const db = useMemo(() => (ready ? supabaseBrowser()?.schema("metis") ?? null : null), [ready]);

  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState<{ name: string; key: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [origin, setOrigin] = useState("https://metisalign.app");
  useEffect(() => { setOrigin(window.location.origin); }, []);

  const load = useCallback(async () => {
    if (!db) return;
    const { data, error } = await db.from("api_keys").select("id, name, prefix, created_at, last_used_at, revoked_at").eq("tenant_id", s.tenant.id).order("created_at", { ascending: false });
    if (error) setErr("No se pudieron leer las llaves.");
    else setKeys((data ?? []) as KeyRow[]);
  }, [db, s.tenant.id]);
  useEffect(() => { load(); }, [load]);

  const create = async () => {
    if (!db || !name.trim()) return;
    setBusy(true); setErr(null);
    const key = newApiKey();
    const { error } = await db.from("api_keys").insert({ tenant_id: s.tenant.id, name: name.trim().slice(0, 80), prefix: keyPrefix(key), key_hash: await hashKey(key), created_by: s.currentUserId || null });
    setBusy(false);
    if (error) { setErr("No se pudo crear la llave. Sólo un administrador puede hacerlo."); return; }
    setFresh({ name: name.trim(), key }); setName(""); load();
  };

  const revoke = async (k: KeyRow) => {
    if (!db || !window.confirm(`¿Revocar la llave «${k.name}»? Cualquier sistema que la use dejará de poder enviar datos. No se puede deshacer.`)) return;
    const { error } = await db.from("api_keys").update({ revoked_at: new Date().toISOString() }).eq("id", k.id);
    if (error) setErr("No se pudo revocar la llave."); else load();
  };

  const copy = (text: string, what: string) => { navigator.clipboard?.writeText(text); setCopied(what); setTimeout(() => setCopied(null), 1500); };

  const curlGet = `curl ${origin}/api/v1/resultados \\\n  -H "Authorization: Bearer mts_…"`;
  const curlPost = `curl -X POST ${origin}/api/v1/resultados \\\n  -H "Authorization: Bearer mts_…" \\\n  -H "Content-Type: application/json" \\\n  -d '{"resultados":[\n    {"indicador":"Ventas netas","alcance":"Monterrey","anio":2025,"mes":6,"valor":1250000,"nota":"Cierre ERP"}\n  ]}'`;

  return (
    <>
      <PageHeader
        title="Integraciones"
        subtitle="Conecta tu ERP, CRM o cualquier sistema para que envíe los resultados del mes directo a mêtis, sin captura manual. Cada sistema usa su propia llave y la puedes revocar cuando quieras."
      />
      {!live && (
        <div className="card p-5 text-sm text-slate-600 flex gap-3"><PlugZap size={18} className="text-indigo shrink-0 mt-0.5" />
          <div><p className="font-medium text-ink">Disponible en tu empresa real</p><p className="mt-1">En la demostración no se crean llaves. Con tu cuenta, aquí generas una llave por sistema y ese sistema envía sus resultados a mêtis. Los datos que llegan así aparecen en el historial de la carga como «Integración (API)».</p></div>
        </div>
      )}
      {live && !ready && (
        <div className="card p-5 text-sm text-slate-600 flex gap-3"><AlertTriangle size={18} className="text-amber-500 shrink-0 mt-0.5" />
          <div><p className="font-medium text-ink">Falta activar las integraciones</p><p className="mt-1">Esta función se activa cuando el equipo de mêtis aplica la actualización de base de datos correspondiente. Todo lo demás funciona igual.</p></div>
        </div>
      )}
      {ready && !isAdmin && (
        <div className="card p-5 text-sm text-slate-600">Sólo los administradores de la empresa pueden crear o revocar llaves.</div>
      )}

      {ready && isAdmin && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            <div className="card p-5">
              <h3 className="font-semibold flex items-center gap-2"><KeyRound size={16} className="text-indigo" /> Nueva llave</h3>
              <p className="text-xs text-slate-500 mt-0.5">Ponle el nombre del sistema que la va a usar, por ejemplo «ERP SAP» o «Power BI».</p>
              <div className="mt-3 flex gap-2">
                <input className="input flex-1 w-auto" placeholder="Nombre del sistema" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && create()} />
                <button className="btn-primary" disabled={busy || !name.trim()} onClick={create}><Plus size={14} /> Crear llave</button>
              </div>
              {fresh && (
                <div className="mt-4 rounded-xl border border-indigo/30 bg-indigo-soft p-4">
                  <p className="text-sm font-medium text-ink">Llave para «{fresh.name}»</p>
                  <p className="text-xs text-slate-600 mt-0.5">Cópiala ahora y guárdala en un lugar seguro. Por seguridad no la volverás a ver; si se pierde, revócala y crea otra.</p>
                  <div className="mt-2 flex items-center gap-2">
                    <code className="flex-1 break-all rounded-lg bg-white px-3 py-2 text-xs font-mono text-ink border border-slate-200">{fresh.key}</code>
                    <button className="btn-ghost" onClick={() => copy(fresh.key, "key")}>{copied === "key" ? <><CheckCircle2 size={14} /> Copiada</> : <><Copy size={14} /> Copiar</>}</button>
                  </div>
                  <button className="mt-2 text-xs text-slate-500 underline" onClick={() => setFresh(null)}>Ya la guardé</button>
                </div>
              )}
              {err && <p className="mt-3 text-xs text-red-600">{err}</p>}
            </div>

            <div className="card p-5">
              <h3 className="font-semibold">Llaves de la empresa</h3>
              {keys.length === 0 ? <p className="text-sm text-slate-500 mt-2">Todavía no hay llaves.</p> : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-[11px] uppercase tracking-wider text-slate-400"><th className="py-2 pr-3">Sistema</th><th className="py-2 pr-3">Llave</th><th className="py-2 pr-3">Creada</th><th className="py-2 pr-3">Último uso</th><th className="py-2" /></tr></thead>
                    <tbody>
                      {keys.map((k) => (
                        <tr key={k.id} className="border-t border-slate-100">
                          <td className="py-2 pr-3 font-medium text-ink">{k.name}</td>
                          <td className="py-2 pr-3 font-mono text-xs text-slate-500">{k.prefix}…</td>
                          <td className="py-2 pr-3 text-xs text-slate-500">{fmtDate(k.created_at)}</td>
                          <td className="py-2 pr-3 text-xs text-slate-500">{fmtDate(k.last_used_at)}</td>
                          <td className="py-2 text-right">{k.revoked_at
                            ? <span className="chip bg-slate-100 text-slate-500 text-[10px]">Revocada</span>
                            : <button className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline" onClick={() => revoke(k)}><Ban size={12} /> Revocar</button>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <div className="card p-5 space-y-3 text-sm text-slate-600 h-fit">
            <h3 className="font-semibold text-ink">Cómo se usa</h3>
            <p>1. Consulta qué indicadores puede enviar la llave (cada uno con su alcance e id):</p>
            <pre className="rounded-lg bg-slate-900 text-slate-100 p-3 text-[11px] overflow-x-auto">{curlGet}</pre>
            <p>2. Envía los resultados del mes (hasta 500 por envío). Usa el <strong>id</strong>, o el nombre o código del indicador junto con el alcance:</p>
            <pre className="rounded-lg bg-slate-900 text-slate-100 p-3 text-[11px] overflow-x-auto">{curlPost}</pre>
            <button className="btn-ghost w-full justify-center" onClick={() => copy(curlPost, "curl")}>{copied === "curl" ? <><CheckCircle2 size={14} /> Copiado</> : <><Copy size={14} /> Copiar ejemplo</>}</button>
            <p className="text-xs">La respuesta dice, renglón por renglón, qué se guardó y qué no (mes cerrado, indicador calculado, indicador que no existe). Si vuelves a enviar el mismo mes, se actualiza; no se duplica. Los indicadores calculados se recalculan solos.</p>
          </div>
        </div>
      )}
    </>
  );
}
