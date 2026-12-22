import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { CONTACT_EMAIL } from "@/lib/site";
import { RUTAS, propuestaHref, demoHref, type Idioma } from "./idioma";

const T: Record<Idioma, { columnas: [string, [string, string][]][]; ciudad: string; derechos: string; firma: string; privacidad: string; terminos: string }> = {
  es: {
    columnas: [
      ["Firma", [["Inicio", RUTAS.inicio.es], ["Soluciones", RUTAS.soluciones.es], ["Plataforma", RUTAS.plataforma.es], ["Contacto", RUTAS.contacto.es]]],
      ["Empieza", [["Índice de Alineación", RUTAS.indice.es], ["Solicita una propuesta", propuestaHref("es")], ["Solicita una demo", demoHref("es")]]],
      ["Clientes", [["Acceso clientes", "/login"], ["Tengo un código", "/unirme"]]],
    ],
    ciudad: "Monterrey, N.L., México",
    derechos: "© 2026 mêtis. Todos los derechos reservados.",
    privacidad: "Aviso de privacidad",
    terminos: "Términos de uso",
    firma: "Strategy by design. Alignment by people. Growth by execution.",
  },
  en: {
    columnas: [
      ["Firm", [["Home", RUTAS.inicio.en], ["Solutions", RUTAS.soluciones.en], ["Platform", RUTAS.plataforma.en], ["Contact", RUTAS.contacto.en]]],
      ["Get started", [["Alignment Index", RUTAS.indice.en], ["Request a proposal", propuestaHref("en")], ["Request a demo", demoHref("en")]]],
      ["Clients", [["Client login", "/login"], ["I have an invite code", "/unirme"]]],
    ],
    ciudad: "Monterrey, N.L., Mexico",
    derechos: "© 2026 mêtis. All rights reserved.",
    privacidad: "Privacy notice (Spanish)",
    terminos: "Terms of use (Spanish)",
    firma: "Strategy by design. Alignment by people. Growth by execution.",
  },
};

export function Pie({ idioma = "es" }: { idioma?: Idioma }) {
  const t = T[idioma];
  return (
    <footer className="no-print bg-[#0E1030] text-white/70">
      <div className="mx-auto max-w-7xl px-6 lg:px-10 pt-16 pb-10">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_2fr]">
          <div className="max-w-sm">
            <Logo variant="mono" height={28} />
            <p className="mt-6 text-[15px] font-medium leading-relaxed text-white">{t.firma.split(". ").map((f, i, a) => <span key={f} className="block">{i < a.length - 1 ? `${f}.` : f}</span>)}</p>
            <p className="mt-6 text-sm"><a href={`mailto:${CONTACT_EMAIL}`} className="text-white hover:underline underline-offset-4">{CONTACT_EMAIL}</a><br />{t.ciudad}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-8">
            {t.columnas.map(([c, ls]) => (
              <div key={c}>
                <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-white/40">{c}</div>
                <ul className="mt-4 space-y-2.5 text-sm">
                  {ls.map(([l, h]) => <li key={h}><Link href={h} className="hover:text-white transition-colors">{l}</Link></li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-14 pt-6 border-t border-white/10 text-xs text-white/40 flex flex-wrap items-center justify-between gap-3">
          <span>{t.derechos}</span>
          <nav aria-label="Legal" className="flex gap-5">
            <Link href="/privacidad" className="hover:text-white transition-colors">{t.privacidad}</Link>
            <Link href="/terminos" className="hover:text-white transition-colors">{t.terminos}</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
