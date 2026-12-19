"use client";
/** Aviso en Inicio: sólo aparece si el cliente tiene entregables o presentaciones de consultoría por validar. Sin 0032/0036 o sin pendientes, no se ve nada. */
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";

export function ReviewsBanner() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const sb = supabaseBrowser();
    if (!sb) return;
    const m = sb.schema("metis");
    const count = (r: { data: unknown; error: unknown }, f: (x: { status: string; as_approver?: boolean }) => boolean) =>
      !r.error && Array.isArray(r.data) ? (r.data as { status: string; as_approver?: boolean }[]).filter(f).length : 0;
    Promise.all([m.rpc("cw_my_reviews"), m.rpc("cw_my_decks")]).then(([a, b]) =>
      setN(count(a, (x) => x.status === "in_review") + count(b, (x) => x.status === "in_review" && !!x.as_approver)));
  }, []);
  if (n === 0) return null;
  return (
    <Link href="/validaciones" className="card mb-6 flex items-center gap-3 px-5 py-4 hover:border-indigo/40">
      <ShieldCheck size={18} className="text-indigo shrink-0" />
      <span className="flex-1 text-sm"><b>Tu consultor te envió {n === 1 ? "un documento" : `${n} documentos`} para validar.</b> <span className="text-slate-500">Revísalo y apruébalo o pide cambios.</span></span>
      <ArrowRight size={16} className="text-indigo" />
    </Link>
  );
}
