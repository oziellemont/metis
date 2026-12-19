-- =============================================================================
-- METIS · Reversa de 0036 (presentaciones D3: edición, aprobación y compartir)
-- Deja cw_decks exactamente como la dejó 0035. Se pierden las ediciones, validaciones y lo compartido de las
-- presentaciones; las presentaciones (fotografías) se conservan. Idempotente.
-- =============================================================================
drop function if exists metis.cw_deck_shares_of(uuid);
drop function if exists metis.cw_my_decks();
drop function if exists metis.cw_deck_share(uuid, uuid, boolean);
drop function if exists metis.cw_deck_review(uuid, text, text);
drop function if exists metis.cw_deck_submit(uuid);
drop function if exists metis.cw_deck_duplicate(uuid);
drop function if exists metis.cw_deck_save(uuid, jsonb);
drop function if exists metis.cw_deck_edits_errors(jsonb);

drop policy if exists cw_decks_read on metis.cw_decks;
create policy cw_decks_read on metis.cw_decks for select using (metis.cw_can_work(engagement_id));
drop policy if exists cw_decks_delete on metis.cw_decks;
create policy cw_decks_delete on metis.cw_decks for delete using (metis.cw_is_lead(engagement_id));

drop table if exists metis.cw_deck_shares;
drop table if exists metis.cw_deck_reviews;
drop function if exists metis.cw_deck_shared_with_me(uuid);

alter table metis.cw_decks drop constraint if exists cw_decks_status_chk;
alter table metis.cw_decks drop constraint if exists cw_decks_edits_chk;
alter table metis.cw_decks drop column if exists approved_at;
alter table metis.cw_decks drop column if exists submitted_at;
alter table metis.cw_decks drop column if exists submitted_by;
alter table metis.cw_decks drop column if exists edited_at;
alter table metis.cw_decks drop column if exists edited_by;
alter table metis.cw_decks drop column if exists status;
alter table metis.cw_decks drop column if exists edits;
