-- =============================================================================
-- METIS · 0041 · Número de cada indicador y proyecto (ID numérico por empresa)
--
--  Cada elemento del catálogo (KPI o proyecto) recibe un número corrido propio de su empresa:
--  1, 2, 3… Una sola numeración para indicadores y proyectos (nunca hay dos «#5»).
--    - Los que ya existen se numeran en el orden en que se crearon.
--    - Los nuevos toman el siguiente número solos (trigger); el número nunca cambia
--      aunque se renombre el elemento, y no se reutiliza si se borra uno.
--
--  La aplicación detecta si esta migración ya corrió (columna num). Mientras no corra,
--  todo funciona igual, sólo sin el número.
--
-- Idempotente: se puede correr más de una vez. Reversa: docs/sql/0041_revertir.sql
-- =============================================================================

alter table metis.elements add column if not exists num integer;

-- Numerar lo existente (incluye los archivados, para que el número no se repita si vuelven).
with ordered as (
  select id, row_number() over (partition by tenant_id order by created_at, id) as n,
         coalesce((select max(e2.num) from metis.elements e2 where e2.tenant_id = e.tenant_id), 0) as base
  from metis.elements e
  where num is null
)
update metis.elements e set num = o.base + o.n from ordered o where e.id = o.id;

alter table metis.elements alter column num set not null;
alter table metis.elements drop constraint if exists elements_num_unique;
alter table metis.elements add constraint elements_num_unique unique (tenant_id, num);
alter table metis.elements drop constraint if exists elements_num_check;
alter table metis.elements add constraint elements_num_check check (num > 0);

-- Último número usado por empresa (para no reutilizar números de elementos borrados).
create table if not exists metis.element_counters (
  tenant_id uuid primary key references metis.tenants(id) on delete cascade,
  last_num  integer not null default 0
);
alter table metis.element_counters enable row level security;
-- sin políticas: sólo la usa el trigger (security definer)
insert into metis.element_counters (tenant_id, last_num)
  select tenant_id, max(num) from metis.elements group by tenant_id
  on conflict (tenant_id) do update set last_num = greatest(metis.element_counters.last_num, excluded.last_num);

create or replace function metis.elements_number()
returns trigger language plpgsql security definer set search_path = metis, public as $$
declare n integer;
begin
  if tg_op = 'UPDATE' then
    new.num := old.num;            -- el número no cambia nunca
    return new;
  end if;
  -- upsert de un elemento que ya existe: Postgres corre primero este trigger de INSERT; no gastar un número
  select e.num into n from metis.elements e where e.id = new.id;
  if found then new.num := n; return new; end if;
  insert into metis.element_counters as c (tenant_id, last_num)
    values (new.tenant_id, 1)
    on conflict (tenant_id) do update set last_num = c.last_num + 1
    returning last_num into n;
  new.num := n;
  return new;
end $$;
revoke execute on function metis.elements_number() from public;

drop trigger if exists elements_number on metis.elements;
create trigger elements_number before insert or update on metis.elements
  for each row execute function metis.elements_number();
