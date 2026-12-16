"use client";
import { useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { Lock, LockOpen, History, X } from "lucide-react";
import { useMetis } from "@/lib/store";
import { MONTHS, MONTHS_SHORT } from "@/lib/labels";
import { canManagePeriods, periodLog, periodStatus, REOPEN_REASON_MIN } from "@/lib/domain/periods";

/**
 * Cierre de periodo (biblioteca de métricas · etapa 1). Muestra si el mes está abierto o cerrado,
 * el calendario de cierres del año y, al administrador, los botones para cerrar o reabrir (con motivo).
 */
export function PeriodBar() {
  const s = useMetis();
  const me = s.userOf(s.currentUserId);
  const admin = canManagePeriods(me.role);
  const st = periodStatus(s.periodEvents, s.year, s.month);
  const [dialog, setDialog] = useState<null | "close" | "reopen">(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showLog, setShowLog] = useState(false);
  const log = periodLog(s.periodEvents, s.year, s.month);
  const mes = `${MONTHS[s.month - 1]} ${s.year}`;

  const confirm = () => {
    const r = dialog === "close" ? s.closePeriod(s.month) : s.reopenPeriod(s.month, reason);
    if (!r.ok) { setError(r.reason ?? "No se pudo completar."); return; }
    setDialog(null); setReason(""); setError(null);
  };

  return (
    <div className={clsx("mb-6 rounded-2xl border px-4 py-3", st.closed ? "border-slate-200 bg-slate-50" : "border-slate-200/70 bg-white")}>
      <div className="flex flex-wrap items-center gap-3">
        <span className={clsx("grid h-8 w-8 place-items-center rounded-full", st.closed ? "bg-ink text-white" : "bg-mint-soft text-sob")}>
          {st.closed ? <Lock size={14} /> : <LockOpen size={14} />}
        </span>
        <div className="min-w-0">
          <div className="text-sm font-medium text-ink">{mes} · {st.closed ? "Cerrado" : "Abierto"}</div>
          <div className="text-xs text-slate-500">
            {st.closed
              ? `Cerrado${st.last?.actorId ? ` por ${s.userOf(st.last.actorId).name}` : ""}${st.last ? ` el ${fecha(st.last.createdAt)}` : ""}. Los datos de este mes ya no se pueden cambiar.`
              : st.last?.action === "reopen"
                ? `Reabierto${st.last.actorId ? ` por ${s.userOf(st.last.actorId).name}` : ""} el ${fecha(st.last.createdAt)} · Motivo: ${st.last.reason ?? "—"}`
                : "Los Owners pueden capturar y corregir. Al cerrarlo, los datos quedan congelados."}
          </div>
        </div>

        <div className="ml-auto flex items-center gap-1" aria-label={`Cierres de ${s.year}`}>
          {MONTHS_SHORT.map((m, i) => {
            const closed = periodStatus(s.periodEvents, s.year, i + 1).closed;
            const current = i + 1 === s.month;
            return (
              <button key={m} onClick={() => s.setMonth(i + 1)} title={`${MONTHS[i]}: ${closed ? "cerrado" : "abierto"}`}
                className={clsx("hidden lg:grid h-7 w-9 place-items-center rounded-md text-[10px] font-medium transition-colors",
                  current ? "ring-2 ring-indigo/40" : "",
                  closed ? "bg-ink/90 text-white hover:bg-ink" : "bg-slate-100 text-slate-500 hover:bg-slate-200")}>
                {m}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {log.length > 0 && (
            <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => setShowLog((v) => !v)} aria-expanded={showLog}><History size={13} /> Bitácora</button>
          )}
          {admin && (st.closed
            ? <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => { setDialog("reopen"); setError(null); }}><LockOpen size={13} /> Reabrir mes</button>
            : <button className="btn-primary !px-3 !py-1.5 text-xs" onClick={() => { setDialog("close"); setError(null); }}><Lock size={13} /> Cerrar mes</button>)}
        </div>
      </div>

      {showLog && log.length > 0 && (
        <ol className="help-in mt-3 space-y-1.5 border-t border-slate-200 pt-3 text-xs text-slate-600">
          {log.map((e) => (
            <li key={e.id} className="flex flex-wrap gap-x-2">
              <span className={clsx("font-medium", e.action === "close" ? "text-ink" : "text-indigo")}>{e.action === "close" ? "Cierre" : "Reapertura"}</span>
              <span className="text-slate-400">{fecha(e.createdAt)}</span>
              {e.actorId && <span>· {s.userOf(e.actorId).name}</span>}
              {e.reason && <span className="text-slate-500">· «{e.reason}»</span>}
            </li>
          ))}
        </ol>
      )}

      {dialog && typeof document !== "undefined" && createPortal(
        <div className="plataforma fixed inset-0 z-[60] grid place-items-center p-4" style={{ background: "transparent" }} role="dialog" aria-modal="true" aria-label={dialog === "close" ? "Cerrar mes" : "Reabrir mes"}>
          <button className="detail-fade absolute inset-0 bg-[#0E1030]/40" aria-label="Cancelar" onClick={() => setDialog(null)} />
          <div className="help-in relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <button className="absolute right-4 top-4 text-slate-400 hover:text-ink" onClick={() => setDialog(null)} aria-label="Cerrar"><X size={16} /></button>
            <h2 className="text-lg font-semibold">{dialog === "close" ? `Cerrar ${mes}` : `Reabrir ${mes}`}</h2>
            <p className="mt-2 text-sm text-slate-600">
              {dialog === "close"
                ? "Los datos de este mes quedan congelados: nadie podrá capturarlos ni corregirlos hasta que lo reabras. Los datos que falten se quedan como «Pendiente», nunca como cero."
                : "Los Owners podrán volver a corregir los datos de este mes. La reapertura queda registrada con tu nombre y el motivo."}
            </p>
            {dialog === "reopen" && (
              <div className="mt-4">
                <label className="label" htmlFor="motivo">Motivo (obligatorio)</label>
                <textarea id="motivo" className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej. Finanzas corrigió la venta de agosto después de la auditoría." autoFocus />
                <div className="mt-1 text-[11px] text-slate-400">Mínimo {REOPEN_REASON_MIN} caracteres.</div>
              </div>
            )}
            {error && <div role="alert" className="mt-3 rounded-xl bg-coral/10 px-3 py-2 text-sm text-coral">{error}</div>}
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setDialog(null)}>Cancelar</button>
              <button className="btn-primary" onClick={confirm} disabled={dialog === "reopen" && reason.trim().length < REOPEN_REASON_MIN}>
                {dialog === "close" ? <><Lock size={14} /> Cerrar mes</> : <><LockOpen size={14} /> Reabrir mes</>}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
