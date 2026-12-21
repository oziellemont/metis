import { redirect } from "next/navigation";

/** «Carga mensual» ya vive dentro de Mi Scorecard (botón «Actualizar»). Los enlaces viejos llegan ahí. */
export default function Carga() {
  redirect("/scorecard");
}
