"use client";
/** Piezas comunes del espacio de consultoría en vivo: carga de filas, mensajes y campos. */
import { useCallback, useEffect, useState } from "react";
import { useConsulting } from "@/components/consulting/Gate";
import { db, rows as fetchRows, run, type Result } from "@/lib/consulting/api";

/** Filas de una tabla del encargo con recarga. La base sólo regresa lo que la persona puede ver. */
export function useRows<T>(table: string, eng: string, order = "created_at") {
  const { sb } = useConsulting();
  const [data, setData] = useState<T[] | null>(null);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    if (!sb) return;
    const r = await fetchRows<T>(sb, table, eng, order);
    if (r.ok) { setData(r.data); setError(""); } else setError(r.error);
  }, [sb, table, eng, order]);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, reload };
}

/** Escribe en una tabla del encargo y recarga. Regresa el error ya en palabras para la persona. */
export function useWriter(table: string, eng: string, after?: () => void) {
  const { sb } = useConsulting();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const wrap = async (p: () => PromiseLike<Result<unknown>>) => {
    setBusy(true);
    const r = await p();
    setBusy(false);
    if (!r.ok) { setError(r.error); return false; }
    setError(""); after?.(); return true;
  };
  return {
    error, busy, setError,
    insert: (row: Record<string, unknown>) => wrap(() => run(db(sb!).from(table).insert({ ...row, engagement_id: eng }))),
    update: (id: string, patch: Record<string, unknown>) => wrap(() => run(db(sb!).from(table).update(patch).eq("id", id))),
    remove: (id: string) => wrap(() => run(db(sb!).from(table).delete().eq("id", id))),
  };
}

export function Err({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="text-sm text-coral mt-2" role="alert">{msg}</p>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-sm text-slate-500">{children}</div>;
}

export function Section({ title, hint, action, children }: { title: string; hint?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold">{title}</h3>
          {hint && <p className="text-[13px] text-slate-500 mt-0.5 max-w-3xl">{hint}</p>}
        </div>
        {action && <div className="ml-auto">{action}</div>}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export const fmtDate = (s: string | null | undefined) =>
  s ? new Date(s.length === 10 ? s + "T12:00:00" : s).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "—";

export const clean = (s: string) => (s.trim() === "" ? null : s.trim());
