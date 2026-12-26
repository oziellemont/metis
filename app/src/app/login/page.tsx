"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MarcoAcceso, TituloAcceso, Flecha, campoAcceso, etiquetaAcceso, botonAcceso, botonSecundarioAcceso, enlaceAcceso, textoAcceso, errorAcceso } from "@/components/acceso/MarcoAcceso";
import { VidrioAhumado } from "@/components/acceso/VidrioAhumado";
import { CampoClave, ReglasClave, MS_CAJAS, MS_LISTO, pausa, type FaseClave } from "@/components/acceso/CampoClave";
import { acceptInvitation, acceptMyInvitations, activarInvitacion, currentEmail, destinoSeguro, hasSupabase, reenviarInvitacion, sendPasswordReset, signInWithGoogle, signInWithPassword, verInvitacion, type VistaInvitacion } from "@/lib/auth";
import { MOTIVO_INACTIVIDAD } from "@/lib/inactividad";
import { passwordProblem } from "@/lib/ceo/auth-routes";

type Vista = "cargando" | "entrar" | "invitado" | "olvide" | "activar";
/** Navegación completa: así el servidor ya ve la sesión nueva. */
const ir = (a: string) => window.location.assign(a);

export default function LoginPage() {
  return <Suspense><Login /></Suspense>;
}

function Login() {
  const sp = useSearchParams();
  const inv = sp.get("inv"), llave = sp.get("k");
  const next = destinoSeguro(sp.get("next"));
  const conLlave = Boolean(inv && (llave || !hasSupabase));
  const [vista, setVista] = useState<Vista>(conLlave ? "cargando" : "entrar");
  const [email, setEmail] = useState("");
  const [aviso, setAviso] = useState(inv && !conLlave ? "Tienes una invitación. Si aún no tienes contraseña, pide tu enlace en «Me invitaron»." : sp.get("motivo") === MOTIVO_INACTIVIDAD ? "Cerramos tu sesión por inactividad. Entra de nuevo para volver a donde estabas." : "");
  const [err, setErr] = useState(sp.get("error") ? "El enlace venció o ya se usó. Pide uno nuevo y ábrelo en este mismo navegador." : "");
  const [invitacion, setInvitacion] = useState<VistaInvitacion | null>(null);
  const cambiar = (v: Vista) => { setErr(""); setAviso(""); setVista(v); };

  useEffect(() => {
    if (!conLlave || !inv) return;
    let vivo = true;
    (async () => {
      const r = await verInvitacion(inv, llave ?? "");
      if (!vivo) return;
      if (!r.ok) { setErr(r.error); setVista(r.motivo === "enlace" ? "invitado" : "entrar"); return; }
      setEmail(r.email); setInvitacion(r);
      if (r.estado === "por_activar") { setVista("activar"); return; }
      // Ya tiene cuenta: si es la de esta sesión, la invitación se aplica y entra.
      if ((await currentEmail())?.toLowerCase() === r.email) { await acceptInvitation(inv); if (vivo) ir("/inicio"); return; }
      if (!vivo) return;
      setAviso(`Ya tienes una cuenta con este correo. Inicia sesión para entrar a ${r.empresa}. Si nunca creaste una contraseña, hazlo en «¿Olvidaste tu contraseña?».`);
      setVista("entrar");
    })();
    return () => { vivo = false; };
  }, [conLlave, inv, llave]);

  return (
    <MarcoAcceso>
      <VidrioAhumado vista={vista}>
        {vista === "cargando" ? <p role="status" className="py-16 text-center text-[15px] text-white/70">Abriendo tu invitación…</p>
          : vista === "activar" && inv && invitacion ? <Activar token={inv} llave={llave ?? ""} invitacion={invitacion} onYaTiene={(m) => { setVista("entrar"); setErr(""); setAviso(m); }} />
          : vista === "olvide" ? <Pedir key="olvide" titulo={<>Crea una <strong className="font-semibold">contraseña nueva.</strong></>} texto="Escribe tu correo y te mandamos un enlace para elegirla. También sirve si antes entrabas sin contraseña." boton="Enviar enlace" email={email} setEmail={setEmail} errInicial="" enviar={sendPasswordReset} listo="Si ese correo tiene una cuenta, el enlace llega en unos minutos. Ábrelo en este mismo navegador." onVolver={() => cambiar("entrar")} />
          : (
            <>
              <Pestanas vista={vista === "invitado" ? "invitado" : "entrar"} onChange={cambiar} />
              {vista === "invitado"
                ? <Pedir key="invitado" titulo={<>Activa <strong className="font-semibold">tu invitación.</strong></>} texto="A mêtis se entra por invitación de tu empresa. Escribe el correo que dieron de alta y te mandamos el enlace para crear tu contraseña." boton="Enviarme mi invitación" email={email} setEmail={setEmail} errInicial={err} enviar={reenviarInvitacion} listo="Si ese correo tiene una invitación pendiente, el enlace llega en unos minutos. Si no llega, pide a tu administrador que te invite." />
                : <Entrar inv={inv} next={next} email={email} setEmail={setEmail} aviso={aviso} errInicial={err} onOlvide={() => cambiar("olvide")} />}
            </>
          )}
      </VidrioAhumado>
      <p className="mt-7 px-1 text-sm leading-relaxed text-white/80">¿Tu empresa aún no usa mêtis? <Link href="/plataforma#precios" className={enlaceAcceso}>Conoce los planes</Link> o <Link href="/indice" className={enlaceAcceso}>mide tu alineación gratis</Link>.</p>
    </MarcoAcceso>
  );
}

