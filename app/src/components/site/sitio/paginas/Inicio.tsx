import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Encabezado } from "../Encabezado";
import { Pie } from "../Pie";
import { Aparece } from "../Aparece";
import { Portada, Etiqueta, Titulo, BotonPrincipal, BotonSecundario, EnlaceFlecha, Cierre, Pasos } from "../piezas";
import { CONTENIDO } from "../contenido";
import { RUTAS, alternos, metaEn, demoHref, propuestaHref, type Idioma } from "../idioma";

export const META_INICIO: Record<Idioma, Metadata> = {
  es: {
    title: { absolute: "mêtis · Strategy, Strategic Alignment & Growth" },
    description: "Firma de consultoría en estrategia, alineación estratégica y crecimiento. Diseñamos la estrategia contigo, la llevamos al trabajo de cada persona y sostenemos el ritmo que la convierte en resultados.",
    alternates: alternos("inicio", "es"),
  },
  en: metaEn("inicio", "mêtis · Strategy, Strategic Alignment & Growth", "Strategy, strategic alignment, and growth consulting. We work with you to define your strategy, embed it across your organization, and establish the management cadence that turns it into measurable results.", true),
};

const T: Record<Idioma, Record<string, ReactNode>> = {
  es: {
    alt: "Cordillera nevada al atardecer",
    titulo: <>Estrategia que se convierte en <strong className="font-semibold">crecimiento.</strong></>,
    texto: "Diseñamos contigo la estrategia, la llevamos al trabajo de cada persona y sostenemos el ritmo que la convierte en resultados, mes a mes.",
    propuesta: "Solicita una propuesta", mide: "Mide tu Índice de Alineación",
    problema: <>Una empresa que crece sin una estrategia compartida <strong className="font-semibold">termina empujando hacia lados distintos.</strong></>,
    p1: "La dirección tiene clara la visión, pero no llega con la misma fuerza a cada área.",
    p2: "Los indicadores se multiplican y cada equipo mide el éxito a su manera.",
    p3: "Las reuniones discuten el dato, no la decisión, y el plan anual se queda en el cajón.",
    reto: "El reto", retoTitulo: <>La estrategia existe. <strong className="font-semibold">El problema es que no baja.</strong></>,
    retoP1: "Cuando una empresa crece, la visión del consejo y lo que hace cada colaborador el lunes por la mañana se separan.",
    retoP2: "mêtis existe para cerrar esa distancia: elegir con claridad, traducirla en compromisos concretos y medir si de verdad está pasando.",
    areas: "Áreas de práctica", areasTitulo: <>Tres prácticas, un mismo objetivo: <strong className="font-semibold">que la estrategia se cumpla.</strong></>, verSoluciones: "Ver todas las soluciones",
    enfoque: "Nuestro enfoque", enfoqueTitulo: <>De la claridad a las decisiones. <strong className="font-semibold">De las decisiones a los resultados.</strong></>,
    formas: "Dos formas de trabajar juntos", formasTitulo: <>Criterio experto para decidir. <strong className="font-semibold">Tecnología para sostenerlo.</strong></>,
    consultoria: "Consultoría", consultoriaTitulo: "Diseñamos y acompañamos la estrategia", consultoriaTexto: "Un equipo que trabaja con tu dirección: diagnóstico, arquitectura estratégica, despliegue a cada área y un ritmo de gestión que se sostiene.", conoceSoluciones: "Conoce las soluciones",
    plataforma: "Plataforma mêtis", plataformaTitulo: "La estrategia, viva en el día a día", plataformaTexto: "Objetivos, indicadores, scorecards por persona y sesiones de seguimiento en un solo lugar, con un dato y un dueño para cada cifra.", demo: "Solicita una demo", conocePlataforma: "Conoce la plataforma",
    indice: "Índice de Alineación", indiceTitulo: <>¿Qué tan alineada está tu empresa <strong className="font-semibold">con su estrategia?</strong></>, indiceTexto: "Responde en seis minutos y recibe en PDF dónde está la brecha entre tu estrategia y tu operación, y qué hacer primero. Es gratis.", medirMi: "Medir mi alineación",
    cierreTitulo: <>Hablemos de hacia dónde <strong className="font-semibold">quieres llevar tu empresa.</strong></>, cierreTexto: "Te escuchamos, entendemos tu contexto y te enviamos una propuesta a la medida.", escribenos: "Escríbenos",
  },
  en: {
    alt: "Snow-capped mountain range at sunset",
    titulo: <>Turning strategy into <strong className="font-semibold">growth.</strong></>,
    texto: "We work with you to define your strategy, embed it across your organization, and establish the management cadence that turns it into measurable results.",
    propuesta: "Request a proposal", mide: "Measure your alignment",
    problema: <>When a company grows without a shared strategy, <strong className="font-semibold">its teams end up pulling in different directions.</strong></>,
    p1: "Leadership has a clear vision, but it loses strength on its way to every department.",
    p2: "Metrics multiply, and every team defines success on its own terms.",
    p3: "Meetings debate the numbers instead of making decisions, and the annual plan ends up on a shelf.",
    reto: "The challenge", retoTitulo: <>The strategy is there. <strong className="font-semibold">The challenge is execution.</strong></>,
    retoP1: "As a company grows, the gap widens between the board’s vision and what each team member does on Monday morning.",
    retoP2: "mêtis exists to close that gap: make clear choices, translate them into concrete commitments, and measure whether they are actually happening.",
    areas: "Practice areas", areasTitulo: <>Three practices. <strong className="font-semibold">One goal: turning strategy into results.</strong></>, verSoluciones: "See all solutions",
    enfoque: "Our approach", enfoqueTitulo: <>From clarity to decisions. <strong className="font-semibold">From decisions to results.</strong></>,
    formas: "Two ways to work with us", formasTitulo: <>Expert guidance for better decisions. <strong className="font-semibold">Technology to sustain execution.</strong></>,
    consultoria: "Consulting", consultoriaTitulo: "We design your strategy and guide its execution", consultoriaTexto: "A team that works alongside your leadership: assessment, strategic architecture, strategy cascading across every department, and a management cadence built to last.", conoceSoluciones: "Explore our solutions",
    plataforma: "mêtis platform", plataformaTitulo: "Bringing strategy to life every day", plataformaTexto: "Objectives, KPIs, individual scorecards, and performance reviews in one platform, with a single source of truth and one owner for every metric.", demo: "Request a demo", conocePlataforma: "Explore the platform",
    indice: "Alignment Index", indiceTitulo: <>How aligned is your organization <strong className="font-semibold">with its strategy?</strong></>, indiceTexto: "In six minutes, get a PDF that shows where your strategy and your operations diverge, and what to address first. It’s free.", medirMi: "Measure your alignment",
    cierreTitulo: <>Let’s talk about where <strong className="font-semibold">you want to take your business.</strong></>, cierreTexto: "We listen, understand your context, and send you a tailored proposal.", escribenos: "Contact us",
  },
};

