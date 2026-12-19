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
    let row: Record<string, unknown> = { ...lead };
    let { error } = await sb.from("leads").insert(row);
    // Si la tabla aún no tiene alguna columna (p. ej. la versión, migración 0031), se guarda sin ella
    // para no perder el lead. Máximo 3 reintentos.
    for (let i = 0; i < 3 && error; i++) {
      const msg = `${error.message} ${error.details ?? ""} ${error.hint ?? ""}`;
      const col = Object.keys(row).find((k) => k !== "score" && k !== "email" && k !== "company" && new RegExp(`['"\\s.]${k}['"\\s]`).test(` ${msg} `));
      if (!col || !/column|schema cache/i.test(msg)) break;
      const rest = { ...row };
      delete rest[col];
      row = rest;
      ({ error } = await sb.from("leads").insert(row));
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
