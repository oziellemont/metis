"use client";
/** Aviso en Inicio: sólo aparece si el cliente tiene versiones de consultoría por validar. Sin 0032 o sin pendientes, no se ve nada. */
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";

export function ReviewsBanner() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const sb = supabaseBrowser();
    if (!sb) return;
    sb.schema("metis").rpc("cw_my_reviews").then(({ data, error }) => {
      if (!error && Array.isArray(data)) setN(data.filter((x: { status: string }) => x.status === "in_review").length);
    });
  }, []);
  if (n === 0) return null;
  return (
    <Link href="/validaciones" className="card mb-6 flex items-center gap-3 px-5 py-4 hover:border-indigo/40">
      <ShieldCheck size={18} className="text-indigo shrink-0" />
      <span className="flex-1 text-sm"><b>Tu consultor te envió {n === 1 ? "un entregable" : `${n} entregables`} para validar.</b> <span className="text-slate-500">Revísalo y apruébalo o pide cambios.</span></span>
      <ArrowRight size={16} className="text-indigo" />
    </Link>
  );
}
