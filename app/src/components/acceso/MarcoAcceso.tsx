/**
 * Marco de las pantallas de acceso a la plataforma (/login y /unirme).
 * Mismo lenguaje visual que el sitio público: foto de montaña con velo índigo, títulos ligeros
 * con la frase clave en negritas, etiquetas en versalitas espaciadas, líneas finas en lugar de
 * tarjetas, campos con línea inferior y botones redondos.
 */
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/ui/Logo";

export const campoAcceso = "w-full border-0 border-b border-slate-300 bg-transparent px-0 py-3 text-[16px] text-ink placeholder:text-slate-400 focus:border-indigo focus:outline-none focus:ring-0 transition-colors";
export const etiquetaAcceso = "block text-[13px] font-medium text-slate-600";
export const botonAcceso = "group inline-flex items-center justify-center gap-2 rounded-full bg-ink text-white px-7 py-3.5 text-[15px] font-medium hover:bg-indigo transition-colors disabled:opacity-40 disabled:hover:bg-ink";
export const botonSecundarioAcceso = "inline-flex items-center justify-center gap-2 rounded-full border border-slate-300 text-ink px-7 py-3.5 text-[15px] font-medium hover:border-ink transition-colors disabled:opacity-40 disabled:hover:border-slate-300";
export const enlaceAcceso = "text-ink border-b border-slate-300 pb-0.5 hover:border-ink transition-colors";

export function Flecha() {
  return <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />;
}

export function EtiquetaAcceso({ children }: { children: ReactNode }) {
  return <div className="text-[12px] font-medium uppercase tracking-[0.22em] text-indigo">{children}</div>;
}

export function TituloAcceso({ children }: { children: ReactNode }) {
  return <h1 className="mt-4 text-[2.1rem] sm:text-[2.5rem] leading-[1.12] font-light tracking-tight text-ink">{children}</h1>;
}

const PUNTOS: [string, string][] = [
  ["Sin contraseñas", "Te llega un enlace a tu correo y entras directo."],
  ["Una o varias empresas", "El mismo correo puede pertenecer a más de un espacio."],
  ["Tus datos, en tu empresa", "Cada empresa ve sólo su información, y cada persona según su rol."],
];

export function MarcoAcceso({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen grid lg:grid-cols-[1.05fr_1fr] bg-white">
      <section className="relative isolate hidden lg:flex flex-col justify-between overflow-hidden bg-[#0E1030] text-white p-12 xl:p-16">
        <Image src="/sitio/cumbre-noche.webp" alt="" fill priority sizes="50vw" className="-z-20 object-cover sitio-zoom" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0E1030]/90 via-[#0E1030]/50 to-[#0E1030]/35" />
        <Link href="/" aria-label="Inicio de mêtis" className="inline-flex"><Logo variant="light" height={30} priority /></Link>
        <div className="max-w-lg">
          <div className="text-[12px] font-medium uppercase tracking-[0.22em] text-white/70">Plataforma mêtis</div>
          <p className="mt-5 text-[2.6rem] xl:text-[3rem] leading-[1.1] font-light tracking-tight">La estrategia, en el trabajo <strong className="font-semibold">de cada persona.</strong></p>
          <ol className="mt-12 border-t border-white/20">
            {PUNTOS.map(([t, d], i) => (
              <li key={t} className="grid grid-cols-[2.5rem_1fr] gap-2 border-b border-white/20 py-4">
                <span className="text-sm tabular-nums text-white/50">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-[15px] leading-relaxed text-white/80"><span className="font-medium text-white">{t}.</span> {d}</span>
              </li>
            ))}
          </ol>
        </div>
        <p className="text-xs text-white/50">© 2026 mêtis · Monterrey, N.L., México</p>
      </section>

      <section className="flex flex-col px-6 py-10 sm:px-12 lg:px-16 xl:px-24">
        <Link href="/" aria-label="Inicio de mêtis" className="lg:hidden inline-flex"><Logo height={28} priority /></Link>
        <div className="flex flex-1 items-center py-12 lg:py-0">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </section>
    </main>
  );
}
