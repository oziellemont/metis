/**
 * Interruptor general de métis CEO (dic-2026: CEO queda apagado).
 *
 * Apagado por defecto. Para volver a encenderlo: CEO_ENABLED=1 en Vercel y redeploy.
 * Apagado significa:
 *  - metis.ceo y metisalign.app mandan a metisalign.mx (redirección temporal 302, se puede revertir).
 *  - /ceo, /simulador, /entrar y /mudanza en cualquier dominio mandan a la página principal.
 *  - /api/ceo/* responde 410 (no guarda ni lee partidas).
 *  - El cron de CEO no manda nada y cancela los correos que hubieran quedado programados en Resend.
 * No se borra código ni datos: las partidas siguen en Supabase (esquema ceo).
 * Siguen abiertos: los avisos legales (/legal/*, /privacidad, /terminos) y métis Assess (/assess), que es aparte.
 */
export const ceoEnabled = (v: string | undefined = process.env.CEO_ENABLED) => (v ?? "").trim() === "1";

/** Rutas (internas o públicas de metis.ceo) que pertenecen al simulador. */
const CEO_PAGES = ["/ceo", "/simulador", "/entrar", "/mudanza", "/ceo.webmanifest"];

export const isCeoPage = (p: string) => CEO_PAGES.some((x) => p === x || p.startsWith(x + "/"));
export const isCeoApi = (p: string) => p === "/api/ceo" || p.startsWith("/api/ceo/");

/** En metis.ceo / metisalign.app, con CEO apagado, esto sigue sirviéndose tal cual (no se redirige). */
const KEEP_ON_CEO_HOST = ["/assess", "/api/assess", "/legal", "/_next", "/brand"];
export const keepOnCeoHost = (p: string) => KEEP_ON_CEO_HOST.some((x) => p === x || p.startsWith(x + "/"));
/** Legales de metis.ceo: «/privacidad» → «/legal/privacidad» (siguen públicos aunque CEO esté apagado). */
export const CEO_LEGAL_SHORT: Record<string, string> = { "/privacidad": "/legal/privacidad", "/terminos": "/legal/terminos" };
