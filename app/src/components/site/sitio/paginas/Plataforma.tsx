import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { Encabezado } from "../Encabezado";
import { Pie } from "../Pie";
import { Aparece } from "../Aparece";
import { Portada, Etiqueta, Titulo, BotonPrincipal, BotonSecundario, EnlaceFlecha, Cierre } from "../piezas";
import { CONTENIDO } from "../contenido";
import { RUTAS, alternos, metaEn, demoHref, propuestaHref, type Idioma } from "../idioma";
import { PlatformGlimpse } from "@/components/deck/PlatformGlimpse";
import { PRICE_TIERS, MIN_SEATS } from "@/lib/billing";

export const META_PLATAFORMA: Record<Idioma, Metadata> = {
  es: {
    title: "Plataforma · El sistema de gestión que conecta la estrategia, las personas y el crecimiento",
    description: "Plataforma mêtis: estrategia, indicadores, scorecards por persona, ritmo de gestión y compensación conectada, en un solo lugar. Precio por colaborador con scorecard.",
    alternates: alternos("plataforma", "es"),
  },
  en: metaEn("plataforma", "Platform · The operating system for strategy, people, and growth", "The mêtis platform connects objectives, KPIs, individual scorecards, performance reviews, and strategy-linked compensation in one place. Priced per employee with an active scorecard."),
};

/** Nombres de los planes en inglés (los precios salen siempre de PRICE_TIERS). */
const PLANES_EN: Record<string, string> = { arranca: "Starter", crece: "Growth", escala: "Scale", corporativo: "Enterprise" };

type Textos = Record<string, ReactNode> & { hilo: [string, string][]; principios: [string, string][] };

