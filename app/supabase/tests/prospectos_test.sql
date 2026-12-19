-- Prueba de la migración 0033 (Prospectos). Corre dentro de una transacción y termina con rollback.
--   sudo -u postgres psql -q -v ON_ERROR_STOP=1 -d BASE -f app/supabase/tests/prospectos_test.sql
\set ON_ERROR_STOP on
begin;
alter table auth.users add column if not exists raw_user_meta_data jsonb;
grant insert on public.leads to anon;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000d0001', 'adm@t.mx'),
  ('00000000-0000-4000-8000-0000000d0002', 'consultor@t.mx'),
  ('00000000-0000-4000-8000-0000000d0003', 'cliente@t.mx') on conflict do nothing;
insert into metis.profiles (id, full_name, email)
  select id, split_part(email, '@', 1), email from auth.users where id::text like '00000000-0000-4000-8000-0000000d00%' on conflict do nothing;
insert into metis.platform_admins (user_id) values ('00000000-0000-4000-8000-0000000d0001');
insert into metis.cw_consultants (user_id, active) values ('00000000-0000-4000-8000-0000000d0002', true);

-- 1 · Una persona anónima termina el Índice: el lead se guarda y aparece un prospecto.
set local role anon;
insert into public.leads (name, email, company, title, size, industry, city, consent, score, dims, answers, level, source, indice_version)
values ('Ana Pérez', 'ana@andes.mx', 'Grupo Andes', 'Directora general', '61-300', 'Manufactura', 'Monterrey', true, 52,
        '{"Claridad": 60, "Cascada": 55, "Dato único": 50, "Ritmo": 40, "Consecuencias": 55}', '{"1": 3}', 'Alineada con esfuerzo', 'indice-web', '2');
reset role;
do $$ declare n int; p metis.prospects; begin
  select count(*) into n from public.leads; if n <> 1 then raise exception '1a: el lead no se guardó'; end if;
  select * into p from metis.prospects;
  if p.company <> 'Grupo Andes' or p.index_score <> 52 or p.source <> 'indice' or p.status <> 'new' or p.lang <> 'es' or p.index_retakes <> 0
    then raise exception '1b: prospecto mal armado %', row_to_json(p); end if;
  if (p.index_dims ->> 'Ritmo')::int <> 40 then raise exception '1c: dimensiones'; end if;
end $$;

-- 2 · Repite el Índice (mismo correo y empresa, con mayúsculas y espacios distintos): no duplica, guarda el anterior.
set local role anon;
insert into public.leads (name, email, company, consent, score, dims, source, indice_version)
values ('Ana Pérez', ' ANA@andes.mx ', 'grupo andes ', true, 61, '{"Claridad": 70}', 'indice-web-en', '2');
reset role;
do $$ declare n int; p metis.prospects; begin
  select count(*) into n from metis.prospects; if n <> 1 then raise exception '2a: duplicó (% prospectos)', n; end if;
  select * into p from metis.prospects;
  if p.index_score <> 61 or p.index_prev <> 52 or p.index_retakes <> 1 or p.lang <> 'en' then raise exception '2b: repetición mal registrada %', row_to_json(p); end if;
  if p.industry <> 'Manufactura' or p.contact_title <> 'Directora general' then raise exception '2c: se perdieron datos al repetir'; end if;
  select count(*) into n from public.leads; if n <> 2 then raise exception '2d: los dos leads deben guardarse'; end if;
end $$;

-- 3 · Otra empresa de la misma persona: es otro prospecto.
set local role anon;
insert into public.leads (name, email, company, consent, score, dims, source, indice_version)
values ('Ana Pérez', 'ana@andes.mx', 'Otra Empresa', true, 40, '{}', 'indice-web', '2');
reset role;
do $$ declare n int; begin
  select count(*) into n from metis.prospects; if n <> 2 then raise exception '3: debían ser 2 prospectos, hay %', n; end if;
end $$;

-- 4 · Un lead raro nunca bloquea el guardado (dims con forma inesperada, empresa vacía).
set local role anon;
insert into public.leads (name, email, company, score, dims, source) values ('Raro', 'r@x.mx', 'Raro SA', 10, '[1,2,3]', 'indice-web');
insert into public.leads (name, email, company, score) values ('Sin empresa', 's@x.mx', '   ', 10);
reset role;
do $$ declare n int; p metis.prospects; begin
  select count(*) into n from public.leads; if n <> 5 then raise exception '4a: los leads raros deben guardarse'; end if;
  select * into p from metis.prospects where company = 'Raro SA';
  if p.index_dims is not null then raise exception '4b: dims no objeto debe quedar nulo'; end if;
  if exists (select 1 from metis.prospects where btrim(company) = '') then raise exception '4c: sin empresa no hay prospecto'; end if;
end $$;

-- 5 · Quién lee: anónimo, cliente y consultor sin rol de administrador NO ven nada; el administrador sí.
set local role anon;
do $$ begin
  begin perform count(*) from metis.prospects; raise exception '5a: anónimo no debía leer';
  exception when insufficient_privilege then null; end;
  begin perform count(*) from public.leads; raise exception '5b: anónimo no debía leer leads';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

set local role authenticated; set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-0000000d0003';
do $$ declare n int; begin
  select count(*) into n from metis.prospects; if n <> 0 then raise exception '5c: cliente ve % prospectos', n; end if;
  begin insert into metis.prospects (company) values ('Intruso'); raise exception '5d: cliente no debía insertar';
  exception when insufficient_privilege or check_violation then null; end;
end $$;
reset role;

set local role authenticated; set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-0000000d0002';
do $$ declare n int; begin
  select count(*) into n from metis.prospects; if n <> 0 then raise exception '5e: consultor sin rol de admin ve % prospectos', n; end if;
  update metis.prospects set internal_notes = 'x'; get diagnostics n = row_count; if n <> 0 then raise exception '5f: consultor modificó %', n; end if;
end $$;
reset role;

set local role authenticated; set local "request.jwt.claim.sub" = '00000000-0000-4000-8000-0000000d0001';
do $$ declare n int; begin
  select count(*) into n from metis.prospects; if n <> 3 then raise exception '5g: el administrador debía ver 3 y ve %', n; end if;
  insert into metis.prospects (source, company, contact_name, context, needs, goals) values ('manual', 'Manual SA', 'Luis', 'c', 'n', 'g');
  update metis.prospects set status = 'contacted', internal_notes = 'privada' where company = 'Manual SA';
  select count(*) into n from metis.prospects where status = 'contacted'; if n <> 1 then raise exception '5h: admin no pudo actualizar'; end if;
  begin update metis.prospects set status = 'otro' where company = 'Manual SA'; raise exception '5i: estado inválido';
  exception when check_violation then null; end;
  begin update metis.prospects set index_score = 150 where company = 'Manual SA'; raise exception '5j: puntaje inválido';
  exception when check_violation then null; end;
end $$;
reset role;

-- 6 · El disparador no es invocable por nadie desde fuera.
set local role authenticated;
do $$ begin
  begin perform metis.prospect_from_lead(); raise exception '6: no debía poder invocarse';
  exception when insufficient_privilege or feature_not_supported or others then
    if sqlerrm like '6:%' then raise; end if; end;
end $$;
reset role;

select 'OK: prospectos' as resultado;
rollback;
