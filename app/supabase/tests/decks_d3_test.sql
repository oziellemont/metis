-- Prueba de la migración 0036 (presentaciones D3: edición, aprobación y compartir). Corre en una transacción y termina con rollback.
--   sudo -u postgres psql -q -v ON_ERROR_STOP=1 -d BASE -f supabase/tests/decks_d3_test.sql
-- Verifica: sólo el equipo edita y sólo textos (no cifras ni listas); el cliente no ve borradores; la aprobadora ve lo
-- enviado, pide cambios con comentario y aprueba; lo enviado o aprobado no se edita ni se borra; sólo el líder comparte,
-- sólo lo aprobado y sólo con personas activas de la empresa; quien lo recibe sólo ve esa versión y la deja de ver al
-- darse de baja o al dejar de compartir; duplicar copia fotografía y ediciones; otra empresa, un no asignado y un anónimo no.
\set ON_ERROR_STOP on
begin;
alter table auth.users add column if not exists raw_user_meta_data jsonb;

-- adm · lead (líder de A) · colab (colaborador de A) · libre (consultor sin asignación) · ownera (dueña de A) · ana (de A) · ownerb (dueño de B)
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000d0001', 'adm@d.mx'),
  ('00000000-0000-4000-8000-0000000d0002', 'lead@d.mx'),
  ('00000000-0000-4000-8000-0000000d0003', 'colab@d.mx'),
  ('00000000-0000-4000-8000-0000000d0004', 'libre@d.mx'),
  ('00000000-0000-4000-8000-0000000d0006', 'ownera@d.mx'),
  ('00000000-0000-4000-8000-0000000d0007', 'ana@d.mx'),
  ('00000000-0000-4000-8000-0000000d0009', 'ownerb@d.mx') on conflict do nothing;
insert into metis.profiles (id, full_name, email)
  select id, initcap(split_part(email, '@', 1)), email from auth.users where id::text like '00000000-0000-4000-8000-0000000d00%' on conflict do nothing;
insert into metis.platform_admins (user_id) values ('00000000-0000-4000-8000-0000000d0001') on conflict do nothing;
insert into metis.tenants (id, slug, name, fiscal_year) values
  ('00000000-0000-4000-8000-0000000d0a01', 'dk-a', 'Empresa A', 2027),
  ('00000000-0000-4000-8000-0000000d0b01', 'dk-b', 'Empresa B', 2027);
insert into metis.memberships (tenant_id, user_id, role, manager_id) values
  ('00000000-0000-4000-8000-0000000d0a01', '00000000-0000-4000-8000-0000000d0006', 'owner', null),
  ('00000000-0000-4000-8000-0000000d0a01', '00000000-0000-4000-8000-0000000d0007', 'manager', '00000000-0000-4000-8000-0000000d0006'),
  ('00000000-0000-4000-8000-0000000d0b01', '00000000-0000-4000-8000-0000000d0009', 'owner', null)
  on conflict (tenant_id, user_id) do update set role = excluded.role, active = true;
insert into metis.objectives (id, tenant_id, name, horizon) values ('00000000-0000-4000-8000-0000000d0e01', '00000000-0000-4000-8000-0000000d0a01', 'Crecer 2x', 2030);
insert into metis.laes (id, tenant_id, objective_id, name) values
  ('00000000-0000-4000-8000-0000000d0e02', '00000000-0000-4000-8000-0000000d0a01', '00000000-0000-4000-8000-0000000d0e01', 'Clientes');

create or replace function pg_temp.fails(p_sql text, p_like text) returns boolean language plpgsql as $$
begin
  begin execute p_sql; return false;
  exception when others then
    if sqlerrm like p_like then return true; end if;
    raise exception 'error distinto al esperado (%): %', p_like, sqlerrm;
  end;
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

create temp table portal_before as
  select (select count(*) from metis.objectives) o, (select count(*) from metis.laes) l, (select count(*) from metis.elements) e,
         (select count(*) from metis.scopes) s, (select count(*) from metis.scorecards) sc;
