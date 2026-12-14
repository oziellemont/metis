import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado } from "@/components/site/sitio/Encabezado";
import { Pie } from "@/components/site/sitio/Pie";
import { Aparece } from "@/components/site/sitio/Aparece";
import { Portada, Etiqueta, Titulo, BotonPrincipal, BotonSecundario, EnlaceFlecha, Cierre } from "@/components/site/sitio/piezas";
import { MODULOS, DEMO_HREF, PROPUESTA_HREF } from "@/components/site/sitio/contenido";
import { HeroStory } from "@/components/site/HeroStory";
import { PRICE_TIERS, MIN_SEATS } from "@/lib/billing";

export const metadata: Metadata = {
  title: "Plataforma · La estrategia en el trabajo de cada persona",
  description: "Plataforma mêtis: estrategia, indicadores, scorecards por persona, ritmo de gestión y compensación conectada, en un solo lugar. Precio por colaborador con scorecard.",
};

const HILO: [string, string][] = [
  ["Estrategia", "La gran meta y sus líneas de acción."],
  ["Objetivos", "Lo que cada área se compromete a lograr."],
  ["Indicadores", "Qué se mide, quién es dueño y cada cuánto."],
  ["Personas", "Un scorecard para cada colaborador."],
  ["Resultados", "Cierre mensual y decisiones en cada sesión."],
];

const PRINCIPIOS: [string, string][] = [
  ["Un dato, un dueño", "Cada cifra tiene un responsable y una sola fuente. Se captura una vez."],
  ["Privada por diseño", "Cada empresa ve sólo su información, y cada persona según su rol."],
  ["En español y en pesos", "Pensada para empresas mexicanas, con acompañamiento local."],
];

const fmt = (n: number) => n.toLocaleString("es-MX");

