import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_URL, SUPABASE_ANON } from "./env";

export { SUPABASE_URL, SUPABASE_ANON };
export const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_ANON);

export function supabaseBrowser() {
  if (!hasSupabase) return null;
  return createBrowserClient(SUPABASE_URL, SUPABASE_ANON);
}

/** Guarda un lead del Índice de Alineación. En modo demo (sin credenciales) lo deja en localStorage. */
export async function saveLead(lead: Record<string, unknown>): Promise<{ ok: boolean; mode: "supabase" | "local" }> {
  const sb = supabaseBrowser();
  if (sb) {
    let { error } = await sb.from("leads").insert(lead);
    // Antes de la migración 0031 no existe la columna de versión: se guarda sin ella para no perder el lead.
    if (error && "indice_version" in lead && /indice_version/.test(`${error.message} ${error.details ?? ""} ${error.hint ?? ""}`)) {
      const rest = { ...lead };
      delete rest.indice_version;
      ({ error } = await sb.from("leads").insert(rest));
    }
    if (!error) return { ok: true, mode: "supabase" };
    console.error(error);
  }
  try {
    const prev = JSON.parse(localStorage.getItem("metis-leads") ?? "[]");
    localStorage.setItem("metis-leads", JSON.stringify([...prev, { ...lead, at: new Date().toISOString() }]));
  } catch { /* ignore */ }
  return { ok: true, mode: "local" };
}
