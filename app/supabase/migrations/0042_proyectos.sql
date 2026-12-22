-- =============================================================================
-- METIS · 0042 · Proyectos: ficha, tareas (Gantt) y avance automático
--
--  1. metis.project_details: una ficha por proyecto (elemento tipo «project»):
--       objetivo SMART, alcance, fecha de inicio y de fin, y mecanismos de gestión.
--     Los mecanismos son SOLO reuniones: una sesión de la cadencia (WTW, WTM, RV, Strategic Review,
--     Strategy Review) con el equipo de un líder, o una reunión propia (nombre, frecuencia, participantes).
--     Todos en la empresa la leen. La editan un administrador o el dueño del proyecto
--     (el Owner de cualquiera de sus alcances).
--
--  2. metis.commitments gana project_id y start_date. Una tarea del proyecto ES un compromiso de su
--     responsable (aparece en su pestaña Compromisos, cuenta para su cumplimiento y sus recordatorios).
--     El dueño del proyecto puede crear y editar las tareas de su proyecto aunque el responsable no le
--     reporte (además de quienes ya podían: responsable, creador, jefe, líder de la sesión, admin).
--
--  3. Avance automático: cada vez que cambia una tarea o uno de sus subcompromisos, la base recalcula
--     el «% avance» del proyecto (promedio de sus tareas; cumplida = 100; con subcompromisos, la
--     proporción hecha; las canceladas no cuentan) y lo guarda como el dato del mes en curso en todos
--     los alcances del proyecto. El historial lo registra como cálculo. Un mes cerrado no se toca.
--
--  Requiere 0039 y 0040 (subcompromisos). La aplicación detecta si esta migración ya corrió
--  (tabla project_details). Mientras no corra, todo funciona igual que hoy, sin ficha ni tareas.
--
-- Idempotente: se puede correr más de una vez. Reversa: docs/sql/0042_revertir.sql
-- =============================================================================

-- ------------------------------------------------------------ 1. la ficha ---
create table if not exists metis.project_details (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references metis.tenants(id) on delete cascade,
  element_id  uuid not null references metis.elements(id) on delete cascade,
  objective   text not null default '' check (length(objective) <= 1200),
  scope_text  text not null default '' check (length(scope_text) <= 2000),
  start_date  date,
  end_date    date,
  mechanisms  jsonb not null default '[]'::jsonb,
  updated_by  uuid references metis.profiles(id) on delete set null,
  updated_at  timestamptz not null default now(),
  unique (element_id),
  constraint project_details_dates_check check (start_date is null or end_date is null or end_date >= start_date)
);
create index if not exists project_details_tenant_idx on metis.project_details (tenant_id);

drop trigger if exists trg_tenant_guard on metis.project_details;
create trigger trg_tenant_guard before insert or update on metis.project_details
  for each row execute function metis.assert_same_tenant('element_id', 'elements', 'updated_by', '@member');

-- Validación: el elemento es un proyecto y los mecanismos son solo reuniones.
create or replace function metis.project_details_check()
returns trigger language plpgsql security definer set search_path = metis, public as $$
declare m jsonb; k text;
begin
  if not exists (select 1 from metis.elements e where e.id = new.element_id and e.type = 'project') then
    raise exception 'PROYECTO: la ficha solo aplica a proyectos' using errcode = 'check_violation';
  end if;
  if jsonb_typeof(new.mechanisms) is distinct from 'array' then
    raise exception 'PROYECTO: los mecanismos deben ser una lista' using errcode = 'check_violation';
  end if;
  if jsonb_array_length(new.mechanisms) > 8 then
    raise exception 'PROYECTO: máximo 8 mecanismos de gestión' using errcode = 'check_violation';
  end if;
  for m in select x from jsonb_array_elements(new.mechanisms) x loop
    k := m->>'kind';
    if k is null or k not in ('wtw', 'wtm', 'rv', 'qsr', 'asp', 'meeting') then
      raise exception 'PROYECTO: los mecanismos de gestión solo pueden ser reuniones' using errcode = 'check_violation';
    end if;
    if k = 'meeting' and length(btrim(coalesce(m->>'name', ''))) = 0 then
      raise exception 'PROYECTO: la reunión necesita un nombre' using errcode = 'check_violation';
    end if;
  end loop;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists project_details_check on metis.project_details;
