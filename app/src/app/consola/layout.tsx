import { CierrePorInactividad } from "@/components/acceso/CierrePorInactividad";

export default function ConsolaLayout({ children }: { children: React.ReactNode }) {
  return <>{children}<CierrePorInactividad /></>;
}
