/**
 * API de resultados (Biblioteca de métricas, etapa 5).
 *
 *   GET  /api/v1/resultados  → indicadores y alcances que la llave puede enviar (con su id).
 *   POST /api/v1/resultados  → { "resultados": [ { "id" | "indicador"+"alcance", "anio", "mes", "valor", "nota"? } ] }
 *
 * Autenticación: «Authorization: Bearer mts_…» (o «X-Api-Key»). La llave la crea un administrador en
 * Configuración → Integraciones. Todo lo valida la base (metis.api_ingest): mes cerrado, indicador
 * calculado, otra empresa, valor faltante. La respuesta trae el resultado de cada renglón.
 * Requiere la migración 0030.
 */
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import { cleanError, errorCode, hashKey, isKeyFormat, keyFromHeaders, type IngestRow } from "@/lib/api/keys";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

async function auth(req: NextRequest) {
  const key = keyFromHeaders(req.headers);
  if (!key || !isKeyFormat(key)) return { error: json({ error: "Falta la llave o no tiene el formato correcto (Authorization: Bearer mts_…)." }, 401) };
  const sb = supabaseAdmin();
  if (!sb) return { error: json({ error: "Servicio no disponible." }, 503) };
  return { sb, hash: await hashKey(key) };
}

function dbError(msg: string) {
  if (/^LLAVE:/.test(msg)) return json({ error: "Llave inválida o revocada." }, 401);
  if (/^FORMATO:/.test(msg)) return json({ error: cleanError(msg) }, 400);
  if (/api_ingest|api_catalog|does not exist|schema cache/i.test(msg)) return json({ error: "La API todavía no está activada en esta instalación." }, 503);
  return json({ error: "No se pudo procesar el envío." }, 500);
}

export async function GET(req: NextRequest) {
  const a = await auth(req);
  if ("error" in a) return a.error;
  const { data, error } = await a.sb.rpc("api_catalog", { p_hash: a.hash });
  if (error) return dbError(error.message);
  return json({ indicadores: data ?? [] });
}

export async function POST(req: NextRequest) {
  const a = await auth(req);
  if ("error" in a) return a.error;
  let body: unknown;
  try { body = await req.json(); } catch { return json({ error: "El cuerpo debe ser JSON." }, 400); }
  const items = Array.isArray(body) ? body : (body as { resultados?: unknown })?.resultados;
  if (!Array.isArray(items) || items.length === 0) return json({ error: "Envía «resultados»: una lista con al menos un resultado." }, 400);
  if (items.length > 500) return json({ error: "Máximo 500 resultados por envío." }, 400);

  const { data, error } = await a.sb.rpc("api_ingest", { p_hash: a.hash, p_items: items });
  if (error) return dbError(error.message);
  const d = data as { recibidos: number; guardados: number; resultados: IngestRow[] };
  const resultados = (d.resultados ?? []).map((r) => (r.ok ? r : { ...r, codigo: errorCode(r.error ?? ""), error: cleanError(r.error ?? "") }));
  return json({ recibidos: d.recibidos, guardados: d.guardados, rechazados: d.recibidos - d.guardados, resultados }, d.guardados === d.recibidos ? 200 : 207);
}
