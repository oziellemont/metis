"use client";
/**
 * Store del modo demo: los datos de Grupo Andes viven en memoria y se persisten en localStorage
 * para que la demo "recuerde" cargas y cambios. Cuando se conecte Supabase, este mismo contrato
 * (`MetisStore`) se implementa con consultas al servidor sin tocar las pantallas.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { demoData, CURRENT_MONTH, YEAR, type DemoData } from "./demo/seed";
import type { CommitmentEvent, ElementReview, MetricFormula, Result, Scorecard, ScorecardItem, Invitation, Tenant, User } from "./domain/types";
import { calculatedEsIds, formulaError, recalcResults, wouldCycle } from "./domain/formulas";
import { diffEvents } from "./sessions/board";
import { MetisCtx, cleanReview, deriveHelpers, newId, useMetis, type MetisStore } from "./store-core";
import { approveDrafts } from "./sessions/logic";
import { canManagePeriods, changeFor, periodStatus, reopenReasonError } from "./domain/periods";
import { applyDeletion, scopeTypeUsage } from "./domain/deletion";
import { hasSupabase } from "./supabase/client";
import { SupabaseMetisProvider } from "./store-supabase";
import { LAE_MAX } from "@/lib/strategy/pillars";
import { nextElementNum } from "./domain/elementNum";
import { autoProjectEsIds, canEditProject, sanitizeMechanisms, syncProjectResults } from "./domain/projects";

export { useMetis, newId };
export type { MetisStore };

const KEY = "metis-demo-v1";

type Persisted = Pick<DemoData, "results" | "scorecards" | "scorecardItems" | "elements" | "scopes" | "scopeTypes" | "elementScopes" | "units" | "invitations" | "tenant" | "users" | "objectives" | "laes" | "sessions" | "commitments" | "periodEvents" | "resultHistory" | "commitmentEvents" | "elementReviews" | "formulas" | "commitmentSteps" | "projectDetails">;
const initial = (): Persisted => ({
  results: demoData.results, scorecards: demoData.scorecards, scorecardItems: demoData.scorecardItems,
  elements: demoData.elements, scopes: demoData.scopes, scopeTypes: demoData.scopeTypes, elementScopes: demoData.elementScopes,
  units: demoData.units, invitations: demoData.invitations, tenant: demoData.tenant,
  users: demoData.users, objectives: demoData.objectives, laes: demoData.laes,
  sessions: demoData.sessions, commitments: demoData.commitments,
  periodEvents: demoData.periodEvents, resultHistory: demoData.resultHistory, commitmentEvents: demoData.commitmentEvents, elementReviews: demoData.elementReviews,
  formulas: demoData.formulas, commitmentSteps: demoData.commitmentSteps, projectDetails: demoData.projectDetails,
});
const PERSIST_VERSION = 16;

/** Recalcula los indicadores calculados tras cualquier cambio (igual que los triggers de la base). */
function settle(d0: Persisted): Persisted {
  // proyectos con tareas: su «% avance» del mes en curso se llena solo (igual que el trigger de la 0042)
  const p = syncProjectResults(d0, YEAR, CURRENT_MONTH, { closed: periodStatus(d0.periodEvents, YEAR, CURRENT_MONTH).closed, newId });
  const d = p.changed ? { ...d0, results: p.results } : d0;
  const r = recalcResults({ formulas: d.formulas, elementScopes: d.elementScopes, results: d.results, periodEvents: d.periodEvents }, new Date().toISOString(), newId);
  return r.changed ? { ...d, results: r.results, resultHistory: [...r.resultHistory.reverse(), ...d.resultHistory] } : d;
}
export function makeJoinCode(prefix: string) {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let c = ""; for (let i = 0; i < 4; i++) c += A[Math.floor(Math.random() * A.length)];
  return `${prefix.replace(/[^A-Za-z]/g, "").slice(0, 5).toUpperCase() || "METIS"}-${c}`;
}

