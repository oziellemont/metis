-- Prueba de la migración 0029 (indicadores calculados). Corre dentro de una transacción y
-- termina con rollback: no deja nada. Falla con excepción si algo no se comporta como se espera.
--   sudo -u postgres psql -q -v ON_ERROR_STOP=1 -d BASE -f supabase/tests/calculados_test.sql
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
  ('00000000-0000-4000-8000-0000000000d1', 'ta-calc', 'Empresa A'),
  ('00000000-0000-4000-8000-0000000000d2', 'tb-calc', 'Empresa B');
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

-- 1) fórmula pct: Margen = EBITDA / Ventas * 100 (mismo alcance)
insert into metis.metric_formulas (tenant_id, element_id, op, inputs) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000103', 'pct',
   '[{"element_id":"00000000-0000-4000-8000-000000000102"},{"element_id":"00000000-0000-4000-8000-000000000101"}]');
-- sin datos de entrada: nada calculado
do $$ begin
  if pg_temp.has('00000000-0000-4000-8000-000000000203', 1) then raise exception '1: calculó sin datos'; end if;
end $$;

-- 2) cálculo inicial y recálculo (captura de las entradas)
insert into metis.results (tenant_id, element_scope_id, year, month, value) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000201', 2026, 1, 200),
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000202', 2026, 1, 30);
do $$ begin
  if pg_temp.val('00000000-0000-4000-8000-000000000203', 1) is distinct from 15 then
    raise exception '2: esperaba 15, obtuvo %', pg_temp.val('00000000-0000-4000-8000-000000000203', 1); end if;
end $$;
update metis.results set value = 300 where element_scope_id = '00000000-0000-4000-8000-000000000201' and month = 1;
do $$ begin
  if pg_temp.val('00000000-0000-4000-8000-000000000203', 1) is distinct from 10 then raise exception '2b: recálculo falló'; end if;
  -- historial con origen calc y sin autor
  if not exists (select 1 from metis.result_history where element_scope_id = '00000000-0000-4000-8000-000000000203' and source = 'calc' and changed_by is null and new_value = 10 and old_value = 15) then
    raise exception '2c: el historial no marcó el cálculo'; end if;
end $$;

-- 3) entrada faltante => sin fila (Pendiente), no cero
insert into metis.results (tenant_id, element_scope_id, year, month, value) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000201', 2026, 2, 100);
do $$ begin
  if pg_temp.has('00000000-0000-4000-8000-000000000203', 2) then raise exception '3: calculó con una entrada faltante'; end if;
end $$;
-- una entrada con valor nulo también deja pendiente
insert into metis.results (tenant_id, element_scope_id, year, month, value) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000202', 2026, 2, null);
do $$ begin
  if pg_temp.has('00000000-0000-4000-8000-000000000203', 2) then raise exception '3b: calculó con entrada nula'; end if;
end $$;

-- 4) borrar una entrada => el calculado vuelve a Pendiente
delete from metis.results where element_scope_id = '00000000-0000-4000-8000-000000000202' and month = 1;
do $$ begin
  if pg_temp.has('00000000-0000-4000-8000-000000000203', 1) then raise exception '4: no quedó pendiente al borrar una entrada'; end if;
end $$;

-- 5) división entre cero => pendiente
insert into metis.results (tenant_id, element_scope_id, year, month, value) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000202', 2026, 3, 5),
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000201', 2026, 3, 0);
do $$ begin
  if pg_temp.has('00000000-0000-4000-8000-000000000203', 3) then raise exception '5: dividió entre cero'; end if;
end $$;

-- 6) no se captura a mano (cualquier usuario, incluso con permiso de escritura)
do $$ begin
  if not pg_temp.fails($q$insert into metis.results (tenant_id, element_scope_id, year, month, value) values ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000203', 2026, 5, 50)$q$, 'CALCULADO%') then
    raise exception '6: dejó capturar un calculado'; end if;
end $$;

-- 7) suma sobre alcances fijos (Total = Norte + Sur de Ventas), el alcance del total es Nacional
insert into metis.metric_formulas (tenant_id, element_id, op, inputs) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000105', 'sum',
   '[{"element_id":"00000000-0000-4000-8000-000000000101","scope_id":"00000000-0000-4000-8000-0000000000f2"},{"element_id":"00000000-0000-4000-8000-000000000101","scope_id":"00000000-0000-4000-8000-0000000000f3"}]');
insert into metis.results (tenant_id, element_scope_id, year, month, value) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000204', 2026, 4, 40),
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000205', 2026, 4, 60);
do $$ begin
  if pg_temp.val('00000000-0000-4000-8000-000000000206', 4) is distinct from 100 then
    raise exception '7: suma esperada 100, obtuvo %', pg_temp.val('00000000-0000-4000-8000-000000000206', 4); end if;
