-- Prueba de la migración 0038 (Presentaciones D4). Corre en una transacción y termina con rollback.
--   sudo -u postgres psql -q -v ON_ERROR_STOP=1 -d BASE -f supabase/tests/decks_d4_test.sql
-- Verifica: sólo el administrador métis crea, ve y edita pitches y propuestas de prospectos; la fotografía no lleva correo
-- ni notas internas; ediciones, notas y alcance se validan (sin precios ni campos libres); sólo se edita y borra un
-- borrador; sólo una versión revisada se comparte; el enlace caduca (1 a 30 días), se revoca, guarda sólo la huella y
-- muestra esa versión sin notas del presentador; la IA de pitches arranca apagada, tiene su tope y su presupuesto propio
-- (sin tocar el de las empresas); la IA de encargos exige la autorización de la empresa y carga a su tope; una consulta a
-- la vez; sólo el servidor guarda resultados; la decisión humana queda registrada; las notas de encargo no las ve el cliente.
\set ON_ERROR_STOP on
begin;
alter table auth.users add column if not exists raw_user_meta_data jsonb;

-- adm · lead (líder de A) · libre (consultor sin asignación) · ownera (dueña de A) · ownerb (dueño de B)
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000d4001', 'adm@d4.mx'),
  ('00000000-0000-4000-8000-0000000d4002', 'lead@d4.mx'),
  ('00000000-0000-4000-8000-0000000d4004', 'libre@d4.mx'),
  ('00000000-0000-4000-8000-0000000d4006', 'ownera@d4.mx'),
  ('00000000-0000-4000-8000-0000000d4009', 'ownerb@d4.mx') on conflict do nothing;
insert into metis.profiles (id, full_name, email)
  select id, initcap(split_part(email, '@', 1)), email from auth.users where id::text like '00000000-0000-4000-8000-0000000d40%' on conflict do nothing;
insert into metis.platform_admins (user_id) values ('00000000-0000-4000-8000-0000000d4001') on conflict do nothing;
insert into metis.tenants (id, slug, name, fiscal_year) values
  ('00000000-0000-4000-8000-0000000d4a01', 'd4-a', 'Empresa A', 2027),
  ('00000000-0000-4000-8000-0000000d4b01', 'd4-b', 'Empresa B', 2027);
insert into metis.memberships (tenant_id, user_id, role, manager_id) values
  ('00000000-0000-4000-8000-0000000d4a01', '00000000-0000-4000-8000-0000000d4006', 'owner', null),
  ('00000000-0000-4000-8000-0000000d4b01', '00000000-0000-4000-8000-0000000d4009', 'owner', null)
  on conflict (tenant_id, user_id) do update set role = excluded.role, active = true;
insert into metis.prospects (id, source, company, contact_name, contact_email, industry, lang, context, needs, goals, internal_notes, index_score, index_dims, index_version)
values ('00000000-0000-4000-8000-0000000d4f01', 'manual', 'Grupo Norte', 'Laura Pérez', 'laura@norte.mx', 'Manufactura', 'es',
        'Empresa familiar en crecimiento.', 'Alinear áreas.', 'Crecer 2x.', 'NOTA SECRETA: presupuesto bajo', 54,
        '{"cla":60,"ali":50,"eje":40,"med":55,"apr":65}', '1.1');

create or replace function pg_temp.fails(p_sql text, p_like text) returns boolean language plpgsql as $$
begin
  begin execute p_sql; return false;
  exception when others then
    if sqlerrm like p_like then return true; end if;
    raise exception 'error distinto al esperado (%): %', p_like, sqlerrm;
  end;
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon, service_role;
create temp table ids (k text primary key, id uuid, t text);
grant all on ids to authenticated, anon, service_role;

-- ------------------------------------------------ 1 · encargo y su presentación ---
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d4001', true);
do $$ declare d uuid; begin
  perform metis.cw_add_consultant('lead@d4.mx', true);
  perform metis.cw_add_consultant('libre@d4.mx', false);
  insert into metis.cw_engagements (id, tenant_id, name, stages) values
    ('00000000-0000-4000-8000-0000000d4ea1', '00000000-0000-4000-8000-0000000d4a01', 'Implementación A',
     '{"discover":"in_progress","design":"pending","align":"pending","execute":"pending","evolve":"pending"}');
  insert into metis.cw_assignments (engagement_id, user_id, role, can_publish) values
    ('00000000-0000-4000-8000-0000000d4ea1', '00000000-0000-4000-8000-0000000d4002', 'lead', true);
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d4002', true);
insert into ids (k, id) select 'cw', metis.cw_deck_create('00000000-0000-4000-8000-0000000d4ea1', 'discover');

