-- Prueba de la migración 0030 (API para enviar resultados). Corre dentro de una transacción y
-- termina con rollback: no deja nada. Falla con excepción si algo no se comporta como se espera.
--   sudo -u postgres psql -q -v ON_ERROR_STOP=1 -d BASE -f supabase/tests/api_test.sql
\set ON_ERROR_STOP on
begin;
alter table auth.users add column if not exists raw_user_meta_data jsonb;

-- Datos de prueba
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin@t.mx'),
  ('00000000-0000-4000-8000-0000000000a2', 'miembro@t.mx'),
  ('00000000-0000-4000-8000-0000000000b1', 'otro@t.mx') on conflict do nothing;
insert into metis.profiles (id, full_name, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'Admin', 'admin@t.mx'),
  ('00000000-0000-4000-8000-0000000000a2', 'Miembro', 'miembro@t.mx'),
  ('00000000-0000-4000-8000-0000000000b1', 'Otro', 'otro@t.mx') on conflict do nothing;
insert into metis.tenants (id, slug, name) values
  ('00000000-0000-4000-8000-0000000000d1', 'ta-api', 'Empresa A'),
  ('00000000-0000-4000-8000-0000000000d2', 'tb-api', 'Empresa B');
insert into metis.memberships (tenant_id, user_id, role) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000a1', 'admin'),
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000a2', 'member'),
  ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000b1', 'admin')
  on conflict (tenant_id, user_id) do update set role = excluded.role, active = true;
insert into metis.objectives (id, tenant_id, name) values
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000d1', 'Obj A');
insert into metis.laes (id, tenant_id, objective_id, name) values
  ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000e1', 'LAE A');
insert into metis.scope_types (id, tenant_id, name) values
  ('00000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-0000000000d1', 'Nivel');
