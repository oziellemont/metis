-- Prueba de la migración 0034 (Align desde el encargo). Corre dentro de una transacción y termina con rollback.
--   sudo -u postgres psql -q -v ON_ERROR_STOP=1 -d BASE -f supabase/tests/alignment_test.sql
-- Verifica: reglas del paquete (catálogo sin duplicados, Owner y fuente, scorecards al 100 % con metas en orden),
-- aislamiento entre empresas, que el aprobador sólo ve lo enviado, que publicar exige aprobación y permiso,
-- que escribe en el portal sin duplicar ni borrar, deja scorecards en borrador, no toca uno ya enviado,
-- detecta conflictos y no cambia el Blueprint.
\set ON_ERROR_STOP on
begin;
alter table auth.users add column if not exists raw_user_meta_data jsonb;

-- adm: admin métis · lead: líder de A (publica) · colab: colaborador de A · libre: consultor sin asignación
-- ownera: dueña de A · ana, beto: personas de A · ownerb: dueño de B
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000f0001', 'adm@t.mx'),
  ('00000000-0000-4000-8000-0000000f0002', 'lead@t.mx'),
  ('00000000-0000-4000-8000-0000000f0003', 'colab@t.mx'),
  ('00000000-0000-4000-8000-0000000f0004', 'libre@t.mx'),
  ('00000000-0000-4000-8000-0000000f0006', 'ownera@t.mx'),
  ('00000000-0000-4000-8000-0000000f0007', 'ana@t.mx'),
  ('00000000-0000-4000-8000-0000000f0008', 'beto@t.mx'),
  ('00000000-0000-4000-8000-0000000f0009', 'ownerb@t.mx') on conflict do nothing;
insert into metis.profiles (id, full_name, email)
  select id, split_part(email, '@', 1), email from auth.users where id::text like '00000000-0000-4000-8000-0000000f00%' on conflict do nothing;
insert into metis.platform_admins (user_id) values ('00000000-0000-4000-8000-0000000f0001') on conflict do nothing;
insert into metis.tenants (id, slug, name, fiscal_year) values
  ('00000000-0000-4000-8000-0000000f0a01', 'al-a', 'Empresa A', 2027),
  ('00000000-0000-4000-8000-0000000f0b01', 'al-b', 'Empresa B', 2027);
insert into metis.memberships (tenant_id, user_id, role, manager_id) values
  ('00000000-0000-4000-8000-0000000f0a01', '00000000-0000-4000-8000-0000000f0006', 'owner', null),
  ('00000000-0000-4000-8000-0000000f0a01', '00000000-0000-4000-8000-0000000f0007', 'manager', '00000000-0000-4000-8000-0000000f0006'),
  ('00000000-0000-4000-8000-0000000f0a01', '00000000-0000-4000-8000-0000000f0008', 'member', '00000000-0000-4000-8000-0000000f0007'),
  ('00000000-0000-4000-8000-0000000f0b01', '00000000-0000-4000-8000-0000000f0009', 'owner', null)
  on conflict (tenant_id, user_id) do update set role = excluded.role, active = true, manager_id = excluded.manager_id;

-- Portal de A: MEGA, LAE, tipo de alcance «Empresa» y «Región», alcance «Empresa A», un indicador vigente con su Owner.
insert into metis.objectives (id, tenant_id, name, horizon) values ('00000000-0000-4000-8000-0000000f0e01', '00000000-0000-4000-8000-0000000f0a01', 'Crecer 2x', 2030);
insert into metis.laes (id, tenant_id, objective_id, name) values
  ('00000000-0000-4000-8000-0000000f0e02', '00000000-0000-4000-8000-0000000f0a01', '00000000-0000-4000-8000-0000000f0e01', 'Clientes'),
  ('00000000-0000-4000-8000-0000000f0e03', '00000000-0000-4000-8000-0000000f0a01', '00000000-0000-4000-8000-0000000f0e01', 'Operación');
