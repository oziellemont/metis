"use client";
/**
 * Puerta del espacio de consultoría.
 * Con la migración 0032: entra quien es consultor activo (metis.cw_is_consultant) o administrador métis; trabajo real.
 * Sin 0032 en la base: sólo el administrador métis, con el prototipo de demostración.
 * Sin Supabase (modo local): prototipo de demostración.
 */
import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, FlaskConical, Shield } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { supabaseBrowser, hasSupabase } from "@/lib/supabase/client";
import type { Sb } from "@/lib/consulting/api";

export type ConsultingMode = "live" | "demo";
interface Ctx { mode: ConsultingMode; sb: Sb | null; userId: string | null; isAdmin: boolean }
const ConsultingCtx = createContext<Ctx>({ mode: "demo", sb: null, userId: null, isAdmin: false });
export const useConsulting = () => useContext(ConsultingCtx);

export function ConsultingGate({ children, back }: { children: React.ReactNode; back: { href: string; label: string } }) {
  const [state, setState] = useState<"loading" | "ok" | "forbidden">(hasSupabase ? "loading" : "ok");
  const [ctx, setCtx] = useState<Ctx>({ mode: "demo", sb: null, userId: null, isAdmin: false });

  useEffect(() => {
    const sb = supabaseBrowser();
    if (!sb) return;
    sb.auth.getUser().then(async ({ data }) => {
      if (!data.user) { window.location.href = "/login?next=" + encodeURIComponent(window.location.pathname); return; }
      const m = sb.schema("metis");
      const [c, a] = await Promise.all([m.rpc("cw_is_consultant"), m.rpc("is_platform_admin")]);
      const isAdmin = a.data === true;
      if (!c.error) {
        if (c.data === true) { setCtx({ mode: "live", sb, userId: data.user.id, isAdmin }); setState("ok"); }
        else setState("forbidden");
        return;
      }
      // La base todavía no tiene la migración 0032: sólo el equipo métis ve el prototipo.
      if (isAdmin) { setCtx({ mode: "demo", sb, userId: data.user.id, isAdmin }); setState("ok"); }
      else setState("forbidden");
    });
  }, []);

  return (
    <main className="min-h-screen bg-bg">
      <header className="border-b border-slate-100 bg-white px-4 sm:px-6 py-3 sm:py-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Logo height={28} priority />
        <span className="chip bg-indigo-soft text-indigo"><Shield size={12} className="mr-1" /> Consultoría</span>
        {state === "ok" && ctx.mode === "demo" && <span className="chip bg-amber-soft text-amber-800"><FlaskConical size={12} className="mr-1" /> Demostración</span>}
        <Link href={back.href} className="ml-auto btn-ghost !py-1.5 text-sm"><ArrowLeft size={14} /> <span className="hidden sm:inline">{back.label}</span><span className="sm:hidden">Volver</span></Link>
      </header>
      {state === "loading" && <div className="max-w-6xl mx-auto px-6 py-8 text-sm text-slate-500">Cargando…</div>}
      {state === "forbidden" && (
        <div className="max-w-6xl mx-auto px-6 py-8">
          <div className="card p-8 text-center">
            <div className="text-lg font-semibold">Esta sección es sólo para el equipo consultor de métis</div>
            <p className="text-sm text-slate-500 mt-2">Tu usuario no está dado de alta como consultor. Pídele al administrador de métis que te dé acceso.</p>
          </div>
        </div>
      )}
      {state === "ok" && (
        <ConsultingCtx.Provider value={ctx}>
          {ctx.mode === "demo" && (
            <div className="border-b border-amber/30 bg-amber-soft/60 px-6 py-2 text-center text-xs text-amber-900">
              Prototipo con datos ficticios para revisar la navegación. Nada se guarda y no toca los portales de los clientes.
            </div>
          )}
          {children}
        </ConsultingCtx.Provider>
      )}
    </main>
  );
}