grant select on portal_before to authenticated;
-- ------------------------------------------------------- 1 · encargo y presentación de D2 ---
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0001', true);
do $$ begin
  perform metis.cw_add_consultant('lead@d.mx', true);
  perform metis.cw_add_consultant('colab@d.mx', false);
  perform metis.cw_add_consultant('libre@d.mx', false);
  insert into metis.cw_engagements (id, tenant_id, name, stages) values
    ('00000000-0000-4000-8000-0000000de0a1', '00000000-0000-4000-8000-0000000d0a01', 'Implementación A',
     '{"discover":"in_progress","design":"pending","align":"pending","execute":"pending","evolve":"pending"}'),
    ('00000000-0000-4000-8000-0000000de0b1', '00000000-0000-4000-8000-0000000d0b01', 'Implementación B',
     '{"discover":"in_progress","design":"pending","align":"pending","execute":"pending","evolve":"pending"}');
  insert into metis.cw_assignments (engagement_id, user_id, role, can_publish) values
    ('00000000-0000-4000-8000-0000000de0a1', '00000000-0000-4000-8000-0000000d0002', 'lead', true),
    ('00000000-0000-4000-8000-0000000de0a1', '00000000-0000-4000-8000-0000000d0003', 'collaborator', false),
    ('00000000-0000-4000-8000-0000000de0b1', '00000000-0000-4000-8000-0000000d0003', 'lead', false);
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0003', true);
create temp table ids (k text primary key, id uuid);
grant all on ids to authenticated;
do $$ declare d uuid; begin
  insert into metis.cw_evidence (engagement_id, kind, title, body, visibility) values
    ('00000000-0000-4000-8000-0000000de0a1', 'quote', 'Cita', 'OTIF distinto', 'shared');
  d := metis.cw_deck_create('00000000-0000-4000-8000-0000000de0a1', 'discover');
  insert into ids values ('d1', d);
  if (select status from metis.cw_decks where id = d) <> 'draft' or (select edits from metis.cw_decks where id = d) <> '{}'::jsonb then
    raise exception '1a: estado inicial'; end if;
end $$;

-- ------------------------------------------------------- 2 · editar un borrador ---
do $$ declare d uuid := (select id from ids where ids.k = 'd1'); s0 jsonb; begin
  select snapshot into s0 from metis.cw_decks where id = d;
  perform metis.cw_deck_save(d, '{"order":["Portada","Hallazgos#1","Ruta"],"hidden":["Decisiones"],"text":{"Portada":{"title":"Nuestro **diagnóstico**","kicker":"Empresa A"}}}');
  if (select edits#>>'{text,Portada,title}' from metis.cw_decks where id = d) <> 'Nuestro **diagnóstico**' then raise exception '2a: no guardó'; end if;
  if (select snapshot from metis.cw_decks where id = d) <> s0 then raise exception '2b: cambió la fotografía'; end if;
  -- No se editan cifras ni listas, sólo textos.
  if not pg_temp.fails($q$select metis.cw_deck_save((select id from ids where ids.k='d1'), '{"text":{"Índice":{"score":99}}}')$q$, 'VALIDACION: Sólo se editan%') then raise exception '2c'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_save((select id from ids where ids.k='d1'), '{"text":{"Hallazgos#1":{"items":"x"}}}')$q$, 'VALIDACION: Sólo se editan%') then raise exception '2d'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_save((select id from ids where ids.k='d1'), '{"snapshot":{}}')$q$, 'VALIDACION: Campo no permitido%') then raise exception '2e'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_save((select id from ids where ids.k='d1'), '{"text":{"Portada":{"title":"  "}}}')$q$, 'VALIDACION: El título no puede%') then raise exception '2f'; end if;
  if not pg_temp.fails(format($q$select metis.cw_deck_save((select id from ids where ids.k='d1'), '{"text":{"Portada":{"title":"%s"}}}')$q$, repeat('x', 301)), 'VALIDACION: Texto demasiado largo%') then raise exception '2g'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_save((select id from ids where ids.k='d1'), '{"order":[1,2]}')$q$, 'VALIDACION: Clave de lámina%') then raise exception '2h'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_save((select id from ids where ids.k='d1'), '[]')$q$, 'VALIDACION:%') then raise exception '2i'; end if;
  -- A mano no se puede (ni ediciones ni estado).
  if not pg_temp.fails($q$update metis.cw_decks set status = 'approved'$q$, 'permission denied%') then raise exception '2j'; end if;
  if not pg_temp.fails($q$update metis.cw_decks set edits = '{}'$q$, 'permission denied%') then raise exception '2k'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0004', true);  -- consultor sin asignación
