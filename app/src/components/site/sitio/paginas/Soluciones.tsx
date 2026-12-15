import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import { Encabezado } from "../Encabezado";
import { Pie } from "../Pie";
import { Aparece } from "../Aparece";
import { Portada, Etiqueta, Titulo, BotonPrincipal, BotonSecundario, EnlaceFlecha, Cierre, Pasos } from "../piezas";
import { CONTENIDO } from "../contenido";
import { RUTAS, alternos, metaEn, propuestaHref, type Idioma } from "../idioma";
import { RutaImplementacion } from "@/components/site/RutaImplementacion";

export const META_SOLUCIONES: Record<Idioma, Metadata> = {
  es: {
    title: "Soluciones · Strategy, Strategic Alignment & Growth",
    description: "Consultoría en estrategia, alineación estratégica y crecimiento: diagnóstico, arquitectura estratégica, despliegue a cada persona, scorecards, compensación variable y ritmo de gestión.",
    alternates: alternos("soluciones", "es"),
  },
  en: metaEn("soluciones", "Solutions · Strategy, Strategic Alignment & Growth", "Strategy, strategic alignment, and growth consulting: assessment, strategic architecture, strategy cascading, performance scorecards, incentive compensation, and management cadence."),
};

const T: Record<Idioma, Record<string, ReactNode> & { partnership: string[] }> = {
  es: {
    alt: "Cordillera nevada con cielo rosa al amanecer", etiqueta: "Soluciones",
    titulo: <>Estrategia que se convierte en <strong className="font-semibold">decisiones y resultados.</strong></>,
    texto: "Te acompañamos desde el diagnóstico hasta el crecimiento sostenido: definir la estrategia, llevarla a cada persona y mantener el ritmo que la cumple.",
    propuesta: "Solicita una propuesta",
    areas: "Áreas de práctica", areasTitulo: <>Tres prácticas que se refuerzan <strong className="font-semibold">entre sí.</strong></>,
    areasTexto: "Cada servicio puede contratarse por separado o como parte de un acompañamiento continuo. La plataforma mêtis las conecta en un solo lugar.",
    growth: "Growth", growthTitulo: <>Seis capacidades para <strong className="font-semibold">crecer con rentabilidad.</strong></>,
    growthTexto: "Dentro de la práctica de Growth trabajamos seis capacidades. Cada una se conecta con la estrategia, se mide en el scorecard y se revisa en el ritmo de gestión.",
    enfoque: "Nuestro enfoque", enfoqueTitulo: <>Un método probado, <strong className="font-semibold">adaptado a tu empresa.</strong></>,
    impl: "Implementación", implTitulo: <>De la estrategia al primer cierre <strong className="font-semibold">en doce semanas.</strong></>,
    implP1: "Un proyecto típico de alineación: entendemos dónde estás, diseñamos la estrategia contigo, la desplegamos a cada área y acompañamos el primer cierre mensual con tu equipo.",
    implP2: "La duración final depende del tamaño de tu organización y del punto de partida.",
    continuo: "Acompañamiento continuo",
    gpTexto: "Para empresas que quieren un aliado estratégico de forma permanente: estrategia, alineación y crecimiento en un solo acompañamiento.",
    gpNota: "El alcance, la frecuencia de sesiones y la inversión se definen en una propuesta a la medida.",
    gpAlt: "Cumbre nevada bajo un cielo morado",
    herramienta: "La herramienta", herramientaTitulo: <>Lo que diseñamos juntos <strong className="font-semibold">vive en la plataforma mêtis.</strong></>,
    herramientaTexto: "Objetivos, indicadores, scorecards y sesiones de seguimiento en un solo lugar, para que el trabajo no se quede en una presentación.",
    conocePlataforma: "Conoce la plataforma",
    cierreTitulo: <>¿Por dónde <strong className="font-semibold">empezamos?</strong></>,
    cierreTexto: "Cuéntanos tu reto y preparamos una propuesta a la medida de tu empresa.",
    mide: "Mide tu Índice de Alineación",
    partnership: [
      "Sesiones estratégicas periódicas con la dirección",
      "Revisión mensual de indicadores y compromisos",
      "Revisión trimestral de la estrategia y sus prioridades",
      "Acompañamiento a líderes de área en el despliegue",
      "Reportes de avance mensuales y trimestrales",
    ],
  },
  en: {
    alt: "Snow-capped range under a pink dawn sky", etiqueta: "Solutions",
    titulo: <>Strategy that drives decisions <strong className="font-semibold">and delivers results.</strong></>,
    texto: "We partner with you from the initial assessment to sustained growth: defining the strategy, embedding it across your organization, and maintaining the cadence that delivers it.",
    propuesta: "Request a proposal",
    areas: "Practice areas", areasTitulo: <>Three practices that <strong className="font-semibold">reinforce each other.</strong></>,
    areasTexto: "Each service is available on its own or as part of an ongoing engagement. The mêtis platform brings them together in one place.",
    growth: "Growth", growthTitulo: <>Six capabilities for <strong className="font-semibold">profitable growth.</strong></>,
    growthTexto: "Our Growth practice works across six capabilities. Each one connects to your strategy, is measured in the scorecard, and is reviewed in your management cadence.",
    enfoque: "Our approach", enfoqueTitulo: <>A proven methodology, <strong className="font-semibold">tailored to your organization.</strong></>,
    impl: "Implementation", implTitulo: <>From strategy to your first monthly performance review <strong className="font-semibold">in twelve weeks.</strong></>,
    implP1: "A typical alignment engagement: we assess where you stand, design the strategy with you, cascade it across every department, and support your team through its first monthly performance review.",
    implP2: "The final timeline depends on the size of your organization and your starting point.",
    continuo: "Ongoing strategic advisory",
    gpTexto: "For organizations that want a long-term strategic partner: strategy, alignment, and growth in a single engagement.",
    gpNota: "Scope, review frequency, and investment are defined in a tailored proposal.",
    gpAlt: "Snow-capped peak under a purple sky",
    herramienta: "The platform", herramientaTitulo: <>What we design together <strong className="font-semibold">lives on the mêtis platform.</strong></>,
    herramientaTexto: "Objectives, KPIs, scorecards, and performance reviews in one platform, so the strategy doesn’t stay trapped in a slide deck.",
    conocePlataforma: "Explore the platform",
    cierreTitulo: <>Where should <strong className="font-semibold">we start?</strong></>,
    cierreTexto: "Tell us about your challenge, and we’ll prepare a proposal tailored to your organization.",
    mide: "Measure your alignment",
    partnership: [
      "Regular strategy sessions with your leadership team",
      "Monthly review of KPIs and action items",
      "Quarterly strategy and priority reviews",
      "Support for department heads throughout the cascade",
      "Monthly and quarterly progress reports",
    ],
  },
};

