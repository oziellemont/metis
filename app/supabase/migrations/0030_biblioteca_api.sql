-- =============================================================================
-- METIS · 0030 · Biblioteca de métricas · Etapa 5: API para enviar resultados
--
--  - metis.api_keys: llaves por empresa. Sólo se guarda la huella (sha256) de la llave; la llave
--    completa se muestra una sola vez al crearla. Dueño y administradores las ven y las revocan.
--  - metis.api_ingest(huella, renglones): la usa sólo el servidor (service_role). Valida la llave,
--    guarda cada resultado y responde renglón por renglón. Respeta las reglas de siempre:
--      · un mes cerrado no acepta datos (PERIODO_CERRADO),
--      · un indicador calculado no se envía (CALCULADO),
--      · sólo se aceptan indicadores y alcances de la misma empresa de la llave,
--      · no hay ceros inventados: un renglón sin valor se rechaza.
--    El historial queda con origen 'sync' («Integración (API)») y los calculados se recalculan solos.
--  - metis.api_catalog(huella): lista los indicadores y alcances que la llave puede enviar.
--
--  Requiere 0026 (historial) y 0029 (calculados). Idempotente. Reversa: docs/sql/0030_revertir.sql
-- =============================================================================

create table if not exists metis.api_keys (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references metis.tenants(id) on delete cascade,
  name         text not null check (length(btrim(name)) between 1 and 80),
  prefix       text not null,
  key_hash     text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  created_by   uuid references metis.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at   timestamptz
);
create index if not exists api_keys_tenant_idx on metis.api_keys (tenant_id);

alter table metis.api_keys enable row level security;
drop policy if exists api_keys_select on metis.api_keys;
create policy api_keys_select on metis.api_keys for select
  using (metis.has_role(tenant_id, 'owner', 'admin'));
drop policy if exists api_keys_insert on metis.api_keys;
create policy api_keys_insert on metis.api_keys for insert
  with check (metis.has_role(tenant_id, 'owner', 'admin') and revoked_at is null and last_used_at is null);
drop policy if exists api_keys_update on metis.api_keys;
create policy api_keys_update on metis.api_keys for update
  using (metis.has_role(tenant_id, 'owner', 'admin'))
  with check (metis.has_role(tenant_id, 'owner', 'admin'));
grant select, insert, update on metis.api_keys to authenticated;
grant all on metis.api_keys to service_role;

-- Una llave sólo puede revocarse: nombre, huella y empresa no cambian después de crearla.
create or replace function metis.api_keys_guard()
returns trigger language plpgsql set search_path = metis, public as $$
begin
  if new.tenant_id is distinct from old.tenant_id or new.key_hash is distinct from old.key_hash
     or new.prefix is distinct from old.prefix or new.created_by is distinct from old.created_by
     or new.created_at is distinct from old.created_at then
    raise exception 'LLAVE: una llave no se modifica; revócala y crea otra.' using errcode = 'check_violation';
  end if;
  if old.revoked_at is not null and new.revoked_at is distinct from old.revoked_at then
    raise exception 'LLAVE: una llave revocada no se reactiva.' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists api_keys_guard on metis.api_keys;
create trigger api_keys_guard before update on metis.api_keys
  for each row execute function metis.api_keys_guard();

-- ------------------------------------------------- historial con origen 'sync' ---
create or replace function metis.results_audit()
returns trigger language plpgsql security definer set search_path = metis, public as $$
declare calc boolean := coalesce(current_setting('metis.calc', true), '') = '1';
        sync boolean := coalesce(current_setting('metis.sync', true), '') = '1';
        src text; who uuid;
begin
  src := case when calc then 'calc' when sync then 'sync' else 'manual' end;
  if tg_op = 'INSERT' then
    who := case when calc or sync then null else coalesce(auth.uid(), new.loaded_by) end;
    insert into metis.result_history (tenant_id, element_scope_id, year, month, old_value, new_value, old_log, new_log, source, changed_by)
    values (new.tenant_id, new.element_scope_id, new.year, new.month, null, new.value, null, new.log, src, who);
  elsif tg_op = 'UPDATE' then
    if new.value is distinct from old.value or new.log is distinct from old.log then
      who := case when calc or sync then null else coalesce(auth.uid(), new.loaded_by) end;
      insert into metis.result_history (tenant_id, element_scope_id, year, month, old_value, new_value, old_log, new_log, source, changed_by)
      values (new.tenant_id, new.element_scope_id, new.year, new.month, old.value, new.value, old.log, new.log, src, who);
    end if;
  elsif tg_op = 'DELETE' then
    if exists (select 1 from metis.element_scopes es where es.id = old.element_scope_id) then
      who := case when calc or sync then null else auth.uid() end;
      insert into metis.result_history (tenant_id, element_scope_id, year, month, old_value, new_value, old_log, new_log, source, changed_by)
      values (old.tenant_id, old.element_scope_id, old.year, old.month, old.value, null, old.log, null, src, who);
    end if;
  end if;
  return null;
end $$;

-- ------------------------------------------------------------- llave → empresa ---
create or replace function metis.api_tenant_of(p_hash text)
returns uuid language sql stable security definer set search_path = metis, public as $$
  select tenant_id from metis.api_keys where key_hash = p_hash and revoked_at is null
$$;