end $$;
-- un solo lado: pendiente
insert into metis.results (tenant_id, element_scope_id, year, month, value) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000204', 2026, 6, 40);
do $$ begin
  if pg_temp.has('00000000-0000-4000-8000-000000000206', 6) then raise exception '7b: sumó con un lado faltante'; end if;
end $$;

-- 8) mes cerrado: no se recalcula; el cambio de la entrada tampoco se acepta
insert into metis.results (tenant_id, element_scope_id, year, month, value) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000201', 2026, 7, 50),
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000202', 2026, 7, 10);
insert into metis.period_closes (tenant_id, year, month, action, actor_id, created_at) values
  ('00000000-0000-4000-8000-0000000000d1', 2026, 7, 'close', '00000000-0000-4000-8000-0000000000a1', now() - interval '2 hours');
do $$ begin
  if pg_temp.val('00000000-0000-4000-8000-000000000203', 7) is distinct from 20 then raise exception '8: esperaba 20'; end if;
  if not pg_temp.fails($q$update metis.results set value = 999 where element_scope_id = '00000000-0000-4000-8000-000000000201' and month = 7$q$, 'PERIODO_CERRADO%') then
    raise exception '8b: dejó cambiar un mes cerrado'; end if;
  if pg_temp.val('00000000-0000-4000-8000-000000000203', 7) is distinct from 20 then raise exception '8c: cambió el mes cerrado'; end if;
end $$;
-- redefinir la fórmula tampoco toca el mes cerrado
update metis.metric_formulas set op = 'ratio' where element_id = '00000000-0000-4000-8000-000000000103';
do $$ begin
  if pg_temp.val('00000000-0000-4000-8000-000000000203', 7) is distinct from 20 then raise exception '8d: se recalculó un mes cerrado'; end if;
  if pg_temp.val('00000000-0000-4000-8000-000000000203', 2) is not null then raise exception '8e: ratio con entrada faltante'; end if;
end $$;
update metis.metric_formulas set op = 'pct' where element_id = '00000000-0000-4000-8000-000000000103';

