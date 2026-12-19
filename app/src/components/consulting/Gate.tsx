"use client";
/**
 * Puerta del espacio de consultoría (P0).
 * Con Supabase: sólo el equipo métis (metis.is_platform_admin). Sin Supabase (modo demo local): pasa.
 * Los datos de P0 son ficticios; la puerta evita que un cliente vea herramientas internas por URL directa.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, FlaskConical, Shield } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { supabaseBrowser, hasSupabase } from "@/lib/supabase/client";

export function ConsultingGate({ children, back }: { children: React.ReactNode; back: { href: string; label: string } }) {
  const [state, setState] = useState<"loading" | "ok" | "forbidden">(hasSupabase ? "loading" : "ok");

  useEffect(() => {
    const sb = supabaseBrowser();
    if (!sb) return;
    sb.auth.getUser().then(async ({ data }) => {
      if (!data.user) { window.location.href = "/login?next=" + encodeURIComponent(window.location.pathname); return; }
      const r = await sb.schema("metis").rpc("is_platform_admin");
      setState(r.data === true ? "ok" : "forbidden");
    });
  }, []);

  return (
    <main className="min-h-screen bg-bg">
      <header className="border-b border-slate-100 bg-white px-4 sm:px-6 py-3 sm:py-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Logo height={28} priority />
        <span className="chip bg-indigo-soft text-indigo"><Shield size={12} className="mr-1" /> Consultoría</span>
        <span className="chip bg-amber-soft text-amber-800"><FlaskConical size={12} className="mr-1" /> Demostración</span>
        <Link href={back.href} className="ml-auto btn-ghost !py-1.5 text-sm"><ArrowLeft size={14} /> <span className="hidden sm:inline">{back.label}</span><span className="sm:hidden">Volver</span></Link>
      </header>
      {state === "loading" && <div className="max-w-6xl mx-auto px-6 py-8 text-sm text-slate-500">Cargando…</div>}
      {state === "forbidden" && (
        <div className="max-w-6xl mx-auto px-6 py-8">
          <div className="card p-8 text-center">
            <div className="text-lg font-semibold">Esta sección es sólo para el equipo métis</div>
            <p className="text-sm text-slate-500 mt-2">Tu usuario no está dado de alta como administrador de la plataforma.</p>
          </div>
        </div>
      )}
      {state === "ok" && (
        <>
          <div className="border-b border-amber/30 bg-amber-soft/60 px-6 py-2 text-center text-xs text-amber-900">
            Prototipo con datos ficticios para revisar la navegación. Nada se guarda y no toca los portales de los clientes.
          </div>
          {children}
        </>
      )}
    </main>
  );
}
