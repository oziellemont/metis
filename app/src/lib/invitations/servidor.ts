/** Lectura de invitaciones y cuentas con permisos de servidor. Nunca se importa desde el navegador. */
import type { supabaseAdmin } from "@/lib/supabase/server";
import { SITE_URL } from "@/lib/site";
import { invitationEmail } from "./email";
import { llaveDe } from "./llave";

export type Admin = NonNullable<ReturnType<typeof supabaseAdmin>>;
export interface Invitacion { id: string; tenant_id: string; email: string; role: string; title: string | null; full_name: string | null; token: string; status: string; invited_by: string | null; expires_at: string }
export const CAMPOS_INVITACION = "id, tenant_id, email, role, title, full_name, token, status, invited_by, expires_at";
export const ROLE: Record<string, string> = { owner: "Dueño del portal", admin: "Administrador", manager: "Jefe", member: "Colaborador" };

export interface Cuenta { id: string; confirmada: boolean }

/**
 * Cuenta que ya existe con ese correo. El perfil sólo sirve para encontrarla: el correo que manda es
 * el de la autenticación, porque el del perfil lo puede editar su dueño.
 */
export async function cuentaDe(admin: Admin, email: string): Promise<Cuenta | null> {
  const correo = email.trim().toLowerCase();
  const { data, error } = await admin.from("profiles").select("id").eq("email", correo).limit(10);
  if (error) throw new Error(error.message);
  for (const p of (data ?? []) as { id: string }[]) {
    const { data: u } = await admin.auth.admin.getUserById(p.id);
    if (u?.user?.email?.toLowerCase() === correo) return { id: p.id, confirmada: Boolean(u.user.email_confirmed_at) };
  }
  return null;
}

export const vencida = (inv: Pick<Invitacion, "expires_at">) => new Date(inv.expires_at).getTime() <= Date.now();

/** Arma el correo. El enlace de activación sólo sale de aquí hacia el buzón invitado. */
export async function correoDeInvitacion(admin: Admin, inv: Invitacion, invitadoPor?: string) {
  const autor = inv.invited_by ?? invitadoPor;
  const [tenant, inviter, cuenta] = await Promise.all([
    admin.from("tenants").select("name").eq("id", inv.tenant_id).maybeSingle(),
    autor ? admin.from("profiles").select("full_name").eq("id", autor).maybeSingle() : Promise.resolve({ data: null }),
    cuentaDe(admin, inv.email),
  ]);
  return invitationEmail({
    tenantName: (tenant.data as { name?: string } | null)?.name ?? "tu empresa",
    inviterName: (inviter.data as { full_name?: string } | null)?.full_name ?? null,
    role: inv.title || ROLE[inv.role] || null,
    appUrl: SITE_URL, token: inv.token, key: llaveDe(inv), email: inv.email,
    // Aceptada pero sin confirmar el correo: todavía le falta crear su contraseña.
    alreadyMember: inv.status === "accepted" && Boolean(cuenta?.confirmada),
    hasAccount: Boolean(cuenta?.confirmada),
  });
}
