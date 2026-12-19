-- Reversa de 0033 (Prospectos). Una sola transacción. Quita SÓLO lo nuevo: el disparador, la función y la tabla de prospectos.
-- La tabla public.leads y todos sus datos quedan intactos.
begin;
drop trigger if exists leads_to_prospect on public.leads;
drop function if exists metis.prospect_from_lead();
drop table if exists metis.prospects;
drop function if exists metis.prospects_touch();
commit;
