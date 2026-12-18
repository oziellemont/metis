-- =============================================================================
-- METIS · 0029 · Biblioteca de métricas · Etapa 2: indicadores calculados
--
--  - metis.metric_formulas: un indicador puede calcularse a partir de otros (suma, promedio,
--    resta, razón o porcentaje). Cada entrada es {element_id, scope_id}; si scope_id es nulo
--    se usa el mismo alcance del indicador calculado.
--  - El cálculo lo hace la base de datos con triggers, así que ninguna pantalla ni integración
--    puede dejar un valor calculado desactualizado. El valor calculado se guarda en metis.results
--    como cualquier otro dato (los tableros y reportes no cambian) y su historial queda con
--    origen 'calc'.
--  - Un dato faltante nunca es cero: si falta una entrada, o hay una división entre cero, el
--    indicador queda «Pendiente» (sin fila en metis.results).
--  - Un mes cerrado no se recalcula (hay que reabrirlo).
--  - Un indicador calculado no se captura a mano: el intento se rechaza con «CALCULADO».
--
--  La aplicación detecta si esta migración ya corrió (tabla metric_formulas). Mientras no corra,
--  la plataforma sigue funcionando igual y no ofrece indicadores calculados.
--
-- Idempotente: se puede correr más de una vez. Reversa: docs/sql/0029_revertir.sql
-- =============================================================================

create table if not exists metis.metric_formulas (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references metis.tenants(id) on delete cascade,
  element_id uuid not null references metis.elements(id) on delete cascade,
  op         text not null check (op in ('sum', 'avg', 'diff', 'ratio', 'pct')),
  inputs     jsonb not null default '[]'::jsonb,
  updated_by uuid references metis.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (element_id)
);
create index if not exists metric_formulas_tenant_idx on metis.metric_formulas (tenant_id);

-- --------------------------------------------------------------- operaciones ---
-- Devuelve nulo si falta cualquier entrada o si la división es entre cero.
create or replace function metis.calc_value(p_op text, p_vals numeric[])
returns numeric language plpgsql immutable set search_path = metis, public as $$
declare n int := coalesce(array_length(p_vals, 1), 0); v numeric; acc numeric; i int;
begin
  if n = 0 then return null; end if;
  foreach v in array p_vals loop
    if v is null then return null; end if;
  end loop;
  if p_op = 'sum' then
    acc := 0; foreach v in array p_vals loop acc := acc + v; end loop; return acc;
  elsif p_op = 'avg' then
    acc := 0; foreach v in array p_vals loop acc := acc + v; end loop; return acc / n;
  elsif p_op = 'diff' then
    acc := p_vals[1]; for i in 2..n loop acc := acc - p_vals[i]; end loop; return acc;
  elsif p_op = 'ratio' then
    if n <> 2 or p_vals[2] = 0 then return null; end if; return p_vals[1] / p_vals[2];
  elsif p_op = 'pct' then
    if n <> 2 or p_vals[2] = 0 then return null; end if; return p_vals[1] / p_vals[2] * 100;
  end if;
  return null;
end $$;

-- ------------------------------------------------------- recalcular un dato ---
create or replace function metis.recalc_one(p_es uuid, p_year int, p_month int)
returns void language plpgsql security definer set search_path = metis, public as $$
declare t record; f record; inp jsonb; v numeric; vals numeric[] := '{}'; res numeric; prev text;
begin
  select es.id, es.tenant_id, es.element_id, es.scope_id into t from metis.element_scopes es where es.id = p_es;
  if not found then return; end if;
  select * into f from metis.metric_formulas mf where mf.element_id = t.element_id;
  if not found then return; end if;
  if metis.period_is_closed(t.tenant_id, p_year, p_month) then return; end if;

  for inp in select x from jsonb_array_elements(f.inputs) x loop
    v := null;
    select r.value into v
      from metis.element_scopes ies
      join metis.results r on r.element_scope_id = ies.id and r.year = p_year and r.month = p_month
     where ies.tenant_id = t.tenant_id
       and ies.element_id = (inp->>'element_id')::uuid
       and ies.scope_id = coalesce(nullif(inp->>'scope_id', '')::uuid, t.scope_id);
    vals := array_append(vals, v);
  end loop;
  res := metis.calc_value(f.op, vals);

  prev := current_setting('metis.calc', true);
  perform set_config('metis.calc', '1', true);
  if res is null then
    delete from metis.results where element_scope_id = p_es and year = p_year and month = p_month;
  else
    insert into metis.results (tenant_id, element_scope_id, year, month, value, loaded_by)
    values (t.tenant_id, p_es, p_year, p_month, res, null)
    on conflict (element_scope_id, year, month)
    do update set value = excluded.value, loaded_by = null, loaded_at = now()
    where metis.results.value is distinct from excluded.value;
  end if;
  perform set_config('metis.calc', coalesce(prev, ''), true);
end $$;

