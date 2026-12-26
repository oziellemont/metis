/**
 * Marco de las pantallas de acceso a la plataforma (/login, /login/nueva-contrasena y /unirme).
 * Izquierda: foto de montaña con velo índigo y el carrusel con las bondades de mêtis.
 * Derecha: fondo oscuro con una tarjeta de vidrio ahumado (VidrioAhumado) y campos rellenos.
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
    <main className="min-h-screen grid lg:grid-cols-[1.05fr_1fr] bg-[#131126]">
      <section className="relative isolate hidden lg:flex flex-col justify-between overflow-hidden bg-[#0E1030] text-white p-12 xl:p-16">
        <Image src="/sitio/cumbre-noche.webp" alt="" fill priority sizes="50vw" className="-z-20 object-cover sitio-zoom" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0E1030]/90 via-[#0E1030]/50 to-[#0E1030]/35" />
        <Link href="/" aria-label="Inicio de mêtis" className="inline-flex w-fit rounded-2xl transition-opacity hover:opacity-80"><Logo variant="icon" height={44} priority /></Link>
        <div className="flex flex-1 items-center justify-center py-10">
          <CarruselAcceso />
        </div>
        <p className="text-xs text-white/50">© 2026 mêtis · Monterrey, N.L., México</p>
      </section>

      <section className="relative isolate flex flex-col overflow-hidden px-5 py-8 sm:px-12 lg:px-14 xl:px-20">
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(160deg,#241F3D,#131126_60%)]">
          <div className="humo-a absolute -right-24 -top-24 h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(closest-side,rgba(109,93,246,.42),transparent)]" />
          <div className="humo-b absolute -bottom-32 -left-20 h-[34rem] w-[34rem] rounded-full bg-[radial-gradient(closest-side,rgba(150,110,190,.28),transparent)]" />
        </div>
        <Link href="/" aria-label="Inicio de mêtis" className="lg:hidden inline-flex w-fit"><Logo variant="icon" height={40} priority /></Link>
        <div className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-[29rem]">{children}</div>
        </div>
      </section>
    </main>
  );
}