const T: Record<Idioma, Textos> = {
  es: {
    alt: "Silueta de una montaña bajo un cielo índigo", etiqueta: "Plataforma mêtis",
    titulo: <>El sistema de gestión que conecta la estrategia, <strong className="font-semibold">las personas y el crecimiento.</strong></>,
    texto: "Combinamos consultoría estratégica, alineación organizacional y tecnología para convertir la estrategia en resultados empresariales medibles y sostenibles.",
    demo: "Solicita una demo", verPrecios: "Ver precios",
    como: "Cómo funciona", comoTitulo: <>Un solo hilo, de la estrategia <strong className="font-semibold">al resultado.</strong></>,
    comoTexto: "Cada paso alimenta al siguiente: si cambia una prioridad, sabes qué objetivos, indicadores y personas se ven afectados.",
    vista: "Vista previa", vistaTitulo: <>Todo en un solo lugar. <strong className="font-semibold">Y se mueve solo.</strong></>,
    vistaTexto: "La estrategia, los scorecards, los datos y las sesiones conectados: capturas una vez y lo demás se actualiza.",
    tambien: "También:", ejemplo: "Pantallas con datos de ejemplo.",
    explorar: "Explorar la plataforma en modo demo",
    modulos: "Módulos", modulosTitulo: <>Todo lo que tu gestión estratégica necesita, <strong className="font-semibold">conectado.</strong></>,
    retos: <>¿Quieres verla con <strong className="font-semibold">los retos de tu empresa?</strong></>,
    precios: "Precios de la plataforma", preciosTitulo: <>Un precio que <strong className="font-semibold">crece contigo.</strong></>,
    preciosTexto: "Pagas sólo por los colaboradores activos con scorecard, no por toda tu plantilla. Todos los planes incluyen la plataforma completa.",
    masElegido: "Más elegido", con: "colaboradores con scorecard", a: "a", masDe: "Más de",
    medida: "A la medida", porMes: "MXN por colaborador con scorecard al mes, plan anual", volumen: "Precio por volumen y alcance",
    configuracion: "Configuración inicial:",
    notaPrecios: `Precios en MXN antes de IVA. Mínimo ${MIN_SEATS} colaboradores con scorecard. Se factura el número máximo de scorecards activos del mes. La configuración inicial se bonifica al 100% si contratas la Arquitectura Estratégica. Los primeros 10 Clientes Fundadores reciben 20% de descuento en plataforma durante 24 meses.`,
    buscas: "¿Buscas consultoría?", propuesta: "Solicita una propuesta",
    cierreTitulo: <>Conoce la plataforma <strong className="font-semibold">con tus propios retos.</strong></>,
    cierreTexto: "Te mostramos cómo se vería tu estrategia en mêtis y qué plan tiene más sentido para tu empresa.",
    hablemos: "Hablemos de tu empresa",
    hilo: [
      ["Estrategia", "La gran meta y sus líneas de acción."],
      ["Objetivos", "Lo que cada área se compromete a lograr."],
      ["Indicadores", "Qué se mide, quién es dueño y cada cuánto."],
      ["Personas", "Un scorecard para cada colaborador."],
      ["Resultados", "Cierre mensual y decisiones en cada sesión."],
    ],
    principios: [
      ["Un dato, un dueño", "Cada cifra tiene un responsable y una sola fuente. Se captura una vez."],
      ["Privada por diseño", "Cada empresa ve sólo su información, y cada persona según su rol."],
      ["En español y en pesos", "Pensada para empresas mexicanas, con acompañamiento local."],
    ],
  },
  en: {
    alt: "Silhouette of a mountain under an indigo sky", etiqueta: "mêtis platform",
    titulo: <>The operating system for strategy, <strong className="font-semibold">people, and growth.</strong></>,
    texto: "We combine strategic advisory, organizational alignment, and technology to turn strategic intent into measurable, sustainable business results.",
    demo: "Request a demo", verPrecios: "View pricing",
    como: "How it works", comoTitulo: <>One connected journey <strong className="font-semibold">from strategy to results.</strong></>,
    comoTexto: "Each step feeds the next. When a priority changes, you know exactly which objectives, KPIs, and people are affected.",
    vista: "Preview", vistaTitulo: <>Everything in one place. <strong className="font-semibold">And it runs itself.</strong></>,
    vistaTexto: "Strategy, scorecards, data and reviews, connected: enter a number once and everything else updates.",
    tambien: "Also:", ejemplo: "Screens shown with sample data.",
    explorar: "Explore the platform in demo mode",
    modulos: "Modules", modulosTitulo: <>Everything you need to manage and execute your strategy, <strong className="font-semibold">connected.</strong></>,
    retos: <>Want to see it applied to <strong className="font-semibold">your company’s challenges?</strong></>,
    precios: "Platform pricing", preciosTitulo: <>Pricing that scales <strong className="font-semibold">with your business.</strong></>,
    preciosTexto: "You only pay for active employees with a scorecard, not your entire headcount. Every plan includes the full platform.",
    masElegido: "Most popular", con: "employees with a scorecard", a: "to", masDe: "More than",
    medida: "Custom", porMes: "MXN per employee with a scorecard, per month, billed annually", volumen: "Volume- and scope-based pricing",
    configuracion: "One-time setup fee:",
    notaPrecios: `Prices in Mexican pesos (MXN), excluding VAT. Minimum of ${MIN_SEATS} employees with a scorecard. Billing is based on the highest number of active scorecards in each month. The setup fee is fully credited when you engage our Strategic Architecture service. Our first 10 Founding Clients receive 20% off the platform for 24 months.`,
    buscas: "Looking for consulting?", propuesta: "Request a proposal",
    cierreTitulo: <>See the platform <strong className="font-semibold">applied to your own challenges.</strong></>,
    cierreTexto: "We’ll show you what your strategy would look like in mêtis and which plan best fits your organization.",
    hablemos: "Talk to our team",
    hilo: [
      ["Strategy", "Your strategic ambition and priorities."],
      ["Objectives", "What each department commits to achieve."],
      ["KPIs", "What is measured, who owns it, and how often."],
      ["People", "A scorecard for every team member."],
      ["Results", "Monthly performance reviews and decisions at every meeting."],
    ],
    principios: [
      ["One metric. One owner.", "Every figure has one owner and a single source of truth. It is entered only once."],
      ["Privacy by design", "Each company sees only its own data, and each person sees only what their role allows."],
      ["Built in Mexico", "Designed for companies in Mexico, with local support in Spanish and English."],
    ],
  },
};