-- -------------------------------------------------------------------- catálogo ---
create or replace function metis.api_catalog(p_hash text)
returns jsonb language plpgsql stable security definer set search_path = metis, public as $$
declare t uuid := metis.api_tenant_of(p_hash);
begin
  if t is null then raise exception 'LLAVE: llave inválida o revocada.' using errcode = 'insufficient_privilege'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', es.id, 'indicador', e.name, 'codigo', e.code, 'alcance', s.name, 'unidad', e.unit,
      'calculado', exists (select 1 from metis.metric_formulas f where f.element_id = e.id)
    ) order by e.name, s.name)
    from metis.element_scopes es
    join metis.elements e on e.id = es.element_id and e.active
    join metis.scopes s on s.id = es.scope_id
    where es.tenant_id = t and es.active
  ), '[]'::jsonb);
end $$;

-- ------------------------------------------------------------------- recepción ---
-- p_items: [{ "id": uuid } | { "indicador": código o nombre, "alcance": nombre }, "anio", "mes", "valor", "nota"? ]
create or replace function metis.api_ingest(p_hash text, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = metis, public as $$
declare
  t uuid := metis.api_tenant_of(p_hash);
  it jsonb; i int := 0; out jsonb := '[]'::jsonb;
  es_id uuid; y int; m int; v numeric; note text; n int; ok_count int := 0; prev text;
begin
  if t is null then raise exception 'LLAVE: llave inválida o revocada.' using errcode = 'insufficient_privilege'; end if;
  if jsonb_typeof(p_items) <> 'array' then raise exception 'FORMATO: se espera una lista de resultados.' using errcode = 'invalid_parameter_value'; end if;
  if jsonb_array_length(p_items) > 500 then raise exception 'FORMATO: máximo 500 resultados por envío.' using errcode = 'invalid_parameter_value'; end if;

  update metis.api_keys set last_used_at = now() where key_hash = p_hash;
  prev := current_setting('metis.sync', true);
  perform set_config('metis.sync', '1', true);

  for it in select * from jsonb_array_elements(p_items) loop
    i := i + 1; es_id := null;
    begin
      if jsonb_typeof(it) <> 'object' then raise exception 'FORMATO: cada resultado es un objeto.'; end if;
      -- ¿qué indicador y alcance?
      if coalesce(it->>'id', '') <> '' then
        begin es_id := (it->>'id')::uuid; exception when others then raise exception 'NO_EXISTE: el id no es válido.'; end;
        if not exists (select 1 from metis.element_scopes where id = es_id and tenant_id = t and active) then
          raise exception 'NO_EXISTE: ese indicador y alcance no existe en esta empresa.';
        end if;
      else
        if coalesce(btrim(it->>'indicador'), '') = '' or coalesce(btrim(it->>'alcance'), '') = '' then
          raise exception 'FORMATO: indica "id", o bien "indicador" y "alcance".';
        end if;
        select count(*), min(es.id::text)::uuid into n, es_id
        from metis.element_scopes es
        join metis.elements e on e.id = es.element_id and e.active
        join metis.scopes s on s.id = es.scope_id
        where es.tenant_id = t and es.active
          and (lower(e.code) = lower(btrim(it->>'indicador')) or lower(e.name) = lower(btrim(it->>'indicador')))
          and lower(s.name) = lower(btrim(it->>'alcance'));
        if n = 0 then raise exception 'NO_EXISTE: no hay un indicador "%" en el alcance "%".', it->>'indicador', it->>'alcance'; end if;
        if n > 1 then raise exception 'AMBIGUO: hay más de un indicador con ese nombre; usa "id" o el código.'; end if;
      end if;
      -- periodo y valor
      begin y := (it->>'anio')::int; m := (it->>'mes')::int; exception when others then raise exception 'FORMATO: "anio" y "mes" deben ser números.'; end;
      if y is null or y < 2000 or y > 2100 then raise exception 'FORMATO: "anio" fuera de rango.'; end if;
      if m is null or m < 1 or m > 12 then raise exception 'FORMATO: "mes" debe ir de 1 a 12.'; end if;
      if it->'valor' is null or jsonb_typeof(it->'valor') = 'null' then raise exception 'SIN_VALOR: falta "valor"; si no hay dato, no lo envíes.'; end if;
      begin v := (it->>'valor')::numeric; exception when others then raise exception 'FORMATO: "valor" debe ser un número.'; end;
      note := nullif(left(btrim(coalesce(it->>'nota', '')), 500), '');

      insert into metis.results (tenant_id, element_scope_id, year, month, value, log, loaded_by, loaded_at)
      values (t, es_id, y, m, v, note, null, now())
      on conflict (element_scope_id, year, month)
      do update set value = excluded.value, log = coalesce(excluded.log, metis.results.log), loaded_by = null, loaded_at = now();

      ok_count := ok_count + 1;
      out := out || jsonb_build_object('n', i, 'ok', true, 'id', es_id);
    exception when others then
      out := out || jsonb_build_object('n', i, 'ok', false, 'id', es_id, 'error', sqlerrm);
    end;
  end loop;

  perform set_config('metis.sync', coalesce(prev, ''), true);
  return jsonb_build_object('recibidos', i, 'guardados', ok_count, 'resultados', out);
end $$;

revoke all on function metis.api_tenant_of(text) from public, anon, authenticated;
revoke all on function metis.api_catalog(text) from public, anon, authenticated;
revoke all on function metis.api_ingest(text, jsonb) from public, anon, authenticated;
grant execute on function metis.api_tenant_of(text) to service_role;
grant execute on function metis.api_catalog(text) to service_role;
grant execute on function metis.api_ingest(text, jsonb) to service_role;
