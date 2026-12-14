import type { Metadata } from "next";
import Image from "next/image";
import { Encabezado } from "../Encabezado";
import { Pie } from "../Pie";
import { Aparece } from "../Aparece";
import { Etiqueta } from "../piezas";
import { FormularioContacto } from "../FormularioContacto";
import { alternos, type Idioma } from "../idioma";
import { interesValido } from "@/lib/contacto";
import { CONTACT_EMAIL } from "@/lib/site";

export const META_CONTACTO: Record<Idioma, Metadata> = {
  es: {
    title: "Contacto · Solicita una propuesta",
    description: "Solicita una propuesta de consultoría en estrategia, alineación y crecimiento, o una demo de la plataforma mêtis.",
    alternates: alternos("contacto", "es"),
  },
  en: {
    title: "Contact · Request a proposal",
    description: "Request a strategy, alignment and growth consulting proposal, or a demo of the mêtis platform.",
    alternates: alternos("contacto", "en"),
    openGraph: { locale: "en_US" },
  },
};

const T = {
  es: {
    titulos: { propuesta: ["Solicita una", "propuesta."], demo: ["Solicita una", "demo."], indice: ["Hablemos de tu", "Índice de Alineación."], otro: ["Hablemos de", "tu empresa."] },
    etiqueta: "Contacto", alt: "Cañón de La Huasteca en Monterrey",
    texto: "Cuéntanos dónde está tu empresa y hacia dónde quieres llevarla. Te respondemos en un plazo de dos días hábiles.",
    correo: "Correo", oficina: "Oficina", ciudad: "Monterrey, N.L., México",
  },
  en: {
    titulos: { propuesta: ["Request a", "proposal."], demo: ["Request a", "demo."], indice: ["Let’s talk about your", "Alignment Index."], otro: ["Let’s talk about", "your company."] },
    etiqueta: "Contact", alt: "La Huasteca canyon in Monterrey",
    texto: "Tell us where your company is today and where you want to take it. We reply within two business days.",
    correo: "Email", oficina: "Office", ciudad: "Monterrey, N.L., Mexico",
  },
} as const;

export async function PaginaContacto({ idioma, searchParams }: { idioma: Idioma; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const interes = interesValido(Array.isArray(sp.interes) ? sp.interes[0] : sp.interes);
  const t = T[idioma];
  const [a, b] = t.titulos[interes];
  return (
    <>
      <Encabezado />
      <main id="contenido" className="bg-white pt-[72px]">
        <div className="grid lg:grid-cols-[0.9fr_1.1fr] min-h-[calc(100vh-72px)]">
          <aside className="relative isolate overflow-hidden bg-[#0E1030] text-white flex items-end">
            <Image src="/sitio/monterrey-huasteca.webp" alt={t.alt} fill priority sizes="(min-width: 1024px) 45vw, 100vw" className="-z-20 object-cover" />
            <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0E1030]/95 via-[#0E1030]/55 to-[#0E1030]/25" />
            <div className="w-full px-6 lg:px-14 pt-24 pb-12 lg:pb-16">
              <Aparece><Etiqueta claro>{t.etiqueta}</Etiqueta></Aparece>
              <Aparece retraso={80}><h1 className="mt-5 text-4xl sm:text-5xl font-light leading-[1.1] tracking-tight">{a} <strong className="font-semibold">{b}</strong></h1></Aparece>
              <Aparece retraso={160}>
                <p className="mt-5 max-w-md text-white/80 text-[17px] leading-relaxed">{t.texto}</p>
                <dl className="mt-10 grid sm:grid-cols-2 gap-6 text-sm border-t border-white/15 pt-6">
                  <div><dt className="text-white/50">{t.correo}</dt><dd className="mt-1"><a href={`mailto:${CONTACT_EMAIL}`} className="hover:underline underline-offset-4">{CONTACT_EMAIL}</a></dd></div>
                  <div><dt className="text-white/50">{t.oficina}</dt><dd className="mt-1">{t.ciudad}</dd></div>
                </dl>
              </Aparece>
            </div>
          </aside>
          <section className="px-6 lg:px-16 py-14 lg:py-20 flex items-center">
            <div className="w-full max-w-2xl">
              <FormularioContacto key={interes} interesInicial={interes} idioma={idioma} />
            </div>
          </section>
        </div>
      </main>
      <Pie idioma={idioma} />
    </>
  );
}
