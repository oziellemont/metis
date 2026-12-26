-- Acceso sólo por invitación (migración 0043). Corre sobre el shim y las migraciones 0001–0043.
-- Se deshace al final. Imprime «OK: acceso».
begin;
alter table auth.users add column if not exists raw_user_meta_data jsonb;
alter table auth.users add column if not exists email_confirmed_at timestamptz;
create or replace function pg_temp.niega(q text) returns void language plpgsql as $$
begin
  begin execute q; exception when insufficient_privilege then return; end;
  raise exception 'debía negarse: %', q;
end $$;

insert into metis.tenants(id, name, slug, join_code) values ('22222222-0000-4000-8000-000000000001', 'Emp', 'emp-acceso', 'EMP-AAAA'), ('22222222-0000-4000-8000-000000000002', 'Otra', 'otra-acceso', 'OTRA-AAAA');
insert into metis.invitations(tenant_id, email, role, token) values
  ('22222222-0000-4000-8000-000000000001', 'jefa@emp.mx', 'admin', 'tok-jefa'),
  ('22222222-0000-4000-8000-000000000001', 'google@emp.mx', 'member', 'tok-google'),
  ('22222222-0000-4000-8000-000000000001', 'vieja@emp.mx', 'member', 'tok-vieja');
update metis.invitations set expires_at = now() - interval '1 day' where token = 'tok-vieja';

-- registro sin confirmar: no toma la invitación; al confirmar, sí
insert into auth.users(id, email) values ('11111111-0000-4000-8000-000000000001', 'jefa@emp.mx');
do $$ begin
  if exists (select 1 from metis.memberships where user_id = '11111111-0000-4000-8000-000000000001') then raise exception 'entró sin confirmar'; end if;
end $$;
update auth.users set email_confirmed_at = now() where email = 'jefa@emp.mx';
do $$ begin
  if (select role::text from metis.memberships where user_id = '11111111-0000-4000-8000-000000000001') is distinct from 'admin' then raise exception 'no entró al confirmar'; end if;
  if (select status from metis.invitations where token = 'tok-jefa') <> 'accepted' then raise exception 'invitación sin aceptar'; end if;
end $$;
-- cuenta que nace confirmada
insert into auth.users(id, email, email_confirmed_at) values ('11111111-0000-4000-8000-000000000002', 'google@emp.mx', now());
insert into auth.users(id, email, email_confirmed_at) values ('11111111-0000-4000-8000-000000000004', 'vieja@emp.mx', now());
do $$ begin
  if not exists (select 1 from metis.memberships where user_id = '11111111-0000-4000-8000-000000000002') then raise exception 'confirmada no entró'; end if;
  if exists (select 1 from metis.memberships where user_id = '11111111-0000-4000-8000-000000000004') then raise exception 'entró con invitación vencida'; end if;
end $$;

-- alguien ajeno, con sesión válida
insert into auth.users(id, email, email_confirmed_at) values ('11111111-0000-4000-8000-000000000003', 'ajeno@x.mx', now());
insert into metis.invitations(tenant_id, email, role, token) values ('22222222-0000-4000-8000-000000000002', 'nuevo@otra.mx', 'admin', 'tok-nuevo');
select set_config('request.jwt.claim.sub', '11111111-0000-4000-8000-000000000003', true);
set local role authenticated;
select pg_temp.niega($q$select * from metis.join_with_code('EMP-AAAA')$q$);
select pg_temp.niega($q$select metis.regenerate_join_code('22222222-0000-4000-8000-000000000001')$q$);
select pg_temp.niega($q$select metis.accept_pending_invitations_for(auth.uid(), 'nuevo@otra.mx')$q$);
select pg_temp.niega($q$select metis.apply_invitation(null::metis.invitations, auth.uid())$q$);
update metis.profiles set email = 'nuevo@otra.mx', full_name = 'Nombre Nuevo' where id = auth.uid();
do $$ begin
  if (select email from metis.profiles where id = auth.uid()) <> 'ajeno@x.mx' then raise exception 'cambió el correo del perfil'; end if;
  if (select full_name from metis.profiles where id = auth.uid()) <> 'Nombre Nuevo' then raise exception 'no guardó el nombre'; end if;
  begin perform * from metis.accept_invitation('tok-nuevo'); raise exception 'aceptó una invitación ajena';
  exception when others then if sqlerrm <> 'email_mismatch' then raise; end if; end;
  if metis.accept_my_invitations() <> 0 then raise exception 'tomó invitaciones ajenas'; end if;
end $$;
reset role;

-- una cuenta que ya existía acepta la suya, por enlace o al entrar
insert into metis.invitations(tenant_id, email, role, token) values ('22222222-0000-4000-8000-000000000002', 'Ajeno@X.mx', 'member', 'tok-suya');
set local role authenticated;
do $$ begin
  if (select tenant_name from metis.accept_invitation('tok-suya')) <> 'Otra' then raise exception 'no aceptó la suya'; end if;
end $$;
reset role;
insert into metis.invitations(tenant_id, email, role, token) values ('22222222-0000-4000-8000-000000000001', 'ajeno@x.mx', 'member', 'tok-suya2');
set local role authenticated;
do $$ begin if metis.accept_my_invitations() <> 1 then raise exception 'no aplicó la pendiente'; end if; end $$;
reset role;

set local role anon;
select pg_temp.niega($q$select * from metis.join_with_code('EMP-AAAA')$q$);
select pg_temp.niega($q$select metis.accept_my_invitations()$q$);
select pg_temp.niega($q$select metis.apply_invitation(null::metis.invitations, null)$q$);
reset role;
select 'OK: acceso' as resultado;
rollback;