-- ------------------------------------------------ 2 · sólo el administrador ---
do $$ begin
  -- El líder de un encargo no es administrador: no ve ni crea presentaciones comerciales.
  if not pg_temp.fails($q$select metis.pd_create('00000000-0000-4000-8000-0000000d4f01', 'pitch')$q$, 'forbidden%') then raise exception '2a'; end if;
  if not pg_temp.fails($q$select metis.deck_ai_set(true, 50)$q$, 'forbidden%') then raise exception '2b'; end if;
  if not pg_temp.fails($q$select metis.deck_ai_status('prospect', null)$q$, 'forbidden%') then raise exception '2c'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d4001', true);
insert into ids (k, id) select 'p1', metis.pd_create('00000000-0000-4000-8000-0000000d4f01', 'pitch');
insert into ids (k, id) select 'pr1', metis.pd_create('00000000-0000-4000-8000-0000000d4f01', 'proposal');
do $$ declare d metis.prospect_decks; begin
  select * into d from metis.prospect_decks where id = (select id from ids where k = 'p1');
  if d.n <> 1 or d.status <> 'draft' or d.title <> 'Pitch · Grupo Norte' then raise exception '2d: %', row_to_json(d); end if;
  -- La fotografía no lleva el correo, el consentimiento ni las notas internas.
  if d.snapshot ? 'contact_email' or d.snapshot ? 'internal_notes' or d.snapshot ? 'consent' or d.snapshot::text like '%SECRETA%' or d.snapshot::text like '%laura@%' then
    raise exception '2e: la fotografía lleva datos privados';
  end if;
  if (d.snapshot->>'index_score')::int <> 54 or d.snapshot->>'company' <> 'Grupo Norte' then raise exception '2f'; end if;
  if (select title from metis.prospect_decks where id = (select id from ids where k = 'pr1')) <> 'Propuesta · Grupo Norte' then raise exception '2g'; end if;
  if not pg_temp.fails($q$select metis.pd_create('00000000-0000-4000-8000-0000000d4f01', 'otro')$q$, 'VALIDACION%') then raise exception '2h'; end if;
end $$;
-- Nadie más las ve: ni el líder, ni la dueña de un portal, ni un anónimo.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d4002', true);
do $$ begin
  if (select count(*) from metis.prospect_decks) + (select count(*) from metis.prospect_deck_links) + (select count(*) from metis.prospect_deck_log) <> 0 then raise exception '2i: el líder ve pitches'; end if;
  if not pg_temp.fails($q$select metis.pd_save((select id from ids where k = 'p1'), '{}', '{}')$q$, 'forbidden%') then raise exception '2j'; end if;
  if not pg_temp.fails($q$insert into metis.prospect_decks (prospect_id, kind, n, title, lang, snapshot) values ('00000000-0000-4000-8000-0000000d4f01','pitch',9,'x','es','{}')$q$, 'permission denied%') then raise exception '2k'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d4006', true);
do $$ begin
  if (select count(*) from metis.prospect_decks) <> 0 then raise exception '2l: la dueña ve pitches'; end if;
end $$;