insert into metis.scope_types (id, tenant_id, name, level) values
  ('00000000-0000-4000-8000-0000000f0c01', '00000000-0000-4000-8000-0000000f0a01', 'Empresa X', 0),
  ('00000000-0000-4000-8000-0000000f0c02', '00000000-0000-4000-8000-0000000f0a01', 'Región X', 1),
  ('00000000-0000-4000-8000-0000000f0c09', '00000000-0000-4000-8000-0000000f0b01', 'Región B', 1);
insert into metis.scopes (id, tenant_id, scope_type_id, name) values
  ('00000000-0000-4000-8000-0000000f0d01', '00000000-0000-4000-8000-0000000f0a01', '00000000-0000-4000-8000-0000000f0c01', 'Nacional A'),
  ('00000000-0000-4000-8000-0000000f0d09', '00000000-0000-4000-8000-0000000f0b01', '00000000-0000-4000-8000-0000000f0c09', 'Norte B');
insert into metis.units (tenant_id, symbol, name) values ('00000000-0000-4000-8000-0000000f0a01', '%', 'Porcentaje') on conflict do nothing;
insert into metis.elements (id, tenant_id, lae_id, name, unit, direction) values
  ('00000000-0000-4000-8000-0000000f0f01', '00000000-0000-4000-8000-0000000f0a01', '00000000-0000-4000-8000-0000000f0e03', 'OTIF', '%', 'up');
insert into metis.element_allowed_scope_types (element_id, scope_type_id) values
  ('00000000-0000-4000-8000-0000000f0f01', '00000000-0000-4000-8000-0000000f0c01');
insert into metis.element_scopes (id, tenant_id, element_id, scope_id, owner_user_id) values
  ('00000000-0000-4000-8000-0000000f0f11', '00000000-0000-4000-8000-0000000f0a01', '00000000-0000-4000-8000-0000000f0f01', '00000000-0000-4000-8000-0000000f0d01', '00000000-0000-4000-8000-0000000f0007');
-- Beto ya tiene un scorecard 2027 ENVIADO en el portal: el paquete no lo puede tocar.
insert into metis.scorecards (id, tenant_id, user_id, year, status) values
  ('00000000-0000-4000-8000-0000000f5c08', '00000000-0000-4000-8000-0000000f0a01', '00000000-0000-4000-8000-0000000f0008', 2027, 'submitted');

create or replace function pg_temp.fails(p_sql text, p_like text) returns boolean language plpgsql as $$
begin
  begin execute p_sql; return false;
  exception when others then
    if sqlerrm like p_like then return true; end if;
    raise exception 'error distinto al esperado (%): %', p_like, sqlerrm;
  end;
end $$;
grant execute on all functions in schema pg_temp to authenticated;

-- El paquete que se usa en toda la prueba.
create temp table pk (c jsonb);
insert into pk values ('{
  "year": 2027,
  "elements": [
    {"key": "n:nps", "name": "NPS de clientes", "lae_id": "00000000-0000-4000-8000-0000000f0e02", "type": "kpi", "unit": "%", "direction": "up", "period": "monthly"},
    {"key": "n:merma", "name": "Merma", "lae_id": "00000000-0000-4000-8000-0000000f0e03", "type": "kpi", "unit": "%", "direction": "down", "period": "monthly"},
    {"key": "00000000-0000-4000-8000-0000000f0f01", "name": "OTIF (entregas a tiempo)", "lae_id": "00000000-0000-4000-8000-0000000f0e03", "type": "kpi", "unit": "%", "direction": "up", "period": "monthly"}
  ],
  "scopes": [ {"key": "n:norte", "name": "Región Norte", "scope_type_id": "00000000-0000-4000-8000-0000000f0c02", "parent": "00000000-0000-4000-8000-0000000f0d01"} ],
  "owners": [
    {"element": "n:nps", "scope": "00000000-0000-4000-8000-0000000f0d01", "owner_id": "00000000-0000-4000-8000-0000000f0007", "source": "Encuesta trimestral"},
    {"element": "n:merma", "scope": "n:norte", "owner_id": "00000000-0000-4000-8000-0000000f0007", "source": "ERP, cierre de inventario"},
    {"element": "00000000-0000-4000-8000-0000000f0f01", "scope": "00000000-0000-4000-8000-0000000f0d01", "owner_id": "00000000-0000-4000-8000-0000000f0007", "source": "WMS"}
  ],
  "scorecards": [
    {"user_id": "00000000-0000-4000-8000-0000000f0007", "approver_id": "00000000-0000-4000-8000-0000000f0006", "items": [
      {"element": "n:nps", "scope": "00000000-0000-4000-8000-0000000f0d01", "weight": 40, "min": 50, "sat": 60, "out": 70},
      {"element": "n:merma", "scope": "n:norte", "weight": 25, "min": 3, "sat": 2.5, "out": 2},
      {"element": "00000000-0000-4000-8000-0000000f0f01", "scope": "00000000-0000-4000-8000-0000000f0d01", "weight": 35, "min": 92, "sat": 95, "out": 98}
    ]}
  ]
}');
grant select on pk to authenticated;

