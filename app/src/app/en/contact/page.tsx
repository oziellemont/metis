import { PaginaContacto, META_CONTACTO } from "@/components/site/sitio/paginas/Contacto";

export const metadata = META_CONTACTO.en;

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <PaginaContacto idioma="en" searchParams={searchParams} />;
}
