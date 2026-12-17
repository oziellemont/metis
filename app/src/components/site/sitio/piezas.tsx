/**
 * Piezas visuales del sitio público mêtis align: portada con foto, títulos de sección y llamado final.
 * Estilo de firma de consultoría: títulos ligeros con la frase clave en negritas, mucho aire y líneas finas.
 */
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Aparece } from "./Aparece";

export function Portada({ foto, alt, etiqueta, titulo, texto, acciones, posicion = "center", alta = true }: { foto: string; alt: string; etiqueta: string; titulo: ReactNode; texto: string; acciones?: ReactNode; posicion?: string; alta?: boolean }) {
  return (
    <section className={"relative isolate overflow-hidden bg-[#0E1030] text-white " + (alta ? "min-h-[640px] lg:min-h-[92vh]" : "min-h-[480px] lg:min-h-[62vh]") + " flex items-end"}>
      <Image src={foto} alt={alt} fill priority sizes="100vw" className="-z-20 object-cover sitio-zoom" style={{ objectPosition: posicion }} />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0E1030]/90 via-[#0E1030]/45 to-[#0E1030]/30" />
      <div className="mx-auto w-full max-w-7xl px-6 lg:px-10 pt-36 pb-16 lg:pb-24">
        <Aparece><div className="text-[12px] font-medium uppercase tracking-[0.22em] text-white/70 sin-huerfanos">{etiqueta}</div></Aparece>
        <Aparece retraso={80}><h1 className="mt-5 max-w-4xl text-[2.6rem] leading-[1.08] sm:text-6xl lg:text-[4.4rem] font-light tracking-tight">{titulo}</h1></Aparece>
        <Aparece retraso={160}><p className="mt-6 max-w-2xl text-lg text-white/80 leading-relaxed">{texto}</p></Aparece>
        {acciones && <Aparece retraso={240}><div className="mt-9 flex flex-wrap items-center gap-4">{acciones}</div></Aparece>}
      </div>
    </section>
  );
}

export function Etiqueta({ children, claro = false }: { children: ReactNode; claro?: boolean }) {
  return <div className={"sin-huerfanos text-[12px] font-medium uppercase tracking-[0.22em] " + (claro ? "text-white/60" : "text-indigo")}>{children}</div>;
}

export function Titulo({ children, como: Tag = "h2", className = "" }: { children: ReactNode; como?: "h2" | "h3"; className?: string }) {
  return <Tag className={"text-3xl sm:text-[2.6rem] leading-[1.15] font-light tracking-tight " + className}>{children}</Tag>;
}

export function BotonPrincipal({ href, children, claro = false }: { href: string; children: ReactNode; claro?: boolean }) {
  return <Link href={href} className={"group inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-[15px] font-medium transition-colors " + (claro ? "bg-white text-ink hover:bg-indigo-soft" : "bg-ink text-white hover:bg-indigo")}>{children}<ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" /></Link>;
}

export function BotonSecundario({ href, children, claro = false }: { href: string; children: ReactNode; claro?: boolean }) {
  return <Link href={href} className={"inline-flex items-center rounded-full px-6 py-3.5 text-[15px] font-medium border transition-colors " + (claro ? "border-white/40 text-white hover:bg-white/10" : "border-slate-300 text-ink hover:border-ink")}>{children}</Link>;
}

export function EnlaceFlecha({ href, children, claro = false }: { href: string; children: ReactNode; claro?: boolean }) {
  return <Link href={href} className={"group inline-flex items-center gap-2 text-[15px] font-medium " + (claro ? "text-white" : "text-ink")}><span className="border-b border-current pb-0.5">{children}</span><ArrowRight size={15} className="transition-transform group-hover:translate-x-1" /></Link>;
}

/** Banda final con foto de fondo y un llamado a la acción. */
export function Cierre({ foto, titulo, texto, acciones, posicion = "center" }: { foto: string; titulo: ReactNode; texto: string; acciones: ReactNode; posicion?: string }) {
  return (
    <section className="relative isolate overflow-hidden bg-[#0E1030] text-white">
      <Image src={foto} alt="" fill sizes="100vw" className="-z-20 object-cover" style={{ objectPosition: posicion }} />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[#0E1030]/60" />
      <div className="mx-auto max-w-7xl px-6 lg:px-10 py-28 lg:py-36 text-center">
        <Aparece><h2 className="mx-auto max-w-3xl text-4xl sm:text-5xl leading-[1.12] font-light tracking-tight">{titulo}</h2></Aparece>
        <Aparece retraso={100}><p className="mx-auto mt-5 max-w-xl text-white/80 text-lg">{texto}</p></Aparece>
        <Aparece retraso={180}><div className="mt-10 flex flex-wrap justify-center gap-4">{acciones}</div></Aparece>
      </div>
    </section>
  );
}

/** Lista numerada en horizontal (01 · 02 · …) con línea fina que se dibuja de izquierda a derecha. */
export function Pasos({ pasos, claro = false }: { pasos: [string, string][]; claro?: boolean }) {
  return (
    <ol className={"mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-5 lg:gap-6 border-t " + (claro ? "border-white/20" : "border-slate-300")}>
      {pasos.map(([t, d], i) => (
        <Aparece key={t} como="li" retraso={i * 90} className="pt-6">
          <div className={"text-sm tabular-nums " + (claro ? "text-white/50" : "text-indigo")}>{String(i + 1).padStart(2, "0")}</div>
          <h3 className="mt-3 text-xl font-medium">{t}</h3>
          <p className={"mt-2 text-[15px] leading-relaxed " + (claro ? "text-white/70" : "text-slate-600")}>{d}</p>
        </Aparece>
      ))}
    </ol>
  );
}
