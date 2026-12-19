-- Prueba de la migración 0032 (Consulting Workspace). Corre dentro de una transacción y termina con
-- rollback: no deja nada. Falla con excepción si algo se filtra entre empresas o si un permiso no se respeta.
--   sudo -u postgres psql -q -v ON_ERROR_STOP=1 -d BASE -f supabase/tests/consulting_test.sql
\set ON_ERROR_STOP on
begin;
alter table auth.users add column if not exists raw_user_meta_data jsonb;

-- --------------------------------------------------------------- personas ---
-- adm: administrador métis · lead: consultor líder de A (puede publicar) · colab: colaborador de A
-- libre: consultor sin asignación · leadb: líder del encargo de B
-- ownera: dueño de A · apra: aprobadora adicional de A · miembroa: persona de A sin rol de aprobación
-- ownerb: dueño de B
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000c0001', 'adm@t.mx'),
  ('00000000-0000-4000-8000-0000000c0002', 'lead@t.mx'),
  ('00000000-0000-4000-8000-0000000c0003', 'colab@t.mx'),
  ('00000000-0000-4000-8000-0000000c0004', 'libre@t.mx'),
  ('00000000-0000-4000-8000-0000000c0005', 'leadb@t.mx'),
  ('00000000-0000-4000-8000-0000000c0006', 'ownera@t.mx'),
  ('00000000-0000-4000-8000-0000000c0007', 'apra@t.mx'),
  ('00000000-0000-4000-8000-0000000c0008', 'miembroa@t.mx'),
  ('00000000-0000-4000-8000-0000000c0009', 'ownerb@t.mx') on conflict do nothing;
insert into metis.profiles (id, full_name, email)
  select id, split_part(email, '@', 1), email from auth.users where id::text like '00000000-0000-4000-8000-0000000c00%'
  on conflict do nothing;
insert into metis.platform_admins (user_id) values ('00000000-0000-4000-8000-0000000c0001') on conflict do nothing;
insert into metis.tenants (id, slug, name) values
  ('00000000-0000-4000-8000-0000000c0a01', 'cw-a', 'Empresa A'),
  ('00000000-0000-4000-8000-0000000c0b01', 'cw-b', 'Empresa B');
insert into metis.memberships (tenant_id, user_id, role) values
  ('00000000-0000-4000-8000-0000000c0a01', '00000000-0000-4000-8000-0000000c0006', 'owner'),
  ('00000000-0000-4000-8000-0000000c0a01', '00000000-0000-4000-8000-0000000c0007', 'manager'),
  ('00000000-0000-4000-8000-0000000c0a01', '00000000-0000-4000-8000-0000000c0008', 'member'),
  ('00000000-0000-4000-8000-0000000c0b01', '00000000-0000-4000-8000-0000000c0009', 'owner')
  on conflict (tenant_id, user_id) do update set role = excluded.role, active = true;
-- Estrategia vigente de A: una MEGA con una LAE.
insert into metis.objectives (id, tenant_id, name, horizon) values
  ('00000000-0000-4000-8000-0000000c0e01', '00000000-0000-4000-8000-0000000c0a01', 'Crecer', 2028);
insert into metis.laes (id, tenant_id, objective_id, name) values
  ('00000000-0000-4000-8000-0000000c0e02', '00000000-0000-4000-8000-0000000c0a01', '00000000-0000-4000-8000-0000000c0e01', 'Clientes');
insert into metis.laes (id, tenant_id, objective_id, name)
  select '00000000-0000-4000-8000-0000000c0e09', '00000000-0000-4000-8000-0000000c0b01', null, 'LAE de B'
  where exists (select 1 from information_schema.columns where table_schema = 'metis' and table_name = 'laes'
                and column_name = 'objective_id' and is_nullable = 'YES');

create or replace function pg_temp.fails(p_sql text, p_like text) returns boolean language plpgsql as $$
begin
  begin execute p_sql; return false;
  exception when others then
    if sqlerrm like p_like then return true; end if;
    raise exception 'error distinto al esperado (%): %', p_like, sqlerrm;
  end;
end $$;
create or replace function pg_temp.rows(p_sql text) returns int language plpgsql as $$
declare n int; begin execute p_sql; get diagnostics n = row_count; return n; end $$;
grant execute on all functions in schema pg_temp to authenticated;

