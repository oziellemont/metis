/**
 * La persona invitada pide que le reenvíen su invitación. Body: { email }.
 * Siempre responde lo mismo, exista o no la invitación, y el correo sólo sale al buzón invitado.
 */
import { NextResponse, after, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { hasEmail, sendMail } from "@/lib/email";
import { isValidEmail } from "@/lib/ceo/auth-routes";
import { CAMPOS_INVITACION, correoDeInvitacion, cuentaDe, type Invitacion } from "@/lib/invitations/servidor";

export const dynamic = "force-dynamic";

const VENTANA = 5 * 60_000;

async function reenviar(email: string): Promise<boolean> {
  const admin = supabaseAdmin();
  if (!admin) return false;
  const { data } = await admin.from("invitations").select(CAMPOS_INVITACION).eq("email", email)
    .in("status", ["pending", "accepted"]).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(5);
  const lista = (data ?? []) as Invitacion[];
  let inv = lista.find((i) => i.status === "pending");
  // Aceptada sin que la cuenta quedara confirmada: aún puede activarse.
  if (!inv && lista.length && !(await cuentaDe(admin, email))?.confirmada) inv = lista[0];
  if (!inv) return false;
  const mail = await correoDeInvitacion(admin, inv);
  // Como máximo un correo por invitación cada 5 minutos, aunque se pida muchas veces.
  const r = await sendMail({ to: inv.email, subject: mail.subject, html: mail.html, text: mail.text, idempotencyKey: `invitacion-${inv.id}-${Math.floor(Date.now() / VENTANA)}` });
  if (!r.ok) console.error("[invitaciones/reenviar]", r.error);
  return r.ok;
}

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof b?.email === "string" ? b.email.trim().toLowerCase() : "";
  if (!isValidEmail(email) || email.length > 254) return NextResponse.json({ ok: false, error: "Escribe un correo válido." }, { status: 422 });
  if (!supabaseAdmin() || !hasEmail) return NextResponse.json({ ok: false, error: "El envío no está disponible en este momento. Intenta más tarde." }, { status: 503 });
  after(() => reenviar(email).catch((e) => console.error("[invitaciones/reenviar]", e instanceof Error ? e.message : e)));
  return NextResponse.json({ ok: true });
}
