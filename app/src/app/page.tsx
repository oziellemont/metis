import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Encabezado } from "@/components/site/sitio/Encabezado";
import { Pie } from "@/components/site/sitio/Pie";
import { Aparece } from "@/components/site/sitio/Aparece";
import { Portada, Etiqueta, Titulo, BotonPrincipal, BotonSecundario, EnlaceFlecha, Cierre, Pasos } from "@/components/site/sitio/piezas";
import { AREAS, ENFOQUE, RETOS, PROPUESTA_HREF, DEMO_HREF } from "@/components/site/sitio/contenido";

export const metadata: Metadata = {
  title: { absolute: "mêtis · Strategy, Strategic Alignment & Growth" },
  description: "Firma de consultoría en estrategia, alineación estratégica y crecimiento. Diseñamos la estrategia contigo, la llevamos al trabajo de cada persona y sostenemos el ritmo que la convierte en resultados.",
};

export default function Inicio() {
  return (
    <>
      <Encabezado sobreFoto />
      <main id="contenido">
        <Portada
          foto="/sitio/cumbres-rosa.webp"
          alt="Cordillera nevada al atardecer"
          posicion="center 70%"
          etiqueta="Strategy · Strategic Alignment · Growth"
          titulo={<>Estrategia que se convierte en <strong className="font-semibold">crecimiento.</strong></>}
          texto="Diseñamos contigo la estrategia, la llevamos al trabajo de cada persona y sostenemos el ritmo que la convierte en resultados, mes a mes."
          acciones={<>
            <BotonPrincipal href={PROPUESTA_HREF} claro>Solicita una propuesta</BotonPrincipal>
            <BotonSecundario href="/indice" claro>Mide tu Índice de Alineación</BotonSecundario>
          </>}
        />

        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <Aparece>
              <Titulo className="max-w-4xl">Una empresa que crece sin una estrategia compartida <strong className="font-semibold">termina empujando hacia lados distintos.</strong></Titulo>
            </Aparece>
            <div className="mt-14 grid md:grid-cols-3 gap-8 md:gap-0 md:divide-x divide-slate-200">
              {[
                "La dirección tiene clara la visión, pero no llega con la misma fuerza a cada área.",
                "Los indicadores se multiplican y cada equipo mide el éxito a su manera.",
                "Las reuniones discuten el dato, no la decisión, y el plan anual se queda en el cajón.",
              ].map((t, i) => (
                <Aparece key={i} retraso={i * 90} className="md:px-8 first:md:pl-0"><p className="text-[15px] leading-relaxed text-slate-600">{t}</p></Aparece>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-canvas border-y border-slate-200/70">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-28 grid lg:grid-cols-[1fr_1.15fr] gap-14 lg:gap-24">
            <Aparece>
              <Etiqueta>El reto</Etiqueta>
              <Titulo className="mt-5">La estrategia existe. <strong className="font-semibold">El problema es que no baja.</strong></Titulo>
              <p className="mt-6 text-[17px] leading-relaxed text-slate-600">Cuando una empresa crece, la visión del consejo y lo que hace cada colaborador el lunes por la mañana se separan.</p>
              <p className="mt-4 text-[17px] leading-relaxed text-slate-600">mêtis existe para cerrar esa distancia: elegir con claridad, traducirla en compromisos concretos y medir si de verdad está pasando.</p>
            </Aparece>
            <ol className="divide-y divide-slate-200 border-y border-slate-200">
              {RETOS.map(([t, d], i) => (
                <Aparece key={t} como="li" retraso={i * 90} className="py-7 grid grid-cols-[3rem_1fr] gap-4">
                  <span className="text-sm text-indigo tabular-nums pt-1">{String(i + 1).padStart(2, "0")}</span>
                  <div><h3 className="text-xl font-medium">{t}</h3><p className="mt-2 text-[15px] leading-relaxed text-slate-600">{d}</p></div>
                </Aparece>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <div className="flex flex-col lg:flex-row lg:items-end gap-8 justify-between">
              <Aparece className="max-w-3xl">
                <Etiqueta>Áreas de práctica</Etiqueta>
                <Titulo className="mt-5">Tres prácticas, un mismo objetivo: <strong className="font-semibold">que la estrategia se cumpla.</strong></Titulo>
              </Aparece>
              <Aparece retraso={100}><EnlaceFlecha href="/soluciones">Ver todas las soluciones</EnlaceFlecha></Aparece>
            </div>
            <div className="mt-16 grid md:grid-cols-3 border-t border-slate-300">
              {AREAS.map((a, i) => (
                <Aparece key={a.id} retraso={i * 100} className="md:border-l first:md:border-l-0 border-slate-200">
                  <Link href={`/soluciones#${a.id}`} className="group block h-full pt-8 pb-10 md:px-8 first:md:pl-0 border-b md:border-b-0 border-slate-200">
                    <div className="flex items-start justify-between gap-4">
                      <h3 className="text-2xl font-medium tracking-tight">{a.nombre}</h3>
                      <ArrowUpRight size={20} className="text-slate-400 transition-all group-hover:text-indigo group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </div>
                    <p className="mt-4 text-[15px] leading-relaxed text-slate-600">{a.resumen}</p>
                    <ul className="mt-6 space-y-2 text-sm text-slate-500">
                      {a.servicios.slice(0, 3).map((s) => <li key={s} className="flex gap-3"><span aria-hidden className="mt-2 h-px w-3 bg-slate-400 shrink-0" />{s}</li>)}
                    </ul>
                  </Link>
                </Aparece>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#0E1030] text-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <Aparece className="max-w-3xl">
              <Etiqueta claro>Nuestro enfoque</Etiqueta>
              <Titulo className="mt-5">De la claridad a las decisiones. <strong className="font-semibold">De las decisiones a los resultados.</strong></Titulo>
            </Aparece>
            <Pasos pasos={ENFOQUE} claro />
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <Aparece className="max-w-3xl">
              <Etiqueta>Dos formas de trabajar juntos</Etiqueta>
              <Titulo className="mt-5">Criterio experto para decidir. <strong className="font-semibold">Tecnología para sostenerlo.</strong></Titulo>
            </Aparece>
            <div className="mt-14 grid lg:grid-cols-2 gap-6">
              <Aparece className="h-full">
                <div className="h-full rounded-2xl border border-slate-200 p-8 lg:p-10 flex flex-col">
                  <div className="text-sm text-slate-500">Consultoría</div>
                  <h3 className="mt-3 text-2xl font-medium tracking-tight">Diseñamos y acompañamos la estrategia</h3>
                  <p className="mt-4 text-[15px] leading-relaxed text-slate-600">Un equipo que trabaja con tu dirección: diagnóstico, arquitectura estratégica, despliegue a cada área y un ritmo de gestión que se sostiene.</p>
                  <div className="mt-auto pt-8 flex flex-wrap gap-6 items-center">
                    <BotonPrincipal href={PROPUESTA_HREF}>Solicita una propuesta</BotonPrincipal>
                    <EnlaceFlecha href="/soluciones">Conoce las soluciones</EnlaceFlecha>
                  </div>
                </div>
              </Aparece>
              <Aparece retraso={100} className="h-full">
                <div className="h-full rounded-2xl bg-indigo-soft/60 border border-indigo/10 p-8 lg:p-10 flex flex-col">
                  <div className="text-sm text-indigo">Plataforma mêtis</div>
                  <h3 className="mt-3 text-2xl font-medium tracking-tight">La estrategia, viva en el día a día</h3>
                  <p className="mt-4 text-[15px] leading-relaxed text-slate-600">Objetivos, indicadores, scorecards por persona y sesiones de seguimiento en un solo lugar, con un dato y un dueño para cada cifra.</p>
                  <div className="mt-auto pt-8 flex flex-wrap gap-6 items-center">
                    <BotonPrincipal href={DEMO_HREF}>Solicita una demo</BotonPrincipal>
                    <EnlaceFlecha href="/plataforma">Conoce la plataforma</EnlaceFlecha>
                  </div>
                </div>
              </Aparece>
            </div>
          </div>
        </section>

        <section className="bg-canvas border-t border-slate-200/70">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-20 lg:py-24 grid lg:grid-cols-[1.3fr_1fr] gap-10 items-center">
            <Aparece>
              <Etiqueta>Índice de Alineación</Etiqueta>
              <Titulo className="mt-5">¿Qué tan alineada está tu empresa <strong className="font-semibold">con su estrategia?</strong></Titulo>
              <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-slate-600">Responde en seis minutos y recibe en PDF dónde está la brecha entre tu estrategia y tu operación, y qué hacer primero. Es gratis.</p>
            </Aparece>
            <Aparece retraso={100} className="lg:justify-self-end"><BotonPrincipal href="/indice">Medir mi alineación</BotonPrincipal></Aparece>
          </div>
        </section>

        <Cierre
          foto="/sitio/cumbre-noche.webp"
          posicion="center 60%"
          titulo={<>Hablemos de hacia dónde <strong className="font-semibold">quieres llevar tu empresa.</strong></>}
          texto="Te escuchamos, entendemos tu contexto y te enviamos una propuesta a la medida."
          acciones={<>
            <BotonPrincipal href={PROPUESTA_HREF} claro>Solicita una propuesta</BotonPrincipal>
            <BotonSecundario href="/contacto" claro>Escríbenos</BotonSecundario>
          </>}
        />
      </main>
      <Pie />
    </>
  );
}
