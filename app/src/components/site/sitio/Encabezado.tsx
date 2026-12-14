"use client";
/**
 * Encabezado del sitio público mêtis align.
 * Sobre foto («claro») es transparente y se vuelve blanco al bajar. En móvil abre un menú de pantalla completa.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { NAV, PROPUESTA_HREF } from "./contenido";

export function Encabezado({ sobreFoto = false }: { sobreFoto?: boolean }) {
  const ruta = usePathname();
  const [bajo, setBajo] = useState(false);
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    const f = () => setBajo(window.scrollY > 24);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  useEffect(() => { document.body.style.overflow = abierto ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [abierto]);

  const claro = sobreFoto && !bajo && !abierto;
  return (
    <>
    <header className={"no-print fixed inset-x-0 top-0 z-50 transition-colors duration-300 " + (claro ? "bg-transparent text-white" : "bg-white/95 backdrop-blur text-ink border-b border-slate-200/70")}>
      <div className="mx-auto max-w-7xl px-6 lg:px-10 h-[72px] flex items-center gap-8">
        <Link href="/" aria-label="mêtis · inicio" className="flex items-center shrink-0" onClick={() => setAbierto(false)}>
          <Logo variant={claro ? "mono" : "default"} height={28} priority />
        </Link>
        <nav aria-label="Principal" className="hidden lg:flex items-center gap-8 text-[14px]">
          {NAV.map((n) => {
            const activo = ruta === n.href || ruta.startsWith(n.href + "/");
            return (
              <Link key={n.href} href={n.href} aria-current={activo ? "page" : undefined} className={"relative py-1 transition-opacity hover:opacity-100 " + (activo ? "opacity-100 font-medium" : "opacity-75")}>
                {n.label}
                {activo && <span aria-hidden className={"absolute -bottom-1 left-0 right-0 h-px " + (claro ? "bg-white" : "bg-indigo")} />}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto hidden lg:flex items-center gap-6 text-[14px]">
          <Link href="/login" className="opacity-75 hover:opacity-100 transition-opacity">Acceso clientes</Link>
          <Link href={PROPUESTA_HREF} className={"inline-flex items-center rounded-full px-5 py-2.5 font-medium transition-colors " + (claro ? "bg-white text-ink hover:bg-white/90" : "bg-ink text-white hover:bg-indigo")}>Solicita una propuesta</Link>
        </div>
        <button type="button" className="ml-auto lg:hidden -mr-2 p-2" aria-expanded={abierto} aria-controls="menu-movil" aria-label={abierto ? "Cerrar menú" : "Abrir menú"} onClick={() => setAbierto((v) => !v)}>
          {abierto ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>
    </header>
      {abierto && (
        <div id="menu-movil" className="no-print lg:hidden fixed inset-x-0 top-[72px] bottom-0 z-50 bg-white text-ink overflow-y-auto">
          <nav aria-label="Principal móvil" className="px-6 py-8 flex flex-col">
            {[{ href: "/", label: "Inicio" }, ...NAV].map((n) => (
              <Link key={n.href} href={n.href} onClick={() => setAbierto(false)} className="py-4 text-2xl font-light border-b border-slate-100">{n.label}</Link>
            ))}
            <Link href={PROPUESTA_HREF} onClick={() => setAbierto(false)} className="mt-8 inline-flex justify-center rounded-full bg-ink text-white px-5 py-3.5 font-medium">Solicita una propuesta</Link>
            <Link href="/login" onClick={() => setAbierto(false)} className="mt-4 text-center text-slate-500">¿Ya eres cliente? Entra a tu plataforma</Link>
          </nav>
        </div>
      )}
    </>
  );
}
