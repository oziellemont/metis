"use client";
/**
 * Vista pública de una versión revisada (D4). Lee con metis.pd_public(token): la base revisa caducidad y revocación,
 * cuenta la vista y nunca regresa las notas del presentador ni datos de contacto. Se arma con las mismas funciones puras.
 */
import { useEffect, useMemo, useState } from "react";
import { Play, Printer } from "lucide-react";
import { DeckPlayer } from "@/components/deck/DeckPlayer";
import { PrintDeck, printDeck } from "@/components/deck/PrintDeck";
import { SlideFrame } from "@/components/deck/DeckEditor";
import { commercialDeckOf, isToken, type ProspectDeckRow } from "@/lib/deck/commercial";
import { supabaseBrowser } from "@/lib/supabase/client";

type Pub = { ok: true } & Pick<ProspectDeckRow, "kind" | "n" | "title" | "lang" | "cutoff" | "snapshot" | "proposal" | "edits"> & { expires_at: string };
type State = { s: "loading" } | { s: "none" | "expired" | "error" } | { s: "ok"; d: Pub };

const TXT = {
  es: { present: "Presentar", pdf: "Descargar PDF", until: "Disponible hasta el", none: "Este enlace no existe", expired: "Este enlace ya no está disponible", noneT: "Revisa que la dirección esté completa.", expiredT: "Venció o fue retirado. Pide a tu contacto en mêtis uno nuevo.", error: "No pudimos abrir la presentación", errorT: "Intenta de nuevo en un momento.", loading: "Abriendo la presentación…" },
  en: { present: "Present", pdf: "Download PDF", until: "Available until", none: "This link does not exist", expired: "This link is no longer available", noneT: "Check that the address is complete.", expiredT: "It expired or was withdrawn. Ask your mêtis contact for a new one.", error: "We could not open the presentation", errorT: "Please try again in a moment.", loading: "Opening the presentation…" },
};

export function PublicDeck({ token }: { token: string }) {
  const [st, setSt] = useState<State>({ s: "loading" });
  const [play, setPlay] = useState(false);
  const [box, setBox] = useState(0);

  useEffect(() => {
    if (!isToken(token)) { setSt({ s: "none" }); return; }
    const sb = supabaseBrowser();
    if (!sb) { setSt({ s: "error" }); return; }
    sb.schema("metis").rpc("pd_public", { p_token: token }).then(({ data, error }) => {
      if (error || !data) { setSt({ s: "error" }); return; }
      const j = data as { ok: boolean; reason?: string };
      if (!j.ok) { setSt({ s: j.reason === "expired" ? "expired" : "none" }); return; }
      setSt({ s: "ok", d: data as Pub });
    }, () => setSt({ s: "error" }));
  }, [token]);

  const deck = useMemo(() => (st.s === "ok" ? commercialDeckOf({ ...st.d, id: "link" }) : null), [st]);
  const lang = st.s === "ok" ? st.d.lang : typeof navigator !== "undefined" && navigator.language?.startsWith("en") ? "en" : "es";
  const t = TXT[lang];

  if (st.s !== "ok" || !deck) {
    const [h, p] = st.s === "loading" ? [t.loading, ""] : st.s === "expired" ? [t.expired, t.expiredT] : st.s === "none" ? [t.none, t.noneT] : [t.error, t.errorT];
    return (
      <main className="min-h-screen bg-[#0E1030] text-white flex items-center justify-center px-6">
        <div className="max-w-md text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-horizontal-blanco-mono.svg" alt="mêtis" className="mx-auto h-8" />
          <h1 className="mt-8 text-2xl font-semibold">{h}</h1>
          {p && <p className="mt-2 text-white/70">{p}</p>}
        </div>
      </main>
    );
  }

  const until = new Date(st.d.expires_at).toLocaleDateString(lang === "en" ? "en-US" : "es-MX", { day: "numeric", month: "long", year: "numeric" });
  return (
    <main className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-5 py-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-horizontal.svg" alt="mêtis" className="h-6" />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{deck.name}</div>
          <div className="text-[12px] text-slate-500">{t.until} {until}</div>
        </div>
        <button className="btn-ghost !py-1.5 text-sm" onClick={() => printDeck(deck.name)}><Printer size={14} /> {t.pdf}</button>
        <button className="btn-primary !py-1.5 text-sm" onClick={() => setPlay(true)}><Play size={14} /> {t.present}</button>
      </header>
      <div className="mx-auto max-w-4xl space-y-6 p-5" ref={(el) => { if (el && el.clientWidth - 40 !== box) setBox(el.clientWidth - 40); }} style={{ ["--deck-scale" as string]: String((box || 800) / 1280) }}>
        {deck.slides.map((s, i) => <SlideFrame key={i} s={s} n={i} />)}
      </div>
      {play && <DeckPlayer deck={deck} onExit={() => setPlay(false)} onPrint={() => printDeck(deck.name)} />}
      <PrintDeck deck={deck} />
    </main>
  );
}
