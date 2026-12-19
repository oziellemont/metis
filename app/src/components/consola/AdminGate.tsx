"use client";
/** Puerta de las secciones de la Consola que son sólo para el administrador mêtis (metis.platform_admins). */
import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { supabaseBrowser, hasSupabase } from "@/lib/supabase/client";
import type { Sb } from "@/lib/consulting/api";

interface Ctx { sb: Sb | null; userId: string | null }
const C = createContext<Ctx>({ sb: null, userId: null });
export const useAdmin = () => useContext(C);

export function AdminGate({ section, back, children }: { section: string; back: { href: string; label: string }; children: React.ReactNode }) {
  const [state, setState] = useState<"loading" | "ok" | "forbidden" | "nodb">(hasSupabase ? "loading" : "nodb");
  const [ctx, setCtx] = useState<Ctx>({ sb: null, userId: null });

  useEffect(() => {
    const sb = supabaseBrowser();
    if (!sb) return;
    sb.auth.getUser().then(async ({ data }) => {
      if (!data.user) { window.location.href = "/login?next=" + encodeURIComponent(window.location.pathname); return; }
      const a = await sb.schema("metis").rpc("is_platform_admin");
      if (a.data === true) { setCtx({ sb, userId: data.user.id }); setState("ok"); } else setState("forbidden");
    });
  }, []);

  return (
    <main className="min-h-screen bg-bg">
      <header className="no-print flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-100 bg-white px-4 py-3 sm:px-6 sm:py-4">
        <Logo height={28} priority />
        <span className="chip bg-indigo-soft text-indigo"><Shield size={12} className="mr-1" /> {section}</span>
        <Link href={back.href} className="btn-ghost ml-auto !py-1.5 text-sm"><ArrowLeft size={14} /> <span className="hidden sm:inline">{back.label}</span><span className="sm:hidden">Volver</span></Link>
      </header>
      {state === "loading" && <div className="mx-auto max-w-6xl px-6 py-8 text-sm text-slate-500">Cargando…</div>}
      {state === "nodb" && <div className="mx-auto max-w-6xl px-6 py-8"><div className="card p-6 text-sm text-slate-500">Esta sección necesita Supabase configurado.</div></div>}
      {state === "forbidden" && (
        <div className="mx-auto max-w-6xl px-6 py-8"><div className="card p-8 text-center">
          <div className="text-lg font-semibold">Esta sección es sólo para el equipo mêtis</div>
          <p className="mt-2 text-sm text-slate-500">Tu usuario no está dado de alta como administrador de la plataforma.</p>
        </div></div>
      )}
      {state === "ok" && <C.Provider value={ctx}>{children}</C.Provider>}
    </main>
  );
}
