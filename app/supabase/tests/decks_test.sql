-- Prueba de la migración 0035 (presentaciones por etapa). Corre dentro de una transacción y termina con rollback.
--   sudo -u postgres psql -q -v ON_ERROR_STOP=1 -d BASE -f supabase/tests/decks_test.sql
-- Verifica: sólo el equipo del encargo crea y ve; otra empresa, un consultor sin asignación, la dueña del cliente y un
-- anónimo no; la fotografía no lleva notas, entrevistas, transcripciones, evidencia privada ni nombres del Índice;
-- sólo toma Blueprint y paquete aprobados; no cambia después; versiones n+1; nadie la edita; sólo el líder la borra;
-- etapas no contratadas se rechazan; no toca nada del portal.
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

-- ------------------------------------------------------- 1 · encargos y datos ---
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0001', true);
do $$ begin
  perform metis.cw_add_consultant('lead@d.mx', true);
  perform metis.cw_add_consultant('colab@d.mx', false);
  perform metis.cw_add_consultant('libre@d.mx', false);
  insert into metis.cw_engagements (id, tenant_id, name, stages) values
    ('00000000-0000-4000-8000-0000000de0a1', '00000000-0000-4000-8000-0000000d0a01', 'Implementación A',
     '{"discover":"completed","design":"in_progress","align":"pending","execute":"pending","evolve":"not_contracted"}'),
    ('00000000-0000-4000-8000-0000000de0b1', '00000000-0000-4000-8000-0000000d0b01', 'Implementación B',
     '{"discover":"in_progress","design":"pending","align":"pending","execute":"pending","evolve":"pending"}');
  insert into metis.cw_assignments (engagement_id, user_id, role, can_publish) values
    ('00000000-0000-4000-8000-0000000de0a1', '00000000-0000-4000-8000-0000000d0002', 'lead', true),
    ('00000000-0000-4000-8000-0000000de0a1', '00000000-0000-4000-8000-0000000d0003', 'collaborator', false),
    ('00000000-0000-4000-8000-0000000de0b1', '00000000-0000-4000-8000-0000000d0003', 'lead', false);
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0002', true);
do $$ declare ev_pub uuid; ev_priv uuid; f uuid; v uuid; begin
  insert into metis.cw_index_responses (engagement_id, respondent, role, answers) values
    ('00000000-0000-4000-8000-0000000de0a1', 'Rosa Secreta', 'CFO', '{"1":2,"2":3}');
  insert into metis.cw_interviews (engagement_id, person, status, notes, consent_transcript, consent_note, transcript) values
    ('00000000-0000-4000-8000-0000000de0a1', 'Luis Entrevistado', 'done', 'NOTA-ENTREVISTA-PRIVADA', true, 'Firmó consentimiento', 'TRANSCRIPCION-PRIVADA');
  insert into metis.cw_notes (engagement_id, body) values ('00000000-0000-4000-8000-0000000de0a1', 'NOTA-CONSULTOR-PRIVADA');
  insert into metis.cw_evidence (engagement_id, kind, title, body, visibility) values
    ('00000000-0000-4000-8000-0000000de0a1', 'quote', 'Cita compartida', 'OTIF distinto por CEDIS', 'shared') returning id into ev_pub;
  insert into metis.cw_evidence (engagement_id, kind, title, body, visibility) values
    ('00000000-0000-4000-8000-0000000de0a1', 'quote', 'EVIDENCIA-PRIVADA', 'no debe salir', 'private') returning id into ev_priv;
  insert into metis.cw_findings (id, engagement_id, statement, kind, impact, included) values
    ('00000000-0000-4000-8000-0000000dfa01', '00000000-0000-4000-8000-0000000de0a1', 'Cada CEDIS mide OTIF distinto', 'backed_cause', 'high', true),
    ('00000000-0000-4000-8000-0000000dfa02', '00000000-0000-4000-8000-0000000de0a1', 'HALLAZGO-NO-INCLUIDO', 'hypothesis', 'low', false);
  insert into metis.cw_finding_evidence (finding_id, evidence_id) values
    ('00000000-0000-4000-8000-0000000dfa01', ev_pub), ('00000000-0000-4000-8000-0000000dfa01', ev_priv);
  insert into metis.cw_decisions (engagement_id, stage, title, decision) values
    ('00000000-0000-4000-8000-0000000de0a1', 'design', 'Foco norte', 'Priorizar el norte');
  -- Blueprint en BORRADOR (todavía no aprobado): la presentación de Design no lo debe mostrar.
  insert into metis.cw_deliverables (id, engagement_id, stage, kind, title) values
    ('00000000-0000-4000-8000-0000000dd0a1', '00000000-0000-4000-8000-0000000de0a1', 'design', 'blueprint', 'Blueprint');
  select id into v from metis.cw_versions where deliverable_id = '00000000-0000-4000-8000-0000000dd0a1';
  update metis.cw_versions set content = '{"mega": {"name": "MEGA BORRADOR 500", "horizon": "2032"}, "laes": [{"name": "L1"}, {"name": "L2"}, {"name": "L3"}], "renuncias": ["Exportar"]}' where id = v;
