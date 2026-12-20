-- =============================================================================
-- METIS · Reversa de 0038 (Presentaciones D4). Una sola transacción.
-- Deja la base igual que con 0037. Borra las versiones de pitch/propuesta, sus enlaces (dejan de abrir), la bitácora
-- de presentaciones comerciales, las notas del presentador de encargos y la bitácora de IA de presentaciones.
-- Antes devuelve a cw_ai_usage lo reservado por consultas de IA de presentaciones que se quedaron en curso.
-- No toca prospectos, presentaciones de encargos (cw_decks) ni la IA de P2 (cw_ai_*).
-- =============================================================================
begin;

do $$
begin
  if to_regclass('metis.deck_ai_runs') is not null then
    update metis.cw_ai_usage u set cost_usd = greatest(u.cost_usd - x.est, 0)
      from (select period, 'global' as scope, sum(est_usd) est from metis.deck_ai_runs where status = 'running' group by period
            union all
            select period, 'tenant:' || tenant_id, sum(est_usd) from metis.deck_ai_runs where status = 'running' and tenant_id is not null group by period, tenant_id) x
     where u.period = x.period and u.scope = x.scope;
  end if;
end $$;

drop function if exists metis.deck_ai_set(boolean, numeric);
drop function if exists metis.deck_ai_decide(uuid, text);
drop function if exists metis.deck_ai_finish(uuid, text, jsonb, int, int, int, text, text);
drop function if exists metis.deck_ai_begin(text, uuid, text, integer);
drop function if exists metis.deck_ai_status(text, uuid);
drop function if exists metis.deck_ai_spent_metis();
drop function if exists metis.cw_deck_notes_save(uuid, jsonb);
drop function if exists metis.pd_public(text);
drop function if exists metis.pd_link_revoke(uuid);
drop function if exists metis.pd_link_create(uuid, integer, text);
drop function if exists metis.pd_ready(uuid);
drop function if exists metis.pd_duplicate(uuid);
drop function if exists metis.pd_save(uuid, jsonb, jsonb, text, jsonb);
drop function if exists metis.pd_create(uuid, text);
drop function if exists metis.pd_log(uuid, uuid, text, jsonb);
drop function if exists metis.pd_proposal_errors(jsonb);
drop function if exists metis.deck_notes_errors(jsonb);

drop table if exists metis.deck_ai_runs;
drop table if exists metis.deck_ai_settings;
drop table if exists metis.cw_deck_notes;
drop table if exists metis.prospect_deck_log;
drop table if exists metis.prospect_deck_links;
drop table if exists metis.prospect_decks;

commit;