function Pestanas({ vista, onChange }: { vista: "entrar" | "invitado"; onChange: (v: Vista) => void }) {
  return (
    <div role="group" aria-label="Tipo de acceso" className="relative mb-8 grid grid-cols-2 rounded-xl border border-white/10 bg-black/20 p-1 text-sm font-medium">
      <span aria-hidden className="vidrio-pastilla absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-lg border border-white/10 bg-white/[.13]" style={{ transform: vista === "invitado" ? "translateX(100%)" : "none" }} />
      {([["entrar", "Iniciar sesión"], ["invitado", "Me invitaron"]] as const).map(([v, t]) => (
        <button key={v} type="button" aria-pressed={vista === v} onClick={() => vista !== v && onChange(v)} className={"relative rounded-lg py-2.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#9D8FFF] " + (vista === v ? "text-white" : "text-white/60 hover:text-white")}>{t}</button>
      ))}
    </div>
  );
}

function Entrar({ inv, next, email, setEmail, aviso, errInicial, onOlvide }: { inv: string | null; next: string; email: string; setEmail: (v: string) => void; aviso: string; errInicial: string; onOlvide: () => void }) {
  const [clave, setClave] = useState("");
  const [fase, setFase] = useState<FaseClave>("quieto");
  const [err, setErr] = useState(errInicial);
  const ocupado = fase === "cajas" || fase === "listo";
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ocupado) return;
    setErr(""); setFase("cajas");
    const [r] = await Promise.all([signInWithPassword(email, clave), pausa(MS_CAJAS)]);
    if (!r.ok) { setErr(r.error); setFase("error"); return; }
    setFase("listo");
    await Promise.all([inv ? acceptInvitation(inv).catch(() => null) : acceptMyInvitations().catch(() => null), pausa(MS_LISTO)]);
    ir(inv ? "/unirme" : next);
  };
  const google = async () => {
    const r = await signInWithGoogle(inv ? `/unirme?inv=${encodeURIComponent(inv)}` : next);
    if (!r.ok) setErr(r.error); else if (r.demo) ir(next);
  };
  return (
    <>
      <TituloAcceso>Inicia <strong className="font-semibold">sesión.</strong></TituloAcceso>
      <p className={textoAcceso}>{aviso || "Usa el correo que dio de alta tu empresa."}</p>
      <form onSubmit={submit} className="mt-7 space-y-5">
        <div><label htmlFor="correo" className={etiquetaAcceso}>Correo de trabajo</label><input id="correo" name="email" required type="email" autoComplete="username" readOnly={ocupado} className={campoAcceso + " mt-2"} placeholder="tu@empresa.com" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <CampoClave id="clave" etiqueta="Contraseña" valor={clave} onChange={(v) => { setClave(v); if (fase === "error") setFase("quieto"); }} fase={fase} invalido={err ? "error-entrar" : undefined}
          extra={<button type="button" onClick={onOlvide} disabled={ocupado} className={"text-[13px] " + enlaceAcceso}>¿Olvidaste tu contraseña?</button>} />
        {err && <p id="error-entrar" role="alert" className={errorAcceso}>{err}</p>}
        <button className={botonAcceso + " w-full"} disabled={ocupado}>{fase === "cajas" ? "Verificando…" : fase === "listo" ? "Listo" : <>Entrar <Flecha /></>}</button>
      </form>
      <div className="my-6 flex items-center gap-4 text-[13px] text-white/55"><span className="h-px flex-1 bg-white/25" />o entra con<span className="h-px flex-1 bg-white/25" /></div>
      <button type="button" onClick={google} disabled={ocupado} className={botonSecundarioAcceso + " w-full"}>
        <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.5 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.3 0 11.7-2.1 15.6-5.7l-7.7-6c-2.1 1.4-4.8 2.3-7.9 2.3-6.3 0-11.6-4-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
        Google
      </button>
      {!hasSupabase && <p className="mt-4 text-xs text-white/55">Modo demo: entra con cualquier correo y contraseña.</p>}
    </>
  );
}

