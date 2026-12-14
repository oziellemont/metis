import type { Metadata } from "next";
import { IndiceWizard } from "@/components/indice/IndiceWizard";
import { alternos } from "@/components/site/sitio/idioma";

export const metadata: Metadata = {
  title: "Índice de Alineación mêtis · gratis en 6 minutos",
  description: "Mide qué tan alineada está tu empresa con su estrategia: 20 preguntas, cinco dimensiones y la primera brecha que conviene cerrar.",
  alternates: alternos("indice", "es"),
};

export default function Page() {
  return <IndiceWizard idioma="es" />;
}
