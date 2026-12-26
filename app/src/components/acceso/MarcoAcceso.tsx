/**
 * Marco de las pantallas de acceso a la plataforma (/login, /login/nueva-contrasena y /unirme).
 * Una sola foto de montaña con velo índigo cubre toda la pantalla. Encima, dos tarjetas de vidrio:
 * a la izquierda el carrusel con las bondades de mêtis y a la derecha el acceso (VidrioAhumado).
 */
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { CarruselAcceso } from "./CarruselAcceso";

export const campoAcceso = "acceso-campo h-[52px] w-full rounded-xl border border-white/10 bg-white/[.07] px-4 text-[16px] text-white placeholder:text-white/40 hover:border-white/20 focus:border-[#9D8FFF] focus:bg-white/10 focus:outline-none focus:ring-4 focus:ring-[#9D8FFF]/20 transition-colors";
export const etiquetaAcceso = "block text-[13px] font-medium text-white/75";
export const botonAcceso = "group inline-flex h-[52px] items-center justify-center gap-2 rounded-xl bg-[#6350EC] px-7 text-[15px] font-medium text-white hover:bg-[#7463F5] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9D8FFF] disabled:opacity-60 disabled:hover:bg-[#6350EC]";
export const botonSecundarioAcceso = "inline-flex h-[52px] items-center justify-center gap-2.5 rounded-xl border border-white/20 px-7 text-[15px] font-medium text-white hover:border-white/40 hover:bg-white/5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9D8FFF] disabled:opacity-50";
export const enlaceAcceso = "text-white/90 underline decoration-white/30 underline-offset-4 hover:decoration-white transition-colors";
export const textoAcceso = "mt-3 text-[15px] leading-relaxed text-white/70";
export const errorAcceso = "text-sm leading-relaxed text-[#FF9DA2]";

export function Flecha() {
  return <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />;
}

export function TituloAcceso({ children }: { children: ReactNode }) {
  return <h1 className="text-[1.9rem] sm:text-[2.2rem] leading-[1.14] font-light tracking-tight text-white">{children}</h1>;
}

export function MarcoAcceso({ children }: { children: ReactNode }) {
  return (
    <main className="relative isolate grid min-h-screen bg-[#0E1030] text-white lg:grid-cols-2">
      {/* Una sola foto detrás de todo, fija para que cubra la pantalla aunque el contenido sea más alto. */}
      <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden">
        <Image src="/sitio/cumbre-noche.webp" alt="" fill priority sizes="100vw" className="object-cover sitio-zoom" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0E1030]/90 via-[#0E1030]/50 to-[#0E1030]/35" />
      </div>

      <section className="hidden flex-col justify-between p-12 lg:flex xl:p-16">
        <Link href="/" aria-label="Inicio de mêtis" className="inline-flex w-fit rounded-2xl transition-opacity hover:opacity-80"><Logo variant="icon" height={44} priority /></Link>
        <div className="flex flex-1 items-center justify-center py-10">
          <CarruselAcceso />
        </div>
        <p className="text-xs text-white/50">© 2026 mêtis · Monterrey, N.L., México</p>
      </section>

      <section className="flex flex-col px-5 py-8 sm:px-12 lg:p-12 xl:p-16">
        <Link href="/" aria-label="Inicio de mêtis" className="inline-flex w-fit lg:hidden"><Logo variant="icon" height={40} priority /></Link>
        <div className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-[30rem]">{children}</div>
        </div>
      </section>
    </main>
  );
}