function Activar({ token, llave, invitacion, onYaTiene }: { token: string; llave: string; invitacion: VistaInvitacion; onYaTiene: (m: string) => void }) {
  const [nombre, setNombre] = useState(invitacion.nombre);
  const [clave, setClave] = useState("");
  const [acepto, setAcepto] = useState(false);
  const [fase, setFase] = useState<FaseClave>("quieto");
  const [err, setErr] = useState("");
  const ocupado = fase === "cajas" || fase === "listo";
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ocupado) return;
    const p = passwordProblem(clave);
    if (p) { setErr(p); setFase("error"); return; }
    setErr(""); setFase("cajas");
    const [r] = await Promise.all([activarInvitacion({ token, llave, email: invitacion.email, nombre, password: clave }), pausa(MS_CAJAS)]);
    if (!r.ok) { if (r.motivo === "con_cuenta") { onYaTiene(r.error); return; } setErr(r.error); setFase("error"); return; }
    setFase("listo");
    await pausa(MS_LISTO);
    ir("/inicio");
  };
  return (
    <>
      <TituloAcceso>Crea tu <strong className="font-semibold">contraseña.</strong></TituloAcceso>
      <p className={textoAcceso}>Te invitaron al espacio de <strong className="font-medium text-white">{invitacion.empresa}</strong>. Con este correo y tu contraseña vas a entrar siempre.</p>
      <form onSubmit={submit} className="mt-7 space-y-5">
        <div><label htmlFor="correo" className={etiquetaAcceso}>Correo invitado</label><input id="correo" name="email" type="email" autoComplete="username" readOnly className={campoAcceso + " mt-2 !text-white/70"} value={invitacion.email} /></div>
        <div><label htmlFor="nombre" className={etiquetaAcceso}>Nombre y apellido</label><input id="nombre" name="name" required autoComplete="name" maxLength={120} readOnly={ocupado} className={campoAcceso + " mt-2"} placeholder="Tu nombre completo" value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
        <div><CampoClave id="clave" etiqueta="Contraseña" nueva placeholder="Elige una contraseña" valor={clave} onChange={(v) => { setClave(v); if (fase === "error") setFase("quieto"); }} fase={fase} invalido={err ? "error-activar" : undefined} /><ReglasClave valor={clave} /></div>
        <label className="flex items-start gap-3 text-[13px] leading-relaxed text-white/70"><input type="checkbox" required checked={acepto} onChange={(e) => setAcepto(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#6D5DF6]" /><span>Acepto los <Link href="/terminos" target="_blank" className={enlaceAcceso}>términos de uso</Link> y el <Link href="/privacidad" target="_blank" className={enlaceAcceso}>aviso de privacidad</Link>.</span></label>
        {err && <p id="error-activar" role="alert" className={errorAcceso}>{err}</p>}
        <button className={botonAcceso + " w-full"} disabled={ocupado}>{fase === "cajas" ? "Creando tu acceso…" : fase === "listo" ? "Listo" : <>Crear contraseña y entrar <Flecha /></>}</button>
      </form>
    </>
  );
}

/** Pantallas que sólo piden el correo: reenviar la invitación y crear una contraseña nueva. */
function Pedir({ titulo, texto, boton, email, setEmail, errInicial, enviar, listo, onVolver }: { titulo: React.ReactNode; texto: string; boton: string; email: string; setEmail: (v: string) => void; errInicial: string; enviar: (email: string) => Promise<{ ok: boolean; error?: string }>; listo: string; onVolver?: () => void }) {
  const [estado, setEstado] = useState<"idle" | "enviando" | "enviado">("idle");
  const [err, setErr] = useState(errInicial);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setEstado("enviando");
    const r = await enviar(email);
    if (!r.ok) { setErr(r.error ?? "No se pudo enviar."); setEstado("idle"); return; }
    setEstado("enviado");
  };
  return (
    <>
      <TituloAcceso>{titulo}</TituloAcceso>
      {estado === "enviado" ? (
        <div role="status">
          <p className={textoAcceso}><strong className="font-medium text-white">Revisa {email}.</strong> {listo}</p>
          <button type="button" onClick={() => setEstado("idle")} className={"mt-6 text-sm " + enlaceAcceso}>Usar otro correo</button>
        </div>
      ) : (
        <>
          <p className={textoAcceso}>{texto}</p>
          <form onSubmit={submit} className="mt-7 space-y-5">
            <div><label htmlFor="correo" className={etiquetaAcceso}>Correo de trabajo</label><input id="correo" name="email" required type="email" autoComplete="email" className={campoAcceso + " mt-2"} placeholder="tu@empresa.com" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            {err && <p role="alert" className={errorAcceso}>{err}</p>}
            <button className={botonAcceso + " w-full"} disabled={estado === "enviando"}>{estado === "enviando" ? "Enviando…" : <>{boton} <Flecha /></>}</button>
          </form>
        </>
      )}
      {onVolver && <p className="mt-6 text-sm"><button type="button" onClick={onVolver} className={enlaceAcceso}>Volver a iniciar sesión</button></p>}
    </>
  );
}