-- ------------------------------------------------ 3 · editar y validar ---
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d4001', true);
do $$ declare p uuid := (select id from ids where k = 'p1'); pr uuid := (select id from ids where k = 'pr1'); begin
  perform metis.pd_save(p, '{"text":{"Portada":{"title":"Hola **Norte**"}},"hidden":["Growth"]}', '{"Portada":"Abrir con la historia de la familia."}', 'ceo', null);
  if (select audience from metis.prospect_decks where id = p) <> 'ceo' then raise exception '3a'; end if;
  if (select notes->>'Portada' from metis.prospect_decks where id = p) <> 'Abrir con la historia de la familia.' then raise exception '3b'; end if;
  -- Formas inválidas: campos que no son texto, notas larguísimas, audiencia rara, alcance en un pitch, precios en el alcance.
  if not pg_temp.fails(format($q$select metis.pd_save(%L, '{"text":{"Portada":{"score":"99"}}}', '{}')$q$, p), 'VALIDACION%') then raise exception '3c'; end if;
  if not pg_temp.fails(format($q$select metis.pd_save(%L, '{}', jsonb_build_object('Portada', repeat('x', 1001)))$q$, p), 'VALIDACION%') then raise exception '3d'; end if;
  if not pg_temp.fails(format($q$select metis.pd_save(%L, '{}', '{}', 'todos')$q$, p), 'VALIDACION%') then raise exception '3e'; end if;
  if not pg_temp.fails(format($q$select metis.pd_save(%L, '{}', '{}', null, '{"stages":["discover"]}')$q$, p), 'VALIDACION%') then raise exception '3f'; end if;
  if not pg_temp.fails(format($q$select metis.pd_save(%L, '{}', '{}', null, '{"stages":["discover"],"price":"100000"}')$q$, pr), 'VALIDACION%') then raise exception '3g'; end if;
  if not pg_temp.fails(format($q$select metis.pd_save(%L, '{}', '{}', null, '{"stages":["discover","discover"]}')$q$, pr), 'VALIDACION%') then raise exception '3h'; end if;
  if not pg_temp.fails(format($q$select metis.pd_save(%L, '{}', '{}', null, '{"steps":["1","2","3","4","5","6","7"]}')$q$, pr), 'VALIDACION%') then raise exception '3i'; end if;
  perform metis.pd_save(pr, '{}', '{}', 'board', '{"stages":["discover","design"],"steps":["Reunión con dirección","Aplicar el Índice al equipo"]}');
  if (select proposal from metis.prospect_decks where id = pr) <> '{"stages":["discover","design"],"steps":["Reunión con dirección","Aplicar el Índice al equipo"]}'::jsonb then raise exception '3j'; end if;
  -- Sin enviar alcance (null) se conserva el que había.
  perform metis.pd_save(pr, '{}', '{}', 'board', null);
  if jsonb_array_length((select proposal->'stages' from metis.prospect_decks where id = pr)) <> 2 then raise exception '3k'; end if;
  -- Un borrador no se comparte.
  if not pg_temp.fails(format($q$select metis.pd_link_create(%L, 7)$q$, p), 'VERSION%') then raise exception '3l'; end if;
end $$;

-- ------------------------------------------------ 4 · IA de pitches (presupuesto métis) ---
do $$ declare p uuid := (select id from ids where k = 'p1'); begin
  if (metis.deck_ai_status('prospect', null)->>'enabled')::boolean then raise exception '4a: arranca encendida'; end if;
  if (metis.deck_ai_status('prospect', null)->>'cap_usd')::numeric <> 20 then raise exception '4b'; end if;
  if not pg_temp.fails(format($q$select metis.deck_ai_begin('prospect', %L, 'ceo', 4000)$q$, p), 'IA_APAGADA%') then raise exception '4c'; end if;
  perform metis.cw_ai_global_set(true, 100);
  if not pg_temp.fails(format($q$select metis.deck_ai_begin('prospect', %L, 'ceo', 4000)$q$, p), 'IA_NO_AUTORIZADA%') then raise exception '4d'; end if;
  perform metis.deck_ai_set(true, null);
  if not pg_temp.fails(format($q$select metis.deck_ai_begin('prospect', %L, 'todos', 4000)$q$, p), 'VALIDACION%') then raise exception '4e'; end if;
  if not pg_temp.fails(format($q$select metis.deck_ai_begin('prospect', %L, 'ceo', 0)$q$, p), 'VALIDACION%') then raise exception '4f'; end if;
end $$;
insert into ids (k, id) select 'run1', (metis.deck_ai_begin('prospect', (select id from ids where k = 'p1'), 'ceo', 4000)->>'run_id')::uuid;
do $$ declare p uuid := (select id from ids where k = 'p1'); begin
  -- Una a la vez por presentación.
  if not pg_temp.fails(format($q$select metis.deck_ai_begin('prospect', %L, 'board', 4000)$q$, p), 'IA_EN_CURSO%') then raise exception '4g'; end if;
  -- No se marca revisada mientras corre.
  if not pg_temp.fails(format($q$select metis.pd_ready(%L)$q$, p), 'VERSION%') then raise exception '4h'; end if;
  -- Sólo el servidor guarda el resultado.
  if not pg_temp.fails($q$select metis.deck_ai_finish((select id from ids where k = 'run1'), 'ok', '{}', 1, 1, 1, null, 'x')$q$, 'permission denied%') then raise exception '4i'; end if;
  if not pg_temp.fails($q$update metis.deck_ai_runs set status = 'ok'$q$, 'permission denied%') then raise exception '4j'; end if;
  if (metis.deck_ai_status('prospect', null)->>'spent_usd')::numeric <= 0 then raise exception '4k: no reservó'; end if;
