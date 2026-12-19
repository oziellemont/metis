-- =============================================================================
-- METIS · 0033 · Prospectos (Presentaciones, D1)
--
-- Cada vez que alguien termina el Índice de Alineación en el sitio, esa persona queda como
-- PROSPECTO en la Consola de clientes (sección Prospectos), sin crear portal ni usuario.
--   · Un disparador copia cada lead nuevo a metis.prospects. Nunca puede impedir que el lead se guarde:
--     si algo falla, avisa y deja pasar el lead.
--   · Quien repite el Índice (mismo correo y misma empresa) no duplica: se actualiza el resultado,
--     se guarda el puntaje anterior y se cuenta el reintento.
--   · También se pueden dar de alta prospectos a mano (source = 'manual'), sin Índice.
--   · Los leads que ya existen se copian una sola vez (idempotente).
--
-- Quién lo ve: SÓLO el administrador métis (metis.platform_admins). Ni clientes, ni consultores sin
-- ese rol, ni el público. Ampliarlo a consultores es una decisión posterior.
-- "internal_notes" es privada: nunca entra a una presentación.
--
-- No modifica tablas existentes. Reversa: docs/sql/0033_revertir.sql. Se puede correr dos veces.
-- =============================================================================

create table if not exists metis.prospects (
  id              uuid primary key default gen_random_uuid(),
  lead_id         uuid references public.leads(id) on delete set null,
  source          text not null default 'indice' check (source in ('indice', 'manual')),
  status          text not null default 'new' check (status in ('new', 'contacted', 'in_conversation', 'proposal', 'won', 'lost')),
  company         text not null check (char_length(btrim(company)) between 1 and 200),
  contact_name    text,
  contact_email   text,
  contact_title   text,
  industry        text,
  size            text,
  city            text,
  consent         boolean not null default false,
  lang            text not null default 'es' check (lang in ('es', 'en')),
  -- Lo que el equipo escribe y SÍ puede salir en la presentación:
  context         text check (context is null or char_length(context) <= 4000),
  needs           text check (needs is null or char_length(needs) <= 4000),
  goals           text check (goals is null or char_length(goals) <= 4000),
  -- Privada del equipo: nunca entra a una presentación.
  internal_notes  text check (internal_notes is null or char_length(internal_notes) <= 8000),
  -- Resultado más reciente del Índice (copia del lead):
  index_score     int check (index_score is null or index_score between 0 and 100),
  index_dims      jsonb,
  index_version   text,
  index_at        timestamptz,
  index_retakes   int not null default 0,
  index_prev      int check (index_prev is null or index_prev between 0 and 100),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references metis.profiles(id) on delete set null
);

-- Una persona + una empresa = un prospecto (aunque repita el Índice).
create unique index if not exists prospects_person_company_uq
  on metis.prospects (lower(btrim(coalesce(contact_email, ''))), lower(btrim(company)))
  where source = 'indice';
create unique index if not exists prospects_lead_uq on metis.prospects (lead_id) where lead_id is not null;
create index if not exists prospects_created_idx on metis.prospects (created_at desc);
create index if not exists prospects_status_idx on metis.prospects (status);

create or replace function metis.prospects_touch()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists prospects_touch on metis.prospects;
create trigger prospects_touch before update on metis.prospects for each row execute function metis.prospects_touch();

-- --------------------------------------------------------------- permisos ---
alter table metis.prospects enable row level security;
drop policy if exists prospects_admin on metis.prospects;
create policy prospects_admin on metis.prospects for all
  using (metis.is_platform_admin()) with check (metis.is_platform_admin());

revoke all on metis.prospects from anon, authenticated;
grant select, insert, update, delete on metis.prospects to authenticated;
grant all on metis.prospects to service_role;

