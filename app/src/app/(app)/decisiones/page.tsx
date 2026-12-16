"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Gavel, Search } from "lucide-react";
import { useMetis } from "@/lib/store";
import { PageHeader } from "@/components/ui/primitives";
import type { SessionKind } from "@/lib/domain/types";
import { decisionLog } from "@/lib/sessions/cadence";
import { sessionTitle, teamOf } from "@/lib/sessions/logic";
import { norm } from "@/lib/search";

const FILTERS: { key: "all" | SessionKind; label: string }[] = [
  { key: "all", label: "Todas" },
  { key: "wtm", label: "WTM" },
  { key: "qsr", label: "Strategic Review" },
  { key: "asp", label: "Strategy Review" },
];

/** Bitácora de decisiones: lo que se decidió en cada sesión, con su porqué y responsable. */
export default function DecisionesPage() {
  const s = useMetis();
  const me = s.userOf(s.currentUserId);
  const cadenceOn = !!s.tenant.features?.cadence;
  const [kind, setKind] = useState<"all" | SessionKind>("all");
  const [q, setQ] = useState("");

  // Las de mi equipo natural (yo como líder) y las del equipo de mi jefe; el administrador ve todas.
  // Las 1 a 1 son privadas y nunca entran.
  const leaders = useMemo(() => new Set([me.id, me.managerId ?? ""].filter(Boolean)), [me.id, me.managerId]);
  const all = useMemo(() => decisionLog(s.sessions.filter((x) => x.kind !== "rv" && (me.role === "admin" || leaders.has(x.leaderId)))), [s.sessions, me.role, leaders]);
  const list = all.filter(({ decision: d, session: x }) => (kind === "all" || x.kind === kind) && (!norm(q) || norm(`${d.text} ${d.why ?? ""} ${sessionTitle(x)}`).includes(norm(q))));
  const isLeader = teamOf(s.users, me.id).length > 0;

  return (
    <>
      <PageHeader
        title={<>Bitácora de <strong>decisiones</strong></>}
        subtitle="Lo que se decidió en cada WTM, Strategic Review y Strategy Review, con su porqué y responsable. Es la memoria de la dirección."
      />
      {!cadenceOn ? (
        <div className="card p-8 text-center text-sm text-slate-500">La bitácora se activa cuando tu empresa tiene encendido el ritmo de gestión completo.</div>
      ) : (
        <div className="card p-5">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button key={f.key} onClick={() => setKind(f.key)}
                  className={clsx("rounded-full px-3.5 py-1.5 text-[13px] transition-colors", kind === f.key ? "bg-ink text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200")}>{f.label}</button>
              ))}
            </div>
            <label className="ml-auto flex items-center gap-2 rounded-full bg-slate-100 px-3.5 py-1.5 text-sm">
              <Search size={14} className="text-slate-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en decisiones" className="w-44 bg-transparent outline-none placeholder:text-slate-400" aria-label="Buscar en decisiones" />
            </label>
          </div>
          {list.length === 0 ? (
            <div className="py-10 text-center">
              <Gavel size={22} className="mx-auto mb-2 text-slate-300" />
              <p className="text-sm text-slate-500">{all.length === 0 ? "Aún no hay decisiones registradas." : "Ninguna decisión coincide con el filtro."}</p>
              {all.length === 0 && <p className="mt-1 text-xs text-slate-400">{isLeader ? "Se capturan al revisar una WTM, Strategic Review o Strategy Review." : "Aparecerán aquí cuando tu líder registre decisiones en sus sesiones."}</p>}
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {list.map(({ decision: d, session: x }) => {
                const owner = d.ownerId ? s.userOf(d.ownerId) : null;
                return (
                  <li key={`${x.id}-${d.id}`} className="py-4">
                    <div className="text-[15px] font-medium text-ink">{d.text}</div>
                    {d.why && <div className="mt-1 text-sm text-slate-500">{d.why}</div>}
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                      <Link href={`/sesiones/${x.id}`} className="hover:text-indigo">{sessionTitle(x)}</Link>
                      {owner && owner.id && <span>Responsable: {owner.name}</span>}
                      <span>{new Date(d.createdAt).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" })}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