-- ------------------------------------------------ alta por el administrador ---
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0001', true);
do $$ begin
  perform metis.cw_add_consultant('lead@t.mx', true);
  perform metis.cw_add_consultant('colab@t.mx', false);
  perform metis.cw_add_consultant('libre@t.mx', false);
  perform metis.cw_add_consultant('leadb@t.mx', true);
  if not pg_temp.fails($q$select metis.cw_add_consultant('nadie@t.mx')$q$, 'NO_CUENTA%') then raise exception '1: correo sin cuenta'; end if;
  insert into metis.cw_engagements (id, tenant_id, name) values
    ('00000000-0000-4000-8000-0000000ce0a1', '00000000-0000-4000-8000-0000000c0a01', 'Implementación A'),
    ('00000000-0000-4000-8000-0000000ce0b1', '00000000-0000-4000-8000-0000000c0b01', 'Implementación B');
  insert into metis.cw_assignments (engagement_id, user_id, role, can_publish) values
    ('00000000-0000-4000-8000-0000000ce0a1', '00000000-0000-4000-8000-0000000c0002', 'lead', true),
    ('00000000-0000-4000-8000-0000000ce0a1', '00000000-0000-4000-8000-0000000c0003', 'collaborator', false),
    ('00000000-0000-4000-8000-0000000ce0b1', '00000000-0000-4000-8000-0000000c0005', 'lead', true);
  if not pg_temp.fails($q$insert into metis.cw_assignments (engagement_id, user_id, role) values
      ('00000000-0000-4000-8000-0000000ce0a1', '00000000-0000-4000-8000-0000000c0004', 'lead')$q$, '%cw_assignments_one_lead%') then
    raise exception '1: dos líderes'; end if;
  if not pg_temp.fails($q$insert into metis.cw_assignments (engagement_id, user_id, role, can_publish) values
      ('00000000-0000-4000-8000-0000000ce0a1', '00000000-0000-4000-8000-0000000c0004', 'collaborator', true)$q$, '%cw_assignments_publish_lead%') then
    raise exception '1: colaborador con publicación'; end if;
end $$;

-- ---------------------------------------------- un consultor no se da de alta solo ---
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0002', true);
do $$ begin
  if not pg_temp.fails($q$select metis.cw_add_consultant('ownera@t.mx')$q$, 'forbidden%') then raise exception '2: consultor da de alta'; end if;
  if not pg_temp.fails($q$insert into metis.cw_engagements (tenant_id, name) values ('00000000-0000-4000-8000-0000000c0b01', 'Mío')$q$, '%row-level security%') then
    raise exception '2: consultor crea encargo'; end if;
  if not pg_temp.fails($q$insert into metis.cw_assignments (engagement_id, user_id, role) values
      ('00000000-0000-4000-8000-0000000ce0b1', '00000000-0000-4000-8000-0000000c0002', 'collaborator')$q$, '%row-level security%') then
    raise exception '2: consultor se asigna'; end if;
  if pg_temp.rows($q$update metis.cw_consultants set can_publish = true where user_id = '00000000-0000-4000-8000-0000000c0003'$q$) <> 0 then
    raise exception '2: consultor cambia permisos de otro'; end if;
end $$;

