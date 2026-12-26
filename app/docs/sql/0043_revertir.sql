-- METIS · Reversa de 0043 (acceso sólo por invitación). Restaura las funciones de 0002 y 0010 y
-- vuelve a permitir el código de empresa. Las funciones internas de invitaciones NO se reabren:
-- la plataforma nunca las llama directamente.
begin;
drop trigger if exists profiles_keep_email on metis.profiles;
drop function if exists metis.profiles_keep_email();
drop trigger if exists on_auth_user_confirmed on auth.users;
drop function if exists metis.handle_auth_email_confirmed();
drop function if exists metis.accept_my_invitations();

create or replace function metis.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = metis, public as $$
begin
  insert into metis.profiles (id, full_name, email, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do update set email = excluded.email;
  -- Si tenía invitaciones pendientes a ese correo, se aceptan solas.
  perform metis.accept_pending_invitations_for(new.id, new.email);
  return new;
end $$;

create or replace function metis.accept_invitation(p_token text)
returns table (tenant_id uuid, tenant_name text) language plpgsql security definer set search_path = metis, public as $$
#variable_conflict use_column
declare inv metis.invitations; uid uuid := auth.uid(); my_email text;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select i.* into inv from metis.invitations i where i.token = p_token and i.status = 'pending' and i.expires_at > now();
  if inv.id is null then raise exception 'invalid_invitation'; end if;
  select p.email into my_email from metis.profiles p where p.id = uid;
  if lower(my_email) <> lower(inv.email) then raise exception 'email_mismatch'; end if;
  perform metis.apply_invitation(inv, uid);
  return query select tn.id, tn.name from metis.tenants tn where tn.id = inv.tenant_id;
end $$;

grant execute on function metis.join_with_code(text) to authenticated;
grant execute on function metis.regenerate_join_code(uuid) to authenticated;
grant execute on function metis.accept_invitation(text) to authenticated;
commit;