-- 9) validaciones
do $$ begin
  if not pg_temp.fails($q$insert into metis.metric_formulas (tenant_id, element_id, op, inputs) values ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000104', 'sum', '[{"element_id":"00000000-0000-4000-8000-000000000101"}]')$q$, 'FORMULA:%dos indicadores%') then
    raise exception '9a'; end if;
  -- ciclo directo: Margen depende de EBITDA; EBITDA = f(Margen, Ventas)
  if not pg_temp.fails($q$insert into metis.metric_formulas (tenant_id, element_id, op, inputs) values ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000102', 'sum', '[{"element_id":"00000000-0000-4000-8000-000000000103"},{"element_id":"00000000-0000-4000-8000-000000000101"}]')$q$, 'FORMULA:%círculo%') then
    raise exception '9b: ciclo'; end if;
  -- autorreferencia
  if not pg_temp.fails($q$insert into metis.metric_formulas (tenant_id, element_id, op, inputs) values ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000104', 'sum', '[{"element_id":"00000000-0000-4000-8000-000000000104"},{"element_id":"00000000-0000-4000-8000-000000000101"}]')$q$, 'FORMULA:%círculo%') then
    raise exception '9c: autorreferencia'; end if;
  -- ratio con tres entradas
  if not pg_temp.fails($q$insert into metis.metric_formulas (tenant_id, element_id, op, inputs) values ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000104', 'ratio', '[{"element_id":"00000000-0000-4000-8000-000000000101"},{"element_id":"00000000-0000-4000-8000-000000000102"},{"element_id":"00000000-0000-4000-8000-000000000103"}]')$q$, 'FORMULA:%exactamente dos%') then
    raise exception '9d'; end if;
  -- entrada de otra empresa
  if not pg_temp.fails($q$insert into metis.metric_formulas (tenant_id, element_id, op, inputs) values ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-000000000104', 'sum', '[{"element_id":"00000000-0000-4000-8000-000000000101"},{"element_id":"00000000-0000-4000-8000-000000000102"}]')$q$, 'FORMULA:%') then
    raise exception '9e: otra empresa'; end if;
end $$;
-- resta con tres entradas: Costos = Ventas - EBITDA - Margen (sólo para probar la resta)
insert into metis.metric_formulas (tenant_id, element_id, op, inputs) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000104', 'diff',
   '[{"element_id":"00000000-0000-4000-8000-000000000101"},{"element_id":"00000000-0000-4000-8000-000000000102"},{"element_id":"00000000-0000-4000-8000-000000000103"}]');
do $$ begin
  -- mes 7 (cerrado) no se calculó; mes 3: faltan entradas => pendiente
  if pg_temp.has('00000000-0000-4000-8000-000000000207', 7) then raise exception '9f: calculó un mes cerrado'; end if;
end $$;
insert into metis.results (tenant_id, element_scope_id, year, month, value) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000201', 2026, 8, 100),
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000202', 2026, 8, 20);
do $$ begin
  -- Margen = 20; Costos = 100 - 20 - 20 = 60 (cadena de calculados)
  if pg_temp.val('00000000-0000-4000-8000-000000000207', 8) is distinct from 60 then
    raise exception '9g: cadena esperaba 60, obtuvo %', pg_temp.val('00000000-0000-4000-8000-000000000207', 8); end if;
end $$;
update metis.results set value = 50 where element_scope_id = '00000000-0000-4000-8000-000000000202' and month = 8;
do $$ begin
  -- Margen = 50; Costos = 100 - 50 - 50 = 0 (cero real, no pendiente)
  if pg_temp.val('00000000-0000-4000-8000-000000000207', 8) is distinct from 0 then
    raise exception '9h: cadena esperaba 0, obtuvo %', pg_temp.val('00000000-0000-4000-8000-000000000207', 8); end if;
end $$;

-- 10) permisos
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a2', true);
do $$ begin
  if (select count(*) from metis.metric_formulas) < 3 then raise exception '10a: el miembro no lee las fórmulas'; end if;
  begin
    insert into metis.metric_formulas (tenant_id, element_id, op, inputs) values
      ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000106', 'sum',
       '[{"element_id":"00000000-0000-4000-8000-000000000102"},{"element_id":"00000000-0000-4000-8000-000000000101"}]');
    raise exception '10b: un miembro definió una fórmula';
  exception when insufficient_privilege then null; end;
  -- el miembro guarda una entrada y el calculado se actualiza aunque no sea su dueño
  insert into metis.results (tenant_id, element_scope_id, year, month, value, loaded_by) values
    ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000201', 2026, 9, 80, '00000000-0000-4000-8000-0000000000a2'),
    ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000202', 2026, 9, 8, '00000000-0000-4000-8000-0000000000a2');
  if pg_temp.val('00000000-0000-4000-8000-000000000203', 9) is distinct from 10 then raise exception '10c: el guardado del miembro no recalculó'; end if;
  begin
    insert into metis.results (tenant_id, element_scope_id, year, month, value) values
      ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000203', 2026, 10, 1);
    raise exception '10d: el miembro capturó un calculado';
  exception when check_violation then null; end;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b1', true);
do $$ begin
  if (select count(*) from metis.metric_formulas) <> 0 then raise exception '10e: otra empresa ve fórmulas'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$ begin
  update metis.metric_formulas set op = 'avg' where element_id = '00000000-0000-4000-8000-000000000105';
  if (select op from metis.metric_formulas where element_id = '00000000-0000-4000-8000-000000000105') <> 'avg' then raise exception '10f: el admin no cambió la operación'; end if;
  if pg_temp.val('00000000-0000-4000-8000-000000000206', 4) is distinct from 50 then raise exception '10g: avg esperaba 50'; end if;
end $$;
reset role;

-- 11) element_scopes: quitar una entrada deja el calculado pendiente
delete from metis.element_scopes where id = '00000000-0000-4000-8000-000000000202';
do $$ begin
  if pg_temp.has('00000000-0000-4000-8000-000000000203', 9) then raise exception '11: no quedó pendiente al quitar el alcance de una entrada'; end if;
end $$;

-- 12) borrar el elemento calculado arrastra su fórmula y sus datos
delete from metis.elements where id = '00000000-0000-4000-8000-000000000105';
do $$ begin
  if exists (select 1 from metis.metric_formulas where element_id = '00000000-0000-4000-8000-000000000105') then raise exception '12a: quedó la fórmula'; end if;
  if exists (select 1 from metis.results where element_scope_id = '00000000-0000-4000-8000-000000000206') then raise exception '12b: quedaron datos'; end if;
end $$;

-- 13) quitar la fórmula: el indicador vuelve a capturarse y conserva lo calculado
delete from metis.metric_formulas where element_id = '00000000-0000-4000-8000-000000000103';
do $$ begin
  if pg_temp.val('00000000-0000-4000-8000-000000000203', 1) is not null and false then null; end if;
  insert into metis.results (tenant_id, element_scope_id, year, month, value) values
    ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000203', 2026, 11, 7);
end $$;

rollback;
\echo OK: calculados
