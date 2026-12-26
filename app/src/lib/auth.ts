"use client";
/**
 * Acceso al espacio de la empresa. Sólo por invitación, siempre con correo y contraseña.
 *
 *   1. Un administrador invita a la persona por correo.
 *   2. El enlace del correo (/login?inv=…&k=…) abre «Crea tu contraseña» con su correo ya puesto.
 *   3. Desde entonces entra en /login con ese correo y esa contraseña (o con Google si es el mismo correo).
 *   4. RLS le muestra sólo los datos de SU empresa. Una cuenta sin invitación no ve ninguna.
 *
 * Flujo demo (sin credenciales): simula los mismos pasos con localStorage.
 */
import { supabaseBrowser, hasSupabase } from "./supabase/client";
import { demoData } from "./demo/seed";
import { ceoAuthMessage, ceoSafeNext } from "./ceo/auth-routes";
import { marcarActividad } from "./inactividad";

export const SESSION_KEY = "metis-session-v1";
/** Empresa (portal) que se abre al entrar. La comparte el store real. */
export const ACTIVE_TENANT_KEY = "metis-active-tenant";
export const RUTA_NUEVA_CONTRASENA = "/login/nueva-contrasena";
export function rememberActiveTenant(id?: string | null) {
  try { if (id) localStorage.setItem(ACTIVE_TENANT_KEY, id); } catch { /* ignore */ }
}

export interface DemoSession { email: string; tenantId?: string; tenantName?: string; joinedVia?: "invitation"; }
export type Resultado = { ok: true } | { ok: false; error: string };

export function getDemoSession(): DemoSession | null {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null"); } catch { return null; }
}
export function setDemoSession(s: DemoSession | null) {
  if (!s) localStorage.removeItem(SESSION_KEY); else localStorage.setItem(SESSION_KEY, JSON.stringify(s));
}
const sesionDemo = (email: string) => setDemoSession({ email, tenantId: demoData.tenant.id, tenantName: demoData.tenant.name, joinedVia: "invitation" });

const callback = (next: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
const falla = (msg: string): Resultado => ({ ok: false, error: ceoAuthMessage(msg) });

/** A dónde ir después de entrar: sólo rutas de este sitio y nunca de regreso al login. */
export function destinoSeguro(next: string | null | undefined): string {
  const n = ceoSafeNext(next, "/unirme");
  return n.split(/[?#]/)[0] === "/login" ? "/unirme" : n;
}

export async function signInWithPassword(email: string, password: string): Promise<Resultado> {
  const sb = supabaseBrowser();
  if (!sb) { sesionDemo(email); marcarActividad(); return { ok: true }; }
  try {
    const { error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) return falla(error.message);
    marcarActividad(); // sesión nueva: el reloj de inactividad empieza de cero
    return { ok: true };
  } catch { return falla("network"); }
}

export async function signInWithGoogle(next = "/unirme"): Promise<Resultado & { demo?: boolean }> {
  const sb = supabaseBrowser();
  marcarActividad(); // al volver de Google la sesión es nueva
  if (!sb) { sesionDemo("tu.correo@empresa.com"); return { ok: true, demo: true }; }
  const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: callback(next), queryParams: { prompt: "select_account" } } });
  return error ? falla(error.message) : { ok: true };
}

/** «Olvidé mi contraseña». Mismo mensaje exista o no la cuenta; sólo se avisan límites o fallas de red. */
export async function sendPasswordReset(email: string): Promise<Resultado> {
  const sb = supabaseBrowser();
  if (!sb) return { ok: true };
  try {
    const { error } = await sb.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: callback(RUTA_NUEVA_CONTRASENA) });
    if (error && /rate|security|too many|network|fetch|sending/i.test(error.message)) return falla(error.message);
    return { ok: true };
  } catch { return falla("network"); }
}

export async function updatePassword(password: string): Promise<Resultado> {
  const sb = supabaseBrowser();
  if (!sb) return { ok: true };
  try {
    const { error } = await sb.auth.updateUser({ password });
    if (error) return falla(error.message);
    marcarActividad();
    return { ok: true };
  } catch { return falla("network"); }
}

// ------------------------------------------------------------- invitaciones ---
export interface VistaInvitacion { email: string; nombre: string; empresa: string; estado: "por_activar" | "con_cuenta" }