insert into metis.scopes (id, tenant_id, scope_type_id, name) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000e3', 'Nacional'),
  ('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000e3', 'Norte'),
  ('00000000-0000-4000-8000-0000000000f3', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000e3', 'Sur');
-- elementos: ventas, costos, margen (calculado), total regional (calculado)
insert into metis.elements (id, tenant_id, lae_id, name) values
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000e2', 'Ventas'),
  ('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000e2', 'EBITDA'),
  ('00000000-0000-4000-8000-000000000103', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000e2', 'Margen'),
  ('00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000e2', 'Costos'),
  ('00000000-0000-4000-8000-000000000105', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000e2', 'Total ventas'),
  ('00000000-0000-4000-8000-000000000106', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000e2', 'Extra');
insert into metis.elements (id, tenant_id, lae_id, name)
  select '00000000-0000-4000-8000-000000000199', '00000000-0000-4000-8000-0000000000d2', l.id, 'Ajeno'
  from (select '00000000-0000-4000-8000-0000000000e9'::uuid as id) l where false;
insert into metis.element_scopes (id, tenant_id, element_id, scope_id, owner_user_id) values
  ('00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000a2'),
  ('00000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000a2'),
  ('00000000-0000-4000-8000-000000000203', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000103', '00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000a2'),
  ('00000000-0000-4000-8000-000000000204', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000a2'),
  ('00000000-0000-4000-8000-000000000205', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-0000000000f3', '00000000-0000-4000-8000-0000000000a2'),
  ('00000000-0000-4000-8000-000000000206', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000105', '00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000a2'),
  ('00000000-0000-4000-8000-000000000207', '00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000a2');

create or replace function pg_temp.val(p_es text, p_m int) returns numeric language sql as $$
  select value from metis.results where element_scope_id = p_es::uuid and year = 2026 and month = p_m $$;
create or replace function pg_temp.has(p_es text, p_m int) returns boolean language sql as $$
  select exists (select 1 from metis.results where element_scope_id = p_es::uuid and year = 2026 and month = p_m) $$;
create or replace function pg_temp.fails(p_sql text, p_like text) returns boolean language plpgsql as $$
begin
  begin execute p_sql; return false;
  exception when others then
    if sqlerrm like p_like then return true; end if;
    raise exception 'error distinto al esperado (%): %', p_like, sqlerrm;
  end;
end $$;


-- Fórmula: Margen = EBITDA / Ventas * 100 (para comprobar que la API dispara el recálculo)
insert into metis.metric_formulas (tenant_id, element_id, op, inputs) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000103', 'pct',
   '[{"element_id":"00000000-0000-4000-8000-000000000102"},{"element_id":"00000000-0000-4000-8000-000000000101"}]');
update metis.elements set code = 'VTA' where id = '00000000-0000-4000-8000-000000000101';
update metis.elements set code = 'EBITDA' where id = '00000000-0000-4000-8000-000000000102';

-- Llaves: A activa, A revocada, B activa (otra empresa)
insert into metis.api_keys (id, tenant_id, name, prefix, key_hash) values
  ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-0000000000d1', 'ERP', 'mts_aaaa', repeat('a', 64)),
  ('00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-0000000000d1', 'Vieja', 'mts_bbbb', repeat('b', 64)),
  ('00000000-0000-4000-8000-000000000303', '00000000-0000-4000-8000-0000000000d2', 'Otra', 'mts_cccc', repeat('c', 64));
update metis.api_keys set revoked_at = now() where id = '00000000-0000-4000-8000-000000000302';

-- 1) llave inválida y revocada
do $$ begin
  if not pg_temp.fails($q$select metis.api_ingest(repeat('d', 64), '[]')$q$, 'LLAVE:%') then raise exception '1: aceptó llave inexistente'; end if;
  if not pg_temp.fails($q$select metis.api_ingest(repeat('b', 64), '[]')$q$, 'LLAVE:%') then raise exception '1: aceptó llave revocada'; end if;
  if not pg_temp.fails($q$select metis.api_catalog(repeat('b', 64))$q$, 'LLAVE:%') then raise exception '1: catálogo con llave revocada'; end if;
end $$;

-- 2) catálogo: sólo la empresa de la llave; marca calculados
do $$ declare c jsonb := metis.api_catalog(repeat('a', 64)); begin
  if jsonb_array_length(c) <> 7 then raise exception '2: catálogo con % renglones', jsonb_array_length(c); end if;
  if not exists (select 1 from jsonb_array_elements(c) x where x->>'indicador' = 'Margen' and (x->>'calculado')::boolean) then raise exception '2: no marca calculado'; end if;
  if jsonb_array_length(metis.api_catalog(repeat('c', 64))) <> 0 then raise exception '2: otra empresa ve datos'; end if;
end $$;

-- 3) envío mixto: por id, por código, por nombre; errores renglón por renglón
do $$ declare r jsonb; begin
  r := metis.api_ingest(repeat('a', 64), '[
    {"id":"00000000-0000-4000-8000-000000000201","anio":2026,"mes":3,"valor":1000},
    {"indicador":"ebitda","alcance":"nacional","anio":2026,"mes":3,"valor":150,"nota":"Cierre contable"},
    {"indicador":"Margen","alcance":"Nacional","anio":2026,"mes":3,"valor":99},
    {"indicador":"VTA","alcance":"Norte","anio":2026,"mes":3,"valor":null},
    {"indicador":"VTA","alcance":"Oeste","anio":2026,"mes":3,"valor":5},
    {"indicador":"VTA","alcance":"Sur","anio":2026,"mes":13,"valor":5},
    {"indicador":"VTA","alcance":"Sur","anio":2026,"mes":3,"valor":"abc"},
    {"id":"no-es-uuid","anio":2026,"mes":3,"valor":1},
    "texto"
  ]');
  if (r->>'recibidos')::int <> 9 or (r->>'guardados')::int <> 2 then raise exception '3: conteo %', r; end if;
  if (r->'resultados'->2->>'error') not like 'CALCULADO:%' then raise exception '3: calculado %', r->'resultados'->2; end if;
  if (r->'resultados'->3->>'error') not like 'SIN_VALOR:%' then raise exception '3: sin valor %', r->'resultados'->3; end if;
  if (r->'resultados'->4->>'error') not like 'NO_EXISTE:%' then raise exception '3: alcance %', r->'resultados'->4; end if;
  if (r->'resultados'->5->>'error') not like 'FORMATO:%' then raise exception '3: mes %', r->'resultados'->5; end if;
  if (r->'resultados'->6->>'error') not like 'FORMATO:%' then raise exception '3: valor %', r->'resultados'->6; end if;
  if (r->'resultados'->7->>'error') not like 'NO_EXISTE:%' then raise exception '3: id %', r->'resultados'->7; end if;
  if (r->'resultados'->8->>'error') not like 'FORMATO:%' then raise exception '3: objeto %', r->'resultados'->8; end if;
  if pg_temp.val('00000000-0000-4000-8000-000000000201', 3) <> 1000 then raise exception '3: ventas'; end if;
  if pg_temp.val('00000000-0000-4000-8000-000000000202', 3) <> 150 then raise exception '3: ebitda'; end if;
  -- el margen se calculó solo (15 %), y lo de "valor 99" no entró
  if pg_temp.val('00000000-0000-4000-8000-000000000203', 3) <> 15 then raise exception '3: margen %', pg_temp.val('00000000-0000-4000-8000-000000000203', 3); end if;
  if pg_temp.has('00000000-0000-4000-8000-000000000204', 3) then raise exception '3: guardó un nulo'; end if;
end $$;

-- 4) historial con origen sync, sin autor, con nota; última vez usada
do $$ begin
  if not exists (select 1 from metis.result_history where element_scope_id = '00000000-0000-4000-8000-000000000202' and source = 'sync' and changed_by is null and new_log = 'Cierre contable') then raise exception '4: historial sync'; end if;
  if not exists (select 1 from metis.result_history where element_scope_id = '00000000-0000-4000-8000-000000000203' and source = 'calc') then raise exception '4: historial calc'; end if;
  if (select last_used_at from metis.api_keys where id = '00000000-0000-4000-8000-000000000301') is null then raise exception '4: last_used_at'; end if;
  if coalesce(current_setting('metis.sync', true), '') = '1' then raise exception '4: dejó metis.sync encendido'; end if;
end $$;

-- 5) reenvío actualiza (no duplica) y conserva la nota si no viene otra
do $$ declare r jsonb; begin
  r := metis.api_ingest(repeat('a', 64), '[{"indicador":"EBITDA","alcance":"Nacional","anio":2026,"mes":3,"valor":200}]');
  if (r->>'guardados')::int <> 1 then raise exception '5: %', r; end if;
  if (select count(*) from metis.results where element_scope_id = '00000000-0000-4000-8000-000000000202' and year = 2026 and month = 3) <> 1 then raise exception '5: duplicó'; end if;
  if (select log from metis.results where element_scope_id = '00000000-0000-4000-8000-000000000202' and year = 2026 and month = 3) <> 'Cierre contable' then raise exception '5: perdió la nota'; end if;
  if pg_temp.val('00000000-0000-4000-8000-000000000203', 3) <> 20 then raise exception '5: no recalculó'; end if;
end $$;

-- 6) mes cerrado: se rechaza; otra empresa no puede escribir en esta
insert into metis.period_closes (tenant_id, year, month, action) values ('00000000-0000-4000-8000-0000000000d1', 2026, 4, 'close');
do $$ declare r jsonb; begin
  r := metis.api_ingest(repeat('a', 64), '[{"id":"00000000-0000-4000-8000-000000000201","anio":2026,"mes":4,"valor":1}]');
  if (r->'resultados'->0->>'error') not like 'PERIODO_CERRADO:%' then raise exception '6: cierre %', r; end if;
  r := metis.api_ingest(repeat('c', 64), '[{"id":"00000000-0000-4000-8000-000000000201","anio":2026,"mes":5,"valor":1},{"indicador":"VTA","alcance":"Nacional","anio":2026,"mes":5,"valor":1}]');
  if (r->>'guardados')::int <> 0 then raise exception '6: otra empresa escribió %', r; end if;
  if pg_temp.has('00000000-0000-4000-8000-000000000201', 5) then raise exception '6: dato ajeno'; end if;
end $$;

-- 7) límites de formato
do $$ begin
  if not pg_temp.fails($q$select metis.api_ingest(repeat('a', 64), '{"a":1}')$q$, 'FORMATO:%') then raise exception '7: aceptó objeto'; end if;
  if not pg_temp.fails($q$select metis.api_ingest(repeat('a', 64), (select jsonb_agg(1) from generate_series(1, 501)))$q$, 'FORMATO:%') then raise exception '7: aceptó 501'; end if;