do $$ begin
  if not pg_temp.fails($q$select metis.cw_deck_save((select id from ids where ids.k='d1'), '{}')$q$, 'forbidden%') then raise exception '2l'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_duplicate((select id from ids where ids.k='d1'))$q$, 'forbidden%') then raise exception '2m'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_submit((select id from ids where ids.k='d1'))$q$, 'forbidden%') then raise exception '2n'; end if;
end $$;

-- ------------------------------------------------------- 3 · el cliente no ve borradores ---
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0006', true);  -- dueña (aprobadora)
do $$ begin
  if exists (select 1 from metis.cw_decks) or exists (select 1 from metis.cw_my_decks()) then raise exception '3a: la aprobadora ve un borrador'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_review((select id from ids where ids.k='d1'), 'approved')$q$, 'VERSION: esta versión ya no está%') then raise exception '3b'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_save((select id from ids where ids.k='d1'), '{}')$q$, 'forbidden%') then raise exception '3c'; end if;
end $$;

-- ------------------------------------------------------- 4 · enviar a validación ---
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0003', true);
do $$ declare d uuid := (select id from ids where ids.k = 'd1'); begin
  perform metis.cw_deck_submit(d);
  if (select status from metis.cw_decks where id = d) <> 'in_review' then raise exception '4a'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_save((select id from ids where ids.k='d1'), '{}')$q$, 'VERSION: sólo se edita un borrador%') then raise exception '4b'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_submit((select id from ids where ids.k='d1'))$q$, 'VERSION: sólo un borrador%') then raise exception '4c'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_share((select id from ids where ids.k='d1'), '00000000-0000-4000-8000-0000000d0007')$q$, 'forbidden%') then raise exception '4d: el colaborador comparte'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0002', true);  -- líder
do $$ declare k int; begin
  delete from metis.cw_decks where id = (select id from ids where ids.k = 'd1');
  get diagnostics k = row_count;
  if k <> 0 then raise exception '4e: se borró una versión enviada'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_share((select id from ids where ids.k='d1'), '00000000-0000-4000-8000-0000000d0007')$q$, 'VERSION: sólo se comparte una versión aprobada%') then raise exception '4f'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0007', true);  -- ana (de A, no aprobadora)
do $$ begin
  if exists (select 1 from metis.cw_decks) or exists (select 1 from metis.cw_my_decks()) then raise exception '4g: ana ve sin compartir'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_review((select id from ids where ids.k='d1'), 'approved')$q$, 'forbidden%') then raise exception '4h'; end if;
end $$;

-- ------------------------------------------------------- 5 · pedir cambios y aprobar ---
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0006', true);
do $$ declare d uuid := (select id from ids where ids.k = 'd1'); begin
  if (select count(*) from metis.cw_my_decks() where deck_id = d and as_approver) <> 1 then raise exception '5a: no aparece por validar'; end if;
  if (select edits#>>'{text,Portada,title}' from metis.cw_decks where id = d) <> 'Nuestro **diagnóstico**' then raise exception '5b: no ve lo editado'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_review((select id from ids where ids.k='d1'), 'changes', ' ')$q$, 'VALIDACION: explica%') then raise exception '5c'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_review((select id from ids where ids.k='d1'), 'otra')$q$, 'VALIDACION: decisión inválida%') then raise exception '5d'; end if;
  perform metis.cw_deck_review(d, 'changes', 'Quitar la lámina de ruta');
  if (select status from metis.cw_decks where id = d) <> 'changes' then raise exception '5e'; end if;
  if not exists (select 1 from metis.cw_deck_reviews where deck_id = d and comment = 'Quitar la lámina de ruta') then raise exception '5f: no ve su comentario'; end if;
  if not pg_temp.fails($q$insert into metis.cw_deck_reviews (deck_id, tenant_id, decision) values ((select id from ids where ids.k='d1'), '00000000-0000-4000-8000-0000000d0a01', 'approved')$q$, 'permission denied%') then raise exception '5g'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0003', true);
do $$ declare d uuid := (select id from ids where ids.k = 'd1'); begin
  if (select comment from metis.cw_deck_reviews where deck_id = d) <> 'Quitar la lámina de ruta' then raise exception '5h: el equipo no ve el comentario'; end if;
  perform metis.cw_deck_save(d, '{"hidden":["Ruta"],"text":{"Portada":{"title":"Nuestro **diagnóstico**"}}}');
  if (select status from metis.cw_decks where id = d) <> 'draft' then raise exception '5i: no volvió a borrador'; end if;
  perform metis.cw_deck_submit(d);
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0006', true);
do $$ declare d uuid := (select id from ids where ids.k = 'd1'); begin
  perform metis.cw_deck_review(d, 'approved');
  if (select status from metis.cw_decks where id = d) <> 'approved' or (select approved_at from metis.cw_decks where id = d) is null then raise exception '5j'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_review((select id from ids where ids.k='d1'), 'changes', 'otra vez')$q$, 'VERSION: esta versión ya no está%') then raise exception '5k'; end if;
