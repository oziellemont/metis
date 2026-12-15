"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MailCheck, LogOut } from "lucide-react";
import { MarcoAcceso, EtiquetaAcceso, TituloAcceso, Flecha, campoAcceso, etiquetaAcceso, botonAcceso, botonSecundarioAcceso, enlaceAcceso } from "@/components/acceso/MarcoAcceso";
import { acceptInvitation, currentEmail, hasSupabase, joinWithCode, myTenant, signOut } from "@/lib/auth";

export default function UnirmePage() {
  return <Suspense><Unirme /></Suspense>;
}

function Unirme() {
  const router = useRouter();
  const sp = useSearchParams();
  const inv = sp.get("inv");
  const [code, setCode] = useState((sp.get("code") ?? "").toUpperCase());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [joined, setJoined] = useState<string | null>(null);
  const [existing, setExisting] = useState<{ id: string; name: string } | null | undefined>(undefined);
  const [email, setEmail] = useState<string | null | undefined>(undefined); // undefined = cargando, null = sin sesión
  const auto = sp.get("auto") === "1";

  useEffect(() => {
    currentEmail().then(setEmail);
    myTenant().then(setExisting);
  }, []);

  // Regresando del login con ?code=…&auto=1 → unirse automáticamente
  useEffect(() => {
    if (!auto || !email || !code || joined || inv) return;
    setBusy(true);
    joinWithCode(code).then((r) => { setBusy(false); if (r.ok) setJoined(r.tenantName ?? "tu empresa"); else setErr(r.error ?? "Código inválido."); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, email]);

  // Con invitación: aceptar automáticamente
  useEffect(() => {
    if (!inv) return;
    setBusy(true);
    acceptInvitation(inv).then((r) => { setBusy(false); if (r.ok) setJoined(r.tenantName ?? "tu empresa"); else setErr(r.error ?? "No se pudo aceptar la invitación."); });
  }, [inv]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    // Sin sesión: primero iniciar sesión con el correo y regresar aquí con el código ya puesto.
    if (hasSupabase && email === null) {
      router.push(`/login?next=${encodeURIComponent(`/unirme?code=${code.trim()}&auto=1`)}`);
      return;
    }
    setBusy(true);
    const r = await joinWithCode(code);
    setBusy(false);
    if (r.ok) setJoined(r.tenantName ?? "tu empresa"); else setErr(r.error ?? "Código inválido.");
  };

  return (
    <MarcoAcceso>
      {joined ? (
        <div role="status">
          <EtiquetaAcceso>Listo</EtiquetaAcceso>
          <TituloAcceso>Ya eres parte de <strong className="font-semibold">{joined}.</strong></TituloAcceso>
          <p className="mt-4 text-[17px] leading-relaxed text-slate-600">Tu perfil quedó dentro del espacio de la empresa. Desde ahora ves sus objetivos, tu scorecard y tu equipo.</p>
          <button className={botonAcceso + " mt-10"} onClick={() => router.push("/inicio")}>Ir a mi inicio <Flecha /></button>
        </div>
      ) : (
        <>
          <EtiquetaAcceso>{email === null && hasSupabase ? "Paso 1 de 2" : "Acceso clientes"}</EtiquetaAcceso>
          <TituloAcceso>Entra al espacio <strong className="font-semibold">de tu empresa.</strong></TituloAcceso>
          <p className="mt-4 text-[17px] leading-relaxed text-slate-600">Usa el código que te compartió tu administrador o la invitación que te llegó por correo.{email === null && hasSupabase ? " Después te pediremos tu correo." : ""}</p>
          {email && <p className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500"><MailCheck size={15} className="text-indigo" /> Sesión iniciada como <span className="font-medium text-ink break-all">{email}</span></p>}

          {existing && (
            <div className="mt-10 flex items-center justify-between gap-4 border-y border-slate-200 py-5">
              <div className="min-w-0"><div className="text-[13px] text-slate-500">Ya perteneces a</div><div className="mt-0.5 text-lg font-medium text-ink truncate">{existing.name}</div></div>
              <button className={botonAcceso + " shrink-0 !px-6 !py-3"} onClick={() => router.push("/inicio")}>Entrar <Flecha /></button>
            </div>
          )}

          <form onSubmit={submit} className="mt-10">
            <label htmlFor="codigo" className={etiquetaAcceso}>{existing ? "¿Otra empresa? Escribe su código" : "Código de empresa"}</label>
            <input id="codigo" className={campoAcceso + " uppercase tracking-[0.2em]"} placeholder="ANDES-2026" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={16} autoFocus={!existing} autoComplete="off" />
            {err && <p role="alert" className="mt-2 text-sm text-coral">{err}</p>}
            <button className={(existing ? botonSecundarioAcceso : botonAcceso) + " mt-8 w-full"} disabled={busy || code.trim().length < 4}>{busy ? "Un momento…" : email === null && hasSupabase ? "Continuar" : "Unirme"} {!existing && <Flecha />}</button>
            {!hasSupabase && <p className="mt-4 text-xs text-slate-400">Modo demo · prueba con <button type="button" className={enlaceAcceso} onClick={() => setCode("ANDES-2026")}>ANDES-2026</button></p>}
          </form>

          <div className="mt-12 border-t border-slate-200 pt-6">
            <div className="text-[15px] font-medium text-ink">¿Te invitaron por correo?</div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500">Abre el enlace del correo: llegas aquí con la invitación ya aplicada y sólo confirmas. Si no te llegó, pide a tu administrador el código o que reenvíe la invitación.</p>
          </div>

          <div className="mt-8 flex items-center justify-between gap-4 border-t border-slate-200 pt-6 text-sm text-slate-500">
            <span>¿Tu empresa aún no está en mêtis? <Link href="/plataforma#precios" className={enlaceAcceso}>Ver planes</Link></span>
            {email && <button className="inline-flex shrink-0 items-center gap-1.5 hover:text-ink transition-colors" onClick={() => signOut().then(() => router.push("/login"))}><LogOut size={14} /> Salir</button>}
          </div>
        </>
      )}
    </MarcoAcceso>
  );
}
