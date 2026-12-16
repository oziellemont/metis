import { redirect } from "next/navigation";

/** La bitácora de decisiones se retiró del menú; quien tenga el enlace llega a Sesiones. */
export default function DecisionesPage() {
  redirect("/sesiones");
}
