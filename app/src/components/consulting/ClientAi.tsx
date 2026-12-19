"use client";
/**
 * Autorización de Métis Intelligence (P2, lado cliente).
 * El dueño del portal decide si su consultor puede usar IA sobre la información del encargo. Puede apagarla cuando quiera.
 * Sólo aparece si la persona es dueña de una empresa con encargo y la migración 0037 ya corrió.
 */
import { useCallback, useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { db } from "@/lib/consulting/api";
import { aiError, usd } from "@/lib/consulting/ai";
import type { supabaseBrowser } from "@/lib/supabase/client";

type Sb = NonNullable<ReturnType<typeof supabaseBrowser>>;
export interface ClientAiRow { tenant_id: string; tenant_name: string; enabled: boolean; authorized_at: string | null; authorized_by: string | null; cap_usd: number; spent_usd: number }
const when = (s: string | null) => s ? new Date(s).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "";

export function ClientAi({ sb }: { sb: Sb }) {
  const [list, setList] = useState<ClientAiRow[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await db(sb).rpc("cw_ai_client");
    setList(r.error ? [] : ((r.data ?? []) as ClientAiRow[]));
  }, [sb]);
  useEffect(() => { load(); }, [load]);
  if (!list || list.length === 0) return null;

  const set = async (t: ClientAiRow, on: boolean) => {
    setBusy(true);
    const r = await db(sb).rpc("cw_ai_set", { p_tenant: t.tenant_id, p_enabled: on, p_note: null });
    setBusy(false);
    if (r.error) setErr(aiError(r.error.message)); else { setErr(""); load(); }
  };

  return <ClientAiView list={list} busy={busy} err={err} onSet={set} />;
}

export function ClientAiView({ list, busy, err, onSet }: { list: ClientAiRow[]; busy: boolean; err: string; onSet: (t: ClientAiRow, on: boolean) => void }) {
  return (
    <div className="mt-8">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400 flex items-center gap-1.5"><Sparkles size={14} /> Inteligencia artificial en tu consultoría</h2>
      <div className="space-y-3 mt-3">
        {list.map((t) => (
          <div key={t.tenant_id} className="card p-5">
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="font-medium">{t.tenant_name}</div>
                <p className="text-[13px] text-slate-600 mt-1 max-w-2xl">
                  Si lo autorizas, tu consultor puede pedir a Métis Intelligence que revise la información del encargo (evidencia, notas de entrevistas, hallazgos, respuestas del Índice sin nombres y el Blueprint) para encontrar huecos y proponer qué revisar.
                </p>
                <ul className="text-[12px] text-slate-500 mt-2 space-y-0.5 list-disc pl-4">
                  <li>Sólo lee y propone. No aprueba, no publica y no cambia nada de tu portal.</li>
                  <li>No usa las notas privadas del consultor ni dice quién respondió el Índice.</li>
                  <li>El proveedor (OpenAI) no usa esta información para entrenar sus modelos.</li>
                  <li>Tiene un tope de gasto de {usd(t.cap_usd)} al mes. Puedes apagarla cuando quieras.</li>
                </ul>
              </div>
              <div className="text-right">
                <span className={"chip " + (t.enabled ? "bg-mint-soft text-sob" : "bg-slate-100 text-slate-500")}>{t.enabled ? "Autorizada" : "Sin autorizar"}</span>
                {t.enabled && t.authorized_at && <div className="text-[11px] text-slate-400 mt-1">{t.authorized_by ? `Por ${t.authorized_by}, ` : ""}{when(t.authorized_at)}</div>}
                {t.enabled && <div className="text-[11px] text-slate-400">Este mes: {usd(t.spent_usd)}</div>}
                <button type="button" disabled={busy} onClick={() => onSet(t, !t.enabled)} className={(t.enabled ? "btn-ghost" : "btn-primary") + " mt-2 !py-1.5 text-sm"}>
                  {t.enabled ? "Apagar la IA" : "Autorizar la IA"}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {err && <p className="text-sm text-coral mt-2" role="alert">{err}</p>}
    </div>
  );
}
