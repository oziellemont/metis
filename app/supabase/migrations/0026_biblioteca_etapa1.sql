-- =============================================================================
-- METIS · 0026 · Biblioteca de métricas · Etapa 1: historial de la carga y cierre de periodo
--
--  - metis.result_history: cada vez que cambia el valor o la bitácora de un dato (metis.results)
--    se guarda el valor anterior, el nuevo, quién y cuándo. Lo llena un trigger de la base, así
--    que ninguna pantalla ni integración puede saltárselo. Nadie lo edita ni lo borra.
--  - metis.period_closes: bitácora de cierres y reaperturas por empresa y mes. El estado de un
--    mes es el de su último evento. Cerrar y reabrir: sólo owner/admin; reabrir exige motivo.
--  - Un mes cerrado no acepta cambios en sus datos (trigger en metis.results): hay que reabrirlo.
--  - Un dato faltante nunca se convierte en cero: aquí sólo se registra lo que alguien capturó.
--
--  La aplicación detecta si esta migración ya corrió (tabla period_closes). Mientras no corra,
--  la plataforma sigue funcionando igual que antes y no ofrece cierre ni historial.
--
-- Idempotente: se puede correr más de una vez. Reversa: docs/sql/0026_revertir.sql
-- =============================================================================

-- ------------------------------------------------------------ result_history ---
create table if not exists metis.result_history (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references metis.tenants(id) on delete cascade,
  element_scope_id uuid not null references metis.element_scopes(id) on delete cascade,
  year             int  not null,
  month            int  not null check (month between 1 and 12),
  old_value        numeric,
  new_value        numeric,
  old_log          text,
  new_log          text,
  source           text not null default 'manual' check (source in ('manual', 'sync', 'calc')),
  changed_by       uuid references metis.profiles(id) on delete set null,
  changed_at       timestamptz not null default now()
);
create index if not exists result_history_es_idx on metis.result_history (element_scope_id, year, month, changed_at desc);
create index if not exists result_history_tenant_idx on metis.result_history (tenant_id, changed_at desc);

-- ------------------------------------------------------------- period_closes ---
create table if not exists metis.period_closes (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references metis.tenants(id) on delete cascade,
  year       int  not null,
  month      int  not null check (month between 1 and 12),
  action     text not null check (action in ('close', 'reopen')),
  reason     text,
  actor_id   uuid references metis.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint period_closes_reason_check check (action = 'close' or length(btrim(coalesce(reason, ''))) >= 5)
);
create index if not exists period_closes_idx on metis.period_closes (tenant_id, year, month, created_at desc);

-- ¿El mes está cerrado? (último evento = 'close')
create or replace function metis.period_is_closed(p_tenant uuid, p_year int, p_month int)
returns boolean language sql stable security definer set search_path = metis, public as $$
  select coalesce((
    select pc.action = 'close' from metis.period_closes pc
    where pc.tenant_id = p_tenant and pc.year = p_year and pc.month = p_month
    order by pc.created_at desc, pc.id desc limit 1
  ), false);
$$;

-- ----------------------------------------------- triggers sobre metis.results ---
-- 1) Un mes cerrado no acepta altas, cambios ni bajas.
create or replace function metis.results_guard_closed()
returns trigger language plpgsql security definer set search_path = metis, public as $$
declare r record;
begin
  r := coalesce(new, old);
  -- borrar un KPI/proyecto (o su alcance) completo arrastra sus datos: eso no lo frena el cierre
  if tg_op = 'DELETE' and not exists (select 1 from metis.element_scopes es where es.id = old.element_scope_id) then
    return old;
  end if;
  if metis.period_is_closed(r.tenant_id, r.year, r.month) then
    raise exception 'PERIODO_CERRADO: % / % está cerrado. Un administrador debe reabrirlo con un motivo.', r.month, r.year
      using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' and (new.tenant_id, new.year, new.month) is distinct from (old.tenant_id, old.year, old.month)
     and metis.period_is_closed(old.tenant_id, old.year, old.month) then
    raise exception 'PERIODO_CERRADO: % / % está cerrado.', old.month, old.year using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end $$;

drop trigger if exists results_guard_closed on metis.results;
create trigger results_guard_closed before insert or update or delete on metis.results
  for each row execute function metis.results_guard_closed();

-- 2) Historial: sólo cuando cambia el valor o la bitácora.
create or replace function metis.results_audit()
returns trigger language plpgsql security definer set search_path = metis, public as $$
begin
  if tg_op = 'INSERT' then
    insert into metis.result_history (tenant_id, element_scope_id, year, month, old_value, new_value, old_log, new_log, changed_by)
    values (new.tenant_id, new.element_scope_id, new.year, new.month, null, new.value, null, new.log, coalesce(auth.uid(), new.loaded_by));
  elsif tg_op = 'UPDATE' then
    if new.value is distinct from old.value or new.log is distinct from old.log then
      insert into metis.result_history (tenant_id, element_scope_id, year, month, old_value, new_value, old_log, new_log, changed_by)
      values (new.tenant_id, new.element_scope_id, new.year, new.month, old.value, new.value, old.log, new.log, coalesce(auth.uid(), new.loaded_by));
    end if;
  elsif tg_op = 'DELETE' then
    -- si se borra el elemento-alcance completo, el historial se va con él (cascade); aquí sólo se registra el borrado del dato
    if exists (select 1 from metis.element_scopes es where es.id = old.element_scope_id) then
      insert into metis.result_history (tenant_id, element_scope_id, year, month, old_value, new_value, old_log, new_log, changed_by)
      values (old.tenant_id, old.element_scope_id, old.year, old.month, old.value, null, old.log, null, auth.uid());
    end if;
  end if;
  return null;
end $$;

drop trigger if exists results_audit on metis.results;
create trigger results_audit after insert or update or delete on metis.results
  for each row execute function metis.results_audit();

-- ---------------------------------------------------------------------- RLS ---
alter table metis.result_history enable row level security;
alter table metis.period_closes  enable row level security;

-- historial: lo leen los miembros de la empresa; sólo lo escribe el trigger (sin políticas de escritura)
drop policy if exists result_history_select on metis.result_history;
create policy result_history_select on metis.result_history for select
  using (tenant_id in (select metis.current_tenant_ids()));

-- cierres: los leen los miembros; los registra un owner/admin a su nombre. No se editan ni se borran.
drop policy if exists period_closes_select on metis.period_closes;
create policy period_closes_select on metis.period_closes for select
  using (tenant_id in (select metis.current_tenant_ids()));
drop policy if exists period_closes_insert on metis.period_closes;
create policy period_closes_insert on metis.period_closes for insert
  with check (metis.has_role(tenant_id, 'owner', 'admin') and actor_id = auth.uid());

-- (el esquema da permisos de escritura por defecto; aquí se dejan sólo los necesarios)
revoke insert, update, delete on metis.result_history from authenticated;
revoke update, delete on metis.period_closes from authenticated;
grant select on metis.result_history to authenticated;
grant select, insert on metis.period_closes to authenticated;
grant execute on function metis.period_is_closed(uuid, int, int) to authenticated;
grant all on metis.result_history, metis.period_closes to service_role;

-- ------------------------------------------------------------ tiempo real ---
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['result_history', 'period_closes'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'metis' and tablename = t) then
        execute format('alter publication supabase_realtime add table metis.%I', t);
      end if;
    end loop;
  end if;
end $$;
