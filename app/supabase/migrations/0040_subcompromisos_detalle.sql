-- =============================================================================
-- METIS · 0040 · Subcompromisos con responsable, fecha, estado y nota
--
--  Cada subcompromiso (0039) ahora lleva lo mismo que su compromiso:
--    - owner_id  : responsable (por omisión, el responsable del compromiso).
--    - due_date  : fecha límite (vencido = abierto con fecha pasada; nunca se guarda).
--    - progress  : En curso / Bloqueado / Cancelado mientras no está hecho (vacío = Abierto).
--                  «Cumplido» sigue siendo done = true.
--    - note      : nota opcional (máximo 2000 caracteres).
--
--  Permisos:
--    - Quien puede editar el compromiso puede todo en sus subcompromisos (igual que 0039).
--    - El responsable de un subcompromiso puede marcarlo, cambiar su estado y su nota aunque
--      no pueda editar el compromiso; no puede cambiar título, responsable, fecha ni moverlo.
--
--  La aplicación detecta si esta migración ya corrió (columna owner_id). Mientras no corra,
--  los subcompromisos funcionan como antes (sin responsable ni fecha).
--
-- Idempotente: se puede correr más de una vez. Reversa: docs/sql/0040_revertir.sql
-- =============================================================================

alter table metis.commitment_steps add column if not exists owner_id uuid references metis.profiles(id) on delete set null;
alter table metis.commitment_steps add column if not exists due_date date;
alter table metis.commitment_steps add column if not exists progress text;
alter table metis.commitment_steps add column if not exists note text;

alter table metis.commitment_steps drop constraint if exists commitment_steps_progress_check;
alter table metis.commitment_steps add constraint commitment_steps_progress_check
  check (progress is null or (progress in ('in_progress', 'blocked', 'cancelled') and not done));
alter table metis.commitment_steps drop constraint if exists commitment_steps_note_check;
alter table metis.commitment_steps add constraint commitment_steps_note_check
  check (note is null or length(note) <= 2000);

create index if not exists commitment_steps_owner_idx on metis.commitment_steps (owner_id) where owner_id is not null;

-- El responsable debe ser de la misma empresa.
drop trigger if exists trg_tenant_guard on metis.commitment_steps;
create trigger trg_tenant_guard before insert or update on metis.commitment_steps
  for each row execute function metis.assert_same_tenant('commitment_id', 'commitments', 'created_by', '@member', 'owner_id', '@member');

-- ------------------------------------------- el responsable del subcompromiso ---
-- Puede actualizar SU subcompromiso (hecho, estado y nota). Lo demás queda fijo si no puede editar el compromiso.
create or replace function metis.commitment_steps_owner_guard()
returns trigger language plpgsql security definer set search_path = metis, public as $$
begin
  -- procesos del servidor (recordatorios, API) no pasan por esta regla
  if auth.uid() is null then return new; end if;
  if metis.can_write_commitment(old.commitment_id) then
    if new.commitment_id is distinct from old.commitment_id and not metis.can_write_commitment(new.commitment_id) then
      raise exception 'No puedes mover el subcompromiso a ese compromiso' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.commitment_id is distinct from old.commitment_id or new.title is distinct from old.title
     or new.owner_id is distinct from old.owner_id or new.due_date is distinct from old.due_date
     or new.sort_order is distinct from old.sort_order or new.tenant_id is distinct from old.tenant_id then
    raise exception 'Solo puedes cambiar el avance y la nota de tu subcompromiso' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists commitment_steps_owner_guard on metis.commitment_steps;
create trigger commitment_steps_owner_guard before update on metis.commitment_steps
  for each row execute function metis.commitment_steps_owner_guard();
revoke execute on function metis.commitment_steps_owner_guard() from public;

drop policy if exists commitment_steps_owner_update on metis.commitment_steps;
create policy commitment_steps_owner_update on metis.commitment_steps for update
  using (tenant_id in (select metis.current_tenant_ids()) and owner_id = auth.uid())
  with check (tenant_id in (select metis.current_tenant_ids()) and owner_id = auth.uid());