-- ------------------------------------------- el líder trabaja en su encargo (A) ---
do $$
declare d_bp uuid; d_dx uuid; ev_sh uuid; ev_pr uuid; f1 uuid; act uuid;
begin
  if (select count(*) from metis.cw_engagements) <> 1 then raise exception '3: el líder ve encargos ajenos'; end if;
  if (select count(*) from metis.cw_portfolio()) <> 1 then raise exception '3: portafolio'; end if;
  update metis.cw_engagements set stages = stages || '{"discover":"in_progress"}' where id = '00000000-0000-4000-8000-0000000ce0a1';
  insert into metis.cw_activities (id, engagement_id, template_id, stage, state)
    values ('00000000-0000-4000-8000-0000000ca001', '00000000-0000-4000-8000-0000000ce0a1', 'd1', 'discover', 'in_progress');
  -- La empresa la pone la base aunque el navegador mande otra.
  insert into metis.cw_evidence (id, engagement_id, tenant_id, activity_id, kind, title, visibility) values
    ('00000000-0000-4000-8000-0000000cb001', '00000000-0000-4000-8000-0000000ce0a1', '00000000-0000-4000-8000-0000000c0b01',
     '00000000-0000-4000-8000-0000000ca001', 'quote', 'Cita compartida', 'shared'),
    ('00000000-0000-4000-8000-0000000cb002', '00000000-0000-4000-8000-0000000ce0a1', null,
     '00000000-0000-4000-8000-0000000ca001', 'observation', 'Observación privada', 'private');
  if (select tenant_id from metis.cw_evidence where id = '00000000-0000-4000-8000-0000000cb001') <> '00000000-0000-4000-8000-0000000c0a01' then
    raise exception '3: la evidencia tomó la empresa del navegador'; end if;
  insert into metis.cw_notes (engagement_id, body) values ('00000000-0000-4000-8000-0000000ce0a1', 'Nota interna');
  insert into metis.cw_interviews (engagement_id, person, notes) values ('00000000-0000-4000-8000-0000000ce0a1', 'Director comercial', 'Notas');
  if not pg_temp.fails($q$insert into metis.cw_interviews (engagement_id, person, transcript) values
      ('00000000-0000-4000-8000-0000000ce0a1', 'Sin permiso', 'texto')$q$, '%cw_interviews_consent%') then
    raise exception '3: transcripción sin consentimiento'; end if;
  if not pg_temp.fails($q$insert into metis.cw_interviews (engagement_id, person, transcript, consent_transcript) values
      ('00000000-0000-4000-8000-0000000ce0a1', 'Sin nota', 'texto', true)$q$, '%cw_interviews_consent%') then
    raise exception '3: consentimiento sin nota'; end if;
  insert into metis.cw_interviews (engagement_id, person, transcript, consent_transcript, consent_note)
    values ('00000000-0000-4000-8000-0000000ce0a1', 'Con permiso', 'texto', true, 'Aceptó por correo el 3/feb');
  insert into metis.cw_findings (id, engagement_id, statement, dimension, kind) values
    ('00000000-0000-4000-8000-0000000cf001', '00000000-0000-4000-8000-0000000ce0a1', 'Sin dueños claros de indicadores', 3, 'backed_cause');
  insert into metis.cw_finding_evidence values
    ('00000000-0000-4000-8000-0000000cf001', '00000000-0000-4000-8000-0000000cb001'),
    ('00000000-0000-4000-8000-0000000cf001', '00000000-0000-4000-8000-0000000cb002');
  insert into metis.cw_index_responses (engagement_id, respondent, answers) values ('00000000-0000-4000-8000-0000000ce0a1', 'Ana', '{"q1":3}');
  insert into metis.cw_decisions (engagement_id, stage, title, decision) values ('00000000-0000-4000-8000-0000000ce0a1', 'design', 'Horizonte', 'MEGA a 2030');
  insert into metis.cw_opportunities (id, engagement_id, title, lae_id) values
    ('00000000-0000-4000-8000-0000000cc001', '00000000-0000-4000-8000-0000000ce0a1', 'Venta cruzada', '00000000-0000-4000-8000-0000000c0e02');
  insert into metis.cw_experiments (engagement_id, opportunity_id, hypothesis, metric, baseline, target) values
    ('00000000-0000-4000-8000-0000000ce0a1', '00000000-0000-4000-8000-0000000cc001', 'Si ofrecemos paquete, sube el ticket', 'Ticket promedio', 100, 120);
  if not pg_temp.fails($q$insert into metis.cw_experiments (engagement_id, opportunity_id, hypothesis, metric, decision) values
      ('00000000-0000-4000-8000-0000000ce0a1', '00000000-0000-4000-8000-0000000cc001', 'Hipótesis larga suficiente', 'M', 'scale')$q$, '%cw_experiments_decision%') then
    raise exception '3: decidir sin resultado'; end if;
  insert into metis.cw_deliverables (id, engagement_id, stage, kind, title) values
    ('00000000-0000-4000-8000-0000000cd001', '00000000-0000-4000-8000-0000000ce0a1', 'design', 'blueprint', 'Strategy Blueprint'),
    ('00000000-0000-4000-8000-0000000cd002', '00000000-0000-4000-8000-0000000ce0a1', 'discover', 'diagnosis', 'Diagnóstico');
  if (select count(*) from metis.cw_versions where status = 'draft' and n = 1) <> 2 then raise exception '3: versión 1 automática'; end if;
  if not pg_temp.fails($q$insert into metis.cw_deliverables (engagement_id, stage, kind, title, published_version) values
      ('00000000-0000-4000-8000-0000000ce0a1', 'design', 'generic', 'Trampa', 3)$q$, '%nacer publicado%') then
    raise exception '3: entregable nace publicado'; end if;
  -- Aprobadora adicional para el encargo; alguien de otra empresa no puede serlo.
  insert into metis.cw_approvers (engagement_id, user_id) values ('00000000-0000-4000-8000-0000000ce0a1', '00000000-0000-4000-8000-0000000c0007');
  if not pg_temp.fails($q$insert into metis.cw_approvers (engagement_id, user_id) values
      ('00000000-0000-4000-8000-0000000ce0a1', '00000000-0000-4000-8000-0000000c0009')$q$, '%persona activa de la empresa%') then
    raise exception '3: aprobador de otra empresa'; end if;
