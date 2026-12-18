/**
 * Llaves de la API de resultados (Biblioteca de métricas, etapa 5).
 * La llave completa sólo existe al crearla; la base guarda su huella sha256.
 * Formato: «mts_» + 40 caracteres hexadecimales. El prefijo visible son los primeros 8 caracteres.
 */
export const KEY_PREFIX = "mts_";
const KEY_RE = /^mts_[0-9a-f]{40}$/;

export function isKeyFormat(k: string): boolean {
  return KEY_RE.test(k);
}

export function newApiKey(rand: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  return KEY_PREFIX + [...rand(20)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function keyPrefix(k: string): string {
  return k.slice(0, 8);
}

export async function hashKey(k: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(k));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Lee la llave de «Authorization: Bearer …» o de «X-Api-Key». */
export function keyFromHeaders(h: Headers): string | null {
  const auth = h.get("authorization") ?? "";
  const m = auth.match(/^Bearer\s+(\S+)$/i);
  const k = (m?.[1] ?? h.get("x-api-key") ?? "").trim();
  return k || null;
}

export type IngestRow = { n: number; ok: boolean; id?: string | null; error?: string };

/** Mensajes de la base → texto sencillo para el cliente (sin el prefijo técnico). */
export function cleanError(msg: string): string {
  return msg.replace(/^(LLAVE|FORMATO|NO_EXISTE|AMBIGUO|SIN_VALOR|CALCULADO|PERIODO_CERRADO):\s*/, "");
}

export function errorCode(msg: string): string {
  const m = msg.match(/^(LLAVE|FORMATO|NO_EXISTE|AMBIGUO|SIN_VALOR|CALCULADO|PERIODO_CERRADO):/);
  return m ? m[1].toLowerCase() : "error";
}