export default function Plataforma() {
  return (
    <>
      <Encabezado sobreFoto />
      <main id="contenido">
        <Portada
          alta={false}
          foto="/sitio/cumbre-noche.webp"
          alt="Silueta de una montaña bajo un cielo índigo"
          posicion="center 70%"
          etiqueta="Plataforma mêtis"
          titulo={<>La estrategia, en el trabajo <strong className="font-semibold">de cada persona.</strong></>}
          texto="Objetivos, indicadores, scorecards y sesiones de seguimiento conectados en un solo lugar, para que toda la empresa empuje hacia el mismo lado."
          acciones={<>
            <BotonPrincipal href={DEMO_HREF} claro>Solicita una demo</BotonPrincipal>
            <BotonSecundario href="#precios" claro>Ver precios</BotonSecundario>
          </>}
        />

        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <Aparece className="max-w-3xl">
              <Etiqueta>Cómo funciona</Etiqueta>
              <Titulo className="mt-5">Un solo hilo, de la estrategia <strong className="font-semibold">al resultado.</strong></Titulo>
              <p className="mt-6 text-[17px] leading-relaxed text-slate-600">Cada paso alimenta al siguiente: si cambia una prioridad, sabes qué objetivos, indicadores y personas se ven afectados.</p>
            </Aparece>
            <ol className="mt-16 grid sm:grid-cols-2 lg:grid-cols-5 gap-y-10">
              {HILO.map(([t, d], i) => (
                <Aparece key={t} como="li" retraso={i * 90} className="relative pr-6">
                  <div className="flex items-center">
                    <span className="h-3 w-3 rounded-full bg-indigo ring-4 ring-indigo-soft shrink-0" />
                    {i < HILO.length - 1 && <span aria-hidden className="hidden lg:block h-px flex-1 bg-slate-300 ml-3" />}
                  </div>
                  <div className="mt-5 text-sm text-indigo tabular-nums">{String(i + 1).padStart(2, "0")}</div>
                  <h3 className="mt-2 text-xl font-medium">{t}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{d}</p>
                </Aparece>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-[#0E1030] text-white overflow-hidden">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32 grid lg:grid-cols-[1fr_1.1fr] gap-14 items-center">
            <Aparece>
              <Etiqueta claro>Vista previa</Etiqueta>
              <Titulo className="mt-5">Cada quien sabe <strong className="font-semibold">a qué contribuye su trabajo.</strong></Titulo>
              <p className="mt-6 text-white/75 text-[17px] leading-relaxed">La dirección ve el avance de toda la organización; cada colaborador ve su scorecard y cómo mueve los resultados de la empresa.</p>
              <div className="mt-8"><EnlaceFlecha href="/inicio" claro>Explorar la plataforma en modo demo</EnlaceFlecha></div>
            </Aparece>
            <Aparece retraso={120}><HeroStory /></Aparece>
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <Aparece className="max-w-3xl">
              <Etiqueta>Módulos</Etiqueta>
              <Titulo className="mt-5">Todo lo que tu gestión estratégica necesita, <strong className="font-semibold">conectado.</strong></Titulo>
            </Aparece>
            <div className="mt-16 grid md:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-200 border border-slate-200 rounded-2xl overflow-hidden">
              {MODULOS.map((m, i) => (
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
                <p className="text-xl font-light leading-snug">¿Quieres verla con <strong className="font-semibold">los retos de tu empresa?</strong></p>
                <div className="mt-8"><EnlaceFlecha href={DEMO_HREF}>Solicita una demo</EnlaceFlecha></div>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-canvas border-y border-slate-200/70">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-20 lg:py-24 grid md:grid-cols-3 gap-10">
            {PRINCIPIOS.map(([t, d], i) => (
              <Aparece key={t} retraso={i * 90} className="border-t border-slate-300 pt-6">
                <h3 className="text-xl font-medium">{t}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-slate-600">{d}</p>
              </Aparece>
            ))}
          </div>
        </section>

        <section id="precios" className="bg-white scroll-mt-20">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32">
            <Aparece className="max-w-3xl">
              <Etiqueta>Precios de la plataforma</Etiqueta>
              <Titulo className="mt-5">Un precio que <strong className="font-semibold">crece contigo.</strong></Titulo>
              <p className="mt-6 text-[17px] leading-relaxed text-slate-600">Pagas sólo por los colaboradores activos con scorecard, no por toda tu plantilla. Todos los planes incluyen la plataforma completa.</p>
            </Aparece>
            <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-4 border-t border-slate-300">
              {PRICE_TIERS.map((t, i) => (
                <Aparece key={t.id} retraso={i * 80} className={"relative pt-8 pb-10 sm:px-6 lg:px-8 first:sm:pl-0 border-b lg:border-b-0 border-slate-200 " + (i > 0 ? "lg:border-l" : "")}>
                  {t.hot && <span className="absolute top-0 left-0 sm:left-6 lg:left-8 -translate-y-1/2 bg-ink text-white text-[11px] font-medium uppercase tracking-wider px-3 py-1 rounded-full">Más elegido</span>}
                  <h3 className="text-xl font-medium">{t.name}</h3>
                  <p className="mt-1 text-sm text-slate-500">{t.to ? `${fmt(t.from)} a ${fmt(t.to)}` : `Más de ${fmt(t.from - 1)}`} colaboradores con scorecard</p>
                  <div className="mt-8 text-4xl font-light tracking-tight tabular-nums">{t.price ? `$${t.price}` : "A la medida"}</div>
                  <p className="mt-2 text-sm text-slate-500">{t.price ? "MXN por colaborador con scorecard al mes, plan anual" : "Precio por volumen y alcance"}</p>
                  <p className="mt-6 pt-4 border-t border-slate-200 text-sm text-slate-600">Configuración inicial: <span className="font-medium text-ink">{t.setup}</span></p>
                </Aparece>
              ))}
            </div>
            <p className="mt-8 max-w-4xl text-xs leading-relaxed text-slate-500">Precios en MXN antes de IVA. Mínimo {MIN_SEATS} colaboradores con scorecard. Se factura el número máximo de scorecards activos del mes. La configuración inicial se bonifica al 100% si contratas la Arquitectura Estratégica. Los primeros 10 Clientes Fundadores reciben 20% de descuento en plataforma durante 24 meses.</p>
            <div className="mt-10 flex flex-wrap gap-6 items-center">
              <BotonPrincipal href={DEMO_HREF}>Solicita una demo</BotonPrincipal>
              <span className="text-sm text-slate-500">¿Buscas consultoría? <Link href={PROPUESTA_HREF} className="text-ink underline underline-offset-4 hover:text-indigo">Solicita una propuesta</Link></span>
            </div>
          </div>
        </section>

        <Cierre
          foto="/sitio/cumbres-rosa.webp"
          posicion="center 70%"
          titulo={<>Conoce la plataforma <strong className="font-semibold">con tus propios retos.</strong></>}
          texto="Te mostramos cómo se vería tu estrategia en mêtis y qué plan tiene más sentido para tu empresa."
          acciones={<>
            <BotonPrincipal href={DEMO_HREF} claro>Solicita una demo</BotonPrincipal>
            <BotonSecundario href="/contacto" claro>Hablemos de tu empresa</BotonSecundario>
          </>}
        />
      </main>
      <Pie />
    </>
  );
}