end $$;

-- ------------------------------------------- referencias cruzadas entre encargos ---
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0005', true);
do $$ begin
  if (select count(*) from metis.cw_engagements) <> 1 then raise exception '4: líder B ve A'; end if;
  if (select count(*) from metis.cw_evidence) + (select count(*) from metis.cw_notes) + (select count(*) from metis.cw_findings)
     + (select count(*) from metis.cw_interviews) + (select count(*) from metis.cw_versions) + (select count(*) from metis.cw_opportunities) <> 0 then
    raise exception '4: FUGA de A hacia el líder de B'; end if;
  if not pg_temp.fails($q$insert into metis.cw_evidence (engagement_id, activity_id, kind, title) values
      ('00000000-0000-4000-8000-0000000ce0b1', '00000000-0000-4000-8000-0000000ca001', 'data', 'colgada de A')$q$, '%otro encargo%') then
    raise exception '4: evidencia colgada de actividad ajena'; end if;
  if not pg_temp.fails($q$insert into metis.cw_evidence (engagement_id, kind, title) values
      ('00000000-0000-4000-8000-0000000ce0a1', 'data', 'en A')$q$, '%row-level security%') then
    raise exception '4: líder B escribe en A'; end if;
  if not pg_temp.fails($q$insert into metis.cw_opportunities (engagement_id, title, lae_id) values
      ('00000000-0000-4000-8000-0000000ce0b1', 'Con LAE de A', '00000000-0000-4000-8000-0000000c0e02')$q$, '%otra empresa%') then
    raise exception '4: oportunidad con LAE de otra empresa'; end if;
  if pg_temp.rows($q$update metis.cw_engagements set name = 'x' where id = '00000000-0000-4000-8000-0000000ce0a1'$q$) <> 0 then
    raise exception '4: líder B edita A'; end if;
  if pg_temp.rows($q$delete from metis.cw_findings$q$) <> 0 then raise exception '4: borra ajeno'; end if;
  if not pg_temp.fails($q$select metis.cw_official_strategy('00000000-0000-4000-8000-0000000ce0a1')$q$, 'forbidden%') then
    raise exception '4: estrategia ajena'; end if;
  if not pg_temp.fails($q$select metis.cw_engagement_people('00000000-0000-4000-8000-0000000ce0a1')$q$, 'forbidden%') then
    raise exception '4: personas ajenas'; end if;
end $$;

-- ------------------------------------- consultor sin asignación y personas del cliente ---
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0004', true);
do $$ begin
  if (select count(*) from metis.cw_engagements) + (select count(*) from metis.cw_portfolio()) + (select count(*) from metis.cw_evidence) <> 0 then
    raise exception '5: consultor sin asignación ve algo'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0008', true);
do $$ begin
  if (select count(*) from metis.cw_engagements) + (select count(*) from metis.cw_evidence) + (select count(*) from metis.cw_versions)
     + (select count(*) from metis.cw_deliverables) <> 0 then raise exception '5: miembro sin rol ve consultoría'; end if;
  if not pg_temp.fails($q$select * from metis.cw_portfolio()$q$, 'forbidden%') then raise exception '5: portafolio a cliente'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0009', true);
do $$ begin
  if (select count(*) from metis.cw_engagements) <> 1 then raise exception '5: dueño B debe ver sólo su encargo'; end if;
  if (select count(*) from metis.cw_my_reviews()) <> 0 then raise exception '5: dueño B ve validaciones de A'; end if;
