"use client";
/**
 * Paso entre el inicio de sesión y la empresa. Aplica la invitación de la persona y la manda a su
 * inicio; si su correo no tiene invitación, se lo explica. Aquí no se captura ningún código.
 */
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MarcoAcceso, TituloAcceso, Flecha, botonAcceso, botonSecundarioAcceso, textoAcceso, errorAcceso } from "@/components/acceso/MarcoAcceso";
import { VidrioAhumado } from "@/components/acceso/VidrioAhumado";
import { acceptInvitation, acceptMyInvitations, currentEmail, esAdminPlataforma, myTenant, signOut } from "@/lib/auth";

export default function UnirmePage() {
  return <Suspense><Unirme /></Suspense>;
}

function Unirme() {
  const inv = useSearchParams().get("inv");
  const [estado, setEstado] = useState<"cargando" | "sin_empresa" | "falla">("cargando");
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [admin, setAdmin] = useState(false);
  const [empresa, setEmpresa] = useState(false);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const correo = await currentEmail();
      if (!vivo) return;
      if (!correo) { window.location.replace(inv ? `/login?inv=${encodeURIComponent(inv)}` : "/login"); return; }
      setEmail(correo);
      const r = inv ? await acceptInvitation(inv) : null;
      await acceptMyInvitations();
      const t = await myTenant();
      if (!vivo) return;
      const otroCorreo = Boolean(r && !r.ok && /otro correo/.test(r.error ?? ""));
      if (t && !otroCorreo) { window.location.replace("/inicio"); return; }
      setEmpresa(Boolean(t));
      if (r && !r.ok) setErr(r.error ?? "");
      setAdmin(await esAdminPlataforma());
      if (vivo) setEstado("sin_empresa");
    })().catch(() => { if (vivo) setEstado("falla"); });
    return () => { vivo = false; };
  }, [inv]);

  return (
    <MarcoAcceso>
      <VidrioAhumado vista={estado}>
        {estado === "cargando" ? <p role="status" className="py-16 text-center text-[15px] text-white/70">Abriendo el espacio de tu empresa…</p> : estado === "falla" ? (
          <>
            <TituloAcceso>No pudimos <strong className="font-semibold">abrir tu espacio.</strong></TituloAcceso>
            <p className={textoAcceso}>Revisa tu conexión e intenta de nuevo.</p>
            <button className={botonAcceso + " mt-7 w-full"} onClick={() => window.location.reload()}>Reintentar</button>
          </>
        ) : (
          <>
            <TituloAcceso>{empresa ? <>Esta invitación <strong className="font-semibold">es de otro correo.</strong></> : <>Aún no tienes <strong className="font-semibold">una invitación.</strong></>}</TituloAcceso>
            <p className={textoAcceso}>Entraste como <strong className="break-all font-medium text-white">{email}</strong>. {empresa ? "" : "Pide al administrador de tu empresa que invite a este correo. Si te invitaron con otro, sal y entra con ese."}</p>
            {err && <p role="alert" className={errorAcceso + " mt-4"}>{err}</p>}
            <div className="mt-7 flex flex-col gap-3">
              {empresa && <Link href="/inicio" className={botonAcceso + " w-full"}>Ir a mi inicio <Flecha /></Link>}
              {admin && <Link href="/consola" className={botonAcceso + " w-full"}>Ir a la consola mêtis <Flecha /></Link>}
              <button className={(empresa || admin ? botonSecundarioAcceso : botonAcceso) + " w-full"} onClick={() => signOut().then(() => window.location.assign("/login"))}>Entrar con otro correo</button>
            </div>
          </>
        )}
      </VidrioAhumado>
    </MarcoAcceso>
  );
}
