import type { Metadata } from "next";
import { IndiceWizard } from "@/components/indice/IndiceWizard";
import { metaEn } from "@/components/site/sitio/idioma";

export const metadata: Metadata = metaEn(
  "indice",
  "mêtis Alignment Index · Free 6-minute assessment",
  "How aligned is your organization with its strategy? Twenty-one questions across five dimensions reveal your alignment score and the first gap to close.",
);

export default function Page() {
  return <IndiceWizard idioma="en" />;
}
