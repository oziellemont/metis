"use client";
/** Se llega desde el correo «Restablece tu acceso», ya con la sesión que abre ese enlace. */
import { useEffect, useState } from "react";
import Link from "next/link";
import { MarcoAcceso, TituloAcceso, Flecha, botonAcceso, textoAcceso, errorAcceso } from "@/components/acceso/MarcoAcceso";
import { VidrioAhumado } from "@/components/acceso/VidrioAhumado";
import { CampoClave, ReglasClave, MS_CAJAS, MS_LISTO, pausa, type FaseClave } from "@/components/acceso/CampoClave";
import { currentEmail, updatePassword } from "@/lib/auth";
import { passwordProblem } from "@/lib/ceo/auth-routes";

export default function NuevaContrasena() {
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [clave, setClave] = useState("");
  const [fase, setFase] = useState<FaseClave>("quieto");
  const [err, setErr] = useState("");
  const ocupado = fase === "cajas" || fase === "listo";
  useEffect(() => { currentEmail().then(setEmail, () => setEmail(null)); }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ocupado) return;
    const p = passwordProblem(clave);
    if (p) { setErr(p); setFase("error"); return; }
    setErr(""); setFase("cajas");
    const [r] = await Promise.all([updatePassword(clave), pausa(MS_CAJAS)]);
    if (!r.ok) { setErr(r.error); setFase("error"); return; }
    setFase("listo");
    await pausa(MS_LISTO);
    window.location.assign("/unirme");
  };
  return (
    <MarcoAcceso>
      <VidrioAhumado vista={email === undefined ? "cargando" : email ? "nueva" : "vencido"}>
        {email === undefined ? <p role="status" className="py-16 text-center text-[15px] text-white/70">Un momento…</p> : email === null ? (
          <>
            <TituloAcceso>El enlace <strong className="font-semibold">ya venció.</strong></TituloAcceso>
            <p className={textoAcceso}>Pide uno nuevo en «¿Olvidaste tu contraseña?» y ábrelo en el mismo navegador.</p>
            <Link href="/login" className={botonAcceso + " mt-7 w-full"}>Ir a iniciar sesión <Flecha /></Link>
          </>
        ) : (
          <>
            <TituloAcceso>Elige tu <strong className="font-semibold">contraseña nueva.</strong></TituloAcceso>
            <p className={textoAcceso}>Para <strong className="break-all font-medium text-white">{email}</strong>. Con ella vas a entrar desde ahora.</p>
            <form onSubmit={submit} className="mt-7 space-y-5">
              <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
              <div><CampoClave id="clave" etiqueta="Contraseña nueva" nueva placeholder="Elige una contraseña" valor={clave} onChange={(v) => { setClave(v); if (fase === "error") setFase("quieto"); }} fase={fase} invalido={err ? "error-nueva" : undefined} /><ReglasClave valor={clave} /></div>
              {err && <p id="error-nueva" role="alert" className={errorAcceso}>{err}</p>}
              <button className={botonAcceso + " w-full"} disabled={ocupado}>{fase === "cajas" ? "Guardando…" : fase === "listo" ? "Listo" : <>Guardar y entrar <Flecha /></>}</button>
            </form>
          </>
        )}
      </VidrioAhumado>
    </MarcoAcceso>
  );
}