async function api<T>(ruta: string, body: unknown): Promise<({ ok: true } & T) | { ok: false; error: string; motivo?: string }> {
  try {
    const r = await fetch(ruta, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json();
    return j.ok ? j : { ok: false, error: j.error ?? "Algo salió mal. Intenta de nuevo.", motivo: j.motivo };
  } catch { return { ok: false, error: "No hay conexión. Revisa tu internet e intenta de nuevo." }; }
}

export async function verInvitacion(token: string, llave: string) {
  if (!hasSupabase) {
    const i = demoData.invitations.find((x) => x.id === token);
    return i ? { ok: true as const, email: i.email, nombre: i.name ?? "", empresa: demoData.tenant.name, estado: "por_activar" as const } : { ok: false as const, error: "Este enlace no es válido o ya venció. Pide uno nuevo.", motivo: "enlace" };
  }
  return api<VistaInvitacion>("/api/invitaciones/activar", { token, llave });
}

/** Crea la contraseña del correo invitado e inicia sesión con ella. */
export async function activarInvitacion(d: { token: string; llave: string; email: string; nombre: string; password: string }): Promise<Resultado & { motivo?: string }> {
  if (!hasSupabase) { sesionDemo(d.email); marcarActividad(); return { ok: true }; }
  const r = await api<{ tenantId: string }>("/api/invitaciones/activar", { token: d.token, llave: d.llave, nombre: d.nombre, password: d.password });
  if (!r.ok) return r;
  const s = await signInWithPassword(d.email, d.password);
  if (!s.ok) return { ok: false, error: "Tu contraseña quedó lista, pero no pudimos entrar. Inicia sesión con ella.", motivo: "con_cuenta" };
  // Normalmente la base ya la aplicó al activarse la cuenta; esto cubre las cuentas que ya existían sin confirmar.
  await acceptInvitation(d.token);
  rememberActiveTenant(r.tenantId);
  return { ok: true };
}

/** La persona pide que le llegue otra vez su invitación. */
export async function reenviarInvitacion(email: string): Promise<Resultado> {
  if (!hasSupabase) return { ok: true };
  return api("/api/invitaciones/reenviar", { email: email.trim().toLowerCase() });
}

/** Aceptar una invitación con la sesión abierta (el correo de la cuenta debe ser el invitado). */
export async function acceptInvitation(token: string): Promise<{ ok: boolean; tenantName?: string; error?: string }> {
  const sb = supabaseBrowser();
  if (sb) {
    const { data, error } = await sb.schema("metis").rpc("accept_invitation", { p_token: token });
    if (error) return { ok: false, error: friendly(error.message) };
    const row = (Array.isArray(data) ? data[0] : data) as { tenant_id?: string; tenant_name?: string } | null;
    rememberActiveTenant(row?.tenant_id);
    return { ok: true, tenantName: row?.tenant_name };
  }
  const inv = demoData.invitations.find((i) => i.id === token && i.status === "pending");
  if (!inv) return { ok: false, error: "La invitación no existe o ya fue usada." };
  sesionDemo(getDemoSession()?.email || inv.email);
  return { ok: true, tenantName: demoData.tenant.name };
}

/** Aplica las invitaciones pendientes del correo con sesión. Si la base aún no tiene la función (0043), no hace nada. */
export async function acceptMyInvitations(): Promise<void> {
  const sb = supabaseBrowser();
  if (sb) await sb.schema("metis").rpc("accept_my_invitations");
}

/** Correo de la sesión activa (Supabase o demo). null si no hay sesión. */
export async function currentEmail(): Promise<string | null> {
  const sb = supabaseBrowser();
  if (sb) {
    const { data } = await sb.auth.getUser();
    return data.user?.email ?? null;
  }
  return getDemoSession()?.email ?? null;
}

/** ¿El usuario ya pertenece a alguna empresa? Devuelve el tenant o null. */
export async function myTenant(): Promise<{ id: string; name: string } | null> {
  const sb = supabaseBrowser();
  if (sb) {
    const { data: u } = await sb.auth.getUser();
    if (!u.user) return null;
    const { data } = await sb.schema("metis").from("memberships").select("tenant_id, tenants:tenants(name)").eq("user_id", u.user.id).eq("active", true).limit(1).maybeSingle();
    if (!data) return null;
    const t = Array.isArray(data.tenants) ? data.tenants[0] : data.tenants;
    return { id: data.tenant_id, name: (t as { name?: string } | null)?.name ?? "" };
  }
  const s = getDemoSession();
  return s?.tenantId ? { id: s.tenantId, name: s.tenantName ?? "" } : null;
}

export async function esAdminPlataforma(): Promise<boolean> {
  const sb = supabaseBrowser();
  if (!sb) return false;
  const { data } = await sb.schema("metis").rpc("is_platform_admin");
  return data === true;
}

export async function signOut() {
  const sb = supabaseBrowser();
  if (sb) await sb.auth.signOut();
  setDemoSession(null);
}

/**
 * Cierra sólo la sesión de este navegador (no la del celular u otros equipos). Si no hay red, borra
 * las cookies de sesión para que la persona quede fuera de todos modos.
 */
export async function cerrarPorInactividad() {
  setDemoSession(null);
  const sb = supabaseBrowser();
  if (!sb) return;
  const cierre = sb.auth.signOut({ scope: "local" }).then((r) => !r.error, () => false);
  const ok = await Promise.race([cierre, new Promise<boolean>((r) => setTimeout(() => r(false), 4000))]);
  if (ok) return;
  document.cookie.split(";").map((c) => c.split("=")[0].trim()).filter((n) => /^sb-.+-auth-token(\.\d+)?$/.test(n))
    .forEach((n) => { document.cookie = `${n}=; path=/; max-age=0`; });
}

export { hasSupabase };

function friendly(msg: string) {
  if (/invalid_invitation/i.test(msg)) return "La invitación no existe, venció o ya fue usada.";
  if (/email_mismatch/i.test(msg)) return "La invitación fue enviada a otro correo. Inicia sesión con el correo invitado.";
  if (/not_authenticated/i.test(msg)) return "Inicia sesión primero.";
  return "No se pudo aceptar la invitación. Intenta de nuevo.";
}
