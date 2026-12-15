"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail } from "lucide-react";
import { MarcoAcceso, EtiquetaAcceso, TituloAcceso, Flecha, campoAcceso, etiquetaAcceso, botonAcceso, botonSecundarioAcceso, enlaceAcceso } from "@/components/acceso/MarcoAcceso";
import { hasSupabase, signInWithEmail, signInWithGoogle } from "@/lib/auth";

export default function LoginPage() {
  return <Suspense><Login /></Suspense>;
}

function Login() {
  const router = useRouter();
  const sp = useSearchParams();
  const inv = sp.get("inv");
  const next = inv ? `/unirme?inv=${inv}` : sp.get("next") ?? "/unirme";
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [err, setErr] = useState(sp.get("error") ? "El enlace expiró o ya se usó. Pide uno nuevo (ábrelo en el mismo navegador donde lo pediste)." : "");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setState("sending");
    const r = await signInWithEmail(email, next);
    if (!r.ok) { setErr(r.error ?? "No se pudo enviar el enlace."); setState("error"); return; }
    if (r.mode === "demo") { router.push(next); return; }
    setState("sent");
  };

  return (
    <MarcoAcceso>
      <EtiquetaAcceso>Acceso clientes</EtiquetaAcceso>
      <TituloAcceso>Entra a <strong className="font-semibold">mêtis.</strong></TituloAcceso>
      <p className="mt-4 text-[17px] leading-relaxed text-slate-600">{inv ? "Tienes una invitación. Inicia sesión con el correo al que llegó." : "Inicia sesión con tu correo de trabajo. Te enviamos un enlace para entrar, sin contraseña."}</p>

      {state === "sent" ? (
        <div role="status" className="mt-10 border-t border-slate-200 pt-8">
          <div className="flex items-center gap-2 text-[15px] font-medium text-ink"><Mail size={17} className="text-indigo" /> Revisa tu correo</div>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-600">Te enviamos un enlace a <strong className="font-medium text-ink">{email}</strong>. Al abrirlo entras directo{inv ? " y aceptas tu invitación" : ""}.</p>
          <button type="button" onClick={() => setState("idle")} className={"mt-6 text-sm " + enlaceAcceso}>Usar otro correo</button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-10">
          <label htmlFor="correo" className={etiquetaAcceso}>Correo de trabajo</label>
          <input id="correo" required type="email" autoComplete="email" className={campoAcceso} placeholder="tu@empresa.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          {err && <p role="alert" className="mt-2 text-sm text-coral">{err}</p>}
          <div className="mt-8 flex flex-col gap-3">
            <button className={botonAcceso + " w-full"} disabled={state === "sending"}>{state === "sending" ? "Enviando…" : hasSupabase ? "Enviarme el enlace" : "Continuar"} <Flecha /></button>
            <button type="button" onClick={() => signInWithGoogle(next).then((r) => { if (r.mode === "demo") router.push(next); })} className={botonSecundarioAcceso + " w-full"}>
              <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.5 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.3 0 11.7-2.1 15.6-5.7l-7.7-6c-2.1 1.4-4.8 2.3-7.9 2.3-6.3 0-11.6-4-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
              Continuar con Google
            </button>
          </div>
          {!hasSupabase && <p className="mt-4 text-xs text-slate-400">Modo demo: no se envía correo, entras directo.</p>}
        </form>
      )}

      <div className="mt-14 border-t border-slate-200 pt-6 text-sm text-slate-500 leading-relaxed">
        ¿Tu empresa aún no usa mêtis? <Link href="/plataforma#precios" className={enlaceAcceso}>Conoce los planes</Link> o <Link href="/indice" className={enlaceAcceso}>mide tu alineación gratis</Link>.
      </div>
    </MarcoAcceso>
  );
}