end $$;

-- ------------------------------------------------- 2 · crear y leer (equipo) ---
do $$ declare d uuid; s jsonb; t text; begin
  d := metis.cw_deck_create('00000000-0000-4000-8000-0000000de0a1', 'discover');
  select snapshot into s from metis.cw_decks where id = d;
  t := s::text;
  if s->>'stage' <> 'discover' or jsonb_array_length(s->'findings') <> 1 or jsonb_array_length(s#>'{index,responses}') <> 1 then raise exception '2a: %', s; end if;
  if (s#>>'{findings,0,private_evidence}')::int <> 1 or jsonb_array_length(s#>'{findings,0,evidence}') <> 1 then raise exception '2b: evidencia %', s->'findings'; end if;
  if t like '%PRIVADA%' or t like '%Rosa Secreta%' or t like '%Luis Entrevistado%' or t like '%HALLAZGO-NO-INCLUIDO%' or t like '%CFO%' then
    raise exception '2c: se filtró algo privado: %', t; end if;
  -- Design sin Blueprint aprobado: no aparece el borrador.
  d := metis.cw_deck_create('00000000-0000-4000-8000-0000000de0a1', 'design');
  select snapshot into s from metis.cw_decks where id = d;
  if s->'blueprint' <> 'null'::jsonb or s::text like '%MEGA BORRADOR%' then raise exception '2d: muestra el borrador %', s; end if;
  if jsonb_array_length(s->'decisions') <> 1 then raise exception '2e: decisiones'; end if;
  -- Evolve no está contratada.
  if not pg_temp.fails($q$select metis.cw_deck_create('00000000-0000-4000-8000-0000000de0a1', 'evolve')$q$, 'VALIDACION: esta etapa no forma parte%') then raise exception '2f'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_create('00000000-0000-4000-8000-0000000de0a1', 'otra')$q$, 'VALIDACION: etapa inválida%') then raise exception '2g'; end if;
  -- No puede crear en B (no asignado).
  if not pg_temp.fails($q$select metis.cw_deck_create('00000000-0000-4000-8000-0000000de0b1', 'discover')$q$, 'forbidden%') then raise exception '2h'; end if;
  -- No se puede insertar ni editar a mano (fotografía congelada).
  if not pg_temp.fails($q$insert into metis.cw_decks (engagement_id, tenant_id, stage, n, title, snapshot) values ('00000000-0000-4000-8000-0000000de0a1', '00000000-0000-4000-8000-0000000d0a01', 'design', 9, 'X', '{}')$q$, 'permission denied%') then raise exception '2i'; end if;
  if not pg_temp.fails($q$update metis.cw_decks set snapshot = '{}' where engagement_id = '00000000-0000-4000-8000-0000000de0a1'$q$, 'permission denied%') then raise exception '2j'; end if;
  -- Las funciones internas no se pueden llamar.
  if not pg_temp.fails($q$select metis.cw_deck_snapshot('00000000-0000-4000-8000-0000000de0b1', 'discover')$q$, 'permission denied%') then raise exception '2k'; end if;
end $$;

-- ----------------------------- 3 · Blueprint aprobado + fotografía congelada ---
reset role;
-- Se simula la aprobación de la dueña (el flujo de P1 ya está probado en consulting_test).
update metis.cw_versions set status = 'approved', content = '{"mega": {"name": "MEGA APROBADA 300", "horizon": "2032"}, "laes": [{"name": "L1"}, {"name": "L2"}, {"name": "L3"}], "renuncias": ["Exportar"]}'
 where deliverable_id = '00000000-0000-4000-8000-0000000dd0a1';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0003', true);  -- colaborador también puede
do $$ declare d uuid; s jsonb; s1 jsonb; begin
  d := metis.cw_deck_create('00000000-0000-4000-8000-0000000de0a1', 'design');
  select snapshot into s from metis.cw_decks where id = d;
  if (select n from metis.cw_decks where id = d) <> 2 then raise exception '3a: versión'; end if;
  if s#>>'{blueprint,mega,name}' <> 'MEGA APROBADA 300' or jsonb_array_length(s#>'{blueprint,laes}') <> 3 or s#>>'{blueprint,renuncias,0}' <> 'Exportar' then raise exception '3b: %', s->'blueprint'; end if;
  -- La versión 1 sigue igual (sin Blueprint).
  select snapshot into s1 from metis.cw_decks where engagement_id = '00000000-0000-4000-8000-0000000de0a1' and stage = 'design' and n = 1;
  if s1->'blueprint' <> 'null'::jsonb then raise exception '3c: la versión 1 cambió'; end if;
  -- Cierre: junta todas las etapas.
  d := metis.cw_deck_create('00000000-0000-4000-8000-0000000de0a1', 'closing');
  select snapshot into s from metis.cw_decks where id = d;
  if not (s ? 'findings' and s ? 'blueprint' and s ? 'alignment' and s ? 'opportunities') then raise exception '3d: cierre %', s; end if;
  if s::text like '%PRIVADA%' or s::text like '%Rosa Secreta%' then raise exception '3e: se filtró en el cierre'; end if;
  -- El colaborador no borra.
  delete from metis.cw_decks where id = d;
  if not found then null; end if;
  if not exists (select 1 from metis.cw_decks where id = d) then raise exception '3f: el colaborador borró'; end if;
end $$;

-- ----------------------------------------------- 4 · quién NO ve ni crea ---
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0004', true);  -- consultor sin asignación
do $$ begin
  if exists (select 1 from metis.cw_decks) then raise exception '4a: el no asignado ve'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_create('00000000-0000-4000-8000-0000000de0a1', 'discover')$q$, 'forbidden%') then raise exception '4b'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0006', true);  -- dueña del cliente (aprobadora)