-- ------------------------------------------------- 1 · encargos y asignaciones ---
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000f0001', true);
do $$ begin
  perform metis.cw_add_consultant('lead@t.mx', true);
  perform metis.cw_add_consultant('colab@t.mx', false);
  perform metis.cw_add_consultant('libre@t.mx', false);
  insert into metis.cw_engagements (id, tenant_id, name) values
    ('00000000-0000-4000-8000-0000000fe0a1', '00000000-0000-4000-8000-0000000f0a01', 'Implementación A'),
    ('00000000-0000-4000-8000-0000000fe0b1', '00000000-0000-4000-8000-0000000f0b01', 'Implementación B');
  insert into metis.cw_assignments (engagement_id, user_id, role, can_publish) values
    ('00000000-0000-4000-8000-0000000fe0a1', '00000000-0000-4000-8000-0000000f0002', 'lead', true),
    ('00000000-0000-4000-8000-0000000fe0a1', '00000000-0000-4000-8000-0000000f0003', 'collaborator', false);
end $$;

-- ------------------------------------- 2 · el consultor arma el paquete en A ---
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000f0002', true);
do $$ declare o jsonb; d uuid; begin
  o := metis.cw_official_alignment('00000000-0000-4000-8000-0000000fe0a1');
  if (o->>'year')::int <> 2027 or jsonb_array_length(o->'laes') <> 2 or jsonb_array_length(o->'elements') <> 1
     or jsonb_array_length(o->'people') <> 3 then raise exception '2a: lectura oficial %', o; end if;
  if o::text like '%Norte B%' or o::text like '%ownerb%' then raise exception '2b: se filtra la empresa B'; end if;
  -- No puede leer lo de B.
  if not pg_temp.fails($q$select metis.cw_official_alignment('00000000-0000-4000-8000-0000000fe0b1')$q$, 'forbidden%') then raise exception '2c: lee B'; end if;
  -- Sigue sin poder escribir directo en el portal del cliente (no es miembro).
  if not pg_temp.fails($q$insert into metis.elements (tenant_id, lae_id, name) values ('00000000-0000-4000-8000-0000000f0a01', '00000000-0000-4000-8000-0000000f0e02', 'X')$q$, '%row-level security%') then
    raise exception '2d: escribe en el portal'; end if;
  insert into metis.cw_deliverables (id, engagement_id, stage, kind, title) values
    ('00000000-0000-4000-8000-0000000fd0a1', '00000000-0000-4000-8000-0000000fe0a1', 'align', 'alignment', 'Paquete de alineación');
  if not pg_temp.fails($q$insert into metis.cw_deliverables (engagement_id, stage, kind, title) values ('00000000-0000-4000-8000-0000000fe0a1', 'align', 'otro', 'X')$q$, '%cw_deliverables_kind_check%') then
    raise exception '2e: tipo inválido'; end if;
end $$;

