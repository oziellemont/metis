import type { Metadata } from "next";
/** El enlace de invitación lleva una llave personal: no se comparte con otros sitios ni se indexa. */
export const metadata: Metadata = { title: "Acceso clientes", referrer: "no-referrer", robots: { index: false } };
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
