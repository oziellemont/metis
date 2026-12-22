/**
 * Páginas legales de mêtis Align: www.metisalign.mx/privacidad y /terminos.
 * Texto en ../legal-align.ts. (Las de MÊTIS CEO siguen en /legal/* y no se tocan.)
 */
import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado } from "../Encabezado";
import { Pie } from "../Pie";
import { Etiqueta } from "../piezas";
import { CONTACT_EMAIL } from "@/lib/site";
import { GOOGLE_POLICY_URL, LEGAL_ALIGN_UPDATED, PRIVACIDAD_ALIGN, TERMINOS_ALIGN, type DocLegal } from "../legal-align";

export const META_PRIVACIDAD: Metadata = {
  title: PRIVACIDAD_ALIGN.title,
  description: PRIVACIDAD_ALIGN.description,
  alternates: { canonical: "/privacidad" },
};

export const META_TERMINOS: Metadata = {
  title: TERMINOS_ALIGN.title,
  description: TERMINOS_ALIGN.description,
  alternates: { canonical: "/terminos" },
};

function conEnlace(texto: string) {
  const marca = "Política de Datos de Usuario de los Servicios de API de Google";
  const marcaEn = "Google API Services User Data Policy";
  const m = texto.includes(marca) ? marca : texto.includes(marcaEn) ? marcaEn : null;
  if (!m) return texto;
  const [a, b] = texto.split(m);
  return <>{a}<a href={GOOGLE_POLICY_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-indigo underline underline-offset-2">{m}</a>{b}</>;
}

function Documento({ doc, actual }: { doc: DocLegal; actual: "privacidad" | "terminos" }) {
  return (
    <>
      <Encabezado />
      <main id="contenido" className="bg-white pt-[72px]">
        <div className="mx-auto max-w-3xl px-6 py-14 sm:py-20">
          <Etiqueta>mêtis Align</Etiqueta>
          <h1 className="mt-4 text-4xl sm:text-5xl font-light tracking-tight text-ink">{doc.title}</h1>
          <p className="mt-3 text-sm text-slate-500">Última actualización: {LEGAL_ALIGN_UPDATED}</p>
          <nav aria-label="Documentos legales" className="mt-6 flex gap-5 text-sm">
            <Link href="/privacidad" aria-current={actual === "privacidad" ? "page" : undefined} className={actual === "privacidad" ? "font-semibold text-ink" : "text-indigo hover:underline"}>Aviso de privacidad</Link>
            <Link href="/terminos" aria-current={actual === "terminos" ? "page" : undefined} className={actual === "terminos" ? "font-semibold text-ink" : "text-indigo hover:underline"}>Términos de uso</Link>
          </nav>
          <p className="mt-8 text-[17px] leading-relaxed text-slate-700">{doc.intro}</p>
          <div className="mt-12 space-y-10">
            {doc.sections.map((s, i) => (
              <section key={s.id} id={s.id} aria-labelledby={`t-${s.id}`} className="scroll-mt-24">
                <h2 id={`t-${s.id}`} className="text-xl font-semibold text-ink">{i + 1}. {s.title}</h2>
                {s.body.map((p) => (
                  <p key={p} lang={p.startsWith("mêtis’s use") ? "en" : undefined} className="mt-3 text-[15px] leading-relaxed text-slate-700">{conEnlace(p)}</p>
                ))}
                {s.items && (
                  <ul className="mt-3 space-y-2 text-[15px] leading-relaxed text-slate-700 list-disc pl-5">
                    {s.items.map((it) => <li key={it}>{it}</li>)}
                  </ul>
                )}
              </section>
            ))}
          </div>
          <p className="mt-14 rounded-2xl bg-canvas p-5 text-[15px] text-slate-700">
            Dudas o solicitudes: <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-indigo hover:underline">{CONTACT_EMAIL}</a>
          </p>
        </div>
      </main>
      <Pie />
    </>
  );
}

export const PaginaPrivacidad = () => <Documento doc={PRIVACIDAD_ALIGN} actual="privacidad" />;
export const PaginaTerminos = () => <Documento doc={TERMINOS_ALIGN} actual="terminos" />;
