"use client";
/**
 * Paquete de alineación (P1b, etapa Align): catálogo de indicadores, alcances con Owner y fuente del dato,
 * y scorecards en borrador por persona. El consultor lo arma aquí; el cliente lo valida; al publicarse,
 * la base lo escribe en el portal con el motor actual (cw_publish), sin duplicar ni borrar.
 */
import { useEffect, useMemo, useState } from "react";
import { Check, Download, Plus, X } from "lucide-react";
import { useConsulting } from "@/components/consulting/Gate";
import { db, run, type Version } from "@/lib/consulting/api";
import {
  alignmentErrors, asAlignment, DIR_LABEL, elementFromPortal, elName, isNew, measurable, newKey, PERIOD_LABEL, person,
  removeElement, removeScope, scName, scorecardFromPortal, TYPE_LABEL, weightSum,
  type AlElement, type AlItem, type Alignment, type AlScorecard, type OfficialAlignment, type Period,
} from "@/lib/consulting/align";
import { Empty } from "./kit";

/** Lo vigente del portal para el encargo (también lo puede leer quien valida). */
export function useOfficialAlignment(eng: string | null, year: number | null) {
  const { sb } = useConsulting();
  return useOfficialAlignmentWith(sb, eng, year);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useOfficialAlignmentWith(sb: any, eng: string | null, year: number | null) {
  const [off, setOff] = useState<OfficialAlignment | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!sb || !eng) return;
    run<OfficialAlignment>(db(sb).rpc("cw_official_alignment", year ? { p_eng: eng, p_year: year } : { p_eng: eng }))
      .then((r) => { if (r.ok) { setOff(r.data); setErr(""); } else setErr(r.error); });
  }, [sb, eng, year]);
  return { off, err };
}

