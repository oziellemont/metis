"use client";
/**
 * Índice de Alineación mêtis (/indice y /en/alignment-index).
 * Mismo lenguaje visual que el resto del sitio: portada con foto, títulos ligeros, líneas finas y listas numeradas.
 * La calificación siempre se calcula con questions.ts; el inglés sólo cambia los textos.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Dropdown } from "@/components/ui/motion";
import { DIMENSIONS, QUESTIONS, GAP_ADVICE, BENCHMARK, INDICE_VERSION, score, type Answers } from "@/lib/indice/questions";
import { DIMENSIONS_EN, QUESTIONS_EN, LEVELS_EN, GAP_ADVICE_EN, SIZES_EN, INDUSTRIES_EN } from "@/lib/indice/questions.en";
import { saveLead } from "@/lib/supabase/client";
import { Logo } from "@/components/ui/Logo";
import { Encabezado } from "@/components/site/sitio/Encabezado";
import { Pie } from "@/components/site/sitio/Pie";
import { Aparece } from "@/components/site/sitio/Aparece";
import { Portada, Etiqueta, Titulo } from "@/components/site/sitio/piezas";
import { RUTAS, type Idioma } from "@/components/site/sitio/idioma";
import { CONTACT_EMAIL } from "@/lib/site";

type Step = "intro" | "quiz" | "lead" | "result";
interface Lead { name: string; email: string; company: string; title: string; size: string; industry: string; city: string; consent: boolean }
const SIZES = ["15-60", "61-300", "301-1500", "1500+"];
const INDUSTRIES = ["Manufactura", "Distribución y logística", "Retail", "Servicios profesionales", "Salud privada", "Construcción", "Agroindustria", "Tecnología", "Otra"];

const T = {
  es: {
    etiqueta: "Índice de Alineación",
    titulo: <>¿Qué tan alineada está tu empresa <strong className="font-semibold">con su estrategia?</strong></>,
    texto: "Mide qué tan conectada está la estrategia con lo que hace cada persona el lunes por la mañana. Al terminar recibes tu índice de 0 a 100, tus cinco dimensiones y la primera brecha que conviene cerrar.",
    empezar: "Empezar el diagnóstico",
    datos: [[String(QUESTIONS.length), "preguntas"], ["6", "minutos"], ["Gratis", "sin compromiso"]] as [string, string][],
    mide: "Qué mide", mideTitulo: <>Cinco dimensiones que separan a una empresa alineada <strong className="font-semibold">de una que sólo tiene un plan.</strong></>,
    consejo: "Respóndelo pensando en cómo opera hoy tu empresa, no en cómo debería operar.",
    alt: "Cumbre nevada bajo un cielo morado",
    pregunta: (n: number, t: number) => `Pregunta ${n} de ${t}`, dimension: "Dimensión", salir: "Salir",
    anterior: "Anterior", siguiente: "Siguiente", verResultado: "Ver mi resultado",
    respondidas: (n: number, t: number) => `${n} de ${t} preguntas respondidas`,
    casiListo: "Casi listo", leadTitulo: <>¿A nombre de quién <strong className="font-semibold">preparamos tu resultado?</strong></>,
    leadTexto: "Lo ves en pantalla en cuanto termines y lo puedes descargar en PDF.",
    nombre: "Nombre", correo: "Correo de trabajo", empresa: "Empresa", cargo: "Cargo", cargoPh: "Dirección General, Planeación…",
    colaboradores: "Colaboradores", industria: "Industria", ciudad: "Ciudad", ciudadPh: "Monterrey", opcional: "(opcional)",
    acepto: "Acepto que mêtis me contacte para revisar mis resultados y conozco el aviso de privacidad.",
    calculando: "Calculando…", verIndice: "Ver mi Índice de Alineación",
    resultado: "Resultado", esta: "está", de100: "de 100",
    agendar: "Agendar revisión sin costo", pdf: "Descargar PDF",
    porDimension: "Por dimensión", dimTitulo: <>Dónde estás fuerte <strong className="font-semibold">y dónde se abre la brecha.</strong></>,
    referencia: (s: string, b: number) => `Referencia para empresas de ${s} colaboradores: ${b}`,
    arriba: (n: number) => `Tu índice está ${n} puntos arriba de la referencia.`, abajo: (n: number) => `Tu índice está ${n} puntos abajo de la referencia.`,
    marca: "Referencia", brecha: "Primera brecha a cerrar", recomendacion: "Recomendación mêtis", fase: "Fase de entrada sugerida", siguientePaso: "Siguiente paso",
    siguienteTexto: (e: string) => `Revisemos estos resultados juntos en 30 minutos, sin costo. Te mostramos cómo se vería la estrategia de ${e} dentro de mêtis.`,
    nota: "El Índice de Alineación es una autoevaluación. El Diagnóstico de Alineación mêtis lo complementa con entrevistas al equipo directivo y revisión de indicadores reales.",
    demoLocal: "Modo demo: el resultado se guardó sólo en este navegador.",
    verDemo: "¿Quieres ver cómo funciona la plataforma?", entrarDemo: "Entra a la demo",
    fecha: "es-MX",
  },
  en: {
    etiqueta: "mêtis Alignment Index",
    titulo: <>How aligned is your organization <strong className="font-semibold">with its strategy?</strong></>,
    texto: "Measure how closely your strategy is connected to what every person does on Monday morning. When you finish, you’ll receive your alignment score from 0 to 100, your results across five dimensions, and the first gap to close.",
    empezar: "Start the assessment",
    datos: [[String(QUESTIONS.length), "questions"], ["6", "minutes"], ["Free", "no obligation"]] as [string, string][],
    mide: "What we measure", mideTitulo: <>Five dimensions that separate an aligned organization <strong className="font-semibold">from one that simply has a plan.</strong></>,
    consejo: "Answer based on how your organization actually operates today, not how it should.",
    alt: "Snow-capped peak under a purple sky",
    pregunta: (n: number, t: number) => `Question ${n} of ${t}`, dimension: "Dimension", salir: "Exit",
    anterior: "Back", siguiente: "Next", verResultado: "See my results",
    respondidas: (n: number, t: number) => `${n} of ${t} questions answered`,
    casiListo: "Almost done", leadTitulo: <>Who should we <strong className="font-semibold">prepare your results for?</strong></>,
    leadTexto: "Your results will appear on screen as soon as you finish, and you can download them as a PDF.",
    nombre: "Full name", correo: "Work email", empresa: "Company", cargo: "Job title", cargoPh: "CEO, Head of Strategy, Planning Director…",
    colaboradores: "Company size", industria: "Industry", ciudad: "City", ciudadPh: "Monterrey", opcional: "(optional)",
    acepto: "I agree to be contacted by mêtis to review my results, and I have read the privacy notice.",
    calculando: "Calculating…", verIndice: "See my Alignment Index",
    resultado: "Results", esta: "is", de100: "out of 100",
    agendar: "Schedule a complimentary review", pdf: "Download PDF",
    porDimension: "By dimension", dimTitulo: <>Where you are strong, <strong className="font-semibold">and where the gaps are.</strong></>,
    referencia: (s: string, b: number) => `Benchmark for companies with ${s} employees: ${b}`,
    arriba: (n: number) => `Your score is ${n} points above the benchmark.`, abajo: (n: number) => `Your score is ${n} points below the benchmark.`,
    marca: "Benchmark", brecha: "First gap to close", recomendacion: "mêtis recommendation", fase: "Suggested entry phase", siguientePaso: "Next step",
    siguienteTexto: (e: string) => `Let’s review these results together in a complimentary 30-minute session. We’ll show you what ${e}’s strategy would look like in mêtis.`,
    nota: "The mêtis Alignment Index is a self-assessment. The mêtis Alignment Assessment builds on it with leadership interviews and a review of your actual KPIs.",
    demoLocal: "Demo mode: your results were saved in this browser only.",
    verDemo: "Want to see how the platform works?", entrarDemo: "Try the demo",
    fecha: "en-US",
  },
};

const campo = "w-full border-0 border-b border-slate-300 bg-transparent px-0 py-3 text-[16px] text-ink placeholder:text-slate-400 focus:border-indigo focus:outline-none focus:ring-0 transition-colors";
const etiquetaCampo = "block text-[13px] font-medium text-slate-600";

/** Botón redondo del sitio, como <button>. */
function Boton({ children, onClick, claro = false, type = "button", disabled = false }: { children: ReactNode; onClick?: () => void; claro?: boolean; type?: "button" | "submit"; disabled?: boolean }) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={"group inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-[15px] font-medium transition-colors disabled:opacity-60 " + (claro ? "bg-white text-ink hover:bg-indigo-soft" : "bg-ink text-white hover:bg-indigo")}>
      {children}<ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
    </button>
  );
}

