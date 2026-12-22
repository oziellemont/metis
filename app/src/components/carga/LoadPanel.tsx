"use client";
import { useState } from "react";
import clsx from "clsx";
import { Paperclip, Save, CheckCircle2, Lock, History, Calculator } from "lucide-react";
import { useMetis } from "@/lib/store";
import { Avatar, TrafficChip, Sparkline, RespChip } from "@/components/ui/primitives";
import { DIR, MONTHS, MONTHS_SHORT, RESP, TYPE } from "@/lib/labels";
import { traffic } from "@/lib/domain/scoring";
import { historyFor, periodStatus } from "@/lib/domain/periods";
import { formulaOf, FORMULA_OPS, describeFormula, readInputs } from "@/lib/domain/formulas";
import { projectProgress, tasksOf } from "@/lib/domain/projects";
import { groupSteps } from "@/lib/sessions/steps";

/**
 * Detalle y captura del dato de un elemento (antes vivía en «Carga mensual»; ahora se abre
 * desde Mi Scorecard con «Actualizar»). LoadPanel captura; CalcPanel sólo muestra los calculados.
 */
export function CalcPanel({ esId, month }: { esId: string; month: number }) {
  const s = useMetis();
  const es = s.esOf(esId);
  const el = s.elementOf(es.elementId);
  const sc = s.scopeOf(es.scopeId);
  const f = formulaOf(s.formulas, es.elementId);
  const r = s.results.find((x) => x.elementScopeId === es.id && x.month === month && x.year === s.year);
  const periodsOn = !!s.tenant.features?.periods;
  const closed = periodsOn && periodStatus(s.periodEvents, s.year, month).closed;
  const changes = periodsOn ? historyFor(s.resultHistory, es.id, s.year, month) : [];
  const inputs = f ? readInputs(f, es, s.elementScopes, s.results, s.year, month) : [];
  const series = Array.from({ length: 12 }, (_, m) => s.results.find((x) => x.elementScopeId === es.id && x.month === m + 1 && x.year === s.year)?.value ?? null);
  const ownerItem = s.scorecardItems.find((i) => i.elementScopeId === es.id && i.responsibility === "owner");
  const targets = ownerItem?.targets ?? { min: 0, sat: 0, out: 0 };
  const t = ownerItem ? traffic(r?.value ?? null, ownerItem.targets, el.direction) : "pending";
  const nameOf = (id: string) => s.elementOf(id).name;
  const missing = inputs.filter((x) => x.value === null);
  // proyecto con tareas: el avance sale de ellas (no de una fórmula)
  const tasks = !f && el.type === "project" ? tasksOf(s.commitments, el.id).filter((c) => c.status !== "cancelled") : [];
  const prog = tasks.length ? projectProgress(tasks, groupSteps(s.commitmentSteps ?? [])) : null;

  return (
    <div className="card p-6">
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <div className="text-xs text-slate-400 flex items-center gap-2">{TYPE[el.type]} · {sc.name} · <span className="chip bg-indigo-soft text-indigo"><Calculator size={11} className="mr-1" /> {prog ? "Se calcula con sus tareas" : "Calculado"}</span></div>
          <h2 className="text-lg font-semibold mt-1">{el.name}</h2>
          {f && <div className="text-xs text-slate-500 mt-1">{FORMULA_OPS[f.op].label}: {describeFormula(f, nameOf)}</div>}
        </div>
        {ownerItem && <Sparkline values={series} targets={targets} dir={el.direction} />}
      </div>

      <div className="mt-6 rounded-xl bg-slate-50 p-4">
        <div className="text-xs font-medium text-slate-500">Resultado de {MONTHS[month - 1]}</div>
        {r?.value != null ? (
          <div className="mt-1 flex items-center gap-3"><span className="text-2xl font-semibold tabular-nums">{s.fmt(r.value, el)}</span>{ownerItem && <TrafficChip t={t} />}</div>
        ) : (
          <div className="mt-1">
            <span className="chip bg-slate-100 text-slate-600 text-sm">Pendiente</span>
            <p className="mt-2 text-xs text-slate-500">{prog ? "Este mes aún no tiene avance registrado; se llena solo al moverse las tareas." : missing.length ? `Falta el dato de ${missing.map((x) => nameOf(x.input.elementId)).join(" y ")}. En cuanto se capture, este indicador se calcula solo.` : "No se puede calcular este mes (por ejemplo, una división entre cero)."}</p>
          </div>
        )}
      </div>

      {prog && (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500 mb-2">De dónde sale · {prog.done} de {prog.total} tareas cumplidas</div>
          <ul className="space-y-1.5">
            {tasks.map((c) => (
              <li key={c.id} className="flex items-baseline gap-2 text-sm">
                <span className={clsx("min-w-0 flex-1 truncate", c.status === "done" ? "text-slate-400" : "text-slate-700")}>{c.title}</span>
                <span className="text-xs text-slate-400">{s.userOf(c.ownerId).name.split(" ")[0]}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] text-slate-400">El avance del proyecto es el promedio de sus tareas: cumplida cuenta 100%; con subcompromisos, la parte hecha. Se actualiza solo en el mes en curso. {closed && "Este mes está cerrado, así que no se recalcula."}</p>
        </div>
      )}
      {!prog && <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-4">
        <div className="text-xs font-medium text-slate-500 mb-2">De dónde sale</div>
        <ul className="space-y-1.5">
          {inputs.map((x, i) => (
            <li key={i} className="flex items-baseline gap-2 text-sm">
              <span className="text-slate-700">{nameOf(x.input.elementId)}</span>
              <span className="text-xs text-slate-400">{x.input.scopeId ? s.scopeOf(x.input.scopeId).name : sc.name}</span>
              <span className="ml-auto tabular-nums">{!x.es ? <span className="text-xs text-slate-400">no se mide aquí</span> : x.value === null ? <span className="text-xs text-slate-400">sin dato</span> : s.fmt(x.value, s.elementOf(x.input.elementId))}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11px] text-slate-400">Se recalcula solo cada vez que cambia alguno de estos datos. Un dato que falta nunca cuenta como cero. {closed && "Este mes está cerrado, así que no se recalcula."}</p>
      </div>}

      <div className="mt-6">
        <div className="text-xs font-medium text-slate-500 mb-2">Historial {s.year}</div>
        <div className="grid grid-cols-12 gap-1">
          {series.map((v, i) => (
            <div key={i} className="text-center">
              <div className={clsx("h-8 rounded-md flex items-center justify-center text-[10px] font-medium", v === null ? "bg-slate-50 text-slate-300" : "bg-ink text-white")}>{v === null ? "·" : s.fmt(v, el).replace("%", "")}</div>
              <div className="text-[9px] text-slate-400 mt-0.5">{MONTHS_SHORT[i]}</div>
            </div>
          ))}
        </div>
      </div>

      {periodsOn && (
        <div className="mt-6 border-t border-slate-100 pt-5">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500"><History size={13} /> Cambios de {MONTHS[month - 1]}</div>
          {changes.length === 0 ? <p className="text-xs text-slate-400">Sin cambios registrados este mes.</p> : (
            <ol className="space-y-2">
              {changes.map((h) => (
                <li key={h.id} className="flex flex-wrap items-baseline gap-x-2 text-xs">
                  <span className="tabular-nums text-slate-400">{s.fmt(h.oldValue, el)}</span>
                  <span className="text-slate-300">→</span>
                  <span className="font-semibold tabular-nums text-ink">{s.fmt(h.newValue, el)}</span>
                  <span className="text-slate-500">· {h.source === "calc" ? "Cálculo automático" : h.source === "sync" ? "Integración (API)" : h.changedBy ? s.userOf(h.changedBy).name : "Sistema"}</span>
                  <span className="text-slate-400">· {new Date(h.changedAt).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

export function LoadPanel({ esId, month }: { esId: string; month: number }) {
  const s = useMetis();
  const es = s.esOf(esId);
  const el = s.elementOf(es.elementId);
  const sc = s.scopeOf(es.scopeId);
  const lae = s.laeOf(el.laeId);
  const existing = s.results.find((r) => r.elementScopeId === es.id && r.month === month && r.year === s.year);
  const ownerItem = s.scorecardItems.find((i) => i.elementScopeId === es.id && i.responsibility === "owner");
  const targets = ownerItem?.targets ?? { min: 0, sat: 0, out: 0 };
  const [value, setValue] = useState<string>(existing?.value?.toString() ?? "");
  const [log, setLog] = useState(existing?.log ?? "");
  const [saved, setSaved] = useState<null | number>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const periodsOn = !!s.tenant.features?.periods;
  const closed = periodsOn && periodStatus(s.periodEvents, s.year, month).closed;
  const changes = periodsOn ? historyFor(s.resultHistory, es.id, s.year, month) : [];

  const num = value === "" ? null : Number(value);
  const t = traffic(num, targets, el.direction);
  const contributors = s.scorecardItems.filter((i) => i.elementScopeId === es.id && i.responsibility === "contributor")
    .map((i) => s.userOf(s.scorecardOf(i.scorecardId).userId));
  const series = Array.from({ length: 12 }, (_, m) => s.results.find((r) => r.elementScopeId === es.id && r.month === m + 1 && r.year === s.year)?.value ?? null);

  const save = () => {
    if (num === null || Number.isNaN(num) || closed) return;
    const r = s.saveResult(es.id, month, num, log || undefined);
    if (r.blocked) { setBlocked(r.blocked); return; }
    setBlocked(null);
    setSaved(r.affected.length);
    setTimeout(() => setSaved(null), 4000);
  };

  return (
    <div className="card p-6">
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <div className="text-xs text-slate-400 flex items-center gap-2">{TYPE[el.type]} · {sc.name} · <RespChip r="owner" /></div>
          <h2 className="text-lg font-semibold mt-1">{el.name}</h2>
          <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full" style={{ background: lae.color }} />LAE · {lae.name} · {DIR[el.direction].long}</div>
          <div className="text-xs text-slate-400 mt-1">Fórmula: {el.formula}</div>
        </div>
        <Sparkline values={series} targets={targets} dir={el.direction} />
      </div>

      <div className="mt-6 grid sm:grid-cols-2 gap-4">
        <div>
          <label className="label">Valor real · {MONTHS[month - 1]} ({el.unit})</label>
          <div className="flex items-center gap-3">
            <input type="number" step="any" className="input !text-2xl !font-semibold !py-3 disabled:bg-slate-50 disabled:text-slate-500" disabled={closed} value={value} onChange={(e) => setValue(e.target.value)} placeholder="0" />
          </div>
          <div className="mt-2"><TrafficChip t={t} /></div>
        </div>
        <div className="rounded-xl bg-slate-50 p-4">
          <div className="text-xs font-medium text-slate-500 mb-2">Metas del periodo</div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><div className="text-[10px] text-slate-400">Mín</div><div className="font-semibold text-slate-400 tabular-nums">{s.fmt(targets.min, el)}</div></div>
            <div><div className="text-[10px] text-slate-400">Sat</div><div className="font-semibold text-slate-600 tabular-nums">{s.fmt(targets.sat, el)}</div></div>
            <div><div className="text-[10px] text-slate-400">Sob</div><div className="font-semibold text-ink tabular-nums">{s.fmt(targets.out, el)}</div></div>
          </div>
          <div className="mt-3 text-[11px] text-slate-400">Semáforo automático contra las tres metas según la dirección del elemento.</div>
        </div>
      </div>

      <div className="mt-4">
        <label className="label">Bitácora</label>
        <textarea className="input disabled:bg-slate-50 disabled:text-slate-500" disabled={closed} rows={3} placeholder="¿Qué pasó este mes? Causas, acciones, ayuda que necesitas…" value={log} onChange={(e) => setLog(e.target.value)} />
      </div>

      <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-4">
        <div className="text-xs font-medium text-slate-500 mb-2">Este dato alimenta a {contributors.length} {contributors.length === 1 ? RESP.contributor.code : RESP.contributor.plural}</div>
        <div className="flex items-center gap-2 flex-wrap">
          {contributors.map((u) => <span key={u.id} className="inline-flex items-center gap-1.5 text-xs bg-slate-50 rounded-full pl-0.5 pr-2 py-0.5"><Avatar initials={u.initials} size="sm" />{u.name}</span>)}
          {contributors.length === 0 && <span className="text-xs text-slate-400">Nadie está vinculado a este elemento todavía.</span>}
        </div>
        {contributors.length > 0 && <div className="mt-2 text-[11px] text-slate-400">Se actualizará en sus scorecards al guardar. Ellos no capturan nada.</div>}
      </div>

      <div className="mt-5 flex items-center gap-2">
        <button className="btn-ghost"><Paperclip size={14} /> Adjuntar evidencia</button>
        {closed
          ? <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-slate-500"><Lock size={13} /> Mes cerrado: sólo el administrador puede reabrirlo.</span>
          : <button className="btn-primary ml-auto" disabled={num === null || Number.isNaN(num)} onClick={save}><Save size={14} /> Guardar dato</button>}
      </div>
      {blocked && <div role="alert" className="mt-3 rounded-xl bg-coral/10 text-coral text-sm px-3 py-2">{blocked}</div>}
      {saved !== null && (
        <div className="mt-3 rounded-xl border border-slate-200 bg-white text-ink text-sm px-3 py-2 flex items-center gap-2"><CheckCircle2 size={16} /> Dato guardado. Se actualizó en {saved} scorecard{saved === 1 ? "" : "s"} ({RESP.owner.code} + {RESP.contributor.code}).</div>
      )}
      {existing?.loadedAt && <div className="mt-2 text-[11px] text-slate-400">Última carga: {new Date(existing.loadedAt).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}{existing.loadedBy && s.userOf(existing.loadedBy).id ? ` · por ${s.userOf(existing.loadedBy).name}` : ""}</div>}

      <div className="mt-6">
        <div className="text-xs font-medium text-slate-500 mb-2">Historial {s.year}</div>
        <div className="grid grid-cols-12 gap-1">
          {series.map((v, i) => { const tt = traffic(v, targets, el.direction); return (
            <div key={i} className="text-center">
              <div className={clsx("h-8 rounded-md flex items-center justify-center text-[10px] font-medium", tt === "pending" ? "bg-slate-50 text-slate-300" : tt === "minimum" ? "bg-slate-100 text-slate-500" : "bg-ink text-white")}>{v === null ? "·" : s.fmt(v, el).replace("%", "")}</div>
              <div className="text-[9px] text-slate-400 mt-0.5">{MONTHS_SHORT[i]}</div>
            </div>
          ); })}
        </div>
      </div>

      {periodsOn && (
        <div className="mt-6 border-t border-slate-100 pt-5">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500"><History size={13} /> Cambios de {MONTHS[month - 1]}</div>
          {changes.length === 0 ? (
            <p className="text-xs text-slate-400">Sin cambios registrados este mes. Cada captura o corrección queda aquí con quién la hizo y cuándo.</p>
          ) : (
            <ol className="space-y-2">
              {changes.map((h) => (
                <li key={h.id} className="flex flex-wrap items-baseline gap-x-2 text-xs">
                  <span className="tabular-nums text-slate-400">{s.fmt(h.oldValue, el)}</span>
                  <span className="text-slate-300">→</span>
                  <span className="font-semibold tabular-nums text-ink">{s.fmt(h.newValue, el)}</span>
                  <span className="text-slate-500">· {h.source === "calc" ? "Cálculo automático" : h.source === "sync" ? "Integración (API)" : h.changedBy ? s.userOf(h.changedBy).name : "Sistema"}</span>
                  <span className="text-slate-400">· {new Date(h.changedAt).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}</span>
                  {h.oldValue === h.newValue && h.newLog !== h.oldLog && <span className="chip bg-slate-100 text-slate-500 text-[10px]">bitácora</span>}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

/** Meses del año para capturar o corregir cualquiera sin salir de la página. */
export function MonthPicker({ month, current, onChange, isDone, isClosed }: { month: number; current: number; onChange: (m: number) => void; isDone: (m: number) => boolean; isClosed: (m: number) => boolean }) {
  return (
    <div className="mb-5 -mx-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
      <div role="tablist" aria-label="Mes que capturas" className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1">
        {MONTHS_SHORT.map((m, i) => {
          const n = i + 1;
          const on = n === month;
          const future = n > current;
          const locked = isClosed(n);
          return (
            <button key={m} role="tab" aria-selected={on} onClick={() => onChange(n)} title={`${MONTHS[i]}${n === current ? " · mes en curso" : ""}${isDone(n) ? " · completo" : ""}${locked ? " · cerrado" : ""}`}
              className={clsx("relative inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                on ? "bg-ink text-white" : future ? "text-slate-300 hover:bg-slate-50" : "text-slate-600 hover:bg-slate-100")}>
              {m}
              {locked && <Lock size={9} aria-label="cerrado" className={on ? "text-white/70" : "text-slate-400"} />}
              {n === current && !on && <span aria-hidden className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-indigo" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