end $$;
reset role;
do $$ begin
  -- El presupuesto de pitches no toca el de ninguna empresa: sólo el global.
  if exists (select 1 from metis.cw_ai_usage where scope like 'tenant:%' and cost_usd > 0) then raise exception '4l: cargó a una empresa'; end if;
  if (select cost_usd from metis.cw_ai_usage where scope = 'global') <= 0 then raise exception '4m: no cargó al global'; end if;
end $$;
set local role service_role;
select metis.deck_ai_finish((select id from ids where k = 'run1'), 'ok', '{"slides":[]}', 1000, 500, 900, null, 'deck@1');
reset role;
do $$ declare r metis.deck_ai_runs; begin
  select * into r from metis.deck_ai_runs where id = (select id from ids where k = 'run1');
  if r.status <> 'ok' or r.cost_usd <> round((1000 * 0.40 + 500 * 1.60) / 1000000.0, 6) then raise exception '4n: %', row_to_json(r); end if;
  if (select cost_usd from metis.cw_ai_usage where scope = 'global') <> r.cost_usd then raise exception '4o: el global no quedó en el costo real'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d4001', true);
do $$ declare p uuid := (select id from ids where k = 'p1'); begin
  if (metis.deck_ai_status('prospect', null)->>'spent_usd')::numeric <> round((1000 * 0.40 + 500 * 1.60) / 1000000.0, 6) then raise exception '4p'; end if;
  perform metis.deck_ai_decide((select id from ids where k = 'run1'), 'applied');
  if (select decision from metis.deck_ai_runs where id = (select id from ids where k = 'run1')) <> 'applied' then raise exception '4q'; end if;
  -- Tope de pitches: con 0 USD ya no se llama.
  perform metis.deck_ai_set(null, 0);
  if not pg_temp.fails(format($q$select metis.deck_ai_begin('prospect', %L, 'ceo', 4000)$q$, p), 'IA_TOPE%') then raise exception '4r'; end if;
  perform metis.deck_ai_set(null, 20);
  if not pg_temp.fails($q$select metis.deck_ai_set(null, 5000)$q$, 'VALIDACION%') then raise exception '4s'; end if;
end $$;
-- El líder no ve la bitácora de IA de pitches.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d4002', true);
do $$ begin
  if (select count(*) from metis.deck_ai_runs where prospect_deck_id is not null) <> 0 then raise exception '4t'; end if;
  if not pg_temp.fails($q$select metis.deck_ai_decide((select id from ids where k = 'run1'), 'discarded')$q$, 'forbidden%') then raise exception '4u'; end if;
end $$;

-- ------------------------------------------------ 5 · revisada, enlace y lectura pública ---
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d4001', true);
do $$ declare p uuid := (select id from ids where k = 'p1'); j jsonb; begin
  perform metis.pd_ready(p);
  if (select status from metis.prospect_decks where id = p) <> 'ready' then raise exception '5a'; end if;
  if not pg_temp.fails(format($q$select metis.pd_save(%L, '{}', '{}')$q$, p), 'VERSION%') then raise exception '5b: se editó una revisada'; end if;
  if not pg_temp.fails(format($q$select metis.deck_ai_begin('prospect', %L, 'ceo', 4000)$q$, p), 'IA_ESTADO%') then raise exception '5c'; end if;
  if not pg_temp.fails(format($q$select metis.pd_link_create(%L, 0)$q$, p), 'VALIDACION%') then raise exception '5d'; end if;
  if not pg_temp.fails(format($q$select metis.pd_link_create(%L, 31)$q$, p), 'VALIDACION%') then raise exception '5e'; end if;
  j := metis.pd_link_create(p, 7, 'Para Laura');
  insert into ids (k, id, t) values ('l1', (j->>'id')::uuid, j->>'token');
  if (j->>'token') !~ '^[0-9a-f]{64}$' then raise exception '5f'; end if;
  -- La base sólo guarda la huella, no el enlace.
  if exists (select 1 from metis.prospect_deck_links where token_hash = j->>'token') then raise exception '5g: guardó el token'; end if;
  if (select expires_at from metis.prospect_deck_links where id = (j->>'id')::uuid) not between now() + interval '6 days 23 hours' and now() + interval '7 days 1 hour' then raise exception '5h'; end if;
  j := metis.pd_link_create(p, 1);
  insert into ids (k, id, t) values ('l2', (j->>'id')::uuid, j->>'token');
  -- Una revisada no se borra (la política sólo deja borrar borradores).
  delete from metis.prospect_decks where id = p;
  if not exists (select 1 from metis.prospect_decks where id = p) then raise exception '5i: borró una revisada'; end if;
