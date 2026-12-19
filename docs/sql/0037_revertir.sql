-- =============================================================================
-- METIS · Reversa de 0037 (Métis Intelligence, P2)
-- Quita sólo lo que agregó 0037. Se pierden la configuración de IA, la bitácora de consultas y el gasto
-- registrado; nada del encargo ni del portal se toca (la IA nunca escribió en ellos). Idempotente.
-- =============================================================================
begin;
drop function if exists metis.cw_ai_admin();
drop function if exists metis.cw_ai_global_set(boolean, numeric, text);
drop function if exists metis.cw_ai_cap_set(uuid, numeric);
drop function if exists metis.cw_ai_set(uuid, boolean, text);
drop function if exists metis.cw_ai_client();
drop function if exists metis.cw_ai_decide(uuid, text, integer);
drop function if exists metis.cw_ai_finish(uuid, text, jsonb, int, int, int, text, text);
drop function if exists metis.cw_ai_begin(uuid, text);
drop function if exists metis.cw_ai_status(uuid);
drop function if exists metis.cw_ai_context(uuid, text);
drop function if exists metis.cw_ai_spent(text);
drop function if exists metis.cw_ai_cap_of(uuid);
drop function if exists metis.cw_ai_is_owner(uuid);
drop function if exists metis.cw_ai_period();
drop table if exists metis.cw_ai_runs;
drop table if exists metis.cw_ai_usage;
drop table if exists metis.cw_ai_settings;
drop table if exists metis.cw_ai_global;
commit;
