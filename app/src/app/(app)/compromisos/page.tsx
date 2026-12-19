import { redirect } from "next/navigation";

/** Compromisos ahora vive dentro de Ejecución, debajo de la agenda de sesiones. */
export default function CompromisosPage() {
  redirect("/sesiones#compromisos");
}