end $$;
-- Un anónimo con el enlace ve esa versión y nada más; sin el enlace, nada.
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$ declare j jsonb; begin
  j := metis.pd_public((select t from ids where k = 'l1'));
  if not (j->>'ok')::boolean or j->>'title' <> 'Pitch · Grupo Norte' then raise exception '5j: %', j; end if;
  if j ? 'notes' or j::text like '%historia de la familia%' then raise exception '5k: el enlace muestra notas del presentador'; end if;
  if j::text like '%SECRETA%' or j::text like '%laura@%' then raise exception '5l: el enlace muestra datos privados'; end if;
  if (j->'edits'->'text'->'Portada'->>'title') <> 'Hola **Norte**' then raise exception '5m'; end if;
  if (j->'snapshot') ?| array['id','contact_title','source','contact_email','internal_notes','consent'] then raise exception '5m2: el enlace manda campos que no salen en la presentación'; end if;
  if (metis.pd_public(repeat('a', 64))->>'reason') <> 'not_found' then raise exception '5n'; end if;
  if (metis.pd_public('nada')->>'reason') <> 'not_found' then raise exception '5o'; end if;
  if (metis.pd_public(null)->>'reason') <> 'not_found' then raise exception '5p'; end if;
  if not pg_temp.fails($q$select count(*) from metis.prospect_decks$q$, 'permission denied%') then raise exception '5q'; end if;
  if not pg_temp.fails($q$select count(*) from metis.prospect_deck_links$q$, 'permission denied%') then raise exception '5r'; end if;
  if not pg_temp.fails($q$select metis.pd_link_create((select id from ids where k = 'p1'), 7)$q$, 'permission denied%') then raise exception '5s'; end if;
  if not pg_temp.fails($q$select metis.deck_ai_begin('prospect', (select id from ids where k = 'p1'), 'ceo', 10)$q$, 'permission denied%') then raise exception '5t'; end if;
end $$;
reset role;
do $$ begin
  if (select views from metis.prospect_deck_links where id = (select id from ids where k = 'l1')) <> 1 then raise exception '5u: no contó la visita'; end if;
  -- Vencido: deja de abrir.
  update metis.prospect_deck_links set expires_at = now() - interval '1 minute' where id = (select id from ids where k = 'l2');
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d4001', true);
do $$ begin
  if (metis.pd_public((select t from ids where k = 'l2'))->>'reason') <> 'expired' then raise exception '5v'; end if;
  perform metis.pd_link_revoke((select id from ids where k = 'l1'));
  if (metis.pd_public((select t from ids where k = 'l1'))->>'reason') <> 'expired' then raise exception '5w: revocar no cortó'; end if;
  -- Duplicar crea la v2 como borrador, con la misma fotografía y ajustes, y sin enlaces.
  insert into ids (k, id) values ('p2', metis.pd_duplicate((select id from ids where k = 'p1')));
  if (select row(n, status, notes->>'Portada')::text from metis.prospect_decks where id = (select id from ids where k = 'p2'))
     <> row(2, 'draft', 'Abrir con la historia de la familia.')::text then raise exception '5x'; end if;
  if exists (select 1 from metis.prospect_deck_links where deck_id = (select id from ids where k = 'p2')) then raise exception '5y'; end if;
  -- Un borrador sí se borra.
  delete from metis.prospect_decks where id = (select id from ids where k = 'p2');
  if exists (select 1 from metis.prospect_decks where id = (select id from ids where k = 'p2')) then raise exception '5z'; end if;
end $$;
-- El líder no puede revocar ni crear enlaces.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d4002', true);
do $$ begin
  if not pg_temp.fails($q$select metis.pd_link_revoke((select id from ids where k = 'l2'))$q$, 'forbidden%') then raise exception '5aa'; end if;
end $$;