-- ------------------------------------------------- lead → prospecto (auto) ---
-- Corre con los permisos del dueño de la función porque el lead lo inserta una persona anónima.
create or replace function metis.prospect_from_lead()
returns trigger language plpgsql security definer set search_path = metis, public as $$
declare
  v_dims jsonb := case when jsonb_typeof(new.dims) = 'object' then new.dims else null end;
  v_lang text := case when coalesce(new.source, '') like '%-en' then 'en' else 'es' end;
  v_company text := nullif(btrim(coalesce(new.company, '')), '');
begin
  if v_company is null then return new; end if;
  insert into metis.prospects as p
    (lead_id, source, company, contact_name, contact_email, contact_title, industry, size, city, consent, lang,
     index_score, index_dims, index_version, index_at)
  values
    (new.id, 'indice', left(v_company, 200), new.name, nullif(btrim(coalesce(new.email, '')), ''), new.title, new.industry, new.size, new.city,
     coalesce(new.consent, false), v_lang, new.score, v_dims, new.indice_version, new.created_at)
  on conflict (lower(btrim(coalesce(contact_email, ''))), lower(btrim(company))) where source = 'indice'
  do update set
    lead_id       = excluded.lead_id,
    index_prev    = p.index_score,
    index_score   = excluded.index_score,
    index_dims    = excluded.index_dims,
    index_version = excluded.index_version,
    index_at      = excluded.index_at,
    index_retakes = p.index_retakes + 1,
    consent       = p.consent or excluded.consent,
    lang          = excluded.lang,
    industry      = coalesce(excluded.industry, p.industry),
    size          = coalesce(excluded.size, p.size),
    city          = coalesce(excluded.city, p.city),
    contact_title = coalesce(excluded.contact_title, p.contact_title);
  return new;
exception when others then
  -- Guardar el lead es lo primero: un problema aquí jamás debe impedirlo.
  raise warning 'prospect_from_lead: %', sqlerrm;
  return new;
end $$;

revoke all on function metis.prospect_from_lead() from public, anon, authenticated;

drop trigger if exists leads_to_prospect on public.leads;
create trigger leads_to_prospect after insert on public.leads for each row execute function metis.prospect_from_lead();

-- ------------------------------------------- leads que ya existían (una vez) ---
-- Se copian de más antiguo a más nuevo, de modo que quede el resultado más reciente y se cuente cada repetición.
do $$
declare l record;
begin
  if exists (select 1 from metis.prospects where source = 'indice') then return; end if;
  for l in select * from public.leads order by created_at, id loop
    begin
      perform 1;
      insert into metis.prospects as p
        (lead_id, source, company, contact_name, contact_email, contact_title, industry, size, city, consent, lang,
         index_score, index_dims, index_version, index_at, created_at)
      select l.id, 'indice', left(btrim(l.company), 200), l.name, nullif(btrim(coalesce(l.email, '')), ''), l.title, l.industry, l.size, l.city,
             coalesce(l.consent, false), case when coalesce(l.source, '') like '%-en' then 'en' else 'es' end,
             l.score, case when jsonb_typeof(l.dims) = 'object' then l.dims else null end, l.indice_version, l.created_at, l.created_at
      where nullif(btrim(coalesce(l.company, '')), '') is not null
      on conflict (lower(btrim(coalesce(contact_email, ''))), lower(btrim(company))) where source = 'indice'
      do update set lead_id = excluded.lead_id, index_prev = p.index_score, index_score = excluded.index_score,
        index_dims = excluded.index_dims, index_version = excluded.index_version, index_at = excluded.index_at,
        index_retakes = p.index_retakes + 1, consent = p.consent or excluded.consent;
    exception when others then
      raise warning 'prospecto omitido (lead %): %', l.id, sqlerrm;
    end;
  end loop;
end $$;

comment on table metis.prospects is 'Prospectos de la Consola. Se crean solos con cada Índice de Alineación del sitio o a mano. Sólo administrador métis.';
comment on column metis.prospects.internal_notes is 'Privada del equipo. Nunca aparece en una presentación.';
