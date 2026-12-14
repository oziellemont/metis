import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { CONTACT_EMAIL } from "@/lib/site";

const COLUMNAS: [string, [string, string][]][] = [
  ["Firma", [["Inicio", "/"], ["Soluciones", "/soluciones"], ["Plataforma", "/plataforma"], ["Contacto", "/contacto"]]],
  ["Empieza", [["Índice de Alineación", "/indice"], ["Solicita una propuesta", "/contacto?interes=propuesta"], ["Solicita una demo", "/contacto?interes=demo"]]],
  ["Clientes", [["Acceso clientes", "/login"], ["Tengo un código", "/unirme"]]],
];

export function Pie() {
  return (
    <footer className="no-print bg-[#0E1030] text-white/70">
      <div className="mx-auto max-w-7xl px-6 lg:px-10 pt-16 pb-10">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_2fr]">
          <div className="max-w-sm">
            <Logo variant="mono" height={28} />
            <p className="mt-5 text-sm leading-relaxed">Consultoría en Strategy, Strategic Alignment &amp; Growth, con una plataforma propia para que la estrategia llegue al trabajo de cada persona.</p>
            <p className="mt-5 text-sm"><a href={`mailto:${CONTACT_EMAIL}`} className="text-white hover:underline underline-offset-4">{CONTACT_EMAIL}</a><br />Monterrey, N.L., México</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-8">
            {COLUMNAS.map(([t, ls]) => (
              <div key={t}>
                <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-white/40">{t}</div>
                <ul className="mt-4 space-y-2.5 text-sm">
                  {ls.map(([l, h]) => <li key={h}><Link href={h} className="hover:text-white transition-colors">{l}</Link></li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-14 pt-6 border-t border-white/10 text-xs text-white/40 flex flex-col sm:flex-row gap-2 sm:justify-between">
          <span>© 2026 mêtis. Todos los derechos reservados.</span>
          <span>Estrategia · Alineación · Crecimiento</span>
        </div>
      </div>
    </footer>
  );
}