/** Elige el proveedor: datos reales (Supabase) si hay credenciales; si no, demo local. */
export function MetisProvider({ children }: { children: ReactNode }) {
  return hasSupabase ? <SupabaseMetisProvider>{children}</SupabaseMetisProvider> : <DemoMetisProvider>{children}</DemoMetisProvider>;
}

function DemoMetisProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Persisted>(() => settle(initial()));
  const [month, setMonth] = useState(CURRENT_MONTH);
  const [currentUserId, setCurrentUser] = useState("u-mt");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw);
        // datos guardados por una versión anterior del demo: se completan con los nuevos catálogos
        if (p.data) setData(settle({ ...initial(), ...p.data, ...(p.version !== PERSIST_VERSION ? { units: demoData.units, invitations: demoData.invitations, tenant: demoData.tenant, users: demoData.users, objectives: demoData.objectives, laes: demoData.laes, elements: demoData.elements, sessions: demoData.sessions, commitments: demoData.commitments, periodEvents: demoData.periodEvents, resultHistory: demoData.resultHistory, commitmentEvents: demoData.commitmentEvents, elementReviews: demoData.elementReviews, formulas: demoData.formulas, commitmentSteps: demoData.commitmentSteps, projectDetails: demoData.projectDetails, elementScopes: demoData.elementScopes, results: demoData.results } : {}) }));
        if (p.currentUserId) setCurrentUser(p.currentUserId);
      }
    } catch { /* ignore */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(KEY, JSON.stringify({ version: PERSIST_VERSION, data, currentUserId, month }));
  }, [data, currentUserId, month, hydrated]);

  const saveResult: MetisStore["saveResult"] = useCallback((esId, m, value, log) => {
    if (periodStatus(data.periodEvents, YEAR, m).closed) return { affected: [], blocked: "Ese mes ya está cerrado. Pide al administrador que lo reabra (con un motivo) para corregir el dato." };
    if (calculatedEsIds(data.formulas, data.elementScopes).has(esId)) return { affected: [], blocked: "Este indicador se calcula solo; no se captura a mano." };
    if (autoProjectEsIds(data.commitments, data.elementScopes).has(esId)) return { affected: [], blocked: "El avance de este proyecto se calcula solo con sus tareas." };
    setData((d) => {
      const idx = d.results.findIndex((r) => r.elementScopeId === esId && r.year === YEAR && r.month === m);
      const prev = idx >= 0 ? d.results[idx] : undefined;
      const next: Result = {
        id: prev?.id ?? newId(), elementScopeId: esId, year: YEAR, month: m,
        value, log, loadedBy: currentUserId, loadedAt: new Date().toISOString(),
      };
      const results = idx >= 0 ? d.results.map((r, i) => (i === idx ? next : r)) : [...d.results, next];
      // en la demo, un renglón sin valor equivale a «no existía» (igual que en la base)
      const change = changeFor(prev && (prev.value !== null || prev.log) ? prev : undefined, next, currentUserId, newId());
      return settle({ ...d, results, resultHistory: change ? [change, ...d.resultHistory] : d.resultHistory });
    });
    return { affected: data.scorecardItems.filter((i) => i.elementScopeId === esId) };
  }, [currentUserId, data.scorecardItems, data.periodEvents, data.formulas, data.elementScopes, data.commitments]);

  const saveFormula: MetisStore["saveFormula"] = useCallback((f: MetricFormula) => {
    const me = data.users.find((u) => u.id === currentUserId);
    if (me?.role !== "admin") return { ok: false, reason: "Sólo el administrador puede definir cómo se calcula un indicador." };
    const err = formulaError(f.op, f.inputs, f.elementId);
    if (err) return { ok: false, reason: err };
    const others = data.formulas.filter((x) => x.elementId !== f.elementId);
    if (f.inputs.some((i) => wouldCycle(others, f.elementId, i.elementId))) return { ok: false, reason: "Eso crearía un círculo: un indicador acabaría dependiendo de sí mismo." };
    const prev = data.formulas.find((x) => x.elementId === f.elementId);
    const row: MetricFormula = { ...f, id: prev?.id ?? f.id, updatedAt: new Date().toISOString() };
    setData((d) => settle({ ...d, formulas: [...d.formulas.filter((x) => x.elementId !== f.elementId), row] }));
    return { ok: true };
  }, [currentUserId, data.users, data.formulas]);
  const removeFormula: MetisStore["removeFormula"] = useCallback((elementId) => {
    setData((d) => ({ ...d, formulas: d.formulas.filter((x) => x.elementId !== elementId) }));
  }, []);

  const closePeriod: MetisStore["closePeriod"] = useCallback((m) => {
    const me = data.users.find((u) => u.id === currentUserId);
    if (!canManagePeriods(me?.role)) return { ok: false, reason: "Sólo el administrador puede cerrar un mes." };
    if (periodStatus(data.periodEvents, YEAR, m).closed) return { ok: false, reason: "Ese mes ya está cerrado." };
    setData((d) => ({ ...d, periodEvents: [...d.periodEvents, { id: newId(), year: YEAR, month: m, action: "close", actorId: currentUserId, createdAt: new Date().toISOString() }] }));
    return { ok: true };
  }, [currentUserId, data.users, data.periodEvents]);

  const reopenPeriod: MetisStore["reopenPeriod"] = useCallback((m, reason) => {
    const me = data.users.find((u) => u.id === currentUserId);
    if (!canManagePeriods(me?.role)) return { ok: false, reason: "Sólo el administrador puede reabrir un mes." };
    const err = reopenReasonError(reason);
    if (err) return { ok: false, reason: err };
    if (!periodStatus(data.periodEvents, YEAR, m).closed) return { ok: false, reason: "Ese mes no está cerrado." };
    setData((d) => ({ ...d, periodEvents: [...d.periodEvents, { id: newId(), year: YEAR, month: m, action: "reopen", reason: reason.trim(), actorId: currentUserId, createdAt: new Date().toISOString() }] }));
    return { ok: true };
  }, [currentUserId, data.users, data.periodEvents]);

  const transition: MetisStore["transition"] = useCallback((id, action, by, note) => {
    setData((d) => ({
      ...d,
      scorecards: d.scorecards.map((s): Scorecard => s.id === id
        ? { ...s, status: action, history: [...s.history, { at: new Date().toISOString(), by, action, note }] }
        : s),
    }));
  }, []);

  const updateItem: MetisStore["updateItem"] = useCallback((item) => {
    setData((d) => ({ ...d, scorecardItems: d.scorecardItems.map((i) => (i.id === item.id ? item : i)) }));
  }, []);
  const addItem: MetisStore["addItem"] = useCallback((item) => {
    setData((d) => ({ ...d, scorecardItems: [...d.scorecardItems, item] }));
  }, []);
  const removeItem: MetisStore["removeItem"] = useCallback((itemId) => {
    setData((d) => ({ ...d, scorecardItems: d.scorecardItems.filter((i) => i.id !== itemId) }));
  }, []);
  const upsertElement: MetisStore["upsertElement"] = useCallback((el) => {
    setData((d) => {
      const prev = d.elements.find((e) => e.id === el.id);
      // el número lo pone la base en modo real; en la demo se asigna aquí y nunca cambia
      const next = { ...el, num: prev?.num ?? el.num ?? nextElementNum(d.elements) };
      return { ...d, elements: prev ? d.elements.map((e) => (e.id === el.id ? next : e)) : [...d.elements, next] };
    });
  }, []);
  const addScope: MetisStore["addScope"] = useCallback((s) => setData((d) => ({ ...d, scopes: [...d.scopes, s] })), []);
  const addScopeType: MetisStore["addScopeType"] = useCallback((t) => setData((d) => ({ ...d, scopeTypes: [...d.scopeTypes, t] })), []);
  const removeCatalog: MetisStore["removeCatalog"] = useCallback((t) => setData((d) => {
    const next = applyDeletion(d, t);
    // borrar un indicador calculado se lleva su fórmula (igual que en la base)
    return settle({ ...next, formulas: next.formulas.filter((f) => next.elements.some((e) => e.id === f.elementId)) });
  }), []);
  const removeScopeType: MetisStore["removeScopeType"] = useCallback((typeId) => {
    const n = scopeTypeUsage(data.scopes, typeId);
    if (n > 0) return { ok: false, reason: `Lo usan ${n} alcance(s). Bórralos o cámbialos primero.` };
    setData((d) => ({ ...d, scopeTypes: d.scopeTypes.filter((t) => t.id !== typeId), elements: d.elements.map((e) => ({ ...e, allowedScopeTypeIds: e.allowedScopeTypeIds.filter((x) => x !== typeId) })) }));
    return { ok: true };
  }, [data.scopes]);
  const upsertUnit: MetisStore["upsertUnit"] = useCallback((u) => {
    setData((d) => {
      const exists = d.units.some((x) => x.id === u.id);
      const units = exists ? d.units.map((x) => (x.id === u.id ? u : x)) : [...d.units, u];
      // mantener el símbolo denormalizado en los elementos que usan la unidad
      const elements = d.elements.map((e) => (e.unitId === u.id ? { ...e, unit: u.symbol } : e));
      return { ...d, units, elements };
    });
  }, []);
  const removeUnit: MetisStore["removeUnit"] = useCallback((unitId) => {
    const inUse = data.elements.filter((e) => e.unitId === unitId).length;
    if (inUse > 0) return { ok: false, reason: `La usan ${inUse} elemento(s) del catálogo. Cambia su unidad primero.` };
    setData((d) => ({ ...d, units: d.units.filter((u) => u.id !== unitId) }));
    return { ok: true };
  }, [data.elements]);
  const invite: MetisStore["invite"] = useCallback((inv) => {
    const full: Invitation = { ...inv, id: newId(), status: "pending", createdAt: new Date().toISOString() };
    setData((d) => ({ ...d, invitations: [full, ...d.invitations.filter((i) => i.email.toLowerCase() !== inv.email.toLowerCase())] }));
    return full;
  }, []);
  const importOrg: MetisStore["importOrg"] = useCallback(async (rows) => {
    const invited: { email: string; invitationId: string }[] = [];
    let updated = 0;
    {
      const d = data;
      const byEmail = new Map(d.users.filter((u) => u.email).map((u) => [u.email!.toLowerCase(), u]));
      const uiRole = (r: string) => (r === "admin" ? "admin" : r === "manager" ? "manager" : "collaborator") as User["role"];
      let users = d.users;
      let invitations = d.invitations;
      rows.forEach((r) => {
        const mgr = r.manager_email ? byEmail.get(r.manager_email) : undefined;
        const u = byEmail.get(r.email);
        if (u) {
          updated++;
          users = users.map((x) => x.id === u.id ? { ...x, title: r.title ?? x.title, area: r.area ?? x.area, employeeNumber: r.employee_number ?? x.employeeNumber, role: x.id === currentUserId ? x.role : uiRole(r.role), managerId: r.manager_email ? mgr?.id ?? null : x.managerId, pendingManagerEmail: r.manager_email && !mgr ? r.manager_email : undefined } : x);
        } else {
          const inv: Invitation = { id: newId(), email: r.email, role: uiRole(r.role), managerId: mgr?.id ?? null, title: r.title ?? undefined, status: "pending", createdAt: new Date().toISOString(), name: r.name ?? undefined, employeeNumber: r.employee_number ?? undefined, area: r.area ?? undefined, managerEmail: r.manager_email ?? undefined };
          invitations = [inv, ...invitations.filter((i) => i.email.toLowerCase() !== r.email)];
          invited.push({ email: r.email, invitationId: inv.id });
        }
      });
      setData({ ...d, users, invitations });
    }
    return { ok: true, invited, updated };
  }, [currentUserId, data]);
  const revokeInvitation: MetisStore["revokeInvitation"] = useCallback((id) => {
    setData((d) => ({ ...d, invitations: d.invitations.map((i) => (i.id === id ? { ...i, status: "revoked" } : i)) }));
  }, []);
  const regenerateJoinCode: MetisStore["regenerateJoinCode"] = useCallback(async () => {
    const code = makeJoinCode(data.tenant.name);
    setData((d) => ({ ...d, tenant: { ...d.tenant, joinCode: code } as Tenant }));
    return code;
  }, [data.tenant.name]);
  const createScorecard: MetisStore["createScorecard"] = useCallback((userId) => {
    setData((d) => {
      if (d.scorecards.some((s) => s.userId === userId && s.year === YEAR)) return d;
      const approver = d.users.find((u) => u.id === userId)?.managerId ?? "";
      const sc: Scorecard = { id: newId(), userId, year: YEAR, status: "draft", approverId: approver ?? "", history: [{ at: new Date().toISOString(), by: currentUserId, action: "draft" }] };
      return { ...d, scorecards: [...d.scorecards, sc] };
    });
  }, [currentUserId]);
  const upsertElementScope: MetisStore["upsertElementScope"] = useCallback((es) => {
    setData((d) => settle({ ...d, elementScopes: d.elementScopes.some((x) => x.id === es.id) ? d.elementScopes.map((x) => (x.id === es.id ? es : x)) : [...d.elementScopes, es] }));
  }, []);
  const upsertObjective: MetisStore["upsertObjective"] = useCallback((o) => {
    setData((d) => ({ ...d, objectives: d.objectives.some((x) => x.id === o.id) ? d.objectives.map((x) => (x.id === o.id ? o : x)) : [...d.objectives, o] }));
  }, []);
  const upsertLae: MetisStore["upsertLae"] = useCallback((l) => {
    // Máximo LAE_MAX líneas de acción: una nueva más allá del límite no se guarda.
    setData((d) => {
      const exists = d.laes.some((x) => x.id === l.id);
      if (!exists && d.laes.length >= LAE_MAX) return d;
      return { ...d, laes: exists ? d.laes.map((x) => (x.id === l.id ? l : x)) : [...d.laes, l] };
    });
  }, []);
  const removeLae: MetisStore["removeLae"] = useCallback((id, moveElementsTo) => {
    const has = data.elements.some((e) => e.laeId === id);
    if (has && !moveElementsTo) return { ok: false, reason: "Esta línea tiene KPIs o proyectos: elige a qué línea pasarlos." };
    setData((d) => ({
      ...d,
      laes: d.laes.filter((l) => l.id !== id),
      elements: moveElementsTo ? d.elements.map((e) => (e.laeId === id ? { ...e, laeId: moveElementsTo } : e)) : d.elements,
    }));
    return { ok: true };
  }, [data.elements]);
  const removeObjective: MetisStore["removeObjective"] = useCallback((id, moveLaesTo) => {
    setData((d) => ({
      ...d,
      objectives: d.objectives.filter((o) => o.id !== id),
      laes: moveLaesTo ? d.laes.map((l) => (l.objectiveId === id ? { ...l, objectiveId: moveLaesTo } : l)) : d.laes.filter((l) => l.objectiveId !== id),
    }));
  }, []);
  const updateMember: MetisStore["updateMember"] = useCallback((userId, patch) => {
    setData((d) => ({ ...d, users: d.users.map((u) => u.id === userId ? { ...u, ...patch, managerId: patch.managerId !== undefined ? patch.managerId : u.managerId } : u) }));
  }, []);
  const updateReminders: MetisStore["updateReminders"] = useCallback((r) => {
    setData((d) => ({ ...d, tenant: { ...d.tenant, reminders: r } }));
  }, []);
  const updateRv: MetisStore["updateRv"] = useCallback((r) => {
    setData((d) => ({ ...d, tenant: { ...d.tenant, rv: r } }));
  }, []);
  const updateCausal: MetisStore["updateCausal"] = useCallback((links) => {
    setData((d) => ({ ...d, tenant: { ...d.tenant, causal: links } }));
  }, []);
  const upsertSession: MetisStore["upsertSession"] = useCallback((x) => {
    setData((d) => ({ ...d, sessions: d.sessions.some((s) => s.id === x.id) ? d.sessions.map((s) => (s.id === x.id ? x : s)) : [...d.sessions, x] }));
  }, []);
  const removeSession: MetisStore["removeSession"] = useCallback((id) => {
    setData((d) => ({ ...d, sessions: d.sessions.filter((s) => s.id !== id), commitments: d.commitments.filter((c) => !(c.sessionId === id && !c.approved)).map((c) => (c.sessionId === id ? { ...c, sessionId: null } : c)) }));
  }, []);
  const upsertCommitment: MetisStore["upsertCommitment"] = useCallback((x) => {
    setData((d) => {
      const prev = d.commitments.find((c) => c.id === x.id);
      // historial: lo mismo que registra el trigger de la base en el portal real
      const ev = prev ? diffEvents(prev, x, currentUserId, new Date().toISOString(), newId) : [];
      return settle({ ...d, commitments: prev ? d.commitments.map((c) => (c.id === x.id ? x : c)) : [...d.commitments, x], commitmentEvents: ev.length ? [...ev, ...d.commitmentEvents] : d.commitmentEvents });
    });
  }, [currentUserId]);
  const removeCommitment: MetisStore["removeCommitment"] = useCallback((id) => {
    setData((d) => settle({ ...d, commitments: d.commitments.filter((c) => c.id !== id), commitmentEvents: d.commitmentEvents.filter((e) => e.commitmentId !== id), commitmentSteps: (d.commitmentSteps ?? []).filter((x) => x.commitmentId !== id) }));
  }, []);
  const addCommitmentNote: MetisStore["addCommitmentNote"] = useCallback((commitmentId, note) => {
    const e: CommitmentEvent = { id: newId(), commitmentId, actorId: currentUserId, kind: note.kind, body: note.body?.trim() || null, url: note.url?.trim() || null, createdAt: new Date().toISOString() };
    setData((d) => ({ ...d, commitmentEvents: [e, ...d.commitmentEvents] }));
  }, [currentUserId]);
  const removeCommitmentNote: MetisStore["removeCommitmentNote"] = useCallback((id) => {
    setData((d) => ({ ...d, commitmentEvents: d.commitmentEvents.filter((e) => e.id !== id) }));
  }, []);
  const upsertStep: MetisStore["upsertStep"] = useCallback((x) => {
    setData((d) => {
      const list = d.commitmentSteps ?? [];
      return settle({ ...d, commitmentSteps: list.some((y) => y.id === x.id) ? list.map((y) => (y.id === x.id ? x : y)) : [...list, x] });
    });
  }, []);
  const removeStep: MetisStore["removeStep"] = useCallback((id) => {
    setData((d) => settle({ ...d, commitmentSteps: (d.commitmentSteps ?? []).filter((x) => x.id !== id) }));
  }, []);
  const upsertProjectDetails: MetisStore["upsertProjectDetails"] = useCallback((pd) => {
    const me = data.users.find((u) => u.id === currentUserId);
    const el = data.elements.find((e) => e.id === pd.elementId);
    if (!me || !el || !canEditProject(me, el, data.elementScopes)) return { ok: false, reason: "Solo el administrador o el dueño del proyecto pueden editar su ficha." };
    if (pd.startDate && pd.endDate && pd.endDate < pd.startDate) return { ok: false, reason: "La fecha de fin no puede ser antes de la de inicio." };
    const x = { ...pd, mechanisms: sanitizeMechanisms(pd.mechanisms), updatedBy: currentUserId, updatedAt: new Date().toISOString() };
    setData((d) => {
      const list = d.projectDetails ?? [];
      const prev = list.find((y) => y.elementId === pd.elementId);
      return { ...d, projectDetails: prev ? list.map((y) => (y.elementId === pd.elementId ? { ...x, id: prev.id } : y)) : [...list, x] };
    });
    return { ok: true };
  }, [currentUserId, data.users, data.elements, data.elementScopes]);
  const saveElementReview: MetisStore["saveElementReview"] = useCallback((sessionId, elementScopeId, patch) => {
    setData((d) => {
      const list = d.elementReviews ?? [];
      const prev = list.find((r) => r.sessionId === sessionId && r.elementScopeId === elementScopeId);
      const x: ElementReview = { id: prev?.id ?? newId(), sessionId, elementScopeId, ...cleanReview(patch), updatedBy: currentUserId, updatedAt: new Date().toISOString() };
      return { ...d, elementReviews: prev ? list.map((r) => (r.id === prev.id ? x : r)) : [...list, x] };
    });
  }, [currentUserId]);
  const approveSession: MetisStore["approveSession"] = useCallback((id, summary) => {
    setData((d) => ({
      ...d,
      sessions: d.sessions.map((s) => (s.id === id ? { ...s, status: "closed", closedAt: new Date().toISOString(), ...(summary !== undefined ? { summary } : {}) } : s)),
      commitments: approveDrafts(d.commitments, id),
    }));
  }, []);
  const reset = useCallback(() => {
    localStorage.removeItem(KEY);
    setData(initial());
    setMonth(CURRENT_MONTH); setCurrentUser("u-mt");
  }, []);

  const value = useMemo<MetisStore>(() => ({
    ...demoData, ...data, ...deriveHelpers(data, YEAR, month),
    mode: "demo", tenants: [{ id: data.tenant.id, name: data.tenant.name, role: "admin" }], switchTenant: () => {}, isPlatformAdmin: false,
    syncError: null, clearSyncError: () => {}, saving: false,
    year: YEAR, month, currentUserId, setMonth, setCurrentUser,
    saveResult, saveFormula, removeFormula, closePeriod, reopenPeriod, transition, createScorecard, updateItem, addItem, removeItem, upsertElement, upsertElementScope, addScope, addScopeType, removeCatalog, removeScopeType,
    upsertObjective, removeObjective, upsertLae, removeLae, upsertUnit, removeUnit, invite, importOrg, revokeInvitation, regenerateJoinCode, updateMember, updateReminders, updateRv, updateCausal, reset,
    upsertSession, removeSession, upsertCommitment, removeCommitment, addCommitmentNote, removeCommitmentNote, upsertStep, removeStep, upsertProjectDetails, saveElementReview, approveSession,
  }), [data, month, currentUserId, saveResult, saveFormula, removeFormula, closePeriod, reopenPeriod, transition, createScorecard, updateItem, addItem, removeItem, upsertElement, upsertElementScope, addScope, addScopeType, removeCatalog, removeScopeType,
    upsertObjective, removeObjective, upsertLae, removeLae, upsertUnit, removeUnit, invite, importOrg, revokeInvitation, regenerateJoinCode, updateMember, updateReminders, updateRv, updateCausal, reset,
    upsertSession, removeSession, upsertCommitment, removeCommitment, addCommitmentNote, removeCommitmentNote, upsertStep, removeStep, upsertProjectDetails, saveElementReview, approveSession]);

  return <MetisCtx.Provider value={value}>{children}</MetisCtx.Provider>;
}
