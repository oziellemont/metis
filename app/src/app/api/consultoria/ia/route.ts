/**
 * Métis Intelligence (P2) · consulta de IA para un encargo de consultoría.
 *
 * GET  → ¿el servidor tiene la IA configurada? (no revela la llave)
 * POST → { eng, capability } → { ok, run_id, result } o { ok:false, error }
 *
 * Reglas que se cumplen aquí y en la base, no en la pantalla:
 * - Permisos, interruptores, autorización de la empresa, topes y bitácora: metis.cw_ai_begin (con la sesión del consultor).
 * - El contexto lo arma la base, sólo del encargo y sin notas privadas.
 * - La IA sólo lee y propone. Esta ruta no escribe nada fuera de la bitácora de IA (cw_ai_finish, con la llave de servicio).
 * - Llave y proyecto propios de Mêtis Align: METIS_AI_OPENAI_KEY (no la de mêtis CEO). Interruptor METIS_AI_ENABLED=1.
 */
import { NextResponse } from "next/server";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";
import { PROMPT_VERSION, aiError, buildMessages, parseResult, ruleChecks, type AiCapability, type AiContext, type AiRef, type AiResult } from "@/lib/consulting/ai";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const TIMEOUT_MS = 45_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function configured() {
  return process.env.METIS_AI_ENABLED?.trim() === "1" && Boolean((process.env.METIS_AI_OPENAI_KEY ?? "").trim());
}

export async function GET() {
  return NextResponse.json({ ok: true, configured: configured() });
}

export async function POST(req: Request) {
  const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
  const sb = await supabaseServer();
  if (!sb) return fail("Servicio no configurado.", 503);
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return fail("Inicia sesión primero.", 401);
  const admin = supabaseAdmin();
  const key = (process.env.METIS_AI_OPENAI_KEY ?? "").trim();
  if (!configured() || !admin) return fail("La IA todavía no está configurada en el servidor (falta la llave de Mêtis Align).", 503);

  const body = (await req.json().catch(() => ({}))) as { eng?: unknown; capability?: unknown };
  const eng = String(body.eng ?? "");
  const cap = body.capability === "diagnosis" || body.capability === "strategy" ? (body.capability as AiCapability) : null;
  if (!UUID.test(eng) || !cap) return fail("Solicitud inválida.");

  // Paso 1: candados, topes y contexto (con la sesión del consultor; la base decide).
  const begin = await sb.schema("metis").rpc("cw_ai_begin", { p_eng: eng, p_capability: cap });
  if (begin.error) {
    const status = /forbidden|42501/.test(begin.error.message) ? 403 : 409;
    return fail(aiError(begin.error.message), status);
  }
  const b = begin.data as { run_id: string; model: string; max_output_tokens: number; context: AiContext; refs: AiRef[] };
  const ctx: AiContext = { ...b.context, capacidad: cap };
  const refs = Array.isArray(b.refs) ? b.refs : [];
  const rules = ruleChecks(ctx);

  // Paso 2: proveedor.
  const t0 = Date.now();
  let inT = 0, outT = 0, result: AiResult | null = null, err = "";
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST", signal: ctrl.signal,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: b.model, temperature: 0.2, max_tokens: b.max_output_tokens, response_format: { type: "json_object" }, messages: buildMessages(ctx) }),
    });
    const j = (await r.json().catch(() => ({}))) as { choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number }; error?: { message?: string } };
    inT = j.usage?.prompt_tokens ?? 0; outT = j.usage?.completion_tokens ?? 0;
    if (!r.ok) err = `proveedor ${r.status}: ${j.error?.message ?? ""}`.slice(0, 300);
    else {
      result = parseResult(j.choices?.[0]?.message?.content ?? "", refs);
      if (!result) err = "respuesta sin el formato esperado";
    }
  } catch (e) {
    err = (e as Error)?.name === "AbortError" ? "tiempo de espera agotado" : String((e as Error)?.message ?? e).slice(0, 300);
  } finally {
    clearTimeout(timer);
  }
  const latency = Date.now() - t0;

  // Las reglas van primero: son exactas y no dependen del modelo.
  const final: AiResult | null = result ? { ...result, puntos: [...rules, ...result.puntos] } : null;

  // Paso 3: cerrar la bitácora y ajustar el gasto al costo real (sólo con la llave de servicio).
  const fin = await admin.rpc("cw_ai_finish", {
    p_run: b.run_id, p_status: final ? "ok" : "error", p_result: final, p_input_tokens: inT, p_output_tokens: outT,
    p_latency_ms: latency, p_error: final ? null : err, p_prompt_version: PROMPT_VERSION[cap],
  });
  if (fin.error) console.error("cw_ai_finish", fin.error.message);

  if (!final) return fail("La IA no pudo responder esta vez. No se cobró lo que no se usó; intenta de nuevo en un momento.", 502);
  return NextResponse.json({ ok: true, run_id: b.run_id, result: final, refs });
}