/** Pantallas del vistazo animado, en el mismo orden que la lámina de la presentación comercial. */
const VISTAZO = ["estrategia", "scorecards", "datos", "ritmo", "compensacion"];

export function PaginaPlataforma({ idioma }: { idioma: Idioma }) {
  const t = T[idioma];
  const c = CONTENIDO[idioma];
  const DEMO = demoHref(idioma);
  const fmt = (n: number) => n.toLocaleString(idioma === "en" ? "en-US" : "es-MX");
  const vistazo = VISTAZO.map((id) => c.modulos.find((m) => m.id === id)).filter((m): m is (typeof c.modulos)[number] => Boolean(m));
  const otros = c.modulos.filter((m) => !VISTAZO.includes(m.id)).map((m) => m.nombre);
  const setup = (s: string) => (idioma === "en" && s === "Cotización" ? "Custom quote" : s);
  return (
    <>
      <Encabezado sobreFoto />
      <main id="contenido">
        <Portada
          alta={false}
          foto="/sitio/cumbre-noche.webp"
          alt={t.alt as string}
          posicion="center 70%"
          etiqueta={t.etiqueta as string}
          titulo={t.titulo}
          texto={t.texto as string}
          acciones={<>
            <BotonPrincipal href={DEMO} claro>{t.demo}</BotonPrincipal>
            <BotonSecundario href="#precios" claro>{t.verPrecios}</BotonSecundario>
          </>}
        />

        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <Aparece className="max-w-3xl">
              <Etiqueta>{t.como}</Etiqueta>
              <Titulo className="mt-5">{t.comoTitulo}</Titulo>
              <p className="mt-6 text-[17px] leading-relaxed text-slate-600">{t.comoTexto}</p>
            </Aparece>
            <ol className="mt-16 grid sm:grid-cols-2 lg:grid-cols-5 gap-y-10">
              {t.hilo.map(([x, d], i) => (
                <Aparece key={x} como="li" retraso={i * 90} className="relative pr-6">
                  <div className="flex items-center">
                    <span className="h-3 w-3 rounded-full bg-indigo ring-4 ring-indigo-soft shrink-0" />
                    {i < t.hilo.length - 1 && <span aria-hidden className="hidden lg:block h-px flex-1 bg-slate-300 ml-3" />}
                  </div>
                  <div className="mt-5 text-sm text-indigo tabular-nums">{String(i + 1).padStart(2, "0")}</div>
                  <h3 className="mt-2 text-xl font-medium">{x}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{d}</p>
                </Aparece>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-canvas border-y border-slate-200/70 overflow-hidden">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <Aparece className="grid gap-x-14 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-end">
              <div>
                <Etiqueta>{t.vista}</Etiqueta>
                <Titulo className="mt-5">{t.vistaTitulo}</Titulo>
              </div>
              <p className="text-[17px] leading-relaxed text-slate-600">{t.vistaTexto}</p>
            </Aparece>
            <Aparece retraso={120} className="mt-14 lg:mt-16">
              <PlatformGlimpse lang={idioma} surface="canvas" screens={vistazo.map((m) => ({ id: m.id, name: m.nombre, text: m.texto }))} />
            </Aparece>
            <div className="mt-14 flex flex-col gap-4 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-relaxed text-slate-500">{otros.length > 0 && <>{t.tambien} {otros.join(" · ")}. </>}{t.ejemplo}</p>
              <EnlaceFlecha href="/inicio">{t.explorar}</EnlaceFlecha>
            </div>
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <Aparece className="max-w-3xl">
              <Etiqueta>{t.modulos}</Etiqueta>
              <Titulo className="mt-5">{t.modulosTitulo}</Titulo>
            </Aparece>
            <div className="mt-16 grid md:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-200 border border-slate-200 rounded-2xl overflow-hidden">
              {c.modulos.map((m, i) => (
                <Aparece key={m.id} retraso={(i % 3) * 80} className="bg-white p-8 lg:p-10">
                  <div className="text-sm text-indigo tabular-nums">{String(i + 1).padStart(2, "0")}</div>
                  <h3 className="mt-3 text-xl font-medium">{m.nombre}</h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-slate-600">{m.texto}</p>
                  <ul className="mt-5 space-y-2 text-sm text-slate-500">
                    {m.puntos.map((p) => <li key={p} className="flex gap-3"><span aria-hidden className="mt-2 h-px w-3 bg-slate-400 shrink-0" />{p}</li>)}
                  </ul>
                </Aparece>
              ))}
              <div className="bg-indigo-soft/60 p-8 lg:p-10 flex flex-col justify-between">
                <p className="text-xl font-light leading-snug">{t.retos}</p>
                <div className="mt-8"><EnlaceFlecha href={DEMO}>{t.demo}</EnlaceFlecha></div>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-canvas border-y border-slate-200/70">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-20 lg:py-24 grid md:grid-cols-3 gap-10">
            {t.principios.map(([x, d], i) => (
              <Aparece key={x} retraso={i * 90} className="border-t border-slate-300 pt-6">
                <h3 className="text-xl font-medium">{x}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-slate-600">{d}</p>
              </Aparece>
            ))}
          </div>
        </section>

        <section id="precios" className="bg-white scroll-mt-20">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <Aparece className="max-w-3xl">
              <Etiqueta>{t.precios}</Etiqueta>
              <Titulo className="mt-5">{t.preciosTitulo}</Titulo>
              <p className="mt-6 text-[17px] leading-relaxed text-slate-600">{t.preciosTexto}</p>
            </Aparece>
            <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-4 border-t border-slate-300">
              {PRICE_TIERS.map((p, i) => (
                <Aparece key={p.id} retraso={i * 80} className={"relative pt-8 pb-10 sm:px-6 lg:px-8 first:sm:pl-0 border-b lg:border-b-0 border-slate-200 " + (i > 0 ? "lg:border-l" : "")}>
                  {p.hot && <span className="absolute top-0 left-0 sm:left-6 lg:left-8 -translate-y-1/2 bg-ink text-white text-[11px] font-medium uppercase tracking-wider px-3 py-1 rounded-full">{t.masElegido}</span>}
                  <h3 className="text-xl font-medium">{idioma === "en" ? PLANES_EN[p.id] ?? p.name : p.name}</h3>
                  <p className="mt-1 text-sm text-slate-500">{p.to ? `${fmt(p.from)} ${t.a} ${fmt(p.to)}` : `${t.masDe} ${fmt(p.from - 1)}`} {t.con}</p>
                  <div className="mt-8 text-4xl font-light tracking-tight tabular-nums">{p.price ? `$${p.price}` : t.medida}</div>
                  <p className="mt-2 text-sm text-slate-500">{p.price ? t.porMes : t.volumen}</p>
                  <p className="mt-6 pt-4 border-t border-slate-200 text-sm text-slate-600">{t.configuracion} <span className="font-medium text-ink">{setup(p.setup)}</span></p>
                </Aparece>
              ))}
            </div>
            <p className="mt-8 max-w-4xl text-xs leading-relaxed text-slate-500">{t.notaPrecios}</p>
            <div className="mt-10 flex flex-wrap gap-6 items-center">
              <BotonPrincipal href={DEMO}>{t.demo}</BotonPrincipal>
              <span className="text-sm text-slate-500">{t.buscas} <Link href={propuestaHref(idioma)} className="text-ink underline underline-offset-4 hover:text-indigo">{t.propuesta}</Link></span>
            </div>
          </div>
        </section>

        <Cierre
          foto="/sitio/cumbres-rosa.webp"
          posicion="center 70%"
          titulo={t.cierreTitulo}
          texto={t.cierreTexto as string}
          acciones={<>
            <BotonPrincipal href={DEMO} claro>{t.demo}</BotonPrincipal>
            <BotonSecundario href={RUTAS.contacto[idioma]} claro>{t.hablemos}</BotonSecundario>
          </>}
        />
      </main>
      <Pie idioma={idioma} />
    </>
  );
}