create trigger project_details_check before insert or update on metis.project_details
  for each row execute function metis.project_details_check();

-- ¿Puede esta persona editar el proyecto? Administrador o dueño (Owner de cualquiera de sus alcances).
create or replace function metis.can_edit_project(p_element uuid)
returns boolean language sql stable security definer set search_path = metis, public as $$
  select exists (
    select 1 from metis.elements e
    where e.id = p_element
      and e.type = 'project'
      and e.tenant_id in (select metis.current_tenant_ids())
      and (metis.has_role(e.tenant_id, 'owner', 'admin')
           or exists (select 1 from metis.element_scopes es where es.element_id = e.id and es.owner_user_id = auth.uid())));
$$;

alter table metis.project_details enable row level security;

drop policy if exists project_details_select on metis.project_details;
create policy project_details_select on metis.project_details for select
  using (tenant_id in (select metis.current_tenant_ids()));

drop policy if exists project_details_write on metis.project_details;
create policy project_details_write on metis.project_details for all
  using (tenant_id in (select metis.current_tenant_ids()) and metis.can_edit_project(element_id))
  with check (tenant_id in (select metis.current_tenant_ids()) and metis.can_edit_project(element_id));

grant select, insert, update, delete on metis.project_details to authenticated;
grant all on metis.project_details to service_role;
grant execute on function metis.can_edit_project(uuid) to authenticated;
revoke execute on function metis.project_details_check() from public;

-- ------------------------------------------------- 2. tareas = compromisos ---
alter table metis.commitments add column if not exists project_id uuid references metis.elements(id) on delete set null;
alter table metis.commitments add column if not exists start_date date;
create index if not exists commitments_project_idx on metis.commitments (project_id) where project_id is not null;

drop trigger if exists trg_tenant_guard on metis.commitments;
create trigger trg_tenant_guard before insert or update on metis.commitments
  for each row execute function metis.assert_same_tenant('element_scope_id', 'element_scopes', 'owner_id', '@member', 'session_id', 'sessions',
                                                       'requested_by', '@member', 'created_by', '@member', 'project_id', 'elements');

-- Quién puede editar un compromiso: lo de 0008 + el dueño del proyecto (si es una tarea de proyecto).
drop policy if exists commitments_people_write on metis.commitments;
create policy commitments_people_write on metis.commitments for all
  using (tenant_id in (select metis.current_tenant_ids()) and (
         owner_id = auth.uid() or created_by = auth.uid() or requested_by = auth.uid()
         or (session_id is not null and metis.session_leader(session_id) = auth.uid())
         or metis.is_manager_of(tenant_id, owner_id)
         or (project_id is not null and metis.can_edit_project(project_id))
         or metis.has_role(tenant_id, 'owner', 'admin')))
  with check (tenant_id in (select metis.current_tenant_ids()) and (
         owner_id = auth.uid() or created_by = auth.uid() or requested_by = auth.uid()
         or (session_id is not null and metis.session_leader(session_id) = auth.uid())
         or metis.is_manager_of(tenant_id, owner_id)
         or (project_id is not null and metis.can_edit_project(project_id))
         or metis.has_role(tenant_id, 'owner', 'admin')));

-- Mismo criterio para los subcompromisos (0039 usa esta función).
create or replace function metis.can_write_commitment(p_commitment uuid)
returns boolean language sql stable security definer set search_path = metis, public as $$
  select exists (
    select 1 from metis.commitments c
    where c.id = p_commitment
      and c.tenant_id in (select metis.current_tenant_ids())
      and (c.owner_id = auth.uid() or c.created_by = auth.uid() or c.requested_by = auth.uid()
           or (c.session_id is not null and metis.session_leader(c.session_id) = auth.uid())
           or metis.is_manager_of(c.tenant_id, c.owner_id)
           or (c.project_id is not null and metis.can_edit_project(c.project_id))
           or metis.has_role(c.tenant_id, 'owner', 'admin')));
