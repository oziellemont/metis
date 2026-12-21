-- =============================================================================
-- METIS · Reversa de 0039 (Subcompromisos). Una sola transacción.
-- Borra todos los subcompromisos. Los compromisos no se tocan.
-- =============================================================================
begin;
do $$
begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'metis' and tablename = 'commitment_steps') then
    execute 'alter publication supabase_realtime drop table metis.commitment_steps';
  end if;
end $$;
drop table if exists metis.commitment_steps;
drop function if exists metis.commitment_steps_limit();
drop function if exists metis.can_write_commitment(uuid);
commit;
