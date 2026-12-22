"use client";
/**
 * Store REAL de mêtis: lee y escribe en Supabase (schema `metis`) para la EMPRESA ACTIVA.
 *
 * Aislamiento por cliente ("portal"):
 *  - Cada fila de la base trae `tenant_id`. RLS en Postgres sólo deja leer/escribir filas de las
 *    empresas a las que pertenece el usuario; además hay candados (triggers) que impiden mezclar
 *    referencias entre empresas. La pantalla filtra por la empresa activa, pero la seguridad vive en la base.
 *  - Si alguien pertenece a varias empresas (p. ej. el consultor mêtis), elige el portal en el selector.
 *
 * Colaboración: todo cambio se guarda en la base y se replica a los compañeros con Supabase Realtime
 * (cada navegador conectado al mismo portal recarga los datos al recibir el aviso).
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { supabaseBrowser } from "./supabase/client";
import type { CommitmentEvent, CommitmentStep, ElementReview, Invitation, MetricFormula, Result, Scorecard, ScorecardItem } from "./domain/types";
import { calculatedEsIds, formulaError, recalcResults, wouldCycle } from "./domain/formulas";
import { MetisCtx, cleanReview, deriveHelpers, newId, type MetisStore, type StoreData, type TenantOption } from "./store-core";
import { EMPTY, REALTIME_TABLES, dbRoleFor, friendlyDbError, loadTenant, loadTenantList, randomToken, toDb } from "./portal-data";
import { ACTIVE_TENANT_KEY as ACTIVE_KEY } from "./auth";
import { approveDrafts } from "./sessions/logic";
import { diffEvents } from "./sessions/board";
import { canManagePeriods, changeFor, periodStatus, reopenReasonError } from "./domain/periods";
import { applyDeletion, deletionImpact, scopeTypeUsage } from "./domain/deletion";
import { LAE_MAX } from "@/lib/strategy/pillars";
import { autoProjectEsIds, canEditProject, sanitizeMechanisms, syncProjectResults } from "./domain/projects";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

// ---------------------------------------------------------------- proveedor
export function SupabaseMetisProvider({ children }: { children: ReactNode }) {
  const sb = useMemo(() => supabaseBrowser()!, []);
  const db = useMemo(() => sb.schema("metis"), [sb]);
  const now = new Date();
  const [data, setData] = useState<StoreData>(EMPTY);
  const [me, setMe] = useState<string>("");
  const [tenants, setTenants] = useState<TenantOption[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [isPlatformAdmin, setPlatformAdmin] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "no-tenant" | "error">("loading");
  const [loadError, setLoadError] = useState<string>("");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [pending, setPending] = useState(0);
  const [month, setMonth] = useState(now.getMonth() + 1);
  const dataRef = useRef(data);
  /** Última escritura de un elemento: la fórmula de un indicador nuevo espera a que el indicador exista. */
  const elementWrite = useRef<Promise<unknown>>(Promise.resolve());
  dataRef.current = data;

  // 1 · sesión + lista de empresas
  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: u } = await sb.auth.getUser();
      if (!alive) return;
      if (!u.user) { window.location.href = "/login"; return; }
      setMe(u.user.id);
      const [list, adm] = await Promise.all([loadTenantList(sb, u.user.id), db.rpc("is_platform_admin")]);
      if (!alive) return;
      setTenants(list);
      setPlatformAdmin(!adm.error && adm.data === true);
      if (!list.length) { setStatus("no-tenant"); return; }
      const url = new URLSearchParams(window.location.search).get("empresa");
      const saved = url || localStorage.getItem(ACTIVE_KEY);
      setActiveId(list.find((t) => t.id === saved)?.id ?? list[0].id);
    })().catch((e) => { setLoadError(String(e?.message ?? e)); setStatus("error"); });
    return () => { alive = false; };
  }, [sb, db]);

  // 2 · datos de la empresa activa
  const reload = useCallback(async (tenantId: string) => {
    try {
      const d = await loadTenant(sb, tenantId);
      setData(d);
      setStatus("ready");
    } catch (e: any) {
      // Si ya teníamos el portal abierto (refresco en segundo plano) no tiramos la pantalla: sólo avisamos.
      if (dataRef.current.tenant.id === tenantId) { setSyncError(`No se pudo actualizar: ${String(e?.message ?? e)}`); return; }
      setLoadError(String(e?.message ?? e));
      setStatus("error");
    }
  }, [sb]);

  useEffect(() => {
    if (!activeId) return;
    localStorage.setItem(ACTIVE_KEY, activeId);
    setStatus("loading");
    reload(activeId);
  }, [activeId, reload]);

  // 3 · tiempo real: cualquier cambio de un compañero en ESTA empresa refresca la vista
  useEffect(() => {
    if (!activeId) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const bump = () => { if (timer) clearTimeout(timer); timer = setTimeout(() => reload(activeId), 600); };
    const ch = sb.channel(`metis-${activeId}`);
    REALTIME_TABLES.forEach((table) => {
      const filter = table === "tenants" ? `id=eq.${activeId}` : table === "element_allowed_scope_types" ? undefined : `tenant_id=eq.${activeId}`;
      ch.on("postgres_changes" as any, { event: "*", schema: "metis", table, ...(filter ? { filter } : {}) }, bump);
    });
    ch.subscribe();
    const onFocus = () => bump();
    window.addEventListener("focus", onFocus);
    return () => { if (timer) clearTimeout(timer); window.removeEventListener("focus", onFocus); sb.removeChannel(ch); };
  }, [activeId, sb, reload]);

  // Ejecuta una escritura; si falla, avisa y recarga para deshacer el cambio optimista.
  const run = useCallback((label: string, fn: () => PromiseLike<{ error: { message: string } | null } | void>) => {
    setPending((p) => p + 1);
    Promise.resolve(fn())
      .then((r) => { if (r && r.error) throw new Error(r.error.message); })
      .catch((e: any) => { setSyncError(`${label}: ${friendlyDbError(String(e?.message ?? e))}`); if (activeId) reload(activeId); })
      .finally(() => setPending((p) => p - 1));
  }, [activeId, reload]);

  const T = activeId;
  /** Guardados de compromisos en curso (por id): sus subcompromisos esperan a que terminen. */
  const commitSaves = useRef(new Map<string, Promise<unknown>>());
  const year = data.tenant.fiscalYear ?? now.getFullYear();

  // ------------------------------------------------------------- mutaciones
  const saveResult: MetisStore["saveResult"] = useCallback((esId, m, value, log) => {
    const cur = dataRef.current;
    // mes cerrado: se avisa antes de intentar (la base también lo rechaza)
    if (cur.tenant.features?.periods && periodStatus(cur.periodEvents, year, m).closed) {
      return { affected: [], blocked: "Ese mes ya está cerrado. Pide al administrador que lo reabra (con un motivo) para corregir el dato." };
    }
    if (cur.tenant.features?.calculated && calculatedEsIds(cur.formulas, cur.elementScopes).has(esId)) {
      return { affected: [], blocked: "Este indicador se calcula solo; no se captura a mano." };
    }
    if (cur.tenant.features?.projects && autoProjectEsIds(cur.commitments, cur.elementScopes).has(esId)) {
      return { affected: [], blocked: "El avance de este proyecto se calcula solo con sus tareas." };
    }
    const prev = cur.results.find((r) => r.elementScopeId === esId && r.year === year && r.month === m);
    const row: Result = { id: prev?.id ?? newId(), elementScopeId: esId, year, month: m, value, log, loadedBy: me, loadedAt: new Date().toISOString() };
    // vista optimista del historial (la base lo registra con su trigger; la recarga trae el oficial)
    const change = cur.tenant.features?.periods ? changeFor(prev, row, me, newId()) : null;
    setData((d) => {
      const results = prev ? d.results.map((r) => (r.id === prev.id ? row : r)) : [...d.results, row];
      const resultHistory = change ? [change, ...d.resultHistory] : d.resultHistory;
      // vista inmediata de los calculados que dependen de este dato (la base los calcula de verdad)
      if (!d.tenant.features?.calculated || d.formulas.length === 0) return { ...d, results, resultHistory };
      const rc = recalcResults({ formulas: d.formulas, elementScopes: d.elementScopes, results, periodEvents: d.periodEvents }, new Date().toISOString(), newId);
      return { ...d, results: rc.results, resultHistory: [...rc.resultHistory.reverse(), ...resultHistory] };
    });
    run("No se guardó el dato", () => db.from("results").upsert(toDb.result(T, row), { onConflict: "element_scope_id,year,month" }));
    return { affected: dataRef.current.scorecardItems.filter((i) => i.elementScopeId === esId) };
  }, [db, T, me, year, run]);

  const saveFormula: MetisStore["saveFormula"] = useCallback((f: MetricFormula) => {
    const cur = dataRef.current;
    if (!cur.tenant.features?.calculated) return { ok: false, reason: "Los indicadores calculados aún no están activos en esta empresa." };
    if (cur.users.find((u) => u.id === me)?.role !== "admin") return { ok: false, reason: "Sólo el administrador puede definir cómo se calcula un indicador." };
    const err = formulaError(f.op, f.inputs, f.elementId);
    if (err) return { ok: false, reason: err };
    const others = cur.formulas.filter((x) => x.elementId !== f.elementId);
    if (f.inputs.some((i) => wouldCycle(others, f.elementId, i.elementId))) return { ok: false, reason: "Eso crearía un círculo: un indicador acabaría dependiendo de sí mismo." };
    const prev = cur.formulas.find((x) => x.elementId === f.elementId);
    const row: MetricFormula = { ...f, id: prev?.id ?? f.id, updatedAt: new Date().toISOString() };
    setData((d) => {
      const formulas = [...d.formulas.filter((x) => x.elementId !== f.elementId), row];
      return { ...d, formulas, results: recalcResults({ formulas, elementScopes: d.elementScopes, results: d.results, periodEvents: d.periodEvents }).results };
    });
    run("No se guardó la fórmula", async () => {
      await elementWrite.current;
      return db.from("metric_formulas").upsert(toDb.formula(T, row), { onConflict: "element_id" });
    });
    return { ok: true };
  }, [db, T, me, run]);

  const removeFormula: MetisStore["removeFormula"] = useCallback((elementId) => {
    setData((d) => ({ ...d, formulas: d.formulas.filter((x) => x.elementId !== elementId) }));
    run("No se quitó la fórmula", async () => {
      await elementWrite.current;
      return db.from("metric_formulas").delete().eq("element_id", elementId);
    });
  }, [db, run]);

  const closePeriod: MetisStore["closePeriod"] = useCallback((m) => {
    const cur = dataRef.current;
    if (!cur.tenant.features?.periods) return { ok: false, reason: "El cierre de periodo aún no está activo en esta empresa." };
    if (!canManagePeriods(cur.users.find((u) => u.id === me)?.role)) return { ok: false, reason: "Sólo el administrador puede cerrar un mes." };
    if (periodStatus(cur.periodEvents, year, m).closed) return { ok: false, reason: "Ese mes ya está cerrado." };
    const ev = { id: newId(), year, month: m, action: "close" as const, actorId: me, createdAt: new Date().toISOString() };
    setData((d) => ({ ...d, periodEvents: [...d.periodEvents, ev] }));
    run("No se cerró el mes", () => db.from("period_closes").insert(toDb.period(T, ev)));
    return { ok: true };
  }, [db, T, me, year, run]);

  const reopenPeriod: MetisStore["reopenPeriod"] = useCallback((m, reason) => {
    const cur = dataRef.current;
    if (!cur.tenant.features?.periods) return { ok: false, reason: "El cierre de periodo aún no está activo en esta empresa." };
    if (!canManagePeriods(cur.users.find((u) => u.id === me)?.role)) return { ok: false, reason: "Sólo el administrador puede reabrir un mes." };
    const err = reopenReasonError(reason);
    if (err) return { ok: false, reason: err };
    if (!periodStatus(cur.periodEvents, year, m).closed) return { ok: false, reason: "Ese mes no está cerrado." };
    const ev = { id: newId(), year, month: m, action: "reopen" as const, reason: reason.trim(), actorId: me, createdAt: new Date().toISOString() };
    setData((d) => ({ ...d, periodEvents: [...d.periodEvents, ev] }));
    run("No se reabrió el mes", () => db.from("period_closes").insert(toDb.period(T, ev)));
    return { ok: true };
  }, [db, T, me, year, run]);

  const transition: MetisStore["transition"] = useCallback((id, action, _by, note) => {
    const sc = dataRef.current.scorecards.find((s) => s.id === id);
    setData((d) => ({ ...d, scorecards: d.scorecards.map((s) => s.id === id ? { ...s, status: action, history: [...s.history, { at: new Date().toISOString(), by: me, action, note }] } : s) }));
    run("No se cambió el estado", async () => {
      const u = await db.from("scorecards").update({ status: action }).eq("id", id);
      if (u.error) return u;
      return db.from("scorecard_events").insert(toDb.event(T, id, me, sc?.status ?? null, action, note));
    });
  }, [db, T, me, run]);

  const createScorecard: MetisStore["createScorecard"] = useCallback((userId) => {
    if (dataRef.current.scorecards.some((s) => s.userId === userId && s.year === year)) return;
    const approver = dataRef.current.users.find((u) => u.id === userId)?.managerId ?? null;
    const sc: Scorecard = { id: newId(), userId, year, status: "draft", approverId: approver ?? "", history: [{ at: new Date().toISOString(), by: me, action: "draft" }] };
    setData((d) => ({ ...d, scorecards: [...d.scorecards, sc] }));
    run("No se creó el scorecard", async () => {
      const r = await db.from("scorecards").insert(toDb.scorecard(T, sc));
      if (r.error) return r;
      return db.from("scorecard_events").insert(toDb.event(T, sc.id, me, null, "draft"));
    });
  }, [db, T, me, year, run]);

  const itemRow = useCallback((i: ScorecardItem) => toDb.item(T, i), [T]);
  const updateItem: MetisStore["updateItem"] = useCallback((item) => {
    setData((d) => ({ ...d, scorecardItems: d.scorecardItems.map((i) => (i.id === item.id ? item : i)) }));
    run("No se guardó el elemento del scorecard", () => db.from("scorecard_items").update(itemRow(item)).eq("id", item.id));
  }, [db, itemRow, run]);
  const addItem: MetisStore["addItem"] = useCallback((item) => {
    setData((d) => ({ ...d, scorecardItems: [...d.scorecardItems, item] }));
    run("No se agregó al scorecard", () => db.from("scorecard_items").insert(itemRow(item)));
  }, [db, itemRow, run]);
  const removeItem: MetisStore["removeItem"] = useCallback((itemId) => {
    setData((d) => ({ ...d, scorecardItems: d.scorecardItems.filter((i) => i.id !== itemId) }));
    run("No se quitó del scorecard", () => db.from("scorecard_items").delete().eq("id", itemId));
  }, [db, run]);

  const upsertElement: MetisStore["upsertElement"] = useCallback((el) => {
    setData((d) => {
      const prev = d.elements.find((e) => e.id === el.id);
      const next = { ...el, num: prev?.num ?? el.num };
      return { ...d, elements: prev ? d.elements.map((e) => (e.id === el.id ? next : e)) : [...d.elements, next] };
    });
    const numbered = !!dataRef.current.tenant.features?.elementNum;
    const write = (async () => {
      const r = numbered
        ? await db.from("elements").upsert(toDb.element(T, el)).select("id, num").maybeSingle()
        : await db.from("elements").upsert(toDb.element(T, el));
      if (r.error) return r;
      // el número lo asigna la base (0041): se trae para mostrarlo sin recargar
      const num = (r.data as { num?: number } | null)?.num;
      if (typeof num === "number") setData((d) => ({ ...d, elements: d.elements.map((e) => (e.id === el.id ? { ...e, num } : e)) }));
      const del = await db.from("element_allowed_scope_types").delete().eq("element_id", el.id);
      if (del.error) return del;
      if (!el.allowedScopeTypeIds.length) return;
      return db.from("element_allowed_scope_types").insert(el.allowedScopeTypeIds.map((st) => ({ element_id: el.id, scope_type_id: st })));
    })();
    elementWrite.current = write.then(() => undefined, () => undefined);
    run("No se guardó el elemento", () => write);
  }, [db, T, run]);

  const upsertElementScope: MetisStore["upsertElementScope"] = useCallback((es) => {
    setData((d) => ({ ...d, elementScopes: d.elementScopes.some((x) => x.id === es.id) ? d.elementScopes.map((x) => (x.id === es.id ? es : x)) : [...d.elementScopes, es] }));
    run("No se asignó el alcance", () => db.from("element_scopes").upsert(toDb.elementScope(T, es)));
  }, [db, T, run]);

  const addScope: MetisStore["addScope"] = useCallback((s) => {
    setData((d) => ({ ...d, scopes: [...d.scopes, s] }));
    run("No se agregó el alcance", () => db.from("scopes").insert(toDb.scope(T, s)));
  }, [db, T, run]);
  const addScopeType: MetisStore["addScopeType"] = useCallback((t) => {
    setData((d) => ({ ...d, scopeTypes: [...d.scopeTypes, t] }));
    run("No se agregó el tipo de alcance", () => db.from("scope_types").insert(toDb.scopeType(T, t, dataRef.current.scopeTypes.length)));
  }, [db, T, run]);

  // Borrado: primero los renglones de scorecard (la base no deja borrar un indicador que está en un scorecard),
  // luego el elemento-alcance (sus datos capturados se van con él; los compromisos sólo pierden la liga).
  const removeCatalog: MetisStore["removeCatalog"] = useCallback((t) => {
    const cur = dataRef.current;
    const imp = deletionImpact(cur, t);
    setData((d) => {
      const next = applyDeletion(d, t);
      // la fórmula de un indicador borrado se va con él; los demás se recalculan con lo que quedó
      const formulas = next.formulas.filter((f) => next.elements.some((e) => e.id === f.elementId));
      if (!next.tenant.features?.calculated || formulas.length === 0) return { ...next, formulas };
      return { ...next, formulas, results: recalcResults({ formulas, elementScopes: next.elementScopes, results: next.results, periodEvents: next.periodEvents }).results };
    });
    const label = t.kind === "element" ? "No se borró el elemento" : t.kind === "scope" ? "No se borró el alcance" : "No se quitó del alcance";
    run(label, async () => {
      if (imp.items.length) {
        const r = await db.from("scorecard_items").delete().in("id", imp.items.map((i) => i.id));
        if (r.error) return r;
      }
      if (t.kind === "scope") {
        if (imp.childScopes.length) {
          const r = await db.from("scopes").update({ parent_id: imp.newParentId }).in("id", imp.childScopes.map((c) => c.id));
          if (r.error) return r;
        }
        const ses = await db.from("sessions").update({ scope_id: null }).eq("scope_id", t.id);
        if (ses.error) return ses;
      }
      if (imp.elementScopeIds.length) {
        const r = await db.from("element_scopes").delete().in("id", imp.elementScopeIds);
        if (r.error) return r;
      }
      if (t.kind === "element") return db.from("elements").delete().eq("id", t.id);
      if (t.kind === "scope") return db.from("scopes").delete().eq("id", t.id);
    });
  }, [db, run]);
  const removeScopeType: MetisStore["removeScopeType"] = useCallback((typeId) => {
    const n = scopeTypeUsage(dataRef.current.scopes, typeId);
    if (n > 0) return { ok: false, reason: `Lo usan ${n} alcance(s). Bórralos o cámbialos primero.` };
    setData((d) => ({ ...d, scopeTypes: d.scopeTypes.filter((t) => t.id !== typeId), elements: d.elements.map((e) => ({ ...e, allowedScopeTypeIds: e.allowedScopeTypeIds.filter((x) => x !== typeId) })) }));
    run("No se borró el tipo de alcance", () => db.from("scope_types").delete().eq("id", typeId));
    return { ok: true };
  }, [db, run]);

  const upsertObjective: MetisStore["upsertObjective"] = useCallback((o) => {
    setData((d) => ({ ...d, objectives: d.objectives.some((x) => x.id === o.id) ? d.objectives.map((x) => (x.id === o.id ? o : x)) : [...d.objectives, o] }));
    run("No se guardó el objetivo", () => db.from("objectives").upsert(toDb.objective(T, o)));
  }, [db, T, run]);
  const upsertLae: MetisStore["upsertLae"] = useCallback((l) => {
    // Máximo LAE_MAX líneas de acción: una nueva más allá del límite no se guarda.
    const cur = dataRef.current.laes;
    if (!cur.some((x) => x.id === l.id) && cur.length >= LAE_MAX) return;
    setData((d) => ({ ...d, laes: d.laes.some((x) => x.id === l.id) ? d.laes.map((x) => (x.id === l.id ? l : x)) : [...d.laes, l] }));
    run("No se guardó la LAE", () => db.from("laes").upsert(toDb.lae(T, l)));
  }, [db, T, run]);
  const removeLae: MetisStore["removeLae"] = useCallback((id, moveElementsTo) => {
    const has = dataRef.current.elements.some((e) => e.laeId === id);
    if (has && !moveElementsTo) return { ok: false, reason: "Esta línea tiene KPIs o proyectos: elige a qué línea pasarlos." };
    setData((d) => ({
      ...d,
      laes: d.laes.filter((l) => l.id !== id),
      elements: moveElementsTo ? d.elements.map((e) => (e.laeId === id ? { ...e, laeId: moveElementsTo } : e)) : d.elements,
    }));
    // primero se mueven los elementos (la base no deja borrar una LAE con elementos) y después se borra
    run("No se borró la línea de acción", async () => {
      if (moveElementsTo) {
        const r = await db.from("elements").update({ lae_id: moveElementsTo }).eq("lae_id", id);
        if (r.error) return r;
      }
      return db.from("laes").delete().eq("id", id);
    });
    return { ok: true };
  }, [db, run]);
  const removeObjective: MetisStore["removeObjective"] = useCallback((id, moveLaesTo) => {
    setData((d) => ({
      ...d,
      objectives: d.objectives.filter((o) => o.id !== id),
      laes: moveLaesTo ? d.laes.map((l) => (l.objectiveId === id ? { ...l, objectiveId: moveLaesTo } : l)) : d.laes.filter((l) => l.objectiveId !== id),
    }));
    // primero se mueven las LAE (si no, el borrado en cascada se las llevaría) y después se borra
    run("No se borró el objetivo", async () => {
      if (moveLaesTo) {
        const r = await db.from("laes").update({ objective_id: moveLaesTo }).eq("objective_id", id);
        if (r.error) return r;
      }
      return db.from("objectives").delete().eq("id", id);
    });
  }, [db, run]);

  const upsertUnit: MetisStore["upsertUnit"] = useCallback((u) => {
    setData((d) => ({
      ...d, units: d.units.some((x) => x.id === u.id) ? d.units.map((x) => (x.id === u.id ? u : x)) : [...d.units, u],
      elements: d.elements.map((e) => (e.unitId === u.id ? { ...e, unit: u.symbol } : e)),
    }));
    run("No se guardó la unidad", () => db.from("units").upsert(toDb.unit(T, u)));
  }, [db, T, run]);
  const removeUnit: MetisStore["removeUnit"] = useCallback((unitId) => {
    const inUse = dataRef.current.elements.filter((e) => e.unitId === unitId).length;
    if (inUse > 0) return { ok: false, reason: `La usan ${inUse} elemento(s) del catálogo. Cambia su unidad primero.` };
    setData((d) => ({ ...d, units: d.units.filter((u) => u.id !== unitId) }));
    run("No se borró la unidad", () => db.from("units").delete().eq("id", unitId));
    return { ok: true };
  }, [db, run]);

  const invite: MetisStore["invite"] = useCallback((inv) => {
    const full: Invitation = { ...inv, id: newId(), token: randomToken(), status: "pending", createdAt: new Date().toISOString() };
    setData((d) => ({ ...d, invitations: [full, ...d.invitations.filter((i) => !(i.email.toLowerCase() === inv.email.toLowerCase() && i.status === "pending"))] }));
    run("No se guardó la invitación", async () => {
      const old = await db.from("invitations").update({ status: "revoked" }).eq("tenant_id", T).eq("status", "pending").ilike("email", inv.email);
      if (old.error) return old;
      return db.from("invitations").insert(toDb.invitation(T, full, me));
    });
    return full;
  }, [db, T, me, run]);
  const importOrg: MetisStore["importOrg"] = useCallback(async (rows) => {
    const invited: { email: string; invitationId: string }[] = [];
    let updated = 0;
    setPending((p) => p + 1);
    try {
      // en bloques para organigramas grandes
      for (let i = 0; i < rows.length; i += 200) {
        const r = await db.rpc("import_org", { p_tenant: T, p_rows: rows.slice(i, i + 200) });
        if (r.error) {
          const msg = /function .*import_org|does not exist|schema cache/i.test(r.error.message)
            ? "Falta correr la migración 0010_organigrama.sql en Supabase."
            : friendlyDbError(r.error.message);
          return { ok: false, error: i > 0 ? `${msg} (se alcanzaron a guardar ${i} personas)` : msg, invited, updated };
        }
        ((r.data ?? []) as { email: string; action: string; invitation_id: string | null }[]).forEach((x) => {
          if (x.action === "invited" && x.invitation_id) invited.push({ email: x.email, invitationId: x.invitation_id });
          else if (x.action === "updated") updated++;
        });
      }
      return { ok: true, invited, updated };
    } finally {
      setPending((p) => p - 1);
      reload(T);
    }
  }, [db, T, reload]);
  const revokeInvitation: MetisStore["revokeInvitation"] = useCallback((id) => {
    setData((d) => ({ ...d, invitations: d.invitations.map((i) => (i.id === id ? { ...i, status: "revoked" } : i)) }));
    run("No se revocó la invitación", () => db.from("invitations").update({ status: "revoked" }).eq("id", id));
  }, [db, run]);
  const regenerateJoinCode: MetisStore["regenerateJoinCode"] = useCallback(async () => {
    const r = await db.rpc("regenerate_join_code", { p_tenant: T });
    if (r.error) { setSyncError(`No se regeneró el código: ${friendlyDbError(r.error.message)}`); return dataRef.current.tenant.joinCode ?? ""; }
    const code = String(r.data);
    setData((d) => ({ ...d, tenant: { ...d.tenant, joinCode: code } }));
    return code;
  }, [db, T]);

  const updateMember: MetisStore["updateMember"] = useCallback((userId, patch) => {
    const prev = dataRef.current.users.find((u) => u.id === userId);
    const dbRole = patch.role ? dbRoleFor(patch.role, prev?.dbRole) : undefined;
    setData((d) => ({ ...d, users: d.users.map((u) => u.id === userId ? { ...u, ...(patch.role ? { role: patch.role, dbRole } : {}), ...(patch.managerId !== undefined ? { managerId: patch.managerId } : {}), ...(patch.title !== undefined ? { title: patch.title } : {}) } : u) }));
    const row: Row = {};
    if (dbRole) row.role = dbRole;
    if (patch.managerId !== undefined) row.manager_id = patch.managerId || null;
    if (patch.title !== undefined) row.title = patch.title || null;
    run("No se actualizó la persona", () => db.from("memberships").update(row).eq("tenant_id", T).eq("user_id", userId));
  }, [db, T, run]);

  const updateReminders: MetisStore["updateReminders"] = useCallback((r) => {
    const settings = { ...(dataRef.current.tenant.settings ?? {}), reminders: r };
    setData((d) => ({ ...d, tenant: { ...d.tenant, reminders: r, settings } }));
    run("No se guardaron los recordatorios", () => db.from("tenants").update({ settings }).eq("id", T));
  }, [db, T, run]);

  const updateRv: MetisStore["updateRv"] = useCallback((r) => {
    const settings = { ...(dataRef.current.tenant.settings ?? {}), rv: r };
    setData((d) => ({ ...d, tenant: { ...d.tenant, rv: r, settings } }));
    run("No se guardó la configuración de Revisiones Verticales", () => db.from("tenants").update({ settings }).eq("id", T));
  }, [db, T, run]);

  const updateCausal: MetisStore["updateCausal"] = useCallback((links) => {
    const settings = { ...(dataRef.current.tenant.settings ?? {}), causal: links };
    setData((d) => ({ ...d, tenant: { ...d.tenant, causal: links, settings } }));
    run("No se guardaron las relaciones del mapa", () => db.from("tenants").update({ settings }).eq("id", T));
  }, [db, T, run]);

  const upsertSession: MetisStore["upsertSession"] = useCallback((x) => {
    setData((d) => ({ ...d, sessions: d.sessions.some((s) => s.id === x.id) ? d.sessions.map((s) => (s.id === x.id ? x : s)) : [...d.sessions, x] }));
    run("No se guardó la sesión", async () => {
      const r = await db.from("sessions").upsert(toDb.session(T, x));
      // Revisión Vertical agendada o movida por el jefe: mêtis manda (o actualiza) la invitación de calendario.
      if (!r.error && x.kind === "rv" && x.status === "scheduled") {
        fetch("/api/sesiones/rv-invitacion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: x.id }) }).catch(() => { /* lo reintenta el cron */ });
      }
      return r;
    });
  }, [db, T, run]);
  const removeSession: MetisStore["removeSession"] = useCallback((id) => {
    setData((d) => ({ ...d, sessions: d.sessions.filter((s) => s.id !== id), commitments: d.commitments.filter((c) => !(c.sessionId === id && !c.approved)).map((c) => (c.sessionId === id ? { ...c, sessionId: null } : c)) }));
    run("No se borró la sesión", async () => {
      const del = await db.from("commitments").delete().eq("session_id", id).eq("approved", false);
      if (del.error) return del;
      return db.from("sessions").delete().eq("id", id);
    });
  }, [db, run]);
  /** Reflejo inmediato del avance de proyecto; la fuente de verdad es el trigger de la 0042 (llega en tiempo real). */
  const reflectProjects = useCallback(<D extends StoreData>(d: D, ids: (string | null | undefined)[]): D => {
    if (!d.tenant.features?.projects || !ids.some(Boolean)) return d;
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth() + 1;
    const closed = !!d.tenant.features?.periods && periodStatus(d.periodEvents, y, m).closed;
    const r = syncProjectResults(d, y, m, { only: ids, closed, newId });
    return r.changed ? { ...d, results: r.results } : d;
  }, []);
  const upsertProjectDetails: MetisStore["upsertProjectDetails"] = useCallback((pd) => {
    const cur = dataRef.current;
    if (!cur.tenant.features?.projects) return { ok: false, reason: "La ficha de proyecto se activa cuando tu administrador aplique la actualización 0042." };
    const meU = cur.users.find((u) => u.id === me);
    const el = cur.elements.find((e) => e.id === pd.elementId);
    if (!meU || !el || !canEditProject(meU, el, cur.elementScopes)) return { ok: false, reason: "Solo el administrador o el dueño del proyecto pueden editar su ficha." };
    if (pd.startDate && pd.endDate && pd.endDate < pd.startDate) return { ok: false, reason: "La fecha de fin no puede ser antes de la de inicio." };
    const prev = cur.projectDetails.find((y) => y.elementId === pd.elementId);
    const x = { ...pd, id: prev?.id ?? pd.id, mechanisms: sanitizeMechanisms(pd.mechanisms), updatedBy: me, updatedAt: new Date().toISOString() };
    setData((d) => ({ ...d, projectDetails: prev ? d.projectDetails.map((y) => (y.elementId === pd.elementId ? x : y)) : [...d.projectDetails, x] }));
    run("No se guardó la ficha del proyecto", () => db.from("project_details").upsert(toDb.projectDetails(T, x, me), { onConflict: "element_id" }));
    return { ok: true };
  }, [db, T, run, me]);
  const upsertCommitment: MetisStore["upsertCommitment"] = useCallback((x) => {
    setData((d) => {
      const prev = d.commitments.find((c) => c.id === x.id);
      // reflejo inmediato del historial; la fuente de verdad es el trigger commitments_audit (se recarga en tiempo real)
      const ev = prev && d.tenant.features?.commitmentBoard ? diffEvents(prev, x, me, new Date().toISOString(), newId) : [];
      return reflectProjects({ ...d, commitments: prev ? d.commitments.map((c) => (c.id === x.id ? x : c)) : [...d.commitments, x], commitmentEvents: ev.length ? [...ev, ...d.commitmentEvents] : d.commitmentEvents }, [x.projectId, prev?.projectId]);
    });
    // sin la migración 0027 no existe la columna «progress»: no se manda
    const row = dataRef.current.tenant.features?.commitmentBoard ? x : { ...x, progress: undefined };
    // los subcompromisos que se creen junto con el compromiso esperan a que éste exista en la base
    const p = Promise.resolve(db.from("commitments").upsert(toDb.commitment(T, row, !!dataRef.current.tenant.features?.projects)));
    commitSaves.current.set(x.id, p);
    p.finally(() => { if (commitSaves.current.get(x.id) === p) commitSaves.current.delete(x.id); });
    run("No se guardó el compromiso", () => p);
  }, [db, T, run, me, reflectProjects]);
  const removeCommitment: MetisStore["removeCommitment"] = useCallback((id) => {
    setData((d) => reflectProjects({ ...d, commitments: d.commitments.filter((c) => c.id !== id), commitmentEvents: d.commitmentEvents.filter((e) => e.commitmentId !== id), commitmentSteps: d.commitmentSteps.filter((x) => x.commitmentId !== id) }, [d.commitments.find((c) => c.id === id)?.projectId]));
    run("No se borró el compromiso", () => db.from("commitments").delete().eq("id", id));
  }, [db, run, reflectProjects]);
  const addCommitmentNote: MetisStore["addCommitmentNote"] = useCallback((commitmentId, note) => {
    if (!dataRef.current.tenant.features?.commitmentBoard) { setSyncError("Los comentarios se activan cuando tu administrador aplique la actualización 0027."); return; }
    const e: CommitmentEvent = { id: newId(), commitmentId, actorId: me, kind: note.kind, body: note.body?.trim() || null, url: note.url?.trim() || null, createdAt: new Date().toISOString() };
    setData((d) => ({ ...d, commitmentEvents: [e, ...d.commitmentEvents] }));
    run(note.kind === "link" ? "No se guardó el enlace" : "No se guardó el comentario", () => db.from("commitment_events").insert(toDb.commitmentEvent(T, e)));
  }, [db, T, run, me]);
  const saveElementReview: MetisStore["saveElementReview"] = useCallback((sessionId, elementScopeId, patch) => {
    if (!dataRef.current.tenant.features?.elementReviews) { setSyncError("Key Takeaways y Key Actions se activan cuando tu administrador aplique la actualización 0028."); return; }
    const prev = dataRef.current.elementReviews.find((r) => r.sessionId === sessionId && r.elementScopeId === elementScopeId);
    const x: ElementReview = { id: prev?.id ?? newId(), sessionId, elementScopeId, ...cleanReview(patch), updatedBy: me, updatedAt: new Date().toISOString() };
    setData((d) => ({ ...d, elementReviews: prev ? d.elementReviews.map((r) => (r.id === prev.id ? x : r)) : [...d.elementReviews, x] }));
    run("No se guardaron los Key Takeaways", () => db.from("session_element_reviews").upsert(toDb.elementReview(T, x), { onConflict: "session_id,element_scope_id" }));
  }, [db, T, run, me]);
  const upsertStep: MetisStore["upsertStep"] = useCallback((x: CommitmentStep) => {
    if (!dataRef.current.tenant.features?.commitmentSteps) { setSyncError("Los subcompromisos se activan cuando tu administrador aplique la actualización 0039."); return; }
    const exists = dataRef.current.commitmentSteps.some((y) => y.id === x.id);
    setData((d) => reflectProjects({ ...d, commitmentSteps: d.commitmentSteps.some((y) => y.id === x.id) ? d.commitmentSteps.map((y) => (y.id === x.id ? x : y)) : [...d.commitmentSteps, x] }, [d.commitments.find((c) => c.id === x.commitmentId)?.projectId]));
    const before = commitSaves.current.get(x.commitmentId);
    const row = toDb.commitmentStep(T, x, !!dataRef.current.tenant.features?.stepDetails);
    run("No se guardó el subcompromiso", async () => {
      if (before) await before.catch(() => undefined);
      // Los existentes se actualizan (así el responsable de un paso puede avanzarlo aunque no edite el compromiso, 0040).
      if (exists) { const { id: _id, tenant_id: _t, created_by: _c, ...patch } = row; return db.from("commitment_steps").update(patch).eq("id", x.id); }
      return db.from("commitment_steps").insert(row);
    });
  }, [db, T, run, reflectProjects]);
  const removeStep: MetisStore["removeStep"] = useCallback((id) => {
    setData((d) => {
      const cid = d.commitmentSteps.find((x) => x.id === id)?.commitmentId;
      return reflectProjects({ ...d, commitmentSteps: d.commitmentSteps.filter((x) => x.id !== id) }, [d.commitments.find((c) => c.id === cid)?.projectId]);
    });
    run("No se borró el subcompromiso", () => db.from("commitment_steps").delete().eq("id", id));
  }, [db, run, reflectProjects]);
  const removeCommitmentNote: MetisStore["removeCommitmentNote"] = useCallback((id) => {
    setData((d) => ({ ...d, commitmentEvents: d.commitmentEvents.filter((e) => e.id !== id) }));
    run("No se borró", () => db.from("commitment_events").delete().eq("id", id));
  }, [db, run]);
  const approveSession: MetisStore["approveSession"] = useCallback((id, summary) => {
    const closedAt = new Date().toISOString();
    setData((d) => ({
      ...d,
      sessions: d.sessions.map((s) => (s.id === id ? { ...s, status: "closed", closedAt, ...(summary !== undefined ? { summary } : {}) } : s)),
      commitments: approveDrafts(d.commitments, id),
    }));
    run("No se aprobó la sesión", async () => {
      const u = await db.from("sessions").update({ status: "closed", closed_at: closedAt, ...(summary !== undefined ? { summary } : {}) }).eq("id", id);
      if (u.error) return u;
      return db.from("commitments").update({ approved: true }).eq("session_id", id).eq("approved", false);
    });
  }, [db, run]);

  const reset = useCallback(() => { if (activeId) reload(activeId); }, [activeId, reload]);
  const switchTenant = useCallback((id: string) => { if (id !== activeId) setActiveId(id); }, [activeId]);
  const clearSyncError = useCallback(() => setSyncError(null), []);
  const noop = useCallback(() => {}, []);

  const value = useMemo<MetisStore>(() => ({
    ...data, ...deriveHelpers(data, year, month),
    mode: "supabase", tenants, switchTenant, isPlatformAdmin, syncError, clearSyncError, saving: pending > 0,
    year, month, currentUserId: me, setMonth, setCurrentUser: noop,
    saveResult, saveFormula, removeFormula, closePeriod, reopenPeriod, transition, createScorecard, updateItem, addItem, removeItem, upsertElement, upsertElementScope, addScope, addScopeType, removeCatalog, removeScopeType,
    upsertObjective, removeObjective, upsertLae, removeLae, upsertUnit, removeUnit, invite, importOrg, revokeInvitation, regenerateJoinCode, updateMember, updateReminders, updateRv, updateCausal, reset,
    upsertSession, removeSession, upsertCommitment, removeCommitment, addCommitmentNote, removeCommitmentNote, upsertStep, removeStep, upsertProjectDetails, saveElementReview, approveSession,
  }), [data, year, month, tenants, switchTenant, isPlatformAdmin, syncError, clearSyncError, pending, me, noop, saveResult, saveFormula, removeFormula, closePeriod, reopenPeriod, transition, createScorecard,
    updateItem, addItem, removeItem, upsertElement, upsertElementScope, addScope, addScopeType, removeCatalog, removeScopeType, upsertObjective, removeObjective, upsertLae, removeLae, upsertUnit, removeUnit,
    invite, importOrg, revokeInvitation, regenerateJoinCode, updateMember, updateReminders, updateRv, updateCausal, reset,
    upsertSession, removeSession, upsertCommitment, removeCommitment, addCommitmentNote, removeCommitmentNote, upsertStep, removeStep, upsertProjectDetails, saveElementReview, approveSession]);

  if (status === "no-tenant") {
    return <Gate title="Aún no perteneces a ninguna empresa" body="Captura el código de tu empresa o abre la invitación que te enviaron." href="/unirme" cta="Unirme a mi empresa" extra={isPlatformAdmin ? { href: "/consola", cta: "Ir a la consola mêtis" } : undefined} />;
  }
  if (status === "error") {
    return <Gate title="No pudimos abrir el portal" body={loadError} href="/inicio" cta="Reintentar" onClick={() => window.location.reload()} />;
  }
  if (status === "loading" || !data.tenant.id) {
    return (
      <div className="min-h-screen grid place-items-center text-sm text-slate-500">
        <div className="flex items-center gap-3"><span className="h-4 w-4 rounded-full border-2 border-indigo border-t-transparent animate-spin" /> Abriendo el portal de tu empresa…</div>
      </div>
    );
  }
  return <MetisCtx.Provider value={value}>{children}</MetisCtx.Provider>;
}

function Gate({ title, body, href, cta, onClick, extra }: { title: string; body: string; href: string; cta: string; onClick?: () => void; extra?: { href: string; cta: string } }) {
  return (
    <div className="min-h-screen grid place-items-center px-6">
      <div className="card p-8 max-w-md text-center">
        <div className="text-lg font-semibold">{title}</div>
        <p className="text-sm text-slate-500 mt-2 break-words">{body}</p>
        <div className="mt-6 flex justify-center gap-2">
          {onClick ? <button className="btn-primary" onClick={onClick}>{cta}</button> : <a className="btn-primary" href={href}>{cta}</a>}
          {extra && <a className="btn-ghost" href={extra.href}>{extra.cta}</a>}
        </div>
      </div>
    </div>
  );
}
