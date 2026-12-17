"use client";
import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { Dropdown } from "@/components/ui/motion";
import { CONTENIDO, type InteresId } from "./contenido";
import type { Idioma } from "./idioma";
import { TAMANOS } from "@/lib/contacto";
import { CONTACT_EMAIL } from "@/lib/site";

const campo = "w-full border-0 border-b border-slate-300 bg-transparent px-0 py-3 text-[16px] text-ink placeholder:text-slate-400 focus:border-indigo focus:outline-none focus:ring-0 transition-colors";
const etiqueta = "block text-[13px] font-medium text-slate-600";

/** Etiquetas visibles en inglés; el valor que se envía sigue siendo el de TAMANOS. */
const TAMANOS_EN = ["Fewer than 50", "50 to 200", "201 to 500", "501 to 1,500", "More than 1,500"];

const T = {
  es: {
    revisa: "Revisa los campos marcados.", fallo: `No pudimos enviar tu mensaje. Escríbenos a ${CONTACT_EMAIL}.`,
    gracias: "Gracias.", recibimos: "Recibimos tu mensaje.", respuesta: "Te responderemos en un plazo de dos días hábiles al correo que nos compartiste.",
    ayuda: "¿En qué te podemos ayudar?", nombre: "Nombre", correo: "Correo de trabajo", empresa: "Empresa", puesto: "Puesto", opcional: "(opcional)",
    tamano: "Número de colaboradores", selecciona: "Selecciona una opción", reto: "Cuéntanos tu reto", placeholder: "Dónde está hoy tu empresa y hacia dónde quieres llevarla.",
    enviando: "Enviando", enviar: "Enviar mensaje", privacidad: "Usaremos tus datos sólo para responderte. No los compartimos con nadie.",
    errores: {} as Record<string, string>,
  },
  en: {
    revisa: "Please check the highlighted fields.", fallo: `We couldn’t send your message. Please email us at ${CONTACT_EMAIL}.`,
    gracias: "Thank you.", recibimos: "Your message has been received.", respuesta: "We’ll respond within two business days at the email address you provided.",
    ayuda: "How can we help?", nombre: "Name", correo: "Work email", empresa: "Company", puesto: "Role", opcional: "(optional)",
    tamano: "Company size", selecciona: "Select an option", reto: "Tell us about your challenge", placeholder: "Where your organization stands today and where you want to take it.",
    enviando: "Sending", enviar: "Send message", privacidad: "We’ll use your information only to respond to you. We never share it with third parties.",
    errores: { nombre: "Please enter your name.", correo: "Please enter a valid email.", empresa: "Please enter your company name.", mensaje: "Please tell us a bit more (at least 10 characters)." } as Record<string, string>,
  },
};

export function FormularioContacto({ interesInicial, idioma = "es" }: { interesInicial: InteresId; idioma?: Idioma }) {
  const t = T[idioma];
  const [interes, setInteres] = useState<InteresId>(interesInicial);
  const [estado, setEstado] = useState<"listo" | "enviando" | "enviado">("listo");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState("");
  const [tamano, setTamano] = useState("");

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEstado("enviando"); setErrores({}); setGeneral("");
    const datos = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const r = await fetch("/api/contacto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...datos, interes, idioma }) });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; errores?: Record<string, string>; error?: string };
      if (r.ok && j.ok) { setEstado("enviado"); return; }
      // El servidor responde en español; en inglés se traducen los errores por campo.
      const errs = j.errores ?? {};
      setErrores(idioma === "en" ? Object.fromEntries(Object.keys(errs).map((k) => [k, t.errores[k] ?? errs[k]])) : errs);
      setGeneral(j.errores ? t.revisa : idioma === "en" ? t.fallo : j.error ?? t.fallo);
    } catch {
      setGeneral(t.fallo);
    }
    setEstado("listo");
  }

  if (estado === "enviado") {
    return (
      <div role="status" className="py-10">
        <p className="text-3xl font-light tracking-tight text-balance">{t.gracias} <strong className="font-semibold">{t.recibimos}</strong></p>
        <p className="mt-4 text-[17px] text-slate-600 leading-relaxed">{t.respuesta}</p>
      </div>
    );
  }

  const err = (k: string) => errores[k] ? <p id={`err-${k}`} className="mt-1.5 text-sm text-coral">{errores[k]}</p> : null;
  const aria = (k: string) => (errores[k] ? { "aria-invalid": true, "aria-describedby": `err-${k}` } : {});

  return (
    <form onSubmit={enviar} noValidate className="space-y-8">
      <fieldset>
        <legend className={etiqueta}>{t.ayuda}</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {CONTENIDO[idioma].intereses.map((i) => (
            <button key={i.id} type="button" aria-pressed={interes === i.id} onClick={() => setInteres(i.id)} className={"rounded-full border px-4 py-2 text-sm transition-colors " + (interes === i.id ? "border-ink bg-ink text-white" : "border-slate-300 text-slate-700 hover:border-ink")}>{i.label}</button>
          ))}
        </div>
      </fieldset>
      <div className="grid sm:grid-cols-2 gap-x-8 gap-y-8">
        <div><label htmlFor="nombre" className={etiqueta}>{t.nombre}</label><input id="nombre" name="nombre" autoComplete="name" required className={campo} {...aria("nombre")} />{err("nombre")}</div>
        <div><label htmlFor="correo" className={etiqueta}>{t.correo}</label><input id="correo" name="correo" type="email" autoComplete="email" required className={campo} {...aria("correo")} />{err("correo")}</div>
        <div><label htmlFor="empresa" className={etiqueta}>{t.empresa}</label><input id="empresa" name="empresa" autoComplete="organization" required className={campo} {...aria("empresa")} />{err("empresa")}</div>
        <div><label htmlFor="puesto" className={etiqueta}>{t.puesto} <span className="font-normal text-slate-400">{t.opcional}</span></label><input id="puesto" name="puesto" autoComplete="organization-title" className={campo} /></div>
        <div className="sm:col-span-2"><label htmlFor="tamano" className={etiqueta}>{t.tamano} <span className="font-normal text-slate-400">{t.opcional}</span></label>
          <Dropdown id="tamano" name="tamano" label={t.tamano} className={campo} placeholder={t.selecciona} value={tamano} onChange={setTamano} options={TAMANOS.map((x, i) => ({ value: x, label: idioma === "en" ? TAMANOS_EN[i] : x }))} />
        </div>
        <div className="sm:col-span-2"><label htmlFor="mensaje" className={etiqueta}>{t.reto}</label><textarea id="mensaje" name="mensaje" rows={4} required className={campo + " resize-y"} placeholder={t.placeholder} {...aria("mensaje")} />{err("mensaje")}</div>
      </div>
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden"><label htmlFor="sitio">No llenar</label><input id="sitio" name="sitio" tabIndex={-1} autoComplete="off" /></div>
      {general && <p role="alert" className="text-sm text-coral">{general}</p>}
      <div className="flex flex-wrap items-center gap-6">
        <button type="submit" disabled={estado === "enviando"} className="group inline-flex items-center gap-2 rounded-full bg-ink text-white px-7 py-3.5 text-[15px] font-medium hover:bg-indigo transition-colors disabled:opacity-60">
          {estado === "enviando" ? <><Loader2 size={16} className="animate-spin" /> {t.enviando}</> : <>{t.enviar} <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" /></>}
        </button>
        <p className="text-xs text-slate-500 max-w-sm">{t.privacidad}</p>
      </div>
    </form>
  );
}
