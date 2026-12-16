-- =============================================================================
-- METIS · 0027 · Tablero de compromisos: avance, comentarios, enlaces e historial
--
--  - metis.commitments.progress: avance de un compromiso ABIERTO («in_progress» = En curso,
--    «blocked» = Bloqueado). No cambia el estado: sigue siendo 'open' para recordatorios,
--    cumplimiento, presentaciones y revisiones. Al cerrarse, la aplicación lo limpia.
--  - metis.commitment_events: comentarios, enlaces (adjuntos por liga) e historial de cambios.
--    El historial lo llena un trigger de la base (nadie puede saltárselo); comentarios y enlaces
--    los agrega cualquier miembro de la empresa a su nombre. Nadie edita eventos; cada quien
--    puede borrar sus comentarios/enlaces (admin, cualquiera).
--
--  La aplicación detecta si esta migración ya corrió (tabla commitment_events). Mientras no corra,
--  todo sigue igual que antes: no se ofrecen En curso/Bloqueado, comentarios ni historial.
--
-- Idempotente: se puede correr más de una vez. Reversa: docs/sql/0027_revertir.sql
-- =============================================================================

-- --------------------------------------------------------------- progress ---
alter table metis.commitments add column if not exists progress text;
alter table metis.commitments drop constraint if exists commitments_progress_check;
alter table metis.commitments add constraint commitments_progress_check
  check (progress is null or (progress in ('in_progress', 'blocked') and status = 'open'));

-- ------------------------------------------------------- commitment_events ---
create table if not exists metis.commitment_events (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references metis.tenants(id) on delete cascade,
  commitment_id uuid not null references metis.commitments(id) on delete cascade,
  actor_id      uuid references metis.profiles(id) on delete set null,
  kind          text not null check (kind in ('comment', 'link', 'change')),
  body          text,
  url           text,
  field         text,
  old_value     text,
  new_value     text,
  created_at    timestamptz not null default now(),
  constraint commitment_events_body_check check (
    (kind = 'comment' and length(btrim(coalesce(body, ''))) > 0)
    or (kind = 'link' and url ~* '^https?://')
    or (kind = 'change' and field is not null))
);
create index if not exists commitment_events_idx on metis.commitment_events (commitment_id, created_at desc);
create index if not exists commitment_events_tenant_idx on metis.commitment_events (tenant_id, created_at desc);

drop trigger if exists trg_tenant_guard on metis.commitment_events;
create trigger trg_tenant_guard before insert or update on metis.commitment_events
  for each row execute function metis.assert_same_tenant('commitment_id', 'commitments', 'actor_id', '@member');

alter table metis.commitment_events enable row level security;

drop policy if exists commitment_events_select on metis.commitment_events;
create policy commitment_events_select on metis.commitment_events for select
  using (tenant_id in (select metis.current_tenant_ids()));

-- comentarios y enlaces: a nombre propio, dentro de la empresa (el historial solo lo escribe el trigger)
drop policy if exists commitment_events_insert on metis.commitment_events;
create policy commitment_events_insert on metis.commitment_events for insert
  with check (tenant_id in (select metis.current_tenant_ids()) and actor_id = auth.uid() and kind in ('comment', 'link'));

drop policy if exists commitment_events_delete on metis.commitment_events;
create policy commitment_events_delete on metis.commitment_events for delete
  using (tenant_id in (select metis.current_tenant_ids()) and kind in ('comment', 'link')
         and (actor_id = auth.uid() or metis.has_role(tenant_id, 'owner', 'admin')));

grant select, insert, delete on metis.commitment_events to authenticated;
grant all on metis.commitment_events to service_role;

-- ------------------------------------------------------ historial (trigger) ---
create or replace function metis.commitments_audit()
returns trigger language plpgsql security definer set search_path = metis, public as $$
declare
  actor uuid := auth.uid();
begin
  if actor is not null and not metis.is_member_of(new.tenant_id, actor) then actor := null; end if;
  if new.title is distinct from old.title then
    insert into metis.commitment_events (tenant_id, commitment_id, actor_id, kind, field, old_value, new_value)
    values (new.tenant_id, new.id, actor, 'change', 'title', old.title, new.title);
  end if;
  if new.status is distinct from old.status then
    insert into metis.commitment_events (tenant_id, commitment_id, actor_id, kind, field, old_value, new_value)
    values (new.tenant_id, new.id, actor, 'change', 'status', old.status, new.status);
  end if;
  if new.progress is distinct from old.progress and new.status = 'open' then
    insert into metis.commitment_events (tenant_id, commitment_id, actor_id, kind, field, old_value, new_value)
    values (new.tenant_id, new.id, actor, 'change', 'progress', old.progress, new.progress);
  end if;
  if new.owner_id is distinct from old.owner_id then
    insert into metis.commitment_events (tenant_id, commitment_id, actor_id, kind, field, old_value, new_value)
    values (new.tenant_id, new.id, actor, 'change', 'ownerId', old.owner_id::text, new.owner_id::text);
  end if;
  if new.requested_by is distinct from old.requested_by then
    insert into metis.commitment_events (tenant_id, commitment_id, actor_id, kind, field, old_value, new_value)
    values (new.tenant_id, new.id, actor, 'change', 'requestedBy', old.requested_by::text, new.requested_by::text);
  end if;
  if new.due_date is distinct from old.due_date then
    insert into metis.commitment_events (tenant_id, commitment_id, actor_id, kind, field, old_value, new_value)
    values (new.tenant_id, new.id, actor, 'change', 'dueDate', old.due_date::text, new.due_date::text);
  end if;
  if new.element_scope_id is distinct from old.element_scope_id then
    insert into metis.commitment_events (tenant_id, commitment_id, actor_id, kind, field, old_value, new_value)
    values (new.tenant_id, new.id, actor, 'change', 'elementScopeId', old.element_scope_id::text, new.element_scope_id::text);
  end if;
  if new.session_id is distinct from old.session_id then
    insert into metis.commitment_events (tenant_id, commitment_id, actor_id, kind, field, old_value, new_value)
    values (new.tenant_id, new.id, actor, 'change', 'sessionId', old.session_id::text, new.session_id::text);
  end if;
  if new.note is distinct from old.note then
    insert into metis.commitment_events (tenant_id, commitment_id, actor_id, kind, field)
    values (new.tenant_id, new.id, actor, 'change', 'note');
  end if;
  if new.approved and not old.approved then
    insert into metis.commitment_events (tenant_id, commitment_id, actor_id, kind, field, old_value, new_value)
    values (new.tenant_id, new.id, actor, 'change', 'approved', 'false', 'true');
  end if;
  return new;
end $$;

drop trigger if exists commitments_audit on metis.commitments;
create trigger commitments_audit after update on metis.commitments
  for each row execute function metis.commitments_audit();

-- ---------------------------------------------------------------- realtime ---
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'metis' and tablename = 'commitment_events') then
    execute 'alter publication supabase_realtime add table metis.commitment_events';
  end if;
end $$;
