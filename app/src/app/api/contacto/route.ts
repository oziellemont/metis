/**
 * Recibe el formulario de /contacto y lo manda por correo a CONTACT_EMAIL (Resend), con «Responder a» = quien escribe.
 * No guarda datos. Límite simple por IP en memoria para frenar envíos repetidos.
 */
import { NextResponse } from "next/server";
import { sendMail } from "@/lib/email";
import { CONTACT_EMAIL } from "@/lib/site";
import { validaContacto, correoContacto } from "@/lib/contacto";

export const dynamic = "force-dynamic";

const VENTANA_MS = 10 * 60 * 1000;
const MAX_POR_VENTANA = 5;
const visitas = new Map<string, number[]>();

function excedido(ip: string) {
  const ahora = Date.now();
  const lista = (visitas.get(ip) ?? []).filter((t) => ahora - t < VENTANA_MS);
  lista.push(ahora);
  visitas.set(ip, lista);
  if (visitas.size > 5000) visitas.clear();
  return lista.length > MAX_POR_VENTANA;
}

export async function POST(req: Request) {
  let raw: Record<string, unknown>;
  try { raw = (await req.json()) as Record<string, unknown>; } catch { return NextResponse.json({ ok: false, error: "Solicitud inválida." }, { status: 400 }); }
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (excedido(ip)) return NextResponse.json({ ok: false, error: "Recibimos varios mensajes seguidos. Intenta de nuevo en unos minutos." }, { status: 429 });

  const v = validaContacto(raw);
  if (!v.ok) {
    // A los bots se les responde como si todo hubiera salido bien.
    if (v.bot) return NextResponse.json({ ok: true });
    return NextResponse.json({ ok: false, errores: v.errores }, { status: 422 });
  }
  const c = correoContacto(v.datos);
  const r = await sendMail({ to: CONTACT_EMAIL, replyTo: v.datos.correo, subject: c.subject, html: c.html, text: c.text, tags: [{ name: "tipo", value: "contacto_sitio" }] });
  if (!r.ok) {
    console.error("[contacto] no se pudo enviar", r.error);
    return NextResponse.json({ ok: false, error: `No pudimos enviar tu mensaje. Escríbenos directo a ${CONTACT_EMAIL}.` }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
