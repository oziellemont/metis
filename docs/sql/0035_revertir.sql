-- =============================================================================
-- METIS · Reversa de 0035 (presentaciones por etapa). Una sola transacción: o se aplica completa o no cambia nada.
-- Quita sólo lo que agregó 0035: la tabla cw_decks y sus funciones. Se pierden las presentaciones guardadas
-- (son fotografías; los datos del encargo de los que salieron siguen intactos). No toca nada más.
-- =============================================================================
begin;
drop function if exists metis.cw_deck_create(uuid, text);
drop function if exists metis.cw_deck_snapshot(uuid, text);
drop function if exists metis.cw_deck_approved(uuid, text);
drop function if exists metis.cw_deck_person(uuid, text);
drop function if exists metis.cw_deck_ref(uuid, jsonb, text, text);
drop table if exists metis.cw_decks;
delete from metis.cw_audit where action = 'deck:create';
commit;