-- Recalcula los indicadores que usan este dato como entrada, en ese mes.
create or replace function metis.recalc_dependents(p_es uuid, p_year int, p_month int)
returns void language plpgsql security definer set search_path = metis, public as $$
declare s record; tgt record;
begin
  select es.tenant_id, es.element_id, es.scope_id into s from metis.element_scopes es where es.id = p_es;
  if not found then return; end if;
  for tgt in
    select distinct t.id
      from metis.metric_formulas f
      join metis.element_scopes t on t.element_id = f.element_id and t.tenant_id = s.tenant_id
      cross join lateral jsonb_array_elements(f.inputs) i
     where f.tenant_id = s.tenant_id
       and i->>'element_id' = s.element_id::text
       and coalesce(nullif(i->>'scope_id', '')::uuid, t.scope_id) = s.scope_id
  loop
    perform metis.recalc_one(tgt.id, p_year, p_month);
  end loop;
end $$;

-- Recalcula un indicador calculado en todos los meses con datos de sus entradas.
create or replace function metis.recalc_element(p_element uuid)
returns void language plpgsql security definer set search_path = metis, public as $$
declare t record; per record;
begin
  for t in
    select es.id as es_id, es.tenant_id, f.inputs
      from metis.element_scopes es
      join metis.metric_formulas f on f.element_id = es.element_id
     where es.element_id = p_element
  loop
    for per in
      select distinct r.year, r.month
        from metis.results r
        join metis.element_scopes ies on ies.id = r.element_scope_id
       where ies.tenant_id = t.tenant_id
         and (ies.id = t.es_id
              or ies.element_id in (select (x->>'element_id')::uuid from jsonb_array_elements(t.inputs) x))
    loop
      perform metis.recalc_one(t.es_id, per.year, per.month);
    end loop;
  end loop;
end $$;

-- Recalcula los indicadores que usan este elemento como entrada (todos los meses).
create or replace function metis.recalc_inputs_of(p_element uuid)
returns void language plpgsql security definer set search_path = metis, public as $$
declare f record;
begin
  for f in
    select mf.element_id from metis.metric_formulas mf
     where exists (select 1 from jsonb_array_elements(mf.inputs) x where x->>'element_id' = p_element::text)
  loop
    perform metis.recalc_element(f.element_id);
  end loop;
end $$;

revoke execute on function metis.recalc_one(uuid, int, int), metis.recalc_dependents(uuid, int, int),
  metis.recalc_element(uuid), metis.recalc_inputs_of(uuid) from public, anon, authenticated;

-- ------------------------------------------------- validación de la fórmula ---
create or replace function metis.metric_formulas_check()
returns trigger language plpgsql security definer set search_path = metis, public as $$
declare n int; i jsonb; e text; s text; cyc boolean;
begin
  if jsonb_typeof(new.inputs) is distinct from 'array' then
    raise exception 'FORMULA: las entradas deben ser una lista' using errcode = 'check_violation';
  end if;
  n := jsonb_array_length(new.inputs);
  if n < 2 then
    raise exception 'FORMULA: se necesitan al menos dos indicadores de entrada' using errcode = 'check_violation';
  end if;
  if new.op in ('ratio', 'pct') and n <> 2 then
    raise exception 'FORMULA: la razón y el porcentaje usan exactamente dos indicadores' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from metis.elements el where el.id = new.element_id and el.tenant_id = new.tenant_id) then
    raise exception 'FORMULA: el indicador no pertenece a esta empresa' using errcode = 'check_violation';
  end if;
  for i in select x from jsonb_array_elements(new.inputs) x loop
    e := i->>'element_id';
    s := nullif(i->>'scope_id', '');
    if e is null or e !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'FORMULA: una entrada no es válida' using errcode = 'check_violation';
    end if;
    if s is not null and s !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'FORMULA: un alcance no es válido' using errcode = 'check_violation';
    end if;
    if not exists (select 1 from metis.elements el where el.id = e::uuid and el.tenant_id = new.tenant_id) then
      raise exception 'FORMULA: una entrada no pertenece a esta empresa' using errcode = 'check_violation';
    end if;
    if s is not null and not exists (select 1 from metis.scopes sc where sc.id = s::uuid and sc.tenant_id = new.tenant_id) then
      raise exception 'FORMULA: un alcance no pertenece a esta empresa' using errcode = 'check_violation';
    end if;
  end loop;

  -- ciclos: ¿desde las entradas se llega otra vez a este indicador?
  with recursive reach(el) as (
    select (x->>'element_id')::uuid from jsonb_array_elements(new.inputs) x
    union
    select (y->>'element_id')::uuid
      from reach
      join metis.metric_formulas f on f.element_id = reach.el and f.element_id <> new.element_id
      cross join lateral jsonb_array_elements(f.inputs) y
  )
  select exists (select 1 from reach where el = new.element_id) into cyc;
  if cyc then
    raise exception 'FORMULA: eso crearía un círculo: un indicador acabaría dependiendo de sí mismo' using errcode = 'check_violation';
  end if;

  new.updated_at := now();
  if new.updated_by is null then new.updated_by := auth.uid(); end if;
  return new;
