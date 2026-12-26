/**
 * Activar una invitación: ver a quién corresponde y crear la contraseña.
 * Body: { token, llave } para verla · { token, llave, nombre, password } para activarla.
 *
 * Exige la llave que sólo viaja en el correo. Si el correo ya tiene una cuenta confirmada, aquí
 * NO se cambia su contraseña: la persona inicia sesión o la restablece por correo.
 */
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { passwordProblem } from "@/lib/ceo/auth-routes";
import { llaveValida } from "@/lib/invitations/llave";
import { CAMPOS_INVITACION, cuentaDe, vencida, type Invitacion } from "@/lib/invitations/servidor";

export const dynamic = "force-dynamic";

const no = (error: string, status: number, motivo?: string) => NextResponse.json({ ok: false, error, motivo }, { status, headers: { "Cache-Control": "no-store" } });
const NO_SIRVE = "Este enlace no es válido o ya venció. Pide uno nuevo.";

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { token?: unknown; llave?: unknown; nombre?: unknown; password?: unknown } | null;
  if (typeof b?.token !== "string" || typeof b.llave !== "string" || b.token.length > 200) return no(NO_SIRVE, 400, "enlace");
  const admin = supabaseAdmin();
  if (!admin) return no("La activación no está disponible en este momento. Intenta más tarde.", 503);

  try {
    const r = await admin.from("invitations").select(CAMPOS_INVITACION).eq("token", b.token).maybeSingle();
    if (r.error) throw new Error(r.error.message);
    const inv = r.data as Invitacion | null;
    // Misma respuesta si no existe, si la llave no coincide o si venció.
    if (!inv || !llaveValida(inv, b.llave) || vencida(inv) || !["pending", "accepted"].includes(inv.status)) return no(NO_SIRVE, 404, "enlace");

    const email = inv.email.trim().toLowerCase();
    const cuenta = await cuentaDe(admin, email);

    if (b.password === undefined) {
      const t = await admin.from("tenants").select("name").eq("id", inv.tenant_id).maybeSingle();
      return NextResponse.json({
        ok: true, email, nombre: inv.full_name ?? "", empresa: (t.data as { name?: string } | null)?.name ?? "tu empresa",
        estado: cuenta?.confirmada ? "con_cuenta" : "por_activar",
      }, { headers: { "Cache-Control": "no-store" } });
    }

    if (cuenta?.confirmada) return no("Este correo ya tiene una cuenta. Inicia sesión con tu contraseña.", 409, "con_cuenta");
    const password = typeof b.password === "string" ? b.password : "";
    const problema = password.length > 72 ? "Usa 72 caracteres o menos." : passwordProblem(password);
    if (problema) return no(problema, 422);
    const nombre = (typeof b.nombre === "string" ? b.nombre : "").replace(/\s+/g, " ").trim().slice(0, 120);
    if (!nombre) return no("Escribe tu nombre.", 422);

    // Alguien pudo empezar un registro con este correo sin confirmarlo: se reemplaza su contraseña.
    const res = cuenta
      ? await admin.auth.admin.updateUserById(cuenta.id, { password, email_confirm: true, user_metadata: { full_name: nombre } })
      : await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: nombre } });
    if (res.error || !res.data.user) {
      const m = res.error?.message ?? "";
      if (/already|exists/i.test(m)) return no("Este correo ya tiene una cuenta. Inicia sesión con tu contraseña.", 409, "con_cuenta");
      if (/password/i.test(m)) return no("Esa contraseña es muy débil o conocida. Elige otra.", 422);
      throw new Error(m || "sin usuario");
    }
    // La base aplica la invitación al confirmarse la cuenta; aquí sólo queda el nombre que escribió.
    await admin.from("profiles").update({ full_name: nombre }).eq("id", res.data.user.id);
    return NextResponse.json({ ok: true, email, tenantId: inv.tenant_id }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[invitaciones/activar]", e instanceof Error ? e.message : e);
    return no("No pudimos activar tu cuenta. Intenta de nuevo en un momento.", 500);
  }
}
