import { PaginaContacto, META_CONTACTO } from "@/components/site/sitio/paginas/Contacto";

export const metadata = META_CONTACTO.es;

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <PaginaContacto idioma="es" searchParams={searchParams} />;
}
