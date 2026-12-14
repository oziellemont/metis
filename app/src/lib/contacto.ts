/**
 * Formulario de contacto del sitio público mêtis align.
 * Valida y arma el correo que llega a CONTACT_EMAIL. No guarda nada en la base de datos.
 */
import { INTERESES, type InteresId } from "@/components/site/sitio/contenido";

export interface Contacto { nombre: string; correo: string; empresa: string; puesto: string; tamano: string; interes: InteresId; mensaje: string; idioma: "es" | "en" }

export const TAMANOS = ["Menos de 50", "50 a 200", "201 a 500", "501 a 1,500", "Más de 1,500"] as const;

const limpia = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max) : "");
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function interesValido(v: unknown): InteresId {
  return INTERESES.some((i) => i.id === v) ? (v as InteresId) : "propuesta";
}

/** Devuelve los datos limpios o la lista de errores por campo. `sitio` es la trampa para bots: debe venir vacía. */
export function validaContacto(raw: Record<string, unknown>): { ok: true; datos: Contacto } | { ok: false; errores: Record<string, string>; bot?: boolean } {
  if (limpia(raw.sitio, 200)) return { ok: false, errores: {}, bot: true };
  const datos: Contacto = {
    nombre: limpia(raw.nombre, 120),
    correo: limpia(raw.correo, 160).toLowerCase(),
    empresa: limpia(raw.empresa, 160),
    puesto: limpia(raw.puesto, 120),
    tamano: TAMANOS.includes(raw.tamano as (typeof TAMANOS)[number]) ? (raw.tamano as string) : "",
    interes: interesValido(raw.interes),
    mensaje: limpia(raw.mensaje, 4000),
    idioma: raw.idioma === "en" ? "en" : "es",
  };
  const errores: Record<string, string> = {};
  if (datos.nombre.length < 2) errores.nombre = "Escribe tu nombre.";
  if (!CORREO.test(datos.correo)) errores.correo = "Escribe un correo válido.";
  if (datos.empresa.length < 2) errores.empresa = "Escribe el nombre de tu empresa.";
  if (datos.mensaje.length < 10) errores.mensaje = "Cuéntanos un poco más (al menos 10 caracteres).";
  return Object.keys(errores).length ? { ok: false, errores } : { ok: true, datos };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export function correoContacto(d: Contacto): { subject: string; html: string; text: string } {
  const interes = INTERESES.find((i) => i.id === d.interes)?.label ?? "Contacto";
  const filas: [string, string][] = [["Nombre", d.nombre], ["Correo", d.correo], ["Empresa", d.empresa], ["Puesto", d.puesto || "Sin indicar"], ["Tamaño", d.tamano || "Sin indicar"], ["Interés", interes]];
  if (d.idioma === "en") filas.push(["Idioma", "Inglés (escribió desde la versión en inglés del sitio)"]);
  const subject = `${interes} · ${d.empresa}`.slice(0, 180);
  const html = `<div style="font-family:Poppins,Arial,sans-serif;max-width:600px;color:#171A3A">
<p style="font-size:18px;font-weight:600;margin:0 0 16px">Nuevo mensaje desde metisalign.mx</p>
<table style="border-collapse:collapse;font-size:14px">${filas.map(([k, v]) => `<tr><td style="padding:4px 16px 4px 0;color:#64748B">${k}</td><td style="padding:4px 0">${esc(v)}</td></tr>`).join("")}</table>
<p style="margin:20px 0 6px;color:#64748B;font-size:14px">Mensaje</p>
<p style="white-space:pre-wrap;font-size:14px;margin:0">${esc(d.mensaje)}</p></div>`;
  const text = `${filas.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nMensaje:\n${d.mensaje}`;
  return { subject, html, text };
}
