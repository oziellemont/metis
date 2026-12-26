/**
 * Llave de activación de una invitación (sólo servidor).
 *
 * El token de la invitación lo pueden leer los miembros de la empresa, así que no alcanza para crear
 * una contraseña. El enlace del correo lleva además esta llave, que sólo el servidor sabe calcular y
 * que nunca se muestra en la plataforma: tenerla demuestra que la persona abrió ese buzón.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { SUPABASE_SERVICE } from "@/lib/supabase/env";

export interface DatosLlave { id: string; email: string; token: string }

export function llaveDe(inv: DatosLlave, secreto = SUPABASE_SERVICE): string {
  if (!secreto) return "";
  return createHmac("sha256", secreto).update(`metis:activar-invitacion:v1|${inv.id}|${inv.email.trim().toLowerCase()}|${inv.token}`).digest("base64url");
}

export function llaveValida(inv: DatosLlave, llave: string | null | undefined, secreto = SUPABASE_SERVICE): boolean {
  const esperada = llaveDe(inv, secreto);
  if (!esperada || !llave) return false;
  const a = Buffer.from(esperada), b = Buffer.from(llave);
  return a.length === b.length && timingSafeEqual(a, b);
}