end $$;

-- ------------------------------------------------------- 6 · compartir con cuenta ---
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0003', true);
do $$ begin
  if not pg_temp.fails($q$select metis.cw_deck_save((select id from ids where ids.k='d1'), '{}')$q$, 'VERSION: sólo se edita%') then raise exception '6a: se edita lo aprobado'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0002', true);
do $$ declare d uuid := (select id from ids where ids.k = 'd1'); begin
  if not pg_temp.fails($q$select metis.cw_deck_share((select id from ids where ids.k='d1'), '00000000-0000-4000-8000-0000000d0009')$q$, 'VALIDACION: esa persona no es parte%') then raise exception '6b: comparte con otra empresa'; end if;
  if not pg_temp.fails($q$insert into metis.cw_deck_shares (deck_id, tenant_id, user_id) values ((select id from ids where ids.k='d1'), '00000000-0000-4000-8000-0000000d0a01', '00000000-0000-4000-8000-0000000d0007')$q$, 'permission denied%') then raise exception '6c'; end if;
  perform metis.cw_deck_share(d, '00000000-0000-4000-8000-0000000d0007');
  perform metis.cw_deck_share(d, '00000000-0000-4000-8000-0000000d0007');  -- repetido no duplica
  if (select count(*) from metis.cw_deck_shares_of('00000000-0000-4000-8000-0000000de0a1')) <> 1 then raise exception '6d'; end if;
  if not exists (select 1 from metis.cw_audit where action = 'deck:share') then raise exception '6e: bitácora'; end if;
  if (select count(*) from metis.cw_audit where action = 'deck:share') <> 1 then raise exception '6f: bitácora doble'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0007', true);  -- ana ya la ve
do $$ declare d uuid := (select id from ids where ids.k = 'd1'); begin
  if (select count(*) from metis.cw_decks) <> 1 or (select count(*) from metis.cw_my_decks() where deck_id = d and not as_approver) <> 1 then raise exception '6g: ana no la ve'; end if;
  if exists (select 1 from metis.cw_deck_reviews) then raise exception '6h: ana ve las validaciones'; end if;
  if (select count(*) from metis.cw_deck_shares) <> 1 then raise exception '6i'; end if;
  if not pg_temp.fails($q$select * from metis.cw_deck_shares_of('00000000-0000-4000-8000-0000000de0a1')$q$, 'forbidden%') then raise exception '6j'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_duplicate((select id from ids where ids.k='d1'))$q$, 'forbidden%') then raise exception '6k'; end if;
end $$;

-- ------------------------------------------------------- 7 · duplicar ---
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0003', true);
do $$ declare d uuid := (select id from ids where ids.k = 'd1'); d2 uuid; a record; b record; begin
  d2 := metis.cw_deck_duplicate(d);
  insert into ids values ('d2', d2);
  select * into a from metis.cw_decks where id = d; select * into b from metis.cw_decks where id = d2;
  if b.n <> 2 or b.status <> 'draft' or b.snapshot <> a.snapshot or b.cutoff <> a.cutoff or b.edits <> a.edits then raise exception '7a: copia %', b; end if;
  if a.status <> 'approved' then raise exception '7b: el original cambió'; end if;
  -- La anterior ya no se puede enviar (hay una más nueva); la aprobada se puede seguir compartiendo.
  perform metis.cw_deck_save(d2, '{}');
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0007', true);
do $$ begin
  if exists (select 1 from metis.cw_decks where id = (select id from ids where ids.k = 'd2')) then raise exception '7c: ana ve el borrador duplicado'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0006', true);