end $$;

-- ------------------------- asignar NO da administración del portal del cliente ---
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0002', true);
do $$ begin
  if exists (select 1 from metis.memberships where user_id = '00000000-0000-4000-8000-0000000c0002') then
    raise exception '6: la asignación creó membresía'; end if;
  if (select count(*) from metis.objectives where tenant_id = '00000000-0000-4000-8000-0000000c0a01') <> 0 then
    raise exception '6: el consultor lee la estrategia operativa directo'; end if;
  begin
    insert into metis.objectives (tenant_id, name) values ('00000000-0000-4000-8000-0000000c0a01', 'Directo');
    raise exception '6: el consultor escribe MEGA directo';
  exception when insufficient_privilege then null; end;
  if pg_temp.rows($q$update metis.laes set name = 'x' where id = '00000000-0000-4000-8000-0000000c0e02'$q$) <> 0 then
    raise exception '6: el consultor edita LAE directo'; end if;
  -- Pero sí ve la estrategia vigente a través del encargo.
  if jsonb_array_length(metis.cw_official_strategy('00000000-0000-4000-8000-0000000ce0a1')->'laes') <> 1 then
    raise exception '6: estrategia del encargo'; end if;
end $$;

-- ------------------------------------------------------------ ciclo de versiones ---
do $$
declare v1 uuid; v2 uuid; v3 uuid; r jsonb;
begin
  select id into v1 from metis.cw_versions where deliverable_id = '00000000-0000-4000-8000-0000000cd001' and n = 1;
  update metis.cw_versions set content = '{"mega":{"name":"Vender mucho","horizon":"2030"},"laes":[{"name":"A"}]}' where id = v1;
  if not pg_temp.fails(format('select metis.cw_submit(%L)', v1), 'VALIDACION%número medible%') then raise exception '7: MEGA sin número'; end if;
  if not pg_temp.fails(format('select metis.cw_submit(%L)', v1), 'VALIDACION%3 a 5 LAE%') then raise exception '7: pocas LAE'; end if;
  update metis.cw_versions set content = jsonb_build_object(
    'mega', jsonb_build_object('name', 'Duplicar ventas a 200 millones', 'horizon', '2030', 'official_id', '00000000-0000-4000-8000-0000000c0e01'),
    'laes', jsonb_build_array(
      jsonb_build_object('name', 'Clientes leales', 'official_id', '00000000-0000-4000-8000-0000000c0e02'),
      jsonb_build_object('name', 'Operación eficiente'),
      jsonb_build_object('name', 'Talento'))) where id = v1;
  perform metis.cw_submit(v1);
  if (select status from metis.cw_versions where id = v1) <> 'in_review' then raise exception '7: enviar'; end if;
  if not pg_temp.fails(format($q$update metis.cw_versions set content = '{}' where id = %L$q$, v1), '%') then null; end if;
  if (select content from metis.cw_versions where id = v1) = '{}'::jsonb then raise exception '7: se editó una versión enviada'; end if;
  if not pg_temp.fails(format($q$update metis.cw_versions set status = 'approved' where id = %L$q$, v1), '%') then null; end if;
  if (select status from metis.cw_versions where id = v1) <> 'in_review' then raise exception '7: el consultor se autoaprobó'; end if;
  if not pg_temp.fails(format($q$select metis.cw_review(%L, 'approved')$q$, v1), 'forbidden%') then raise exception '7: consultor valida'; end if;
  if not pg_temp.fails(format('select metis.cw_publish(%L)', v1), 'VERSION%aprobada%') then raise exception '7: publica sin aprobar'; end if;
end $$;