end $$;

-- 8) llaves: no se modifican ni se reactivan
do $$ begin
  if not pg_temp.fails($q$update metis.api_keys set key_hash = repeat('e', 64) where id = '00000000-0000-4000-8000-000000000301'$q$, 'LLAVE:%') then raise exception '8: cambió huella'; end if;
  if not pg_temp.fails($q$update metis.api_keys set revoked_at = null where id = '00000000-0000-4000-8000-000000000302'$q$, 'LLAVE:%') then raise exception '8: reactivó'; end if;
end $$;

-- 9) permisos: admin ve y crea llaves; miembro no ve ni crea; otra empresa no ve; nadie llama las funciones desde el navegador
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$ begin
  if (select count(*) from metis.api_keys) <> 2 then raise exception '9: admin ve %', (select count(*) from metis.api_keys); end if;
  insert into metis.api_keys (tenant_id, name, prefix, key_hash) values ('00000000-0000-4000-8000-0000000000d1', 'Nueva', 'mts_ffff', repeat('f', 64));
  update metis.api_keys set revoked_at = now() where key_hash = repeat('f', 64);
  if not pg_temp.fails($q$select metis.api_ingest(repeat('a', 64), '[]')$q$, '%permission denied%') then raise exception '9: admin llamó api_ingest'; end if;
  if not pg_temp.fails($q$insert into metis.api_keys (tenant_id, name, prefix, key_hash) values ('00000000-0000-4000-8000-0000000000d2', 'X', 'mts_x', repeat('9', 64))$q$, '%row-level security%') then raise exception '9: admin creó llave en otra empresa'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$ begin
  if (select count(*) from metis.api_keys) <> 0 then raise exception '9: miembro ve llaves'; end if;
  if not pg_temp.fails($q$insert into metis.api_keys (tenant_id, name, prefix, key_hash) values ('00000000-0000-4000-8000-0000000000d1', 'X', 'mts_x', repeat('8', 64))$q$, '%row-level security%') then raise exception '9: miembro creó llave'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b1', true);
do $$ begin
  if exists (select 1 from metis.api_keys where tenant_id = '00000000-0000-4000-8000-0000000000d1') then raise exception '9: otra empresa ve llaves'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub', '', true);

-- 10) la captura manual sigue con origen manual
insert into metis.results (tenant_id, element_scope_id, year, month, value, loaded_by)
  values ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000207', 2026, 3, 7, '00000000-0000-4000-8000-0000000000a2');
do $$ begin
  if not exists (select 1 from metis.result_history where element_scope_id = '00000000-0000-4000-8000-000000000207' and source = 'manual' and changed_by = '00000000-0000-4000-8000-0000000000a2') then raise exception '10: manual'; end if;
end $$;

select 'OK: api' as resultado;
rollback;
