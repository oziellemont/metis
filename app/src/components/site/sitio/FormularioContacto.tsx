"use client";
import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { INTERESES, type InteresId } from "./contenido";
import { TAMANOS } from "@/lib/contacto";
import { CONTACT_EMAIL } from "@/lib/site";

const campo = "w-full border-0 border-b border-slate-300 bg-transparent px-0 py-3 text-[16px] text-ink placeholder:text-slate-400 focus:border-indigo focus:outline-none focus:ring-0 transition-colors";
const etiqueta = "block text-[13px] font-medium text-slate-600";

export function FormularioContacto({ interesInicial }: { interesInicial: InteresId }) {
  const [interes, setInteres] = useState<InteresId>(interesInicial);
  const [estado, setEstado] = useState<"listo" | "enviando" | "enviado">("listo");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState("");

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEstado("enviando"); setErrores({}); setGeneral("");
    const datos = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const r = await fetch("/api/contacto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...datos, interes }) });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; errores?: Record<string, string>; error?: string };
      if (r.ok && j.ok) { setEstado("enviado"); return; }
      setErrores(j.errores ?? {});
      setGeneral(j.error ?? (j.errores ? "Revisa los campos marcados." : `No pudimos enviar tu mensaje. Escríbenos a ${CONTACT_EMAIL}.`));
    } catch {
      setGeneral(`No pudimos enviar tu mensaje. Escríbenos a ${CONTACT_EMAIL}.`);
    }
    setEstado("listo");
  }

  if (estado === "enviado") {
    return (
      <div role="status" className="py-10">
        <p className="text-3xl font-light tracking-tight">Gracias. <strong className="font-semibold">Recibimos tu mensaje.</strong></p>
        <p className="mt-4 text-[17px] text-slate-600 leading-relaxed">Te responderemos en un plazo de dos días hábiles al correo que nos compartiste.</p>
      </div>
    );
  }

  const err = (k: string) => errores[k] ? <p id={`err-${k}`} className="mt-1.5 text-sm text-coral">{errores[k]}</p> : null;
  const aria = (k: string) => (errores[k] ? { "aria-invalid": true, "aria-describedby": `err-${k}` } : {});

  return (
    <form onSubmit={enviar} noValidate className="space-y-8">
      <fieldset>
        <legend className={etiqueta}>¿En qué te podemos ayudar?</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {INTERESES.map((i) => (
            <button key={i.id} type="button" aria-pressed={interes === i.id} onClick={() => setInteres(i.id)} className={"rounded-full border px-4 py-2 text-sm transition-colors " + (interes === i.id ? "border-ink bg-ink text-white" : "border-slate-300 text-slate-700 hover:border-ink")}>{i.label}</button>
          ))}
        </div>
      </fieldset>
      <div className="grid sm:grid-cols-2 gap-x-8 gap-y-8">
        <div><label htmlFor="nombre" className={etiqueta}>Nombre</label><input id="nombre" name="nombre" autoComplete="name" required className={campo} {...aria("nombre")} />{err("nombre")}</div>
        <div><label htmlFor="correo" className={etiqueta}>Correo de trabajo</label><input id="correo" name="correo" type="email" autoComplete="email" required className={campo} {...aria("correo")} />{err("correo")}</div>
        <div><label htmlFor="empresa" className={etiqueta}>Empresa</label><input id="empresa" name="empresa" autoComplete="organization" required className={campo} {...aria("empresa")} />{err("empresa")}</div>
        <div><label htmlFor="puesto" className={etiqueta}>Puesto <span className="font-normal text-slate-400">(opcional)</span></label><input id="puesto" name="puesto" autoComplete="organization-title" className={campo} /></div>
        <div className="sm:col-span-2"><label htmlFor="tamano" className={etiqueta}>Número de colaboradores <span className="font-normal text-slate-400">(opcional)</span></label>
          <select id="tamano" name="tamano" defaultValue="" className={campo + " cursor-pointer"}><option value="">Selecciona una opción</option>{TAMANOS.map((t) => <option key={t} value={t}>{t}</option>)}</select>
        </div>
        <div className="sm:col-span-2"><label htmlFor="mensaje" className={etiqueta}>Cuéntanos tu reto</label><textarea id="mensaje" name="mensaje" rows={4} required className={campo + " resize-y"} placeholder="Dónde está hoy tu empresa y hacia dónde quieres llevarla." {...aria("mensaje")} />{err("mensaje")}</div>
      </div>
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden"><label htmlFor="sitio">No llenar</label><input id="sitio" name="sitio" tabIndex={-1} autoComplete="off" /></div>
      {general && <p role="alert" className="text-sm text-coral">{general}</p>}
      <div className="flex flex-wrap items-center gap-6">
        <button type="submit" disabled={estado === "enviando"} className="group inline-flex items-center gap-2 rounded-full bg-ink text-white px-7 py-3.5 text-[15px] font-medium hover:bg-indigo transition-colors disabled:opacity-60">
          {estado === "enviando" ? <><Loader2 size={16} className="animate-spin" /> Enviando</> : <>Enviar mensaje <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" /></>}
        </button>
        <p className="text-xs text-slate-500 max-w-sm">Usaremos tus datos sólo para responderte. No los compartimos con nadie.</p>
      </div>
    </form>
  );
}
