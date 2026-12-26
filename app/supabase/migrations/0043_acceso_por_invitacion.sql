-- =============================================================================
-- METIS · 0043 · Acceso sólo por invitación
--
--  - Se retira el código de empresa: nadie entra a una empresa sin invitación.
--  - Las funciones internas de invitaciones sólo las usa la propia base.
--  - Una invitación se aplica cuando el correo queda confirmado, no antes.
--  - El correo que cuenta es el de la cuenta (auth.users), no el del perfil.
-- No borra datos ni quita accesos existentes. Idempotente. Reversa: docs/sql/0043_revertir.sql
-- =============================================================================
begin;

revoke execute on function metis.join_with_code(text) from public, anon, authenticated;
revoke execute on function metis.regenerate_join_code(uuid) from public, anon, authenticated;
revoke execute on function metis.apply_invitation(metis.invitations, uuid) from public, anon, authenticated;
revoke execute on function metis.accept_pending_invitations_for(uuid, text) from public, anon, authenticated;

-- ------------------------------------------------------ alta de una cuenta ---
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
  if new.email_confirmed_at is not null then
    perform metis.accept_pending_invitations_for(new.id, new.email);
  end if;
  return new;
end $$;

create or replace function metis.handle_auth_email_confirmed()
returns trigger language plpgsql security definer set search_path = metis, public as $$
begin
  perform metis.accept_pending_invitations_for(new.id, new.email);
  return new;
end $$;
revoke execute on function metis.handle_auth_email_confirmed() from public, anon, authenticated;
drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed after update on auth.users
  for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function metis.handle_auth_email_confirmed();

-- ------------------------------------------------- aceptar una invitación ---
create or replace function metis.accept_invitation(p_token text)
returns table (tenant_id uuid, tenant_name text) language plpgsql security definer set search_path = metis, public as $$
#variable_conflict use_column
declare inv metis.invitations; uid uuid := auth.uid(); my_email text;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select i.* into inv from metis.invitations i where i.token = p_token and i.status = 'pending' and i.expires_at > now();
  if inv.id is null then raise exception 'invalid_invitation'; end if;
  select u.email into my_email from auth.users u where u.id = uid and u.email_confirmed_at is not null;
  if my_email is null or lower(my_email) <> lower(inv.email) then raise exception 'email_mismatch'; end if;
  perform metis.apply_invitation(inv, uid);
  return query select tn.id, tn.name from metis.tenants tn where tn.id = inv.tenant_id;
end $$;
revoke execute on function metis.accept_invitation(text) from public, anon;
grant execute on function metis.accept_invitation(text) to authenticated;

-- Aplica las invitaciones pendientes del correo de quien tiene la sesión. Devuelve cuántas.
create or replace function metis.accept_my_invitations()
returns int language plpgsql security definer set search_path = metis, public as $$
declare my_email text;
begin
  select u.email into my_email from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null;
  if my_email is null then return 0; end if;
  return metis.accept_pending_invitations_for(auth.uid(), my_email);
end $$;
revoke execute on function metis.accept_my_invitations() from public, anon;
grant execute on function metis.accept_my_invitations() to authenticated;

-- ------------------------------------------- el correo del perfil es fijo ---
-- Sin «security definer» a propósito: así current_user dice quién hace el cambio.
create or replace function metis.profiles_keep_email()
returns trigger language plpgsql set search_path = metis, public as $$
begin
  if current_user in ('authenticated', 'anon') then new.email := old.email; end if;
  return new;
end $$;
revoke execute on function metis.profiles_keep_email() from public, anon, authenticated;
drop trigger if exists profiles_keep_email on metis.profiles;
create trigger profiles_keep_email before update on metis.profiles
  for each row when (new.email is distinct from old.email) execute function metis.profiles_keep_email();

commit;