do $$ begin
  if exists (select 1 from metis.cw_decks) then raise exception '4c: el cliente ve (D3)'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_create('00000000-0000-4000-8000-0000000de0a1', 'discover')$q$, 'forbidden%') then raise exception '4d'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0009', true);  -- dueño de B
do $$ begin
  if exists (select 1 from metis.cw_decks) then raise exception '4e: otra empresa ve'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0003', true);  -- colaborador: es líder de B, no ve lo de A en B
do $$ declare d uuid; begin
  d := metis.cw_deck_create('00000000-0000-4000-8000-0000000de0b1', 'discover');
  if (select snapshot::text from metis.cw_decks where id = d) like '%OTIF%' then raise exception '4f: B ve datos de A'; end if;
  if (select tenant_id from metis.cw_decks where id = d) <> '00000000-0000-4000-8000-0000000d0b01' then raise exception '4g: empresa'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
  if not pg_temp.fails($q$select count(*) from metis.cw_decks$q$, 'permission denied%') then raise exception '4h: anónimo'; end if;
  if not pg_temp.fails($q$select metis.cw_deck_create('00000000-0000-4000-8000-0000000de0a1', 'discover')$q$, 'permission denied%') then raise exception '4i'; end if;
end $$;
reset role;

-- --------------------------------------------- 5 · el líder borra, nada más cambia ---
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000d0002', true);
do $$ declare k int; begin
  delete from metis.cw_decks where engagement_id = '00000000-0000-4000-8000-0000000de0a1' and stage = 'closing';
  get diagnostics k = row_count;
  if k <> 1 then raise exception '5a: el líder no borró'; end if;
  if not exists (select 1 from metis.cw_audit where action = 'deck:create') then raise exception '5b: bitácora'; end if;
end $$;
reset role;
do $$ begin
  if (select row((select count(*) from metis.objectives), (select count(*) from metis.laes), (select count(*) from metis.elements),
                 (select count(*) from metis.scopes), (select count(*) from metis.scorecards))::text)
     <> (select row(o, l, e, s, sc)::text from portal_before) then raise exception '5c: cambió el portal'; end if;
end $$;

select 'OK: decks' as resultado;
rollback;