-- La aprobadora adicional ve la versión enviada y la evidencia compartida; nunca notas, entrevistas, hallazgos ni lo privado.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0007', true);
do $$
declare v1 uuid;
begin
  select version_id into v1 from metis.cw_my_reviews() where kind = 'blueprint';
  if v1 is null then raise exception '8: la aprobadora no ve la versión'; end if;
  if (select count(*) from metis.cw_versions) <> 1 then raise exception '8: ve borradores'; end if;
  if (select count(*) from metis.cw_evidence) <> 1 or exists (select 1 from metis.cw_evidence where visibility = 'private') then
    raise exception '8: ve evidencia privada'; end if;
  if (select count(*) from metis.cw_notes) + (select count(*) from metis.cw_interviews) + (select count(*) from metis.cw_findings)
     + (select count(*) from metis.cw_index_responses) + (select count(*) from metis.cw_activities) + (select count(*) from metis.cw_opportunities) <> 0 then
    raise exception '8: FUGA de trabajo interno hacia el cliente'; end if;
  if not pg_temp.fails(format($q$select metis.cw_review(%L, 'changes')$q$, v1), 'VALIDACION%cambios%') then raise exception '8: cambios sin comentario'; end if;
  perform metis.cw_review(v1, 'changes', 'Falta una LAE de innovación');
  if not pg_temp.fails(format($q$select metis.cw_review(%L, 'approved')$q$, v1), 'VERSION%ya no está%') then raise exception '8: doble validación'; end if;
  if not pg_temp.fails($q$select metis.cw_publish(id) from metis.cw_versions limit 1$q$, 'forbidden%') then raise exception '8: aprobadora publica'; end if;
end $$;

-- Nueva versión, aprobación del dueño, sustitución y publicación.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0003', true);
do $$
declare v2 uuid;
begin
  v2 := metis.cw_new_version('00000000-0000-4000-8000-0000000cd001');
  if not pg_temp.fails($q$select metis.cw_new_version('00000000-0000-4000-8000-0000000cd001')$q$, 'VERSION%borrador abierto%') then
    raise exception '9: dos borradores'; end if;
  update metis.cw_versions set content = jsonb_set(content, '{laes}', content->'laes' || '[{"name":"Innovación"}]') where id = v2;
  perform metis.cw_submit(v2);   -- la envía el colaborador
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0006', true);
do $$
declare v2 uuid;
begin
  select version_id into v2 from metis.cw_my_reviews() where kind = 'blueprint' and status = 'in_review';
  perform metis.cw_review(v2, 'approved');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0003', true);
do $$ begin
  if not pg_temp.fails($q$select metis.cw_publish(id) from metis.cw_versions where status = 'approved'$q$, 'forbidden%') then
    raise exception '9: colaborador publica'; end if;
end $$;
-- Si el portal cambia después de enviar, la publicación se detiene (CONFLICTO).
reset role;
update metis.laes set description = 'cambio en el portal' where id = '00000000-0000-4000-8000-0000000c0e02';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0002', true);
do $$
declare v2 uuid; p jsonb;
begin
  select id into v2 from metis.cw_versions where status = 'approved';
  p := metis.cw_plan(v2);
  if not (p->>'conflict')::boolean then raise exception '10: el plan no avisa el conflicto'; end if;
  if not pg_temp.fails(format('select metis.cw_publish(%L)', v2), 'CONFLICTO%') then raise exception '10: publica encima de cambios'; end if;
end $$;
reset role;
update metis.laes set description = null where id = '00000000-0000-4000-8000-0000000c0e02';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0002', true);
do $$
declare v2 uuid; p jsonb; r jsonb; r2 jsonb;
begin
  select id into v2 from metis.cw_versions where status = 'approved';
  p := metis.cw_plan(v2);
  if (p->>'conflict')::boolean then raise exception '11: conflicto falso'; end if;
  if (select count(*) from jsonb_array_elements(p->'ops') o where o->>'op' = 'create') <> 3 then raise exception '11: plan crea %', p->'ops'; end if;
  r := metis.cw_publish(v2);
  if (r->>'already')::boolean then raise exception '11: primera publicación'; end if;
  r2 := metis.cw_publish(v2);
  if not (r2->>'already')::boolean or r2->>'publication_id' <> r->>'publication_id' then raise exception '11: no es idempotente'; end if;
  if (select status from metis.cw_versions where id = v2) <> 'published' then raise exception '11: estado publicado'; end if;
  if (select published_version from metis.cw_deliverables where id = '00000000-0000-4000-8000-0000000cd001') <> 2 then raise exception '11: versión publicada'; end if;
  if not pg_temp.fails($q$delete from metis.cw_deliverables where id = '00000000-0000-4000-8000-0000000cd001'$q$, '%publicado no se puede borrar%') then
    raise exception '11: borra entregable publicado'; end if;
  if (select status from metis.cw_versions where deliverable_id = '00000000-0000-4000-8000-0000000cd001' and n = 1) <> 'superseded' then
    raise exception '11: la v1 debió quedar sustituida'; end if;