-- ------------------------------------------------ 6 · IA y notas en encargos ---
do $$ declare c uuid := (select id from ids where k = 'cw'); begin
  -- Notas del presentador de encargos: el equipo las guarda; el cliente no las ve.
  perform metis.cw_deck_notes_save(c, '{"Portada":"Saludar al consejo."}');
  if (select notes->>'Portada' from metis.cw_deck_notes where deck_id = c) <> 'Saludar al consejo.' then raise exception '6a'; end if;
  if not pg_temp.fails(format($q$select metis.cw_deck_notes_save(%L, '[1]')$q$, c), 'VALIDACION%') then raise exception '6b'; end if;
  -- IA: la empresa todavía no autoriza.
  if (metis.deck_ai_status('engagement', c)->>'budget') <> 'tenant' then raise exception '6c'; end if;
  if not pg_temp.fails(format($q$select metis.deck_ai_begin('engagement', %L, 'board', 4000)$q$, c), 'IA_NO_AUTORIZADA%') then raise exception '6d'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d4006', true);  -- dueña de A
do $$ declare c uuid := (select id from ids where k = 'cw'); begin
  if (select count(*) from metis.cw_deck_notes) <> 0 then raise exception '6e: la dueña ve notas del presentador'; end if;
  if (select count(*) from metis.deck_ai_runs) <> 0 then raise exception '6f'; end if;
  if not pg_temp.fails(format($q$select metis.cw_deck_notes_save(%L, '{}')$q$, c), 'forbidden%') then raise exception '6g'; end if;
  if not pg_temp.fails(format($q$select metis.deck_ai_begin('engagement', %L, 'board', 4000)$q$, c), 'forbidden%') then raise exception '6h'; end if;
  perform metis.cw_ai_set('00000000-0000-4000-8000-0000000d4a01', true, null);
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d4004', true);  -- consultor sin asignación
do $$ declare c uuid := (select id from ids where k = 'cw'); begin
  if not pg_temp.fails(format($q$select metis.deck_ai_begin('engagement', %L, 'board', 4000)$q$, c), 'forbidden%') then raise exception '6i'; end if;
  if not pg_temp.fails(format($q$select metis.deck_ai_status('engagement', %L)$q$, c), 'forbidden%') then raise exception '6j'; end if;
  if (select count(*) from metis.cw_deck_notes) <> 0 then raise exception '6k'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d4002', true);
insert into ids (k, id) select 'run2', (metis.deck_ai_begin('engagement', (select id from ids where k = 'cw'), 'board', 4000)->>'run_id')::uuid;
reset role;
do $$ begin
  if (select cost_usd from metis.cw_ai_usage where scope = 'tenant:00000000-0000-4000-8000-0000000d4a01') <= 0 then raise exception '6l: no cargó a la empresa'; end if;
  if exists (select 1 from metis.cw_ai_usage where scope = 'tenant:00000000-0000-4000-8000-0000000d4b01' and cost_usd > 0) then raise exception '6m: cargó a otra empresa'; end if;
  if not exists (select 1 from metis.cw_audit where action = 'ai:deck') then raise exception '6n'; end if;
end $$;
set local role service_role;
select metis.deck_ai_finish((select id from ids where k = 'run2'), 'error', null, 0, 0, 100, 'proveedor 500', 'deck@1');
reset role;
do $$ begin
  -- Un error no cobra nada.
  if (select cost_usd from metis.cw_ai_usage where scope = 'tenant:00000000-0000-4000-8000-0000000d4a01') <> 0 then raise exception '6o'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d4002', true);
do $$ declare c uuid := (select id from ids where k = 'cw'); begin
  if not pg_temp.fails($q$select metis.deck_ai_decide((select id from ids where k = 'run2'), 'applied')$q$, 'IA_ESTADO%') then raise exception '6p'; end if;
  -- Enviada a validación ya no se trabaja con IA.
  perform metis.cw_deck_submit(c);
  if not pg_temp.fails(format($q$select metis.deck_ai_begin('engagement', %L, 'board', 4000)$q$, c), 'IA_ESTADO%') then raise exception '6q'; end if;
end $$;

-- ------------------------------------------------ 7 · bitácora ---
reset role;
do $$ begin
  if (select count(*) from metis.prospect_deck_log where action in ('deck:create','deck:save','deck:ready','link:create','link:revoke','ai:run','ai:applied','deck:duplicate','ai:settings')) < 12 then
    raise exception '7a: bitácora incompleta (%)', (select count(*) from metis.prospect_deck_log);
  end if;
  if (select internal_notes from metis.prospects where id = '00000000-0000-4000-8000-0000000d4f01') <> 'NOTA SECRETA: presupuesto bajo' then raise exception '7b: tocó el prospecto'; end if;
end $$;

select 'OK: decks D4' as resultado;
rollback;