-- --------------------------------------------------------- 3 · reglas del paquete ---
do $$ declare c jsonb := (select c from pk); e text[]; t uuid := '00000000-0000-4000-8000-0000000f0a01'; begin
  reset role;
  e := metis.cw_alignment_errors(t, c);
  if cardinality(e) <> 0 then raise exception '3a: el paquete válido tiene errores: %', e; end if;
  -- vacío
  if (metis.cw_alignment_errors(t, '{}'::jsonb))[1] <> 'El paquete está vacío' then raise exception '3b'; end if;
  -- suma distinta de 100
  e := metis.cw_alignment_errors(t, jsonb_set(c, '{scorecards,0,items,0,weight}', '30'));
  if not exists (select 1 from unnest(e) x where x like '%suma 90 %') then raise exception '3c: suma %', e; end if;
  -- metas fuera de orden en uno que sube y en uno que baja
  e := metis.cw_alignment_errors(t, jsonb_set(c, '{scorecards,0,items,0,min}', '65'));
  if not exists (select 1 from unnest(e) x where x like 'Metas de NPS%') then raise exception '3d: %', e; end if;
  e := metis.cw_alignment_errors(t, jsonb_set(c, '{scorecards,0,items,1,out}', '4'));
  if not exists (select 1 from unnest(e) x where x like 'Metas de Merma%baja%') then raise exception '3e: %', e; end if;
  -- duplicado contra el catálogo vigente y dentro del paquete
  e := metis.cw_alignment_errors(t, jsonb_set(c #- '{elements,2}', '{elements,0,name}', '" otif "'));
  if not exists (select 1 from unnest(e) x where x like 'Ya existe en el catálogo: OTIF%') then raise exception '3f: %', e; end if;
  -- si el paquete renombra OTIF, su nombre anterior queda libre
  if cardinality(metis.cw_alignment_errors(t, jsonb_set(c, '{elements,0,name}', '"OTIF"'))) <> 0 then raise exception '3f2'; end if;
  e := metis.cw_alignment_errors(t, jsonb_set(c, '{elements,1,name}', '"nps de clientes"'));
  if not exists (select 1 from unnest(e) x where x like 'Indicador duplicado%') then raise exception '3g: %', e; end if;
  -- sin fuente / sin Owner / Owner de otra empresa
  e := metis.cw_alignment_errors(t, jsonb_set(c, '{owners,0,source}', '"  "'));
  if not exists (select 1 from unnest(e) x where x like 'Falta la fuente del dato de NPS%') then raise exception '3h: %', e; end if;
  e := metis.cw_alignment_errors(t, jsonb_set(c, '{owners,0,owner_id}', '"00000000-0000-4000-8000-0000000f0009"'));
  if not exists (select 1 from unnest(e) x where x like 'Falta el Owner de NPS%') then raise exception '3i: %', e; end if;
  -- indicador nuevo sin alcance ni Owner
  e := metis.cw_alignment_errors(t, c #- '{owners,0}');
  if not exists (select 1 from unnest(e) x where x like 'Falta asignar alcance y Owner a: NPS%') then raise exception '3j: %', e; end if;
  -- LAE, alcance o tipo de alcance de otra empresa
  e := metis.cw_alignment_errors(t, jsonb_set(c, '{elements,0,lae_id}', '"00000000-0000-4000-8000-0000000c0e09"'));
  if not exists (select 1 from unnest(e) x where x like 'Elige la LAE de: NPS%') then raise exception '3k: %', e; end if;
  e := metis.cw_alignment_errors(t, jsonb_set(c, '{owners,2,scope}', '"00000000-0000-4000-8000-0000000f0d09"'));
  if not exists (select 1 from unnest(e) x where x like 'Elige el alcance de%') then raise exception '3l: %', e; end if;
  e := metis.cw_alignment_errors(t, jsonb_set(c, '{scopes,0,scope_type_id}', '"00000000-0000-4000-8000-0000000f0c09"'));
  if not exists (select 1 from unnest(e) x where x like 'Elige el tipo del alcance%') then raise exception '3m: %', e; end if;
  -- tipo de alcance no permitido para un indicador vigente (OTIF sólo en «Empresa X»)
  e := metis.cw_alignment_errors(t, jsonb_set(c, '{owners,2,scope}', '"n:norte"'));
  if not exists (select 1 from unnest(e) x where x like '%no se puede medir en Región Norte%') then raise exception '3n: %', e; end if;
  -- scorecard de alguien ya enviado en el portal
  e := metis.cw_alignment_errors(t, jsonb_set(c, '{scorecards,1}', '{"user_id": "00000000-0000-4000-8000-0000000f0008", "items": [{"element": "n:nps", "scope": "00000000-0000-4000-8000-0000000f0d01", "weight": 100, "min": 1, "sat": 2, "out": 3}]}'));
  if not exists (select 1 from unnest(e) x where x like 'El scorecard 2027 de beto ya fue enviado%') then raise exception '3o: %', e; end if;
  -- scorecard de alguien de otra empresa, aprobador de sí mismo, scorecard repetido
  e := metis.cw_alignment_errors(t, jsonb_set(c, '{scorecards,0,user_id}', '"00000000-0000-4000-8000-0000000f0009"'));
  if not exists (select 1 from unnest(e) x where x like 'Hay un scorecard de alguien que no está%') then raise exception '3p: %', e; end if;
  e := metis.cw_alignment_errors(t, jsonb_set(c, '{scorecards,0,approver_id}', '"00000000-0000-4000-8000-0000000f0007"'));
  if not exists (select 1 from unnest(e) x where x like 'Nadie aprueba su propio%') then raise exception '3q: %', e; end if;
  -- renglón de scorecard sin Owner en ese alcance
  e := metis.cw_alignment_errors(t, jsonb_set(c, '{scorecards,0,items,0,scope}', '"n:norte"'));
  if not exists (select 1 from unnest(e) x where x like '%NPS de clientes no tiene alcance ni Owner%') then raise exception '3r: %', e; end if;
  -- peso con más de dos decimales y meta que no es número
  e := metis.cw_alignment_errors(t, jsonb_set(c, '{scorecards,0,items,0,weight}', '40.001'));
  if not exists (select 1 from unnest(e) x where x like 'Peso inválido%') then raise exception '3s: %', e; end if;
  e := metis.cw_alignment_errors(t, jsonb_set(c, '{scorecards,0,items,0,sat}', '"60"'));
  if not exists (select 1 from unnest(e) x where x like 'Faltan las tres metas%') then raise exception '3t: %', e; end if;
  set local role authenticated;
end $$;

-- Las funciones internas no se llaman desde el navegador.
do $$ begin
  if not pg_temp.fails($q$select metis.cw_alignment_apply('00000000-0000-4000-8000-0000000f0a01', '{}'::jsonb)$q$, 'permission denied%') then raise exception '4a: apply'; end if;
  if not pg_temp.fails($q$select metis.cw_alignment_errors('00000000-0000-4000-8000-0000000f0b01', '{}'::jsonb)$q$, 'permission denied%') then raise exception '4b: errors'; end if;
  if not pg_temp.fails($q$select metis.cw_alignment_snapshot('00000000-0000-4000-8000-0000000f0b01', '{}'::jsonb)$q$, 'permission denied%') then raise exception '4c: snapshot'; end if;
  if not pg_temp.fails($q$insert into metis.element_sources (element_scope_id, tenant_id, source) values ('00000000-0000-4000-8000-0000000f0f11', '00000000-0000-4000-8000-0000000f0a01', 'x')$q$, '%row-level security%') then raise exception '4d: fuente directa'; end if;
end $$;

-- ------------------------------------------- 5 · enviar, validar, publicar ---
do $$ declare v uuid; p jsonb; begin
  select id into v from metis.cw_versions where deliverable_id = '00000000-0000-4000-8000-0000000fd0a1';
  if not pg_temp.fails(format('select metis.cw_submit(%L)', v), 'VALIDACION: El paquete está vacío%') then raise exception '5a: vacío'; end if;
  update metis.cw_versions set content = (select c from pk) where id = v;
  perform metis.cw_submit(v);
  -- enviado: ya no se edita
  update metis.cw_versions set content = '{}'::jsonb where id = v;
  if (select content from metis.cw_versions where id = v) = '{}'::jsonb then raise exception '5b: editó una versión enviada'; end if;
  -- el colaborador sin permiso no publica, el líder no publica sin aprobación
  if not pg_temp.fails(format('select metis.cw_publish(%L)', v), 'VERSION: sólo se publica una versión aprobada%') then raise exception '5c'; end if;
  p := metis.cw_plan(v);
  if p->>'kind' <> 'alignment' or (p->>'conflict')::boolean or jsonb_array_length(p->'errors') <> 0 then raise exception '5d: plan %', p; end if;
  if (select count(*) from jsonb_array_elements(p->'ops') o where o->>'op' = 'create') <> 6 then raise exception '5e: creaciones %', p->'ops'; end if;
  if (select count(*) from jsonb_array_elements(p->'ops') o where o->>'op' = 'update') <> 2 then raise exception '5f: actualizaciones %', p->'ops'; end if;
  -- quien envía no valida
  if not pg_temp.fails(format($q$select metis.cw_review(%L, 'approved')$q$, v), 'forbidden%') then raise exception '5g'; end if;
end $$;

-- Un consultor sin asignación y una persona de A sin rol de aprobación no ven nada.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000f0004', true);
do $$ begin
  if exists (select 1 from metis.cw_versions) or exists (select 1 from metis.cw_deliverables) then raise exception '6a: libre ve'; end if;
  if not pg_temp.fails($q$select metis.cw_official_alignment('00000000-0000-4000-8000-0000000fe0a1')$q$, 'forbidden%') then raise exception '6b'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000f0008', true);
do $$ begin
  if exists (select 1 from metis.cw_versions) then raise exception '6c: miembro ve'; end if;
  if not pg_temp.fails($q$select metis.cw_official_alignment('00000000-0000-4000-8000-0000000fe0a1')$q$, 'forbidden%') then raise exception '6d'; end if;
end $$;
-- El dueño de B no ve nada de A.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000f0009', true);
do $$ begin
  if exists (select 1 from metis.cw_versions) or exists (select 1 from metis.element_sources) then raise exception '6e: B ve A'; end if;
end $$;

-- La dueña de A ve la versión enviada, su plan, y la aprueba.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000f0006', true);
do $$ declare v uuid; p jsonb; begin
  select id into v from metis.cw_versions where deliverable_id = '00000000-0000-4000-8000-0000000fd0a1';
  if v is null then raise exception '7a: la aprobadora no ve la versión'; end if;
  p := metis.cw_plan(v);
  if jsonb_array_length(p->'ops') <> 8 then raise exception '7b: plan para aprobadora %', p; end if;
  perform metis.cw_official_alignment('00000000-0000-4000-8000-0000000fe0a1');
  perform metis.cw_review(v, 'approved', null);
end $$;

-- El colaborador sin permiso no publica.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000f0003', true);
do $$ declare v uuid; begin
  select id into v from metis.cw_versions where deliverable_id = '00000000-0000-4000-8000-0000000fd0a1';
  if not pg_temp.fails(format('select metis.cw_publish(%L)', v), 'forbidden%') then raise exception '8a: colaborador publica'; end if;
end $$;

-- Si el portal cambia después de enviar, se bloquea.
reset role;
update metis.element_scopes set owner_user_id = '00000000-0000-4000-8000-0000000f0006' where id = '00000000-0000-4000-8000-0000000f0f11';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000f0002', true);
do $$ declare v uuid; begin
  select id into v from metis.cw_versions where deliverable_id = '00000000-0000-4000-8000-0000000fd0a1';
  if not ((metis.cw_plan(v)->>'conflict')::boolean) then raise exception '9a: plan sin conflicto'; end if;
  if not pg_temp.fails(format('select metis.cw_publish(%L)', v), 'CONFLICTO:%') then raise exception '9b: publica con conflicto'; end if;
end $$;
reset role;
update metis.element_scopes set owner_user_id = '00000000-0000-4000-8000-0000000f0007' where id = '00000000-0000-4000-8000-0000000f0f11';
set local role authenticated;

-- Publica.
do $$ declare v uuid; r jsonb; n_el int; n_sc int; n_es int; n_it int; s record; begin
  select id into v from metis.cw_versions where deliverable_id = '00000000-0000-4000-8000-0000000fd0a1';
  r := metis.cw_publish(v);
  if not (r->>'ok')::boolean or (r->>'already')::boolean then raise exception '10a: %', r; end if;
  -- idempotente
  r := metis.cw_publish(v);
  if not (r->>'already')::boolean then raise exception '10b: no idempotente'; end if;
end $$;
reset role;
do $$ declare s record; n int; begin
  select count(*) into n from metis.elements where tenant_id = '00000000-0000-4000-8000-0000000f0a01';
  if n <> 3 then raise exception '10c: elementos %', n; end if;
  if (select name from metis.elements where id = '00000000-0000-4000-8000-0000000f0f01') <> 'OTIF (entregas a tiempo)' then raise exception '10d: no actualizó OTIF'; end if;
  if (select direction from metis.elements where tenant_id = '00000000-0000-4000-8000-0000000f0a01' and name = 'Merma') <> 'down' then raise exception '10e'; end if;
  if (select unit_id from metis.elements where tenant_id = '00000000-0000-4000-8000-0000000f0a01' and name = 'NPS de clientes') is null then raise exception '10f: sin unidad'; end if;
  select * into s from metis.scopes where tenant_id = '00000000-0000-4000-8000-0000000f0a01' and name = 'Región Norte';
  if s.parent_id <> '00000000-0000-4000-8000-0000000f0d01' then raise exception '10g: alcance padre'; end if;
  if (select count(*) from metis.element_scopes where tenant_id = '00000000-0000-4000-8000-0000000f0a01') <> 3 then raise exception '10h: owners'; end if;
  if (select count(*) from metis.element_sources where tenant_id = '00000000-0000-4000-8000-0000000f0a01') <> 3 then raise exception '10i: fuentes'; end if;
  select * into s from metis.scorecards where tenant_id = '00000000-0000-4000-8000-0000000f0a01' and user_id = '00000000-0000-4000-8000-0000000f0007' and year = 2027;
  if s.status <> 'draft' or s.approver_id <> '00000000-0000-4000-8000-0000000f0006' then raise exception '10j: scorecard %', row_to_json(s); end if;
  if (select sum(weight) from metis.scorecard_items where scorecard_id = s.id) <> 100 then raise exception '10k: pesos'; end if;
  if (select count(*) from metis.scorecard_items where scorecard_id = s.id and responsibility = 'owner') <> 3 then raise exception '10l: ana es Owner de los tres'; end if;
  if (select status from metis.scorecards where id = '00000000-0000-4000-8000-0000000f5c08') <> 'submitted' then raise exception '10m: tocó a beto'; end if;
  if (select count(*) from metis.objectives where tenant_id = '00000000-0000-4000-8000-0000000f0a01') <> 1
     or (select count(*) from metis.laes where tenant_id = '00000000-0000-4000-8000-0000000f0a01') <> 2 then raise exception '10n: tocó la estrategia'; end if;
  -- Nada en B
  if exists (select 1 from metis.elements where tenant_id = '00000000-0000-4000-8000-0000000f0b01')
     or (select count(*) from metis.scopes where tenant_id = '00000000-0000-4000-8000-0000000f0b01') <> 1 then raise exception '10o: tocó B'; end if;
  if not exists (select 1 from metis.cw_audit where action = 'version:publish') then raise exception '10p: bitácora'; end if;
end $$;

-- ------------------------------------------- 11 · segunda versión sin duplicar ---
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000f0002', true);
do $$ declare v uuid; o jsonb; c jsonb; p jsonb; nps text; norte text; begin
  v := metis.cw_new_version('00000000-0000-4000-8000-0000000fd0a1');
  o := metis.cw_official_alignment('00000000-0000-4000-8000-0000000fe0a1');
  select x->>'id' into nps from jsonb_array_elements(o->'elements') x where x->>'name' = 'NPS de clientes';
  select x->>'id' into norte from jsonb_array_elements(o->'scopes') x where x->>'name' = 'Región Norte';
  if nps is null or norte is null or jsonb_array_length(o->'scorecards') <> 2 then raise exception '11a: lectura tras publicar %', o; end if;
  -- El mismo paquete otra vez: sería duplicado. Debe fallar.
  if not pg_temp.fails(format('select metis.cw_submit(%L)', v), 'VALIDACION:%Ya existe%') then raise exception '11b: duplicó'; end if;
  -- Paquete correcto: sólo cambia pesos y metas del scorecard de Ana, usando lo ya publicado.
  c := jsonb_build_object('year', 2027, 'elements', '[]'::jsonb, 'scopes', '[]'::jsonb, 'owners', '[]'::jsonb, 'scorecards', jsonb_build_array(jsonb_build_object(
        'user_id', '00000000-0000-4000-8000-0000000f0007', 'approver_id', '00000000-0000-4000-8000-0000000f0006', 'items', jsonb_build_array(
          jsonb_build_object('element', nps, 'scope', '00000000-0000-4000-8000-0000000f0d01', 'weight', 50, 'min', 50, 'sat', 60, 'out', 70),
          jsonb_build_object('element', '00000000-0000-4000-8000-0000000f0f01', 'scope', '00000000-0000-4000-8000-0000000f0d01', 'weight', 50, 'min', 92, 'sat', 95, 'out', 98)))));
  update metis.cw_versions set content = c where id = v;
  -- Falta Merma, que ya está en el borrador del portal: publicar nunca borra, así que no se acepta.
  if not pg_temp.fails(format('select metis.cw_submit(%L)', v), 'VALIDACION:%ya tiene «Merma»%') then raise exception '11c: borraría'; end if;
  c := jsonb_set(c, '{scorecards,0,items}', (c#>'{scorecards,0,items}') || jsonb_build_array(
         jsonb_build_object('element', (select x->>'id' from jsonb_array_elements(o->'elements') x where x->>'name' = 'Merma'), 'scope', norte, 'weight', 10, 'min', 3, 'sat', 2.5, 'out', 2)));
  c := jsonb_set(c, '{scorecards,0,items,0,weight}', '40');
  update metis.cw_versions set content = c where id = v;
  perform metis.cw_submit(v);
  p := metis.cw_plan(v);
  if jsonb_array_length(p->'ops') <> 1 or p->'ops'->0->>'op' <> 'update' or p->'ops'->0->>'detail' not like '2 con peso o metas nuevos%' then raise exception '11d: plan %', p; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000f0006', true);
do $$ declare v uuid; begin
  select id into v from metis.cw_versions where deliverable_id = '00000000-0000-4000-8000-0000000fd0a1' and n = 2;
  perform metis.cw_review(v, 'approved', null);
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000f0002', true);
do $$ declare v uuid; begin
  select id into v from metis.cw_versions where deliverable_id = '00000000-0000-4000-8000-0000000fd0a1' and n = 2;
  perform metis.cw_publish(v);
end $$;
reset role;
do $$ declare n int; begin
  if (select count(*) from metis.elements where tenant_id = '00000000-0000-4000-8000-0000000f0a01') <> 3 then raise exception '12a: duplicó elementos'; end if;
  if (select count(*) from metis.scorecard_items i join metis.scorecards s on s.id = i.scorecard_id where s.user_id = '00000000-0000-4000-8000-0000000f0007') <> 3 then raise exception '12b: renglones'; end if;
  if (select weight from metis.scorecard_items i join metis.element_scopes es on es.id = i.element_scope_id
       where es.element_id = '00000000-0000-4000-8000-0000000f0f01') <> 50 then raise exception '12c: no actualizó pesos'; end if;
  if (select count(*) from metis.cw_publications) <> 2 then raise exception '12d: publicaciones'; end if;
end $$;

-- ------------------------------------ 13 · el Blueprint sigue igual que en P1 ---
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000f0002', true);
do $$ declare v uuid; begin
  insert into metis.cw_deliverables (id, engagement_id, stage, kind, title) values
    ('00000000-0000-4000-8000-0000000fd0a2', '00000000-0000-4000-8000-0000000fe0a1', 'design', 'blueprint', 'Blueprint');
  select id into v from metis.cw_versions where deliverable_id = '00000000-0000-4000-8000-0000000fd0a2';
  update metis.cw_versions set content = '{"mega": {"name": "Crecer 2x", "horizon": "2030"}, "laes": [{"name": "A"}]}' where id = v;
  if not pg_temp.fails(format('select metis.cw_submit(%L)', v), 'VALIDACION: Deben ser de 3 a 5 LAE%') then raise exception '13a'; end if;
end $$;

reset role;
select 'OK: alignment' as resultado;
rollback;
