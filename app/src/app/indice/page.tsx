import { Encabezado } from "@/components/site/sitio/Encabezado";
import { Pie } from "@/components/site/sitio/Pie";
import { IndiceWizard } from "@/components/indice/IndiceWizard";

export const metadata = { title: "Índice de Alineación mêtis · gratis en 6 minutos" };

export default function Page() {
  return (
    <>
      <Encabezado />
      <main id="contenido" className="mx-auto max-w-4xl px-6 pt-[104px] pb-24">
        <IndiceWizard />
      </main>
      <Pie />
    </>
  );
}
