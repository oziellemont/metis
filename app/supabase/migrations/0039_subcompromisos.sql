-- =============================================================================
-- METIS · 0039 · Subcompromisos (pasos de un compromiso)
--
--  - metis.commitment_steps: pasos de un compromiso (máximo 12). Su avance llena la barra
--    del compromiso en la pestaña Compromisos. Los pasos NO cambian el estado del compromiso:
--    cumplimiento, recordatorios, presentaciones y revisiones siguen igual.
--  - Quién puede escribir pasos: exactamente quien puede editar el compromiso
--    (misma regla que commitments_people_write, 0008). Todos en la empresa los ven.
--
--  La aplicación detecta si esta migración ya corrió (tabla commitment_steps). Mientras no corra,
--  la pestaña funciona igual pero sin subcompromisos (la barra se llena solo al cumplir).
--
-- Idempotente: se puede correr más de una vez. Reversa: docs/sql/0039_revertir.sql
-- =============================================================================

create table if not exists metis.commitment_steps (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references metis.tenants(id) on delete cascade,
  commitment_id uuid not null references metis.commitments(id) on delete cascade,
  title         text not null check (length(btrim(title)) between 1 and 200),
  done          boolean not null default false,
  done_at       timestamptz,
  sort_order    integer not null default 0,
  created_by    uuid references metis.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  constraint commitment_steps_done_check check (done or done_at is null)
);
create index if not exists commitment_steps_idx on metis.commitment_steps (commitment_id, sort_order);
create index if not exists commitment_steps_tenant_idx on metis.commitment_steps (tenant_id);

drop trigger if exists trg_tenant_guard on metis.commitment_steps;
create trigger trg_tenant_guard before insert or update on metis.commitment_steps
  for each row execute function metis.assert_same_tenant('commitment_id', 'commitments', 'created_by', '@member');

-- ------------------------------------------------------------ límite de 12 ---
create or replace function metis.commitment_steps_limit()
returns trigger language plpgsql security definer set search_path = metis, public as $$
begin
  if (select count(*) from metis.commitment_steps where commitment_id = new.commitment_id) >= 12 then
    raise exception 'Un compromiso admite hasta 12 subcompromisos';
  end if;
  return new;
end $$;

drop trigger if exists commitment_steps_limit on metis.commitment_steps;
create trigger commitment_steps_limit before insert on metis.commitment_steps
  for each row execute function metis.commitment_steps_limit();

-- ------------------------------------------- quién puede editar un compromiso ---
-- Espejo de commitments_people_write (0008). security definer para no depender del RLS de commitments.
create or replace function metis.can_write_commitment(p_commitment uuid)
returns boolean language sql stable security definer set search_path = metis, public as $$
  select exists (
    select 1 from metis.commitments c
    where c.id = p_commitment
      and c.tenant_id in (select metis.current_tenant_ids())
      and (c.owner_id = auth.uid() or c.created_by = auth.uid() or c.requested_by = auth.uid()
           or (c.session_id is not null and metis.session_leader(c.session_id) = auth.uid())
           or metis.is_manager_of(c.tenant_id, c.owner_id)
           or metis.has_role(c.tenant_id, 'owner', 'admin')));
$$;

-- -------------------------------------------------------------------- RLS ---
alter table metis.commitment_steps enable row level security;

drop policy if exists commitment_steps_select on metis.commitment_steps;
create policy commitment_steps_select on metis.commitment_steps for select
  using (tenant_id in (select metis.current_tenant_ids()));

drop policy if exists commitment_steps_write on metis.commitment_steps;
create policy commitment_steps_write on metis.commitment_steps for all
  using (tenant_id in (select metis.current_tenant_ids()) and metis.can_write_commitment(commitment_id))
  with check (tenant_id in (select metis.current_tenant_ids()) and metis.can_write_commitment(commitment_id));

grant select, insert, update, delete on metis.commitment_steps to authenticated;
grant all on metis.commitment_steps to service_role;
grant execute on function metis.can_write_commitment(uuid) to authenticated;
revoke execute on function metis.commitment_steps_limit() from public;

-- --------------------------------------------------------------- realtime ---
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'metis' and tablename = 'commitment_steps') then
    execute 'alter publication supabase_realtime add table metis.commitment_steps';
  end if;
end $$;
