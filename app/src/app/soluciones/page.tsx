import type { Metadata } from "next";
import Image from "next/image";
import { Encabezado } from "@/components/site/sitio/Encabezado";
import { Pie } from "@/components/site/sitio/Pie";
import { Aparece } from "@/components/site/sitio/Aparece";
import { Portada, Etiqueta, Titulo, BotonPrincipal, BotonSecundario, EnlaceFlecha, Cierre, Pasos } from "@/components/site/sitio/piezas";
import { AREAS, ENFOQUE, PROPUESTA_HREF } from "@/components/site/sitio/contenido";
import { RutaImplementacion } from "@/components/site/RutaImplementacion";

export const metadata: Metadata = {
  title: "Soluciones · Strategy, Strategic Alignment & Growth",
  description: "Consultoría en estrategia, alineación estratégica y crecimiento: diagnóstico, arquitectura estratégica, despliegue a cada persona, scorecards, compensación variable y ritmo de gestión.",
};

const PARTNERSHIP = [
  "Sesiones estratégicas periódicas con la dirección",
  "Revisión mensual de indicadores y compromisos",
  "Revisión trimestral de la estrategia y sus prioridades",
  "Acompañamiento a líderes de área en el despliegue",
  "Reportes de avance mensuales y trimestrales",
];

