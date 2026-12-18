-- Reversa de 0030 (API para enviar resultados). Deja el historial como en 0029.
-- Los resultados ya recibidos por la API se conservan; sólo se quitan las llaves y las funciones.
drop function if exists metis.api_ingest(text, jsonb);
drop function if exists metis.api_catalog(text);
drop function if exists metis.api_tenant_of(text);
drop trigger if exists api_keys_guard on metis.api_keys;
drop function if exists metis.api_keys_guard();
drop table if exists metis.api_keys;

create or replace function metis.results_audit()
returns trigger language plpgsql security definer set search_path = metis, public as $$
declare calc boolean := coalesce(current_setting('metis.calc', true), '') = '1';
        src text; who uuid;
begin
  src := case when calc then 'calc' else 'manual' end;
  if tg_op = 'INSERT' then
    who := case when calc then null else coalesce(auth.uid(), new.loaded_by) end;
    insert into metis.result_history (tenant_id, element_scope_id, year, month, old_value, new_value, old_log, new_log, source, changed_by)
    values (new.tenant_id, new.element_scope_id, new.year, new.month, null, new.value, null, new.log, src, who);
  elsif tg_op = 'UPDATE' then
    if new.value is distinct from old.value or new.log is distinct from old.log then
      who := case when calc then null else coalesce(auth.uid(), new.loaded_by) end;
      insert into metis.result_history (tenant_id, element_scope_id, year, month, old_value, new_value, old_log, new_log, source, changed_by)
      values (new.tenant_id, new.element_scope_id, new.year, new.month, old.value, new.value, old.log, new.log, src, who);
    end if;
  elsif tg_op = 'DELETE' then
    if exists (select 1 from metis.element_scopes es where es.id = old.element_scope_id) then
      who := case when calc then null else auth.uid() end;
      insert into metis.result_history (tenant_id, element_scope_id, year, month, old_value, new_value, old_log, new_log, source, changed_by)
      values (old.tenant_id, old.element_scope_id, old.year, old.month, old.value, null, old.log, null, src, who);
    end if;
  end if;
  return null;
end $$;
