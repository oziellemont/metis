-- =============================================================================
-- METIS · 0028 · Key Takeaways y Key Actions por indicador/proyecto en las sesiones
--
--  En la WTM (Business Performance Review), el Strategic Review y el Strategy Review, cada
--  indicador o proyecto tiene su lámina con:
--    - takeaways: lo que sucedió en el periodo (máximo 5 puntos).
--    - actions:   lo que se hará diferente el siguiente periodo (máximo 5 puntos).
--
--  Quién escribe: el Owner del elemento (element_scopes.owner_user_id), el líder de la sesión
--  o un administrador. Todos los miembros de la empresa pueden leer.
--
--  La aplicación detecta si esta migración ya corrió (tabla session_element_reviews). Mientras no
--  corra, las láminas se ven igual pero Key Takeaways y Key Actions no se pueden capturar.
--
-- Idempotente: se puede correr más de una vez. Reversa: docs/sql/0028_revertir.sql
-- =============================================================================

create table if not exists metis.session_element_reviews (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references metis.tenants(id) on delete cascade,
  session_id       uuid not null references metis.sessions(id) on delete cascade,
  element_scope_id uuid not null references metis.element_scopes(id) on delete cascade,
  takeaways        jsonb not null default '[]'::jsonb,
  actions          jsonb not null default '[]'::jsonb,
  updated_by       uuid references metis.profiles(id) on delete set null,
  updated_at       timestamptz not null default now(),
  unique (session_id, element_scope_id),
  constraint session_element_reviews_takeaways_check check (jsonb_typeof(takeaways) = 'array' and jsonb_array_length(takeaways) <= 5),
  constraint session_element_reviews_actions_check check (jsonb_typeof(actions) = 'array' and jsonb_array_length(actions) <= 5)
);
create index if not exists session_element_reviews_tenant_idx on metis.session_element_reviews (tenant_id, session_id);

drop trigger if exists trg_tenant_guard on metis.session_element_reviews;
create trigger trg_tenant_guard before insert or update on metis.session_element_reviews
  for each row execute function metis.assert_same_tenant('session_id', 'sessions', 'element_scope_id', 'element_scopes', 'updated_by', '@member');

-- Owner de un elemento-alcance (security definer para no depender de RLS al evaluar políticas).
create or replace function metis.element_scope_owner(p_es uuid)
returns uuid language sql stable security definer set search_path = metis, public as $$
  select owner_user_id from metis.element_scopes where id = p_es;
$$;

alter table metis.session_element_reviews enable row level security;

drop policy if exists session_element_reviews_select on metis.session_element_reviews;
create policy session_element_reviews_select on metis.session_element_reviews for select
  using (tenant_id in (select metis.current_tenant_ids()));

drop policy if exists session_element_reviews_write on metis.session_element_reviews;
create policy session_element_reviews_write on metis.session_element_reviews for all
  using (tenant_id in (select metis.current_tenant_ids()) and (
         metis.element_scope_owner(element_scope_id) = auth.uid()
         or metis.session_leader(session_id) = auth.uid()
         or metis.has_role(tenant_id, 'owner', 'admin')))
  with check (tenant_id in (select metis.current_tenant_ids()) and (
         metis.element_scope_owner(element_scope_id) = auth.uid()
         or metis.session_leader(session_id) = auth.uid()
         or metis.has_role(tenant_id, 'owner', 'admin')));

grant select, insert, update, delete on metis.session_element_reviews to authenticated;
grant all on metis.session_element_reviews to service_role;
grant execute on function metis.element_scope_owner(uuid) to authenticated;

-- ------------------------------------------------------------ tiempo real ---
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'metis' and tablename = 'session_element_reviews') then
    alter publication supabase_realtime add table metis.session_element_reviews;
  end if;
end $$;