do $$ begin
  if exists (select 1 from metis.cw_decks where id = (select id from ids where ids.k = 'd2')) then raise exception '7d: la aprobadora ve el borrador'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0002', true);
do $$ declare k int; begin
  -- Otra versión v3 y la v2 ya no se envía.
  perform metis.cw_deck_create('00000000-0000-4000-8000-0000000de0a1', 'discover');
  if not pg_temp.fails($q$select metis.cw_deck_submit((select id from ids where ids.k='d2'))$q$, 'VERSION: hay una versión más nueva%') then raise exception '7e'; end if;
  -- El líder borra borradores, pero no lo aprobado.
  delete from metis.cw_decks where id = (select id from ids where ids.k = 'd1');
  get diagnostics k = row_count;
  if k <> 0 then raise exception '7f: se borró una aprobada'; end if;
  delete from metis.cw_decks where id = (select id from ids where ids.k = 'd2');
  get diagnostics k = row_count;
  if k <> 1 then raise exception '7g: no borró el borrador'; end if;
end $$;

-- ------------------------------------------------------- 8 · dejar de compartir y bajas ---
reset role;
update metis.memberships set active = false where user_id = '00000000-0000-4000-8000-0000000d0007';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0007', true);
do $$ begin
  if exists (select 1 from metis.cw_decks) or exists (select 1 from metis.cw_my_decks()) then raise exception '8a: ana dada de baja sigue viendo'; end if;
end $$;
reset role;
update metis.memberships set active = true where user_id = '00000000-0000-4000-8000-0000000d0007';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0002', true);
do $$ begin
  perform metis.cw_deck_share((select id from ids where ids.k = 'd1'), '00000000-0000-4000-8000-0000000d0007', false);
  if exists (select 1 from metis.cw_deck_shares) then raise exception '8b'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0007', true);
do $$ begin
  if exists (select 1 from metis.cw_decks) then raise exception '8c: sigue viendo tras dejar de compartir'; end if;
end $$;

-- ------------------------------------------------------- 9 · otros no ven nada ---
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0009', true);  -- dueño de B
do $$ begin
  if exists (select 1 from metis.cw_decks) or exists (select 1 from metis.cw_my_decks()) or exists (select 1 from metis.cw_deck_reviews) then raise exception '9a: otra empresa ve'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_review((select id from ids where ids.k='d1'), 'changes', 'x')$q$, 'forbidden%') then raise exception '9b'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0004', true);
do $$ begin
  if exists (select 1 from metis.cw_decks) or exists (select 1 from metis.cw_deck_reviews) or exists (select 1 from metis.cw_deck_shares) then raise exception '9c: no asignado ve'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
  if not pg_temp.fails($q$select count(*) from metis.cw_deck_shares$q$, 'permission denied%') then raise exception '9d'; end if;
  if not pg_temp.fails($q$select count(*) from metis.cw_deck_reviews$q$, 'permission denied%') then raise exception '9e'; end if;
  if not pg_temp.fails($q$select * from metis.cw_my_decks()$q$, 'permission denied%') then raise exception '9f'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_save('00000000-0000-4000-8000-0000000d0001', '{}')$q$, 'permission denied%') then raise exception '9g'; end if;
end $$;
reset role;
set local role authenticated;
do $$ begin
  if not pg_temp.fails($q$select metis.cw_deck_edits_errors('{}')$q$, 'permission denied%') then raise exception '9h: función interna expuesta'; end if;
end $$;
reset role;
do $$ begin
  if (select count(*) from metis.cw_audit where action in ('deck:save','deck:submit','deck:changes','deck:approved','deck:duplicate','deck:unshare')) < 6 then raise exception '9i: bitácora incompleta'; end if;
  if (select row((select count(*) from metis.objectives), (select count(*) from metis.laes), (select count(*) from metis.elements),
                 (select count(*) from metis.scopes), (select count(*) from metis.scorecards))::text)
     <> (select row(o, l, e, s, sc)::text from portal_before) then raise exception '9j: cambió el portal'; end if;
end $$;

select 'OK: decks D3' as resultado;
rollback;