end $$;
reset role;
do $$ begin
  -- MEGA actualizada (no duplicada), LAE existente renombrada y 3 nuevas; nada borrado; B intacta.
  if (select count(*) from metis.objectives where tenant_id = '00000000-0000-4000-8000-0000000c0a01') <> 1 then raise exception '12: MEGA duplicada'; end if;
  if (select name from metis.objectives where id = '00000000-0000-4000-8000-0000000c0e01') <> 'Duplicar ventas a 200 millones' then raise exception '12: MEGA'; end if;
  if (select horizon from metis.objectives where id = '00000000-0000-4000-8000-0000000c0e01') <> 2030 then raise exception '12: año'; end if;
  if (select count(*) from metis.laes where tenant_id = '00000000-0000-4000-8000-0000000c0a01') <> 4 then raise exception '12: LAE %', (select count(*) from metis.laes where tenant_id = '00000000-0000-4000-8000-0000000c0a01'); end if;
  if (select name from metis.laes where id = '00000000-0000-4000-8000-0000000c0e02') <> 'Clientes leales' then raise exception '12: LAE renombrada'; end if;
  if (select count(*) from metis.objectives where tenant_id = '00000000-0000-4000-8000-0000000c0b01') <> 0 then raise exception '12: tocó B'; end if;
  if (select count(*) from metis.cw_publications) <> 1 then raise exception '12: publicaciones'; end if;
  if not exists (select 1 from metis.cw_audit where action = 'version:publish') then raise exception '12: bitácora'; end if;
end $$;

-- Diagnóstico: hallazgo sin evidencia no se envía; al enviarlo se congela sólo la evidencia compartida.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0002', true);
do $$
declare vd uuid; c jsonb;
begin
  insert into metis.cw_findings (engagement_id, statement) values ('00000000-0000-4000-8000-0000000ce0a1', 'Sin respaldo');
  select id into vd from metis.cw_versions where deliverable_id = '00000000-0000-4000-8000-0000000cd002';
  if not pg_temp.fails(format('select metis.cw_submit(%L)', vd), 'VALIDACION%sin evidencia%') then raise exception '13: hallazgo sin evidencia'; end if;
  update metis.cw_findings set included = false where statement = 'Sin respaldo';
  perform metis.cw_submit(vd);
  c := (select content from metis.cw_versions where id = vd);
  if jsonb_array_length(c->'findings') <> 1 then raise exception '13: hallazgos congelados'; end if;
  if jsonb_array_length(c->'findings'->0->'evidence') <> 1 or (c->'findings'->0->>'private_evidence')::int <> 1 then
    raise exception '13: evidencia privada en el entregable'; end if;
  if c::text like '%Observación privada%' then raise exception '13: FUGA de evidencia privada'; end if;
end $$;
-- Quien envía no puede validar (aunque fuera aprobador): el líder no es aprobador, el dueño sí.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0006', true);
do $$ begin
  if (select count(*) from metis.cw_my_reviews() where kind = 'diagnosis' and status = 'in_review') <> 1 then raise exception '13: dueño no ve diagnóstico'; end if;
end $$;

-- ------------------------------------------------- desactivar quita el acceso ---
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0001', true);
update metis.cw_consultants set active = false where user_id = '00000000-0000-4000-8000-0000000c0003';
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0003', true);
do $$ begin
  if (select count(*) from metis.cw_engagements) + (select count(*) from metis.cw_evidence) + (select count(*) from metis.cw_versions) <> 0 then
    raise exception '14: consultor desactivado conserva acceso'; end if;
  if metis.cw_is_consultant() then raise exception '14: sigue siendo consultor'; end if;
end $$;
-- Quitar el permiso de publicar al consultor (aunque la asignación lo tenga) lo bloquea.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0001', true);
update metis.cw_consultants set can_publish = false where user_id = '00000000-0000-4000-8000-0000000c0002';
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000c0002', true);
do $$ begin
  if metis.cw_can_publish('00000000-0000-4000-8000-0000000ce0a1') then raise exception '14: publica sin permiso general'; end if;
end $$;
reset role;
do $$ begin
  if (select count(*) from metis.cw_audit where action like 'cw_consultants:%') < 5 then raise exception '15: bitácora de permisos'; end if;
end $$;

select 'OK: consulting' as resultado;
rollback;