export function PaginaSoluciones({ idioma }: { idioma: Idioma }) {
  const t = T[idioma];
  const c = CONTENIDO[idioma];
  const PROPUESTA = propuestaHref(idioma);
  return (
    <>
      <Encabezado sobreFoto />
      <main id="contenido">
        <Portada
          alta={false}
          foto="/sitio/cordillera-alba.webp"
          alt={t.alt as string}
          posicion="center 55%"
          etiqueta={t.etiqueta as string}
          titulo={t.titulo}
          texto={t.texto as string}
          acciones={<BotonPrincipal href={PROPUESTA} claro>{t.propuesta}</BotonPrincipal>}
        />

        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <Aparece className="max-w-3xl">
              <Etiqueta>{t.areas}</Etiqueta>
              <Titulo className="mt-5">{t.areasTitulo}</Titulo>
              <p className="mt-6 text-[17px] leading-relaxed text-slate-600">{t.areasTexto}</p>
            </Aparece>

            <div className="mt-16 border-t border-slate-300">
              {c.areas.map((a, i) => (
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

        <section className="bg-canvas border-b border-slate-200/70" id="capacidades-growth">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <Aparece className="max-w-3xl">
              <Etiqueta>{t.growth}</Etiqueta>
              <Titulo className="mt-5">{t.growthTitulo}</Titulo>
              <p className="mt-6 text-[17px] leading-relaxed text-slate-600">{t.growthTexto}</p>
            </Aparece>
            <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-200 border border-slate-200">
              {c.crecimiento.map(([n, d], i) => (
                <Aparece key={n} retraso={i * 60} className="bg-white p-7 h-full">
                  <div className="text-sm text-indigo tabular-nums">{String(i + 1).padStart(2, "0")}</div>
                  <h3 className="mt-3 text-xl font-medium tracking-tight">{n}</h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-slate-600">{d}</p>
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

        <section className="bg-canvas border-b border-slate-200/70">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32 grid lg:grid-cols-[1fr_1fr] gap-14 lg:gap-20 items-center">
            <Aparece>
              <Etiqueta>{t.impl}</Etiqueta>
              <Titulo className="mt-5">{t.implTitulo}</Titulo>
              <p className="mt-6 text-[17px] leading-relaxed text-slate-600">{t.implP1}</p>
              <p className="mt-4 text-[17px] leading-relaxed text-slate-600">{t.implP2}</p>
            </Aparece>
            <Aparece retraso={120}><RutaImplementacion idioma={idioma} /></Aparece>
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <div className="relative overflow-hidden rounded-3xl bg-[#0E1030] text-white grid lg:grid-cols-[1.2fr_1fr]">
              <div className="p-10 lg:p-16">
                <Aparece>
                  <Etiqueta claro>{t.continuo}</Etiqueta>
                  <h2 className="mt-5 text-3xl sm:text-4xl font-light leading-tight tracking-tight">mêtis <strong className="font-semibold">Growth Partnership.</strong></h2>
                  <p className="mt-5 text-white/75 text-[17px] leading-relaxed">{t.gpTexto}</p>
                </Aparece>
                <Aparece retraso={100}>
                  <ul className="mt-8 divide-y divide-white/10 border-y border-white/10">
                    {t.partnership.map((p) => <li key={p} className="py-3.5 text-[15px] text-white/85 flex gap-4"><span aria-hidden className="mt-[11px] h-px w-4 bg-white/50 shrink-0" />{p}</li>)}
                  </ul>
                  <p className="mt-6 text-sm text-white/55">{t.gpNota}</p>
                  <div className="mt-8"><BotonPrincipal href={PROPUESTA} claro>{t.propuesta}</BotonPrincipal></div>
                </Aparece>
              </div>
              <div className="relative min-h-[320px]">
                <Image src="/sitio/cumbre-nevada.webp" alt={t.gpAlt as string} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
              </div>
            </div>
          </div>
        </section>

        <section className="bg-canvas border-t border-slate-200/70">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-20 lg:py-24 grid lg:grid-cols-[1.3fr_1fr] gap-10 items-center">
            <Aparece>
              <Etiqueta>{t.herramienta}</Etiqueta>
              <Titulo className="mt-5">{t.herramientaTitulo}</Titulo>
              <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-slate-600">{t.herramientaTexto}</p>
            </Aparece>
            <Aparece retraso={100} className="lg:justify-self-end"><EnlaceFlecha href={RUTAS.plataforma[idioma]}>{t.conocePlataforma}</EnlaceFlecha></Aparece>
          </div>
        </section>

        <Cierre
          foto="/sitio/monterrey-sierra.webp"
          posicion="center 40%"
          titulo={t.cierreTitulo}
          texto={t.cierreTexto as string}
          acciones={<>
            <BotonPrincipal href={PROPUESTA} claro>{t.propuesta}</BotonPrincipal>
            <BotonSecundario href={RUTAS.indice[idioma]} claro>{t.mide}</BotonSecundario>
          </>}
        />
      </main>
      <Pie idioma={idioma} />
    </>
  );
}
