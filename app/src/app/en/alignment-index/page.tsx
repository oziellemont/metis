import type { Metadata } from "next";
import { IndiceWizard } from "@/components/indice/IndiceWizard";
import { alternos } from "@/components/site/sitio/idioma";

export const metadata: Metadata = {
  title: "mêtis Alignment Index · free in 6 minutes",
  description: "Measure how aligned your company is with its strategy: 20 questions, five dimensions and the first gap worth closing.",
  alternates: alternos("indice", "en"),
  openGraph: { locale: "en_US" },
};

export default function Page() {
  return <IndiceWizard idioma="en" />;
}
