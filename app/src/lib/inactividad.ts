/**
 * Cierre de sesión por inactividad.
 *
 * 30 minutos: OWASP sitúa lo común entre 15 y 30 min para aplicaciones de riesgo bajo, y NIST
 * SP 800-63B-4 recomienda no pasar de 1 hora (AAL2) y avisar unos 2 minutos antes.
 *
 * Se guarda la HORA de la última actividad (no un contador), compartida entre pestañas: así funciona
 * aunque la computadora se suspenda, se cierre el navegador o la pestaña quede en segundo plano.
 */
export const INACTIVIDAD_MS = 30 * 60_000;
export const AVISO_MS = 2 * 60_000;
export const ACTIVIDAD_KEY = "metis-ultima-actividad";
export const MOTIVO_INACTIVIDAD = "inactividad";

export type EstadoInactividad = "activa" | "aviso" | "vencida";

/** Sin registro previo (o con uno ilegible o del futuro) la sesión se toma como recién usada. */
export function estadoDe(ultima: number | null, ahora: number): EstadoInactividad {
  if (ultima === null || !Number.isFinite(ultima) || ultima > ahora) return "activa";
  const quieto = ahora - ultima;
  return quieto >= INACTIVIDAD_MS ? "vencida" : quieto >= INACTIVIDAD_MS - AVISO_MS ? "aviso" : "activa";
}

export const segundosRestantes = (ultima: number, ahora: number) => Math.max(0, Math.ceil((ultima + INACTIVIDAD_MS - ahora) / 1000));

export const reloj = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Login al que se manda a la persona, con la pantalla donde estaba para volver a ella. */
export const loginPorInactividad = (ruta: string) => `/login?motivo=${MOTIVO_INACTIVIDAD}&next=${encodeURIComponent(ruta)}`;

let memoria: number | null = null; // por si el navegador no deja usar localStorage
export function ultimaActividad(): number | null {
  try { const v = localStorage.getItem(ACTIVIDAD_KEY); return v === null ? memoria : Number(v); } catch { return memoria; }
}
export function marcarActividad(ahora = Date.now()) {
  memoria = ahora;
  try { localStorage.setItem(ACTIVIDAD_KEY, String(ahora)); } catch { /* queda en memoria */ }
}
