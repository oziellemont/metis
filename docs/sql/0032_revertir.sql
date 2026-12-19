-- =============================================================================
-- METIS · Reversa de 0032 · Consulting Workspace
--
-- Quita TODO lo que creó 0032 (tablas cw_* y funciones cw_*). No toca ninguna tabla
-- existente: MEGA y LAE ya publicadas en el portal se quedan como están.
-- ATENCIÓN: borra el trabajo de consultoría guardado (encargos, evidencia, versiones).
-- Antes de correrla, exporta lo que quieras conservar.
-- Se ejecuta en una sola transacción: o se aplica completa o no cambia nada.
-- =============================================================================
begin;

drop table if exists
  metis.cw_experiments, metis.cw_opportunities,
  metis.cw_audit, metis.cw_publications, metis.cw_reviews, metis.cw_versions, metis.cw_approvers,
  metis.cw_deliverables, metis.cw_decisions, metis.cw_index_responses, metis.cw_finding_evidence,
  metis.cw_findings, metis.cw_interviews, metis.cw_info_requests, metis.cw_notes, metis.cw_evidence,
  metis.cw_activities, metis.cw_assignments, metis.cw_engagements, metis.cw_consultants
  cascade;

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'metis' and p.proname like 'cw\_%' loop
    execute format('drop function if exists %s cascade', r.sig);
  end loop;
end $$;

commit;