export function PaginaInicio({ idioma }: { idioma: Idioma }) {
  const t = T[idioma];
  const c = CONTENIDO[idioma];
  const PROPUESTA = propuestaHref(idioma);
  return (
    <>
      <Encabezado sobreFoto />
      <main id="contenido">
        <Portada
          foto="/sitio/cumbres-rosa.webp"
          alt={t.alt as string}
          posicion="center 70%"
          etiqueta="Strategy · Strategic Alignment · Growth"
          titulo={t.titulo}
          texto={t.texto as string}
          acciones={<>
            <BotonPrincipal href={PROPUESTA} claro>{t.propuesta}</BotonPrincipal>
            <BotonSecundario href={RUTAS.indice[idioma]} claro>{t.mide}</BotonSecundario>
          </>}
        />

        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <Aparece>
              <Titulo className="max-w-4xl">{t.problema}</Titulo>
            </Aparece>
            <div className="mt-14 grid md:grid-cols-3 gap-8 md:gap-0 md:divide-x divide-slate-200">
              {[t.p1, t.p2, t.p3].map((x, i) => (
                <Aparece key={i} retraso={i * 90} className="md:px-8 first:md:pl-0"><p className="text-[15px] leading-relaxed text-slate-600">{x}</p></Aparece>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-canvas border-y border-slate-200/70">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-28 grid lg:grid-cols-[1fr_1.15fr] gap-14 lg:gap-24">
            <Aparece>
              <Etiqueta>{t.reto}</Etiqueta>
              <Titulo className="mt-5">{t.retoTitulo}</Titulo>
              <p className="mt-6 text-[17px] leading-relaxed text-slate-600">{t.retoP1}</p>
              <p className="mt-4 text-[17px] leading-relaxed text-slate-600">{t.retoP2}</p>
            </Aparece>
            <ol className="divide-y divide-slate-200 border-y border-slate-200">
              {c.retos.map(([x, d], i) => (
                <Aparece key={x} como="li" retraso={i * 90} className="py-7 grid grid-cols-[3rem_1fr] gap-4">
                  <span className="text-sm text-indigo tabular-nums pt-1">{String(i + 1).padStart(2, "0")}</span>
                  <div><h3 className="text-xl font-medium">{x}</h3><p className="mt-2 text-[15px] leading-relaxed text-slate-600">{d}</p></div>
                </Aparece>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <div className="flex flex-col lg:flex-row lg:items-end gap-8 justify-between">
              <Aparece className="max-w-3xl">
                <Etiqueta>{t.areas}</Etiqueta>
                <Titulo className="mt-5">{t.areasTitulo}</Titulo>
              </Aparece>
              <Aparece retraso={100}><EnlaceFlecha href={RUTAS.soluciones[idioma]}>{t.verSoluciones}</EnlaceFlecha></Aparece>
            </div>
            <div className="mt-16 lg:mt-20 grid md:grid-cols-3 border-t border-slate-300">
              {c.areas.map((a, i) => (
                <Aparece key={a.id} retraso={i * 100} className="md:border-l first:md:border-l-0 border-slate-200">
                  <Link href={`${RUTAS.soluciones[idioma]}#${a.id}`} className={"group block h-full pt-10 pb-12 md:pt-12 md:pb-14 border-b md:border-b-0 border-slate-200 " + (i === 0 ? "md:pr-8 lg:pr-12" : i === c.areas.length - 1 ? "md:pl-8 lg:pl-12" : "md:px-8 lg:px-12")}>
                    <div className="flex items-start justify-between gap-4">
                      <h3 className="text-2xl font-medium tracking-tight">{a.nombre}</h3>
                      <ArrowUpRight size={20} className="text-slate-400 transition-all group-hover:text-indigo group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </div>
                    <p className="mt-5 text-[15px] leading-[1.75] text-slate-600">{a.resumen}</p>
                    <ul className="mt-9 space-y-3.5 text-sm leading-relaxed text-slate-500">
                      {a.servicios.slice(0, 3).map((s) => <li key={s} className="flex gap-3"><span aria-hidden className="mt-[0.7rem] h-px w-3 bg-slate-400 shrink-0" />{s}</li>)}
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
              <Etiqueta claro>{t.enfoque}</Etiqueta>
              <Titulo className="mt-5">{t.enfoqueTitulo}</Titulo>
            </Aparece>
            <Pasos pasos={c.enfoque} claro />
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <Aparece className="max-w-3xl">
              <Etiqueta>{t.formas}</Etiqueta>
              <Titulo className="mt-5">{t.formasTitulo}</Titulo>
            </Aparece>
            <div className="mt-14 grid lg:grid-cols-2 gap-6">
              <Aparece className="h-full">
                <div className="h-full rounded-2xl border border-slate-200 p-8 lg:p-10 flex flex-col">
                  <div className="text-sm text-slate-500">{t.consultoria}</div>
                  <h3 className="mt-3 text-2xl font-medium tracking-tight">{t.consultoriaTitulo}</h3>
                  <p className="mt-4 text-[15px] leading-relaxed text-slate-600">{t.consultoriaTexto}</p>
                  <div className="mt-auto pt-8 flex flex-wrap gap-6 items-center">
                    <BotonPrincipal href={PROPUESTA}>{t.propuesta}</BotonPrincipal>
                    <EnlaceFlecha href={RUTAS.soluciones[idioma]}>{t.conoceSoluciones}</EnlaceFlecha>
                  </div>
                </div>
              </Aparece>
              <Aparece retraso={100} className="h-full">
                <div className="h-full rounded-2xl bg-indigo-soft/60 border border-indigo/10 p-8 lg:p-10 flex flex-col">
                  <div className="text-sm text-indigo">{t.plataforma}</div>
                  <h3 className="mt-3 text-2xl font-medium tracking-tight">{t.plataformaTitulo}</h3>
                  <p className="mt-4 text-[15px] leading-relaxed text-slate-600">{t.plataformaTexto}</p>
                  <div className="mt-auto pt-8 flex flex-wrap gap-6 items-center">
                    <BotonPrincipal href={demoHref(idioma)}>{t.demo}</BotonPrincipal>
                    <EnlaceFlecha href={RUTAS.plataforma[idioma]}>{t.conocePlataforma}</EnlaceFlecha>
                  </div>
                </div>
              </Aparece>
            </div>
          </div>
        </section>

        <section className="bg-canvas border-t border-slate-200/70">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-20 lg:py-24 grid lg:grid-cols-[1.3fr_1fr] gap-10 items-center">
            <Aparece>
              <Etiqueta>{t.indice}</Etiqueta>
              <Titulo className="mt-5">{t.indiceTitulo}</Titulo>
              <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-slate-600">{t.indiceTexto}</p>
            </Aparece>
            <Aparece retraso={100} className="lg:justify-self-end"><BotonPrincipal href={RUTAS.indice[idioma]}>{t.medirMi}</BotonPrincipal></Aparece>
          </div>
        </section>

        <Cierre
          foto="/sitio/cumbre-noche.webp"
          posicion="center 60%"
          titulo={t.cierreTitulo}
          texto={t.cierreTexto as string}
          acciones={<>
            <BotonPrincipal href={PROPUESTA} claro>{t.propuesta}</BotonPrincipal>
            <BotonSecundario href={RUTAS.contacto[idioma]} claro>{t.escribenos}</BotonSecundario>
          </>}
        />
      </main>
      <Pie idioma={idioma} />
    </>
  );
}
