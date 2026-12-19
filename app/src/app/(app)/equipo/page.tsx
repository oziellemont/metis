"use client";
import { toLoad } from "@/lib/domain/dataState";
import { calculatedEsIds } from "@/lib/domain/formulas";
import Link from "next/link";
import { useMetis } from "@/lib/store";
import { Avatar, PageHeader, StatusChip } from "@/components/ui/primitives";
import { MONTHS } from "@/lib/labels";
import { compliance } from "@/lib/sessions/logic";
import { Pct } from "@/components/sessions/parts";

export default function Equipo() {
  const s = useMetis();
  const me = s.userOf(s.currentUserId);
  const calcIds = calculatedEsIds(s.formulas, s.elementScopes);
  const team = s.users.filter((u) => u.managerId === me.id);
  const now = new Date();
  const four = { from: new Date(now.getTime() - 28 * 86_400_000), to: now, today: now };
  return (
    <>
      <PageHeader title="Mi equipo" subtitle={`Reportes directos de ${me.name} · ${MONTHS[s.month - 1]} ${s.year}`} />
      {team.length === 0 ? <div className="card p-8 text-center text-slate-500">No tienes reportes directos.</div> : (
        <div className="card overflow-x-auto">
          <table className="tabla-fija w-full min-w-[900px]">
            <thead className="border-b border-slate-100"><tr><th className="th">Colaborador</th><th className="th">Scorecard</th><th className="th text-right">Elementos</th><th className="th text-right">Cumplimiento ponderado</th><th className="th text-right">Cargas pendientes</th><th className="th text-right" title="Compromisos aprobados que siguen abiertos">Compromisos abiertos</th><th className="th text-right" title="Cumplidos de los que vencían en las últimas 4 semanas">Cumplimiento 4 sem.</th><th className="th" /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {team.map((u) => {
                const sc = s.scorecards.find((x) => x.userId === u.id && x.year === s.year);
                const items = sc ? s.scorecardItems.filter((i) => i.scorecardId === sc.id) : [];
                const a = sc ? s.scorecardAttainment(sc.id) : null;
                const pend = toLoad(s.results, s.scorecardItems, s.elementScopes.filter((es) => es.ownerUserId === u.id && !calcIds.has(es.id)).map((es) => es.id), s.year, s.month).length;
                const open = s.commitments.filter((c) => c.kind === "commitment" && c.approved && c.status === "open" && c.ownerId === u.id).length;
                const pc = compliance(s.commitments, { ...four, ownerIds: [u.id] });
                return (
                  <tr key={u.id} className="hover:bg-slate-50/60">
                    <td className="td"><div className="flex items-center gap-3"><Avatar initials={u.initials} /><div><div className="font-medium">{u.name}</div><div className="text-xs text-slate-400">{u.title}</div></div></div></td>
                    <td className="td">{sc ? <StatusChip s={sc.status} /> : <span className="text-xs text-slate-400">Sin scorecard</span>}</td>
                    <td className="td text-right tabular-nums">{items.length}</td>
                    <td className="td text-right font-semibold tabular-nums">{a?.value ?? "—"}{a?.value !== null && a ? "%" : ""}</td>
                    <td className={"td text-right tabular-nums " + (pend ? "text-coral font-medium" : "text-slate-400")}>{pend}</td>
                    <td className="td text-right tabular-nums"><Link href="/sesiones#compromisos" className={open ? "text-ink hover:text-indigo" : "text-slate-400"}>{open}</Link></td>
                    <td className="td text-right"><Pct value={pc.pct} className="font-semibold tabular-nums" /></td>
                    <td className="td text-right"><Link href={`/equipo/${u.id}`} className="text-sm text-indigo">{sc?.status === "submitted" ? "Revisar y aprobar" : "Ver scorecard"}</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {team.length > 0 && <p className="mt-3 text-xs text-slate-400">Cumplimiento 4 sem. = compromisos cumplidos de los que vencían en las últimas 4 semanas. <Link href="/sesiones#compromisos" className="text-indigo">Ver compromisos del equipo</Link></p>}
    </>
  );
}