$$;

-- ---------------------------------------------------- 3. avance automático ---
-- Avance de una tarea: cumplida = 100; con subcompromisos vivos, la proporción hecha; si no, 0.
-- Avance del proyecto: promedio de sus tareas aprobadas que no están canceladas. Sin tareas = nulo.
create or replace function metis.project_progress(p_project uuid)
returns numeric language sql stable security definer set search_path = metis, public as $$
  select round(avg(
           case when c.status = 'done' then 100
                when st.total > 0 then st.done * 100.0 / st.total
                else 0 end))
    from metis.commitments c
    left join lateral (
      select count(*) filter (where s.done or s.progress is distinct from 'cancelled') as total,
             count(*) filter (where s.done) as done
        from metis.commitment_steps s where s.commitment_id = c.id
    ) st on true
   where c.project_id = p_project and c.approved and c.status <> 'cancelled';
$$;

-- Guarda el avance como dato del mes en curso (zona horaria de la empresa) en cada alcance del proyecto.
create or replace function metis.sync_project_progress(p_project uuid)
returns void language plpgsql security definer set search_path = metis, public as $$
declare v numeric; tz text; d date; es record; prev text;
begin
  if p_project is null then return; end if;
  v := metis.project_progress(p_project);
  if v is null then return; end if;  -- sin tareas: el dato se sigue capturando a mano
  select coalesce(nullif(t.settings->'reminders'->>'timezone', ''), 'America/Monterrey') into tz
    from metis.elements e join metis.tenants t on t.id = e.tenant_id where e.id = p_project;
  begin
    d := (now() at time zone tz)::date;
  exception when others then
    d := (now() at time zone 'America/Monterrey')::date;
  end;
  prev := current_setting('metis.calc', true);
  perform set_config('metis.calc', '1', true);
  for es in select x.id, x.tenant_id from metis.element_scopes x where x.element_id = p_project loop
    continue when metis.period_is_closed(es.tenant_id, extract(year from d)::int, extract(month from d)::int);
    insert into metis.results (tenant_id, element_scope_id, year, month, value, loaded_by)
    values (es.tenant_id, es.id, extract(year from d)::int, extract(month from d)::int, v, null)
    on conflict (element_scope_id, year, month)
    do update set value = excluded.value, loaded_by = null, loaded_at = now()
    where metis.results.value is distinct from excluded.value;
  end loop;
  perform set_config('metis.calc', coalesce(prev, ''), true);
end $$;

create or replace function metis.commitments_project_sync()
returns trigger language plpgsql security definer set search_path = metis, public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and old.project_id is not null then
    perform metis.sync_project_progress(old.project_id);
  end if;
  if tg_op in ('INSERT', 'UPDATE') and new.project_id is not null
     and (tg_op = 'INSERT' or new.project_id is distinct from old.project_id or new.status is distinct from old.status or new.approved is distinct from old.approved) then
    perform metis.sync_project_progress(new.project_id);
  end if;
  return null;
end $$;

drop trigger if exists commitments_project_sync on metis.commitments;
create trigger commitments_project_sync after insert or update or delete on metis.commitments
  for each row execute function metis.commitments_project_sync();

create or replace function metis.steps_project_sync()
returns trigger language plpgsql security definer set search_path = metis, public as $$
declare p uuid;
begin
  select c.project_id into p from metis.commitments c where c.id = coalesce(new.commitment_id, old.commitment_id);
  if p is not null then perform metis.sync_project_progress(p); end if;
  return null;
end $$;

drop trigger if exists steps_project_sync on metis.commitment_steps;
create trigger steps_project_sync after insert or update or delete on metis.commitment_steps
  for each row execute function metis.steps_project_sync();

revoke execute on function metis.sync_project_progress(uuid), metis.commitments_project_sync(), metis.steps_project_sync() from public, anon, authenticated;
grant execute on function metis.project_progress(uuid) to authenticated;

-- --------------------------------------------------------------- realtime ---
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'metis' and tablename = 'project_details') then
    execute 'alter publication supabase_realtime add table metis.project_details';
  end if;
end $$;
