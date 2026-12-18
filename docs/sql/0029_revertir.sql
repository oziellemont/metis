-- Reversa de 0029_biblioteca_etapa2.sql
-- Quita las fórmulas y el cálculo automático. Los valores que ya estaban calculados se quedan
-- como datos normales (y su historial se conserva); desde aquí ya se pueden capturar a mano.

drop trigger if exists element_scopes_recalc on metis.element_scopes;
drop trigger if exists results_recalc on metis.results;
drop trigger if exists results_block_calculated on metis.results;
drop trigger if exists metric_formulas_recalc on metis.metric_formulas;
drop trigger if exists metric_formulas_check on metis.metric_formulas;

drop function if exists metis.element_scopes_recalc();
drop function if exists metis.results_recalc();
drop function if exists metis.results_block_calculated();
drop function if exists metis.metric_formulas_recalc();
drop function if exists metis.metric_formulas_check();
drop function if exists metis.recalc_inputs_of(uuid);
drop function if exists metis.recalc_element(uuid);
drop function if exists metis.recalc_dependents(uuid, int, int);
drop function if exists metis.recalc_one(uuid, int, int);
drop function if exists metis.calc_value(text, numeric[]);

drop table if exists metis.metric_formulas;

-- historial: vuelve a la versión de 0026 (todo cambio se registra como manual)
create or replace function metis.results_audit()
returns trigger language plpgsql security definer set search_path = metis, public as $$
begin
  if tg_op = 'INSERT' then
    insert into metis.result_history (tenant_id, element_scope_id, year, month, old_value, new_value, old_log, new_log, changed_by)
    values (new.tenant_id, new.element_scope_id, new.year, new.month, null, new.value, null, new.log, coalesce(auth.uid(), new.loaded_by));
  elsif tg_op = 'UPDATE' then
    if new.value is distinct from old.value or new.log is distinct from old.log then
      insert into metis.result_history (tenant_id, element_scope_id, year, month, old_value, new_value, old_log, new_log, changed_by)
      values (new.tenant_id, new.element_scope_id, new.year, new.month, old.value, new.value, old.log, new.log, coalesce(auth.uid(), new.loaded_by));
    end if;
  elsif tg_op = 'DELETE' then
    if exists (select 1 from metis.element_scopes es where es.id = old.element_scope_id) then
      insert into metis.result_history (tenant_id, element_scope_id, year, month, old_value, new_value, old_log, new_log, changed_by)
      values (old.tenant_id, old.element_scope_id, old.year, old.month, old.value, null, old.log, null, auth.uid());
    end if;
  end if;
  return null;
end $$;
