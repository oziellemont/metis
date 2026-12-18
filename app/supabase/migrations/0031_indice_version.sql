-- 0031 · Índice de Alineación v2: versión del cuestionario con cada respuesta.
-- Las respuestas que ya existen se marcan como versión 1 (20 preguntas). La versión 2 agrega la pregunta 21
-- (conversaciones 1 a 1, dentro de Ritmo de gestión). Así los resultados se comparan sólo entre la misma versión.
-- Idempotente. Reversa: docs/sql/0031_revertir.sql

alter table public.leads add column if not exists indice_version text;
update public.leads set indice_version = '1' where indice_version is null;
alter table public.leads alter column indice_version set default '1';
alter table public.leads alter column indice_version set not null;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'leads_indice_version_chk') then
    alter table public.leads add constraint leads_indice_version_chk check (indice_version ~ '^[0-9]{1,3}$');
  end if;
end $$;

create index if not exists leads_indice_version_idx on public.leads (indice_version, created_at);

comment on column public.leads.indice_version is 'Versión del cuestionario del Índice: 1 = 20 preguntas; 2 = 21 preguntas (agrega conversaciones 1 a 1).';
