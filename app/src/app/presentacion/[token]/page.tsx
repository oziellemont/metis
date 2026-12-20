import type { Metadata } from "next";
import { PublicDeck } from "@/components/deck/PublicDeck";

/** Enlace de una presentación comercial revisada (D4). Sin sesión; no se indexa ni manda la dirección a otros sitios. */
export const metadata: Metadata = {
  title: "Presentación · mêtis",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <PublicDeck token={token} />;
}