export default function Soluciones() {
  return (
    <>
      <Encabezado sobreFoto />
      <main id="contenido">
        <Portada
          alta={false}
          foto="/sitio/cordillera-alba.webp"
          alt="Cordillera nevada con cielo rosa al amanecer"
          posicion="center 55%"
          etiqueta="Soluciones"
          titulo={<>Estrategia que se convierte en <strong className="font-semibold">decisiones y resultados.</strong></>}
          texto="Te acompañamos desde el diagnóstico hasta el crecimiento sostenido: definir la estrategia, llevarla a cada persona y mantener el ritmo que la cumple."
          acciones={<BotonPrincipal href={PROPUESTA_HREF} claro>Solicita una propuesta</BotonPrincipal>}
        />

        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <Aparece className="max-w-3xl">
              <Etiqueta>Áreas de práctica</Etiqueta>
              <Titulo className="mt-5">Tres prácticas que se refuerzan <strong className="font-semibold">entre sí.</strong></Titulo>
              <p className="mt-6 text-[17px] leading-relaxed text-slate-600">Cada servicio puede contratarse por separado o como parte de un acompañamiento continuo. La plataforma mêtis las conecta en un solo lugar.</p>
            </Aparece>

            <div className="mt-16 border-t border-slate-300">
              {AREAS.map((a, i) => (
                <article key={a.id} id={a.id} className="scroll-mt-28 grid lg:grid-cols-[0.35fr_1fr_1fr] gap-6 lg:gap-12 py-14 border-b border-slate-200">
                  <Aparece><div className="text-sm text-indigo tabular-nums">{String(i + 1).padStart(2, "0")}</div><h2 className="mt-3 text-3xl font-medium tracking-tight lg:hidden">{a.nombre}</h2></Aparece>
                  <Aparece retraso={80}>
                    <h2 className="hidden lg:block text-3xl font-medium tracking-tight">{a.nombre}</h2>
                    <p className="lg:mt-4 text-xl font-light leading-snug text-ink">{a.titulo}</p>
                    <p className="mt-4 text-[15px] leading-relaxed text-slate-600">{a.resumen}</p>
                  </Aparece>
                  <Aparece retraso={160}>
                    <ul className="divide-y divide-slate-200 border-t border-slate-200 lg:border-t-0">
                      {a.servicios.map((s) => <li key={s} className="py-3.5 text-[15px] flex gap-4"><span aria-hidden className="mt-[11px] h-px w-4 bg-indigo shrink-0" />{s}</li>)}
                    </ul>
                  </Aparece>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#0E1030] text-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <Aparece className="max-w-3xl">
              <Etiqueta claro>Nuestro enfoque</Etiqueta>
              <Titulo className="mt-5">Un método probado, <strong className="font-semibold">adaptado a tu empresa.</strong></Titulo>
            </Aparece>
            <Pasos pasos={ENFOQUE} claro />
          </div>
        </section>

        <section className="bg-canvas border-b border-slate-200/70">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32 grid lg:grid-cols-[1fr_1fr] gap-14 lg:gap-20 items-center">
            <Aparece>
              <Etiqueta>Implementación</Etiqueta>
              <Titulo className="mt-5">De la estrategia al primer cierre <strong className="font-semibold">en doce semanas.</strong></Titulo>
              <p className="mt-6 text-[17px] leading-relaxed text-slate-600">Un proyecto típico de alineación: entendemos dónde estás, diseñamos la estrategia contigo, la desplegamos a cada área y acompañamos el primer cierre mensual con tu equipo.</p>
              <p className="mt-4 text-[17px] leading-relaxed text-slate-600">La duración final depende del tamaño de tu organización y del punto de partida.</p>
            </Aparece>
            <Aparece retraso={120}><RutaImplementacion /></Aparece>
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <div className="relative overflow-hidden rounded-3xl bg-[#0E1030] text-white grid lg:grid-cols-[1.2fr_1fr]">
              <div className="p-10 lg:p-16">
                <Aparece>
                  <Etiqueta claro>Acompañamiento continuo</Etiqueta>
                  <h2 className="mt-5 text-3xl sm:text-4xl font-light leading-tight tracking-tight">mêtis <strong className="font-semibold">Growth Partnership.</strong></h2>
                  <p className="mt-5 text-white/75 text-[17px] leading-relaxed">Para empresas que quieren un aliado estratégico de forma permanente: estrategia, alineación y crecimiento en un solo acompañamiento.</p>
                </Aparece>
                <Aparece retraso={100}>
                  <ul className="mt-8 divide-y divide-white/10 border-y border-white/10">
                    {PARTNERSHIP.map((p) => <li key={p} className="py-3.5 text-[15px] text-white/85 flex gap-4"><span aria-hidden className="mt-[11px] h-px w-4 bg-white/50 shrink-0" />{p}</li>)}
                  </ul>
                  <p className="mt-6 text-sm text-white/55">El alcance, la frecuencia de sesiones y la inversión se definen en una propuesta a la medida.</p>
                  <div className="mt-8"><BotonPrincipal href={PROPUESTA_HREF} claro>Solicita una propuesta</BotonPrincipal></div>
                </Aparece>
              </div>
              <div className="relative min-h-[320px]">
                <Image src="/sitio/cumbre-nevada.webp" alt="Cumbre nevada bajo un cielo morado" fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
              </div>
            </div>
          </div>
        </section>

        <section className="bg-canvas border-t border-slate-200/70">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-20 lg:py-24 grid lg:grid-cols-[1.3fr_1fr] gap-10 items-center">
            <Aparece>
              <Etiqueta>La herramienta</Etiqueta>
              <Titulo className="mt-5">Lo que diseñamos juntos <strong className="font-semibold">vive en la plataforma mêtis.</strong></Titulo>
              <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-slate-600">Objetivos, indicadores, scorecards y sesiones de seguimiento en un solo lugar, para que el trabajo no se quede en una presentación.</p>
            </Aparece>
            <Aparece retraso={100} className="lg:justify-self-end"><EnlaceFlecha href="/plataforma">Conoce la plataforma</EnlaceFlecha></Aparece>
          </div>
        </section>

        <Cierre
          foto="/sitio/monterrey-sierra.webp"
          posicion="center 40%"
          titulo={<>¿Por dónde <strong className="font-semibold">empezamos?</strong></>}
          texto="Cuéntanos tu reto y preparamos una propuesta a la medida de tu empresa."
          acciones={<>
            <BotonPrincipal href={PROPUESTA_HREF} claro>Solicita una propuesta</BotonPrincipal>
            <BotonSecundario href="/indice" claro>Mide tu Índice de Alineación</BotonSecundario>
          </>}
        />
      </main>
      <Pie />
    </>
  );
}