end $$;

drop trigger if exists metric_formulas_check on metis.metric_formulas;
create trigger metric_formulas_check before insert or update on metis.metric_formulas
  for each row execute function metis.metric_formulas_check();

-- Al definir o cambiar la fórmula se recalcula todo lo que tenga datos de entrada.
create or replace function metis.metric_formulas_recalc()
returns trigger language plpgsql security definer set search_path = metis, public as $$
begin
  perform metis.recalc_element(new.element_id);
  return null;
end $$;

drop trigger if exists metric_formulas_recalc on metis.metric_formulas;
create trigger metric_formulas_recalc after insert or update on metis.metric_formulas
  for each row execute function metis.metric_formulas_recalc();

-- ------------------------------------------- triggers sobre metis.results ---
-- Un indicador calculado no se captura a mano.
create or replace function metis.results_block_calculated()
returns trigger language plpgsql security definer set search_path = metis, public as $$
declare r record; eid uuid;
begin
  if coalesce(current_setting('metis.calc', true), '') = '1' then return coalesce(new, old); end if;
  r := coalesce(new, old);
  select es.element_id into eid from metis.element_scopes es where es.id = r.element_scope_id;
  -- si el elemento-alcance ya no existe, es un borrado en cascada
  if eid is not null and exists (select 1 from metis.metric_formulas f where f.element_id = eid) then
    raise exception 'CALCULADO: este indicador se calcula solo; no se captura a mano.' using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end $$;

drop trigger if exists results_block_calculated on metis.results;
create trigger results_block_calculated before insert or update or delete on metis.results
  for each row execute function metis.results_block_calculated();

-- Cuando cambia un dato, se recalculan los indicadores que lo usan.
create or replace function metis.results_recalc()
returns trigger language plpgsql security definer set search_path = metis, public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform metis.recalc_dependents(old.element_scope_id, old.year, old.month);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    if tg_op = 'INSERT' or (new.element_scope_id, new.year, new.month) is distinct from (old.element_scope_id, old.year, old.month)
       or new.value is distinct from old.value then
      perform metis.recalc_dependents(new.element_scope_id, new.year, new.month);
    end if;
  end if;
  return null;
end $$;

drop trigger if exists results_recalc on metis.results;
create trigger results_recalc after insert or update or delete on metis.results
  for each row execute function metis.results_recalc();

-- Historial: los cambios por cálculo llevan origen 'calc' y no tienen autor.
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
    -- si se borra el elemento-alcance completo, el historial se va con él (cascade); aquí sólo se registra el borrado del dato
    if exists (select 1 from metis.element_scopes es where es.id = old.element_scope_id) then
      who := case when calc then null else auth.uid() end;
      insert into metis.result_history (tenant_id, element_scope_id, year, month, old_value, new_value, old_log, new_log, source, changed_by)
      values (old.tenant_id, old.element_scope_id, old.year, old.month, old.value, null, old.log, null, src, who);
    end if;
  end if;
  return null;
end $$;

-- ------------------------------------- triggers sobre metis.element_scopes ---
-- Si se agrega, quita o mueve un elemento-alcance, se recalcula lo que depende de él.
create or replace function metis.element_scopes_recalc()
returns trigger language plpgsql security definer set search_path = metis, public as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    perform metis.recalc_element(new.element_id);
    perform metis.recalc_inputs_of(new.element_id);
  end if;
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and (new.element_id, new.scope_id) is distinct from (old.element_id, old.scope_id)) then
    perform metis.recalc_inputs_of(old.element_id);
  end if;
  return null;
end $$;

drop trigger if exists element_scopes_recalc on metis.element_scopes;
create trigger element_scopes_recalc after insert or delete or update of element_id, scope_id on metis.element_scopes
  for each row execute function metis.element_scopes_recalc();

-- ---------------------------------------------------------------------- RLS ---
alter table metis.metric_formulas enable row level security;

drop policy if exists metric_formulas_select on metis.metric_formulas;
create policy metric_formulas_select on metis.metric_formulas for select
  using (tenant_id in (select metis.current_tenant_ids()));
drop policy if exists metric_formulas_write on metis.metric_formulas;
create policy metric_formulas_write on metis.metric_formulas for all
  using (metis.has_role(tenant_id, 'owner', 'admin'))
  with check (metis.has_role(tenant_id, 'owner', 'admin'));

grant select, insert, update, delete on metis.metric_formulas to authenticated;
grant all on metis.metric_formulas to service_role;

-- ------------------------------------------------------------ tiempo real ---
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'metis' and tablename = 'metric_formulas') then
      alter publication supabase_realtime add table metis.metric_formulas;
    end if;
  end if;
end $$;