export function IndiceWizard({ idioma = "es" }: { idioma?: Idioma }) {
  const t = T[idioma];
  const en = idioma === "en";
  const [step, setStep] = useState<Step>("intro");
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [lead, setLead] = useState<Lead>({ name: "", email: "", company: "", title: "", size: "61-300", industry: "Manufactura", city: "", consent: false });
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<"supabase" | "local" | null>(null);

  useEffect(() => { window.scrollTo({ top: 0 }); }, [step, i]);

  const dimTxt = (id: number) => (en ? DIMENSIONS_EN[id] : DIMENSIONS.find((d) => d.id === id)!);
  const q = QUESTIONS[i];
  const qTxt = q ? (en ? QUESTIONS_EN[q.id] : q) : null;
  const answered = Object.keys(answers).length;
  const result = useMemo(() => score(answers), [answers]);

  const pick = (v: number) => {
    setAnswers((a) => ({ ...a, [q.id]: v }));
    setTimeout(() => { if (i < QUESTIONS.length - 1) setI(i + 1); else setStep("lead"); }, 200);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const r = await saveLead({ ...lead, answers, score: result.total, level: result.level.name, dims: Object.fromEntries(result.dims.map((d) => [d.dim.short, d.pct])), source: en ? "indice-web-en" : "indice-web", indice_version: INDICE_VERSION });
    setMode(r.mode); setSaving(false); setStep("result");
  };

  const sobreFoto = step === "intro" || step === "result";

  /* ---------- Intro ---------- */
  if (step === "intro") return (
    <>
      <Encabezado sobreFoto />
      <main id="contenido">
        <Portada
          foto="/sitio/cumbre-nevada.webp"
          alt={t.alt}
          posicion="center 45%"
          etiqueta={t.etiqueta}
          titulo={t.titulo}
          texto={t.texto}
          acciones={<>
            <Boton claro onClick={() => setStep("quiz")}>{t.empezar}</Boton>
            <dl className="flex gap-8 sm:ml-6 text-white">
              {t.datos.map(([n, l]) => <div key={l}><dt className="sr-only">{l}</dt><dd className="text-2xl font-light tabular-nums leading-none">{n}</dd><dd className="mt-1 text-xs text-white/60">{l}</dd></div>)}
            </dl>
          </>}
        />
        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-24 lg:py-32 grid lg:grid-cols-[1fr_1.15fr] gap-14 lg:gap-24">
            <Aparece>
              <Etiqueta>{t.mide}</Etiqueta>
              <Titulo className="mt-5">{t.mideTitulo}</Titulo>
              <p className="mt-6 text-[17px] leading-relaxed text-slate-600">{t.consejo}</p>
              <div className="mt-10"><Boton onClick={() => setStep("quiz")}>{t.empezar}</Boton></div>
            </Aparece>
            <ol className="divide-y divide-slate-200 border-y border-slate-200">
              {DIMENSIONS.map((d, k) => (
                <Aparece key={d.id} como="li" retraso={k * 80} className="py-7 grid grid-cols-[3rem_1fr] gap-4">
                  <span className="text-sm text-indigo tabular-nums pt-1">{String(k + 1).padStart(2, "0")}</span>
                  <div><h3 className="text-xl font-medium">{dimTxt(d.id).name}</h3><p className="mt-2 text-[15px] leading-relaxed text-slate-600">{dimTxt(d.id).question}</p></div>
                </Aparece>
              ))}
            </ol>
          </div>
        </section>
      </main>
      <Pie idioma={idioma} />
    </>
  );

  /* ---------- Pregunta y datos: misma composición que Contacto ---------- */
  if (step === "quiz" || step === "lead") {
    const dimActual = step === "quiz" ? q.dim : 0;
    return (
      <>
        <Encabezado sobreFoto={sobreFoto} />
        <main id="contenido" className="bg-white pt-[72px]">
          <div className="grid lg:grid-cols-[0.9fr_1.1fr] min-h-[calc(100vh-72px)]">
            <aside className="relative isolate overflow-hidden bg-[#0E1030] text-white flex items-end min-h-[220px]">
              <Image src="/sitio/cordillera-alba.webp" alt="" fill priority sizes="(min-width: 1024px) 45vw, 100vw" className="-z-20 object-cover" style={{ objectPosition: "center 55%" }} />
              <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0E1030]/95 via-[#0E1030]/55 to-[#0E1030]/25" />
              <div className="w-full px-6 lg:px-14 pt-16 pb-10 lg:pb-16">
                <Etiqueta claro>{t.etiqueta}</Etiqueta>
                {step === "quiz" ? (
                  <>
                    <p className="mt-5 text-sm text-white/60">{t.dimension} {q.dim} / {DIMENSIONS.length}</p>
                    <h2 className="mt-1 text-3xl sm:text-4xl font-light leading-tight tracking-tight">{dimTxt(q.dim).name}</h2>
                    <p className="mt-3 max-w-md text-white/75 leading-relaxed hidden sm:block">{dimTxt(q.dim).question}</p>
                  </>
                ) : (
                  <>
                    <p className="mt-5 text-sm text-white/60">{t.casiListo}</p>
                    <h2 className="mt-1 text-3xl sm:text-4xl font-light leading-tight tracking-tight">{t.respondidas(answered, QUESTIONS.length)}</h2>
                  </>
                )}
                <ol aria-hidden className="mt-8 grid grid-cols-5 gap-2 max-w-md">
                  {DIMENSIONS.map((d) => {
                    const qs = QUESTIONS.filter((x) => x.dim === d.id);
                    const done = qs.filter((x) => answers[x.id] !== undefined).length;
                    return (
                      <li key={d.id}>
                        <div className="h-[2px] bg-white/20"><div className="h-full bg-white transition-all duration-500" style={{ width: `${(done / qs.length) * 100}%` }} /></div>
                        <div className={"mt-2 text-[11px] truncate " + (d.id === dimActual ? "text-white" : "text-white/50")}>{dimTxt(d.id).short}</div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </aside>

            <section className="px-6 lg:px-16 py-12 lg:py-16 flex items-center">
              {step === "quiz" && qTxt ? (
                <div className="w-full max-w-2xl">
                  <div className="flex items-center justify-between text-sm text-slate-500">
                    <span className="tabular-nums">{t.pregunta(i + 1, QUESTIONS.length)}</span>
                    <button type="button" onClick={() => setStep("intro")} className="hover:text-ink transition-colors">{t.salir}</button>
                  </div>
                  <div className="mt-3 h-px bg-slate-200"><div className="h-px bg-indigo transition-all duration-500" style={{ width: `${((i + 1) / QUESTIONS.length) * 100}%` }} /></div>
                  <h1 key={q.id} className="sitio-in mt-10 text-2xl sm:text-[1.9rem] font-light leading-snug tracking-tight text-ink">{qTxt.text}</h1>
                  <div role="radiogroup" aria-label={qTxt.text} className="mt-8 border-t border-slate-200">
                    {qTxt.options.map((o, v) => {
                      const sel = answers[q.id] === v;
                      return (
                        <button key={v} type="button" role="radio" aria-checked={sel} onClick={() => pick(v)} className={"group w-full text-left flex items-center gap-5 border-b border-slate-200 py-4 transition-colors " + (sel ? "text-ink" : "text-slate-700 hover:text-ink")}>
                          <span className={"h-8 w-8 shrink-0 rounded-full border text-xs tabular-nums grid place-items-center transition-colors " + (sel ? "bg-ink border-ink text-white" : "border-slate-300 text-slate-500 group-hover:border-ink")}>{sel ? <Check size={14} /> : v}</span>
                          <span className={"text-[16px] leading-snug " + (sel ? "font-medium" : "")}>{o}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-8 flex items-center justify-between">
                    <button type="button" disabled={i === 0} onClick={() => setI(i - 1)} className="inline-flex items-center gap-2 text-[15px] text-slate-600 hover:text-ink disabled:opacity-30 transition-colors"><ArrowLeft size={15} /> {t.anterior}</button>
                    {answers[q.id] !== undefined && i < QUESTIONS.length - 1 && <button type="button" onClick={() => setI(i + 1)} className="inline-flex items-center gap-2 text-[15px] font-medium text-ink"><span className="border-b border-current pb-0.5">{t.siguiente}</span> <ArrowRight size={15} /></button>}
                    {answers[q.id] !== undefined && i === QUESTIONS.length - 1 && <Boton onClick={() => setStep("lead")}>{t.verResultado}</Boton>}
                  </div>
                </div>
              ) : (
                <div className="w-full max-w-2xl">
                  <h1 className="text-3xl sm:text-4xl font-light leading-tight tracking-tight">{t.leadTitulo}</h1>
                  <p className="mt-4 text-[17px] text-slate-600">{t.leadTexto}</p>
                  <form className="mt-10 space-y-8" onSubmit={submit}>
                    <div className="grid sm:grid-cols-2 gap-x-8 gap-y-8">
                      <div><label htmlFor="ix-nombre" className={etiquetaCampo}>{t.nombre}</label><input id="ix-nombre" required autoComplete="name" className={campo} value={lead.name} onChange={(e) => setLead({ ...lead, name: e.target.value })} /></div>
                      <div><label htmlFor="ix-correo" className={etiquetaCampo}>{t.correo}</label><input id="ix-correo" required type="email" autoComplete="email" className={campo} value={lead.email} onChange={(e) => setLead({ ...lead, email: e.target.value })} /></div>
                      <div><label htmlFor="ix-empresa" className={etiquetaCampo}>{t.empresa}</label><input id="ix-empresa" required autoComplete="organization" className={campo} value={lead.company} onChange={(e) => setLead({ ...lead, company: e.target.value })} /></div>
                      <div><label htmlFor="ix-cargo" className={etiquetaCampo}>{t.cargo}</label><input id="ix-cargo" required autoComplete="organization-title" className={campo} value={lead.title} onChange={(e) => setLead({ ...lead, title: e.target.value })} placeholder={t.cargoPh} /></div>
                      <div><label htmlFor="ix-tamano" className={etiquetaCampo}>{t.colaboradores}</label><Dropdown id="ix-tamano" label={t.colaboradores} className={campo} value={lead.size} onChange={(v) => setLead({ ...lead, size: v })} options={SIZES.map((s) => ({ value: s, label: en ? SIZES_EN[s] : s }))} /></div>
                      <div><label htmlFor="ix-industria" className={etiquetaCampo}>{t.industria}</label><Dropdown id="ix-industria" label={t.industria} className={campo} value={lead.industry} onChange={(v) => setLead({ ...lead, industry: v })} search={false} options={INDUSTRIES.map((s) => ({ value: s, label: en ? INDUSTRIES_EN[s] : s }))} /></div>
                      <div className="sm:col-span-2"><label htmlFor="ix-ciudad" className={etiquetaCampo}>{t.ciudad} <span className="font-normal text-slate-400">{t.opcional}</span></label><input id="ix-ciudad" autoComplete="address-level2" className={campo} value={lead.city} onChange={(e) => setLead({ ...lead, city: e.target.value })} placeholder={t.ciudadPh} /></div>
                    </div>
                    <label className="flex items-start gap-3 text-sm text-slate-500 leading-relaxed"><input id="ix-acepto" type="checkbox" required checked={lead.consent} onChange={(e) => setLead({ ...lead, consent: e.target.checked })} className="mt-1 h-4 w-4 rounded border-slate-300 text-ink focus:ring-indigo/30" /> {t.acepto}</label>
                    <div className="flex flex-wrap items-center gap-6">
                      <Boton type="submit" disabled={saving}>{saving ? t.calculando : t.verIndice}</Boton>
                      <button type="button" onClick={() => { setStep("quiz"); setI(QUESTIONS.length - 1); }} className="inline-flex items-center gap-2 text-[15px] text-slate-600 hover:text-ink"><ArrowLeft size={15} /> {t.anterior}</button>
                    </div>
                  </form>
                </div>
              )}
            </section>
          </div>
        </main>
        <Pie idioma={idioma} />
      </>
    );
  }

  /* ---------- Resultado ---------- */
  const bench = BENCHMARK[lead.size] ?? 42;
  const nivel = en ? LEVELS_EN[result.level.min] : result.level;
  const consejos = en ? GAP_ADVICE_EN[result.weakest.dim.id] : GAP_ADVICE[result.weakest.dim.id];
  const fecha = new Date().toLocaleDateString(t.fecha, { dateStyle: "long" });
  const tamano = en ? SIZES_EN[lead.size] : lead.size;
  const empresa = lead.company || (en ? "Your company" : "Tu empresa");
  return (
    <>
      <Encabezado sobreFoto />
      <main id="contenido">
        {/* Encabezado sólo para el PDF */}
        <div className="solo-print px-2 pb-6 border-b border-slate-200">
          <Logo height={26} />
          <p className="mt-2 text-xs text-slate-500">{t.etiqueta} · {empresa} · {fecha}</p>
          <h1 className="mt-4 text-2xl font-light">{empresa} {t.esta} <strong className="font-semibold">{nivel.name.toLowerCase()}</strong> · {result.total}/100</h1>
          <p className="mt-2 text-sm text-slate-600">{nivel.reading}</p>
        </div>

        <section className="no-print relative isolate overflow-hidden bg-[#0E1030] text-white">
          <Image src="/sitio/cumbre-noche.webp" alt="" fill priority sizes="100vw" className="-z-20 object-cover" style={{ objectPosition: "center 65%" }} />
          <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0E1030]/95 via-[#0E1030]/60 to-[#0E1030]/35" />
          <div className="mx-auto max-w-7xl px-6 lg:px-10 pt-36 pb-16 lg:pb-20 grid lg:grid-cols-[1.4fr_1fr] gap-10 items-end">
            <div>
              <Aparece><div className="text-[12px] font-medium uppercase tracking-[0.22em] text-white/70">{t.etiqueta} · {fecha}</div></Aparece>
              <Aparece retraso={80}><h1 className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-light leading-[1.08] tracking-tight">{empresa} {t.esta} <strong className="font-semibold">{nivel.name.toLowerCase()}.</strong></h1></Aparece>
              <Aparece retraso={160}><p className="mt-6 max-w-2xl text-lg text-white/80 leading-relaxed">{nivel.reading}</p></Aparece>
              <Aparece retraso={240}>
                <div className="mt-9 flex flex-wrap items-center gap-4">
                  <Link href={`${RUTAS.contacto[idioma]}?interes=indice`} className="group inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-[15px] font-medium bg-white text-ink hover:bg-indigo-soft transition-colors">{t.agendar}<ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" /></Link>
                  <button type="button" onClick={() => window.print()} className="inline-flex items-center rounded-full px-6 py-3.5 text-[15px] font-medium border border-white/40 text-white hover:bg-white/10 transition-colors">{t.pdf}</button>
                </div>
              </Aparece>
            </div>
            <Aparece retraso={120} className="lg:justify-self-end lg:text-right">
              <div className="text-[7rem] sm:text-[9rem] font-extralight leading-none tabular-nums tracking-tight">{result.total}</div>
              <div className="mt-2 text-sm text-white/60">{t.de100}</div>
            </Aparece>
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-20 lg:py-28 grid lg:grid-cols-[1fr_1.3fr] gap-14 lg:gap-24">
            <Aparece>
              <Etiqueta>{t.porDimension}</Etiqueta>
              <Titulo className="mt-5">{t.dimTitulo}</Titulo>
              <p className="mt-6 text-[15px] leading-relaxed text-slate-600">{t.referencia(tamano, bench)}. {result.total >= bench ? t.arriba(result.total - bench) : t.abajo(bench - result.total)}</p>
            </Aparece>
            <ol className="border-t border-slate-300">
              {result.dims.map((d, k) => {
                const debil = d.dim.id === result.weakest.dim.id;
                return (
                  <Aparece key={d.dim.id} como="li" retraso={k * 70} className="py-6 border-b border-slate-200 grid grid-cols-[3rem_1fr] gap-4">
                    <span className="text-sm text-indigo tabular-nums pt-0.5">{String(k + 1).padStart(2, "0")}</span>
                    <div>
                      <div className="flex items-baseline justify-between gap-4">
                        <h3 className="text-lg font-medium">{dimTxt(d.dim.id).name}</h3>
                        <span className={"text-2xl font-light tabular-nums " + (debil ? "text-coral" : "text-ink")}>{d.pct}</span>
                      </div>
                      <div className="relative mt-3 h-[3px] bg-slate-100">
                        <div className={"absolute inset-y-0 left-0 " + (debil ? "bg-coral" : "bg-ink")} style={{ width: `${d.pct}%` }} />
                        <span aria-hidden title={t.marca} className="absolute -top-1.5 h-[15px] w-px bg-slate-400" style={{ left: `${bench}%` }} />
                      </div>
                    </div>
                  </Aparece>
                );
              })}
              <li className="pt-3 text-xs text-slate-400 flex items-center gap-2"><span aria-hidden className="inline-block h-3 w-px bg-slate-400" /> {t.marca}: {bench}</li>
            </ol>
          </div>
        </section>

        <section className="bg-canvas border-y border-slate-200/70">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-20 lg:py-28 grid lg:grid-cols-[1fr_1.3fr] gap-14 lg:gap-24">
            <Aparece>
              <Etiqueta>{t.brecha}</Etiqueta>
              <Titulo className="mt-5">{dimTxt(result.weakest.dim.id).name} <strong className="font-semibold">· {result.weakest.pct}/100</strong></Titulo>
              <p className="mt-6 text-[15px] leading-relaxed text-slate-600">{dimTxt(result.weakest.dim.id).question}</p>
            </Aparece>
            <ol className="divide-y divide-slate-200 border-y border-slate-200">
              {consejos.map((c, k) => (
                <Aparece key={c} como="li" retraso={k * 90} className="py-7 grid grid-cols-[3rem_1fr] gap-4">
                  <span className="text-sm text-indigo tabular-nums pt-1">{String(k + 1).padStart(2, "0")}</span>
                  <p className="text-[17px] leading-relaxed text-ink">{c}</p>
                </Aparece>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-7xl px-6 lg:px-10 py-20 lg:py-24 grid md:grid-cols-2 gap-10">
            <Aparece className="border-t border-slate-300 pt-6">
              <h3 className="text-xl font-medium">{t.recomendacion}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-slate-600">{nivel.recommendation}</p>
              <p className="mt-4 inline-flex flex-wrap items-center gap-2 text-[13px] text-slate-500">{t.fase}<span className="rounded-full bg-indigo-soft px-3 py-1 text-[13px] font-medium text-indigo">{nivel.phase}</span></p>
            </Aparece>
            <Aparece retraso={90} className="border-t border-slate-300 pt-6">
              <h3 className="text-xl font-medium">{t.siguientePaso}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-slate-600">{t.siguienteTexto(empresa)}</p>
              <div className="no-print mt-6 flex flex-wrap items-center gap-6">
                <Link href={`${RUTAS.contacto[idioma]}?interes=indice`} className="group inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-[15px] font-medium bg-ink text-white hover:bg-indigo transition-colors">{t.agendar}<ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" /></Link>
                <a href={`mailto:${CONTACT_EMAIL}`} className="text-[15px] text-ink border-b border-current pb-0.5">{CONTACT_EMAIL}</a>
              </div>
            </Aparece>
          </div>
          <div className="mx-auto max-w-7xl px-6 lg:px-10 pb-16 text-xs text-slate-400 flex flex-col sm:flex-row gap-3 sm:justify-between">
            <span>{t.nota}</span>
            <span className="no-print shrink-0">{t.verDemo} <Link href="/inicio" className="text-ink underline underline-offset-4">{t.entrarDemo}</Link></span>
          </div>
          {mode === "local" && <p className="no-print mx-auto max-w-7xl px-6 lg:px-10 pb-10 text-xs text-slate-400">{t.demoLocal}</p>}
        </section>
      </main>
      <Pie idioma={idioma} />
    </>
  );
}