const num = (s: string): number | null => {
  const t = s.replace(/,/g, ".").trim();
  if (t === "" || t === "-") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

function NumInput({ value, onChange, label, w = "!w-24" }: { value: number | null; onChange: (n: number | null) => void; label: string; w?: string }) {
  const [txt, setTxt] = useState(value == null ? "" : String(value));
  useEffect(() => { if (num(txt) !== value) setTxt(value == null ? "" : String(value)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [value]);
  return <input className={"input !py-1 !px-2 text-[13px] tabular-nums text-right " + w} inputMode="decimal" aria-label={label} value={txt}
    onChange={(e) => { setTxt(e.target.value); onChange(num(e.target.value)); }} />;
}

const sel = "input !py-1 !px-2 text-[13px]";

export function AlignmentEditor({ eng, v, editable, onSave }: { eng: string; v: Version; editable: boolean; onSave: (c: Record<string, unknown>) => Promise<boolean> }) {
  const init = asAlignment(v.content);
  const [a, setA] = useState<Alignment>(init);
  const { off, err } = useOfficialAlignment(eng, a.year);
  useEffect(() => { setA(asAlignment(v.content)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [v.id, v.updated_at]);
  useEffect(() => { if (off && a.year == null) setA((x) => ({ ...x, year: off.year })); }, [off, a.year]);
  const errs = useMemo(() => alignmentErrors(a, off), [a, off]);

  if (!editable) return <AlignmentRead a={a} off={off} />;
  if (err) return <p className="text-sm text-coral">{/0034|could not find|does not exist/i.test(err) ? "Falta correr la migración 0034 en Supabase para usar el paquete de alineación." : err}</p>;
  if (!off) return <div className="text-sm text-slate-500">Cargando lo vigente del portal…</div>;

  const set = (patch: Partial<Alignment>) => setA({ ...a, ...patch });
  const setEl = (i: number, p: Partial<AlElement>) => set({ elements: a.elements.map((e, j) => (j === i ? { ...e, ...p } : e)) });
  const allKeys = [...a.elements.map((e) => e.key), ...a.scopes.map((s) => s.key)];
  const inPkg = new Set(a.elements.map((e) => e.key));
  const elOptions = [...a.elements.filter((e) => isNew(e.key)).map((e) => ({ id: e.key, name: e.name || "(sin nombre)" })), ...off.elements.map((e) => ({ id: e.id, name: elName(a, off, e.id) }))];
  const scOptions = [...off.scopes.map((s) => ({ id: s.id, name: s.name })), ...a.scopes.map((s) => ({ id: s.key, name: s.name || "(sin nombre)" }))];
  const pairs = measurable(a, off);
  const people = off.people;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 text-[13px]">
        <label className="flex items-center gap-2"><span className="text-slate-500">Año de los scorecards</span>
          <NumInput value={a.year} onChange={(n) => set({ year: n })} label="Año" w="!w-20" /></label>
        <span className="text-slate-400">Todo se publica al portal con el motor actual. Publicar nunca borra: los scorecards quedan en borrador para su flujo normal de aprobación.</span>
      </div>

      {/* 1 · Catálogo */}
      <Block n={1} title="Catálogo de indicadores" hint="Indicadores nuevos, o ajustes a uno vigente (se actualiza, no se duplica). Unidad y LAE vienen del portal.">
        {a.elements.length === 0 && <Empty>Sin indicadores en el paquete.</Empty>}
        <div className="space-y-2">
          {a.elements.map((e, i) => (
            <div key={e.key} className="grid gap-2 lg:grid-cols-[1.5fr_1fr_80px_90px_110px_90px_auto] items-center">
              <input className={sel} value={e.name} maxLength={200} placeholder="Nombre del indicador" aria-label="Nombre del indicador" onChange={(x) => setEl(i, { name: x.target.value })} />
              <select className={sel} value={e.lae_id} aria-label="LAE" onChange={(x) => setEl(i, { lae_id: x.target.value })}>
                <option value="">LAE…</option>{off.laes.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
              <select className={sel} value={e.unit} aria-label="Unidad" onChange={(x) => setEl(i, { unit: x.target.value })}>
                <option value="">Unidad</option>{off.units.map((u) => <option key={u.symbol} value={u.symbol}>{u.symbol}</option>)}
              </select>
              <select className={sel} value={e.direction} aria-label="Dirección" onChange={(x) => setEl(i, { direction: x.target.value as AlElement["direction"] })}>
                {(["up", "down"] as const).map((d) => <option key={d} value={d}>{DIR_LABEL[d]}</option>)}
              </select>
              <select className={sel} value={e.period} aria-label="Periodicidad" onChange={(x) => setEl(i, { period: x.target.value as Period })}>
                {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => <option key={p} value={p}>{PERIOD_LABEL[p]}</option>)}
              </select>
              <select className={sel} value={e.type} aria-label="Tipo" onChange={(x) => setEl(i, { type: x.target.value as AlElement["type"] })}>
                {(Object.keys(TYPE_LABEL) as AlElement["type"][]).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
              </select>
              <div className="flex items-center gap-1">
                {isNew(e.key) ? <span className="chip bg-mint-soft text-sob">nuevo</span> : <span className="chip bg-slate-100 text-slate-500" title="Ya existe en el portal: se actualiza">vigente</span>}
                <button className="p-1 text-slate-300 hover:text-coral" aria-label="Quitar indicador" onClick={() => setA(removeElement(a, e.key))}><X size={14} /></button>
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 mt-2">
          <button className="btn-ghost !py-1 text-xs" onClick={() => set({ elements: [...a.elements, { key: newKey("indicador", allKeys), name: "", lae_id: off.laes[0]?.id ?? "", type: "kpi", unit: off.units[0]?.symbol ?? "", direction: "up", period: "monthly" }] })}><Plus size={12} /> Indicador nuevo</button>
          {off.elements.some((e) => !inPkg.has(e.id)) && (
            <select className={sel + " !w-auto"} value="" aria-label="Ajustar un indicador vigente" onChange={(x) => { const el = elementFromPortal(off, x.target.value); if (el) set({ elements: [...a.elements, el] }); }}>
              <option value="">Ajustar uno vigente…</option>
              {off.elements.filter((e) => !inPkg.has(e.id)).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          )}
        </div>
      </Block>

      {/* 2 · Alcances y Owners */}
      <Block n={2} title="Alcances y Owners" hint="Dónde se mide cada indicador, quién es su Owner (el único que captura el dato) y de qué fuente sale. Un alcance superior debe ir antes que sus hijos.">
        <div className="label">Alcances nuevos</div>
        <div className="space-y-2">
          {a.scopes.map((s, i) => (
            <div key={s.key} className="grid gap-2 sm:grid-cols-[1.4fr_1fr_1fr_auto] items-center">
              <input className={sel} value={s.name} maxLength={120} placeholder="Nombre del alcance" aria-label="Nombre del alcance" onChange={(x) => set({ scopes: a.scopes.map((y, j) => (j === i ? { ...y, name: x.target.value } : y)) })} />
              <select className={sel} value={s.scope_type_id} aria-label="Tipo de alcance" onChange={(x) => set({ scopes: a.scopes.map((y, j) => (j === i ? { ...y, scope_type_id: x.target.value } : y)) })}>
                <option value="">Tipo…</option>{off.scope_types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <select className={sel} value={s.parent ?? ""} aria-label="Alcance superior" onChange={(x) => set({ scopes: a.scopes.map((y, j) => (j === i ? { ...y, parent: x.target.value || null } : y)) })}>
                <option value="">Sin superior</option>
                {off.scopes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                {a.scopes.slice(0, i).map((p) => <option key={p.key} value={p.key}>{p.name || "(sin nombre)"} · nuevo</option>)}
              </select>
              <button className="p-1 text-slate-300 hover:text-coral" aria-label="Quitar alcance" onClick={() => setA(removeScope(a, s.key))}><X size={14} /></button>
            </div>
          ))}
        </div>
        <button className="btn-ghost !py-1 text-xs mt-2" onClick={() => set({ scopes: [...a.scopes, { key: newKey("alcance", allKeys), name: "", scope_type_id: off.scope_types[0]?.id ?? "", parent: null }] })}><Plus size={12} /> Alcance nuevo</button>

        <div className="label mt-4">Owner y fuente por indicador y alcance</div>
        {a.owners.length === 0 && <Empty>Cada indicador nuevo necesita al menos un alcance con su Owner y su fuente.</Empty>}
        <div className="space-y-2">
          {a.owners.map((o, i) => {
            const cur = !isNew(o.element) && !isNew(o.scope) ? off.owners.find((x) => x.element_id === o.element && x.scope_id === o.scope) : undefined;
            const setO = (p: Partial<typeof o>) => set({ owners: a.owners.map((y, j) => (j === i ? { ...y, ...p } : y)) });
            return (
              <div key={i}>
                <div className="grid gap-2 lg:grid-cols-[1.2fr_1fr_1fr_1.3fr_auto] items-center">
                  <select className={sel} value={o.element} aria-label="Indicador" onChange={(x) => setO({ element: x.target.value })}>
                    <option value="">Indicador…</option>{elOptions.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                  </select>
                  <select className={sel} value={o.scope} aria-label="Alcance" onChange={(x) => setO({ scope: x.target.value })}>
                    <option value="">Alcance…</option>{scOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  <select className={sel} value={o.owner_id} aria-label="Owner" onChange={(x) => setO({ owner_id: x.target.value })}>
                    <option value="">Owner…</option>{people.map((p) => <option key={p.user_id} value={p.user_id}>{p.name ?? p.email}</option>)}
                  </select>
                  <input className={sel} value={o.source} maxLength={300} placeholder="Fuente del dato (sistema, reporte…)" aria-label="Fuente del dato" onChange={(x) => setO({ source: x.target.value })} />
                  <button className="p-1 text-slate-300 hover:text-coral" aria-label="Quitar Owner" onClick={() => set({ owners: a.owners.filter((_, j) => j !== i) })}><X size={14} /></button>
                </div>
                {cur && <p className="text-[11px] text-slate-400 mt-0.5">Ya existe en el portal (Owner: {person(off, cur.owner_id)}{cur.source ? ` · fuente: ${cur.source}` : ""}). Se actualiza, no se duplica.</p>}
              </div>
            );
          })}
        </div>
        <button className="btn-ghost !py-1 text-xs mt-2" onClick={() => set({ owners: [...a.owners, { element: "", scope: "", owner_id: "", source: "" }] })}><Plus size={12} /> Asignar Owner</button>
      </Block>

      {/* 3 · Scorecards */}
      <Block n={3} title="Scorecards por persona" hint="Pesos que suman 100 % y tres metas por indicador (mínimo, satisfactorio, sobresaliente). Se publican en borrador; la persona y su jefe siguen el flujo normal.">
        {a.scorecards.length === 0 && <Empty>Sin scorecards en el paquete.</Empty>}
        <div className="space-y-3">
          {a.scorecards.map((s, i) => (
            <ScorecardEditor key={s.user_id} s={s} a={a} off={off} pairs={pairs}
              onChange={(n) => set({ scorecards: a.scorecards.map((y, j) => (j === i ? n : y)) })}
              onFromPortal={() => setA(scorecardFromPortal(a, off, s.user_id))}
              onRemove={() => set({ scorecards: a.scorecards.filter((_, j) => j !== i) })} />
          ))}
        </div>
        {people.some((p) => !a.scorecards.some((s) => s.user_id === p.user_id)) && (
          <select className={sel + " !w-auto mt-2"} value="" aria-label="Agregar scorecard" onChange={(x) => x.target.value && setA(scorecardFromPortal(a, off, x.target.value))}>
            <option value="">Agregar scorecard de…</option>
            {people.filter((p) => !a.scorecards.some((s) => s.user_id === p.user_id)).map((p) => {
              const ps = off.year === a.year ? off.scorecards.find((x) => x.user_id === p.user_id) : undefined;
              return <option key={p.user_id} value={p.user_id} disabled={!!ps && !["draft", "changes_requested"].includes(ps.status)}>
                {p.name ?? p.email}{ps ? (["draft", "changes_requested"].includes(ps.status) ? " · ya tiene borrador (se parte de él)" : " · ya enviado en el portal") : ""}</option>;
            })}
          </select>
        )}
      </Block>

      {errs.length > 0 ? (
        <ul className="rounded-lg bg-amber-soft/60 px-3 py-2 text-[13px] text-amber-900 list-disc pl-7">{errs.slice(0, 12).map((e) => <li key={e}>{e}</li>)}{errs.length > 12 && <li>y {errs.length - 12} más…</li>}</ul>
      ) : <p className="text-[13px] text-sob flex items-center gap-1"><Check size={14} /> Cumple los criterios para enviarse a validación.</p>}
      <div className="flex justify-end"><button className="btn-primary !py-1.5 text-sm" onClick={() => onSave(a as unknown as Record<string, unknown>)}><Check size={14} /> Guardar borrador</button></div>
    </div>
  );
}

function Block({ n, title, hint, children }: { n: number; title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-100 p-3">
      <div className="flex items-baseline gap-2"><span className="chip bg-ink text-white">{n}</span><span className="text-sm font-semibold">{title}</span></div>
      <p className="text-[12px] text-slate-500 mt-1 mb-3">{hint}</p>
      {children}
    </div>
  );
}

function ScorecardEditor({ s, a, off, pairs, onChange, onFromPortal, onRemove }: {
  s: AlScorecard; a: Alignment; off: OfficialAlignment; pairs: { element: string; scope: string; label: string }[];
  onChange: (s: AlScorecard) => void; onFromPortal: () => void; onRemove: () => void;
}) {
  const sum = weightSum(s);
  const portal = off.year === a.year ? off.scorecards.find((x) => x.user_id === s.user_id) : undefined;
  const setItem = (i: number, p: Partial<AlItem>) => onChange({ ...s, items: s.items.map((y, j) => (j === i ? { ...y, ...p } : y)) });
  const taken = new Set(s.items.map((i) => `${i.element}|${i.scope}`));
  return (
    <div className="rounded-lg bg-slate-50 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold">{person(off, s.user_id)}</span>
        <span className={"chip " + (Math.abs(sum - 100) < 0.001 ? "bg-mint-soft text-sob" : "bg-amber-soft text-amber-800")}>{sum} %</span>
        {portal && <span className="chip bg-slate-100 text-slate-500">borrador en el portal</span>}
        <label className="flex items-center gap-1.5 text-[12px] text-slate-500 ml-auto">Aprueba
          <select className={sel + " !w-auto"} value={s.approver_id ?? ""} aria-label="Quién aprueba" onChange={(x) => onChange({ ...s, approver_id: x.target.value || null })}>
            <option value="">Su jefe en el portal</option>
            {off.people.filter((p) => p.user_id !== s.user_id).map((p) => <option key={p.user_id} value={p.user_id}>{p.name ?? p.email}</option>)}
          </select></label>
        {portal && <button className="btn-ghost !py-1 text-xs" onClick={onFromPortal} title="Reemplaza estos renglones por lo que el portal ya tiene"><Download size={12} /> Partir del portal</button>}
        <button className="p-1 text-slate-300 hover:text-coral" aria-label="Quitar scorecard" onClick={onRemove}><X size={14} /></button>
      </div>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead><tr className="text-[11px] text-slate-500 text-left">
            <th className="font-medium py-1">Indicador · alcance</th><th className="font-medium text-right">Peso %</th><th className="font-medium text-right">Mínimo</th><th className="font-medium text-right">Satisf.</th><th className="font-medium text-right">Sobresal.</th><th />
          </tr></thead>
          <tbody>
            {s.items.map((it, i) => (
              <tr key={i}>
                <td className="py-1 pr-2">
                  <select className={sel + " min-w-[200px]"} value={it.element && it.scope ? `${it.element}|${it.scope}` : ""} aria-label="Indicador y alcance"
                    onChange={(x) => { const [e, sc] = x.target.value.split("|"); setItem(i, { element: e ?? "", scope: sc ?? "" }); }}>
                    <option value="">Elige…</option>
                    {pairs.filter((p) => !taken.has(`${p.element}|${p.scope}`) || (p.element === it.element && p.scope === it.scope)).map((p) => <option key={`${p.element}|${p.scope}`} value={`${p.element}|${p.scope}`}>{p.label}</option>)}
                  </select>
                  {it.element && <span className="text-[11px] text-slate-400 ml-1">{elDirLabel(a, off, it.element)}</span>}
                </td>
                <td className="text-right"><NumInput value={it.weight} onChange={(n) => setItem(i, { weight: n })} label="Peso" w="!w-16" /></td>
                <td className="text-right"><NumInput value={it.min} onChange={(n) => setItem(i, { min: n })} label="Mínimo" /></td>
                <td className="text-right"><NumInput value={it.sat} onChange={(n) => setItem(i, { sat: n })} label="Satisfactorio" /></td>
                <td className="text-right"><NumInput value={it.out} onChange={(n) => setItem(i, { out: n })} label="Sobresaliente" /></td>
                <td><button className="p-1 text-slate-300 hover:text-coral" aria-label="Quitar renglón" onClick={() => onChange({ ...s, items: s.items.filter((_, j) => j !== i) })}><X size={13} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button className="btn-ghost !py-1 text-xs mt-1" disabled={pairs.length === 0} onClick={() => onChange({ ...s, items: [...s.items, { element: "", scope: "", weight: null, min: null, sat: null, out: null }] })}><Plus size={12} /> Indicador</button>
      {pairs.length === 0 && <span className="text-[11px] text-slate-400 ml-2">Primero asigna alcance y Owner a algún indicador.</span>}
    </div>
  );
}

function elDirLabel(a: Alignment, off: OfficialAlignment | null, r: string) {
  const d = a.elements.find((e) => e.key === r)?.direction ?? off?.elements.find((e) => e.id === r)?.direction;
  return d === "down" ? "↓ baja" : d === "up" ? "↑ sube" : "";
}

/** Lectura del paquete (versión enviada, validación del cliente). Con `off` muestra nombres vigentes; sin él, lo del paquete. */
export function AlignmentRead({ a, off }: { a: Alignment; off: OfficialAlignment | null }) {
  const n = a.elements.length + a.scopes.length + a.owners.length + a.scorecards.length;
  if (n === 0) return <Empty>Versión vacía.</Empty>;
  const lae = (id: string) => off?.laes.find((l) => l.id === id)?.name ?? "";
  const stype = (id: string) => off?.scope_types.find((t) => t.id === id)?.name ?? "";
  return (
    <div className="space-y-4 text-sm">
      {a.elements.length > 0 && (
        <div><div className="label">Catálogo de indicadores</div>
          <ul className="space-y-1">{a.elements.map((e) => (
            <li key={e.key} className="flex flex-wrap gap-x-2 items-baseline">
              <b>{e.name}</b>
              <span className="text-[12px] text-slate-500">{[lae(e.lae_id), e.unit, DIR_LABEL[e.direction]?.toLowerCase(), PERIOD_LABEL[e.period]?.toLowerCase()].filter(Boolean).join(" · ")}</span>
              {!isNew(e.key) && <span className="chip bg-slate-100 text-slate-500">ajuste a uno vigente</span>}
            </li>))}</ul></div>
      )}
      {a.scopes.length > 0 && (
        <div><div className="label">Alcances nuevos</div>
          <ul className="space-y-0.5">{a.scopes.map((s) => <li key={s.key}><b>{s.name}</b> <span className="text-[12px] text-slate-500">{stype(s.scope_type_id)}{s.parent ? ` · dentro de ${scName(a, off, s.parent)}` : ""}</span></li>)}</ul></div>
      )}
      {a.owners.length > 0 && (
        <div><div className="label">Owners y fuente del dato</div>
          <ul className="space-y-0.5">{a.owners.map((o, i) => <li key={i}><b>{elName(a, off, o.element)}</b> · {scName(a, off, o.scope)} — Owner: {person(off, o.owner_id)} <span className="text-slate-500">· fuente: {o.source}</span></li>)}</ul></div>
      )}
      {a.scorecards.length > 0 && (
        <div><div className="label">Scorecards {a.year} (se publican en borrador)</div>
          <div className="space-y-3">{a.scorecards.map((s) => (
            <div key={s.user_id} className="rounded-lg bg-slate-50 p-3">
              <div className="font-medium">{person(off, s.user_id)} <span className="text-[12px] text-slate-500 font-normal">· aprueba {s.approver_id ? person(off, s.approver_id) : "su jefe en el portal"} · {weightSum(s)} %</span></div>
              <table className="w-full text-[13px] mt-1"><thead><tr className="text-[11px] text-slate-500 text-left"><th className="font-medium">Indicador · alcance</th><th className="font-medium text-right">Peso</th><th className="font-medium text-right">Mín.</th><th className="font-medium text-right">Satisf.</th><th className="font-medium text-right">Sobresal.</th></tr></thead>
                <tbody>{s.items.map((it, i) => (
                  <tr key={i}><td className="py-0.5">{elName(a, off, it.element)} · {scName(a, off, it.scope)}</td>
                    <td className="text-right tabular-nums">{it.weight} %</td><td className="text-right tabular-nums">{it.min}</td><td className="text-right tabular-nums">{it.sat}</td><td className="text-right tabular-nums">{it.out}</td></tr>))}</tbody></table>
            </div>))}</div></div>
      )}
    </div>
  );
}
