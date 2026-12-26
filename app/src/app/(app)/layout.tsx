import { MetisProvider } from "@/lib/store";
import { Shell } from "@/components/app/Shell";
import { CierrePorInactividad } from "@/components/acceso/CierrePorInactividad";
import { GUION_TEMA } from "@/components/app/guionTema";
import { AcademyProvider } from "@/components/academy/AcademyProvider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: GUION_TEMA }} />
      <MetisProvider>
        <AcademyProvider>
          <Shell>{children}</Shell>
        </AcademyProvider>
      </MetisProvider>
      <CierrePorInactividad />
    </>
  );
}
