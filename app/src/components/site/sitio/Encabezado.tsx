"use client";
/**
 * Encabezado del sitio público mêtis align.
 * Sobre foto («claro») es transparente y se vuelve blanco al bajar. En móvil abre un menú de pantalla completa.
 * El idioma sale de la ruta: todo lo que vive bajo «/en» es inglés.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { CONTENIDO } from "./contenido";
import { RUTAS, idiomaDeRuta, propuestaHref, rutaEquivalente, type Idioma } from "./idioma";

const T = {
  es: { inicio: "Inicio", acceso: "Acceso clientes", propuesta: "Solicita una propuesta", yaCliente: "¿Ya eres cliente? Entra a tu plataforma", abrir: "Abrir menú", cerrar: "Cerrar menú", principal: "Principal", principalMovil: "Principal móvil", logo: "mêtis · inicio" },
  en: { inicio: "Home", acceso: "Client login", propuesta: "Request a proposal", yaCliente: "Already a client? Log in to the platform", abrir: "Open menu", cerrar: "Close menu", principal: "Main navigation", principalMovil: "Mobile navigation", logo: "mêtis home" },
} as const;

/** El mismo botón que Earthability: globo + «EN» / «ES», lleva a la misma página en el otro idioma. */
function BotonIdioma({ idioma, ruta, className, onIr }: { idioma: Idioma; ruta: string; className: string; onIr?: () => void }) {
  const otro: Idioma = idioma === "es" ? "en" : "es";
  const href = rutaEquivalente(ruta, otro);
  return (
    <Link
      href={href}
      hrefLang={otro === "en" ? "en" : "es-MX"}
      lang={otro === "en" ? "en" : "es"}
      aria-label={otro === "en" ? "View this page in English" : "Ver esta página en español"}
      className={"inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.14em] transition-colors " + className}
      onClick={(e) => {
        onIr?.();
        // Conserva «?interes=…» al cambiar de idioma en contacto.
        if (typeof window !== "undefined" && window.location.search && href === RUTAS.contacto[otro]) {
          e.preventDefault();
          window.location.assign(href + window.location.search);
        }
      }}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
      </svg>
      {otro.toUpperCase()}
    </Link>
  );
}

export function Encabezado({ sobreFoto = false }: { sobreFoto?: boolean }) {
  const ruta = usePathname() ?? "/";
  const idioma = idiomaDeRuta(ruta);
  const t = T[idioma];
  const nav = CONTENIDO[idioma].nav;
  const [bajo, setBajo] = useState(false);
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    const f = () => setBajo(window.scrollY > 24);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  useEffect(() => { document.body.style.overflow = abierto ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [abierto]);
  useEffect(() => {
    document.documentElement.lang = idioma === "en" ? "en" : "es-MX";
  }, [idioma]);

  const claro = sobreFoto && !bajo && !abierto;
  return (
    <>
    <header className={"no-print fixed inset-x-0 top-0 z-50 transition-colors duration-300 " + (claro ? "bg-transparent text-white" : "bg-white/95 backdrop-blur text-ink border-b border-slate-200/70")}>
      <div className="mx-auto max-w-7xl px-6 lg:px-10 h-[72px] flex items-center gap-8">
        <Link href={RUTAS.inicio[idioma]} aria-label={t.logo} className="flex items-center shrink-0" onClick={() => setAbierto(false)}>
          <Logo variant={claro ? "mono" : "default"} height={28} priority />
        </Link>
        <nav aria-label={t.principal} className="hidden lg:flex items-center gap-8 text-[14px]">
          {nav.map((n) => {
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
          <Link href="/login" className="opacity-75 hover:opacity-100 transition-opacity">{t.acceso}</Link>
          <BotonIdioma idioma={idioma} ruta={ruta} className={claro ? "text-white/70 hover:text-white" : "text-slate-500 hover:text-ink"} />
          <Link href={propuestaHref(idioma)} className={"inline-flex items-center rounded-full px-5 py-2.5 font-medium transition-colors " + (claro ? "bg-white text-ink hover:bg-white/90" : "bg-ink text-white hover:bg-indigo")}>{t.propuesta}</Link>
        </div>
        <div className="ml-auto lg:hidden flex items-center gap-1">
          <BotonIdioma idioma={idioma} ruta={ruta} className={"h-11 px-2 " + (claro ? "text-white" : "text-ink")} onIr={() => setAbierto(false)} />
          <button type="button" className="-mr-2 p-2" aria-expanded={abierto} aria-controls="menu-movil" aria-label={abierto ? t.cerrar : t.abrir} onClick={() => setAbierto((v) => !v)}>
            {abierto ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>
    </header>
      {abierto && (
        <div id="menu-movil" className="no-print lg:hidden fixed inset-x-0 top-[72px] bottom-0 z-50 bg-white text-ink overflow-y-auto">
          <nav aria-label={t.principalMovil} className="px-6 py-8 flex flex-col">
            {[{ href: RUTAS.inicio[idioma], label: t.inicio }, ...nav].map((n) => (
              <Link key={n.href} href={n.href} onClick={() => setAbierto(false)} className="py-4 text-2xl font-light border-b border-slate-100">{n.label}</Link>
            ))}
            <Link href={propuestaHref(idioma)} onClick={() => setAbierto(false)} className="mt-8 inline-flex justify-center rounded-full bg-ink text-white px-5 py-3.5 font-medium">{t.propuesta}</Link>
            <Link href="/login" onClick={() => setAbierto(false)} className="mt-4 text-center text-slate-500">{t.yaCliente}</Link>
          </nav>
        </div>
      )}
    </>
  );
}
