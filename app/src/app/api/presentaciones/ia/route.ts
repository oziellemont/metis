/**
 * Métis Intelligence en presentaciones (D4).
 *
 * GET  → ¿el servidor tiene la IA configurada? (no revela la llave)
 * POST → { type: "prospect" | "engagement", deck, audience } → { ok, run_id, result } o { ok:false, error }
 *
 * - La presentación la lee ESTA ruta con la sesión de quien pide (la base decide si la puede ver): nunca se confía en
 *   textos que mande el navegador. Pitches y propuestas: sólo el administrador métis. Encargos: el equipo del encargo.
 * - Candados, topes y bitácora: metis.deck_ai_begin (0038). Para prospectos carga al presupuesto del equipo métis; para
 *   encargos, al tope de la empresa con su autorización (0037).
 * - La IA sólo propone. Esta ruta no cambia la presentación: guarda el resultado en la bitácora (deck_ai_finish, con la
 *   llave de servicio) y la persona decide en el editor qué aplica.
 * - Misma llave e interruptor que P2: METIS_AI_OPENAI_KEY y METIS_AI_ENABLED=1.
 */
import { NextResponse } from "next/server";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";
import { aiError } from "@/lib/consulting/ai";
import { baseDeckOf, cleanNotes, pdError, type Audience, type ProspectDeckRow } from "@/lib/deck/commercial";
import { buildEngagementDeck, type DeckRow } from "@/lib/deck/consulting";
import { slideKeys } from "@/lib/deck/edits";
import { DECK_PROMPT_VERSION, buildDeckMessages, deckAiInput, inputChars, parseDeckResult, type DeckAiInput, type DeckAiResult } from "@/lib/deck/ai";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const TIMEOUT_MS = 50_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const AUD: Audience[] = ["board", "ceo", "managers"];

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
  if (!configured() || !admin) return fail("La IA todavía no está configurada en el servidor (falta la llave de Métis Align).", 503);

  const body = (await req.json().catch(() => ({}))) as { type?: unknown; deck?: unknown; audience?: unknown };
  const type = body.type === "prospect" || body.type === "engagement" ? body.type : null;
  const deckId = String(body.deck ?? "");
  const audience = AUD.includes(body.audience as Audience) ? (body.audience as Audience) : null;
  if (!type || !UUID.test(deckId) || !audience) return fail("Solicitud inválida.");
  const why = (msg: string) => (type === "prospect" ? pdError(msg) : aiError(msg));

  // La presentación, leída con la sesión de quien pide (RLS).
  const m = sb.schema("metis");
  let input: DeckAiInput;
  if (type === "prospect") {
    const r = await m.from("prospect_decks").select("id,prospect_id,kind,n,title,lang,cutoff,snapshot,proposal,edits,notes,status").eq("id", deckId).maybeSingle();
    if (r.error) return fail(why(r.error.message), 409);
    if (!r.data) return fail("No encontramos esa presentación o no tienes permiso.", 404);
    const row = r.data as unknown as ProspectDeckRow;
    const base = baseDeckOf(row);
    input = deckAiInput(base, row.edits, cleanNotes(slideKeys(base.slides), row.notes), row.kind === "proposal" ? "propuesta" : "pitch", audience);
  } else {
    const r = await m.from("cw_decks").select("id,engagement_id,stage,n,title,cutoff,snapshot,created_at,created_by,edits,status").eq("id", deckId).maybeSingle();
    if (r.error) return fail(why(r.error.message), 409);
    if (!r.data) return fail("No encontramos esa presentación o no tienes permiso.", 404);
    const row = r.data as unknown as DeckRow;
    const n = await m.from("cw_deck_notes").select("notes").eq("deck_id", deckId).maybeSingle();
    const base = buildEngagementDeck(row);
    input = deckAiInput(base, row.edits, cleanNotes(slideKeys(base.slides), (n.data as { notes?: Record<string, string> } | null)?.notes), "encargo", audience);
  }

  // Paso 1: candados, topes y reserva (la base decide).
  const begin = await m.rpc("deck_ai_begin", { p_type: type, p_deck: deckId, p_audience: audience, p_chars: inputChars(input) });
  if (begin.error) {
    const status = /forbidden|42501/.test(begin.error.message) ? 403 : 409;
    return fail(why(begin.error.message), status);
  }
  const b = begin.data as { run_id: string; model: string; max_output_tokens: number };

  // Paso 2: proveedor.
  const t0 = Date.now();
  let inT = 0, outT = 0, result: DeckAiResult | null = null, err = "";
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST", signal: ctrl.signal,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: b.model, temperature: 0.3, max_tokens: b.max_output_tokens, response_format: { type: "json_object" }, messages: buildDeckMessages(input) }),
    });
    const j = (await r.json().catch(() => ({}))) as { choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number }; error?: { message?: string } };
    inT = j.usage?.prompt_tokens ?? 0; outT = j.usage?.completion_tokens ?? 0;
    if (!r.ok) err = `proveedor ${r.status}: ${j.error?.message ?? ""}`.slice(0, 300);
    else {
      result = parseDeckResult(j.choices?.[0]?.message?.content ?? "", input);
      if (!result) err = "respuesta sin el formato esperado";
    }
  } catch (e) {
    err = (e as Error)?.name === "AbortError" ? "tiempo de espera agotado" : String((e as Error)?.message ?? e).slice(0, 300);
  } finally {
    clearTimeout(timer);
  }

  // Paso 3: cerrar la bitácora y ajustar el gasto al costo real (sólo con la llave de servicio).
  const fin = await admin.rpc("deck_ai_finish", {
    p_run: b.run_id, p_status: result ? "ok" : "error", p_result: result, p_input_tokens: inT, p_output_tokens: outT,
    p_latency_ms: Date.now() - t0, p_error: result ? null : err, p_prompt_version: DECK_PROMPT_VERSION,
  });
  if (fin.error) console.error("deck_ai_finish", fin.error.message);

  if (!result) return fail("La IA no pudo responder esta vez. No se cobró lo que no se usó; intenta de nuevo en un momento.", 502);
  return NextResponse.json({ ok: true, run_id: b.run_id, result });
}
