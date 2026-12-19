-- =============================================================================
-- METIS · 0032 · Consulting Workspace (P1)
--
-- Espacio de consultoría: consultores, encargos por empresa, actividades con evidencia,
-- herramientas de Discover y Design, entregables con versiones, validación del cliente
-- y publicación a los módulos oficiales (MEGA y LAE).
--
-- Reglas de acceso (se aplican en la base, no sólo en la pantalla):
--   · Administrador métis (metis.platform_admins): da de alta consultores, crea encargos y asigna.
--   · Consultor: SÓLO ve los encargos que tiene asignados. Asignarle una empresa NO lo hace
--     administrador del portal del cliente ni le da acceso a sus datos operativos.
--   · Consultor líder: además puede marcar etapas, elegir aprobadores y, si tiene permiso
--     explícito, publicar una versión aprobada.
--   · Aprobador del cliente: el dueño del portal siempre; otros por encargo o entregable.
--     Sólo ve versiones enviadas a validación (nunca borradores, notas, entrevistas ni evidencia privada).
--   · Consultor desactivado o sin asignación: pierde el acceso en ese momento.
--
-- Publicar: sólo la última versión aprobada, por quien tiene permiso, de una sola vez, sin duplicar
-- si se repite, y sin pisar cambios hechos en el portal después de enviar a validación (CONFLICTO).
-- Nunca borra MEGA ni LAE existentes.
--
-- No modifica tablas existentes. Reversa: docs/sql/0032_revertir.sql
-- Es idempotente: se puede correr dos veces.
-- =============================================================================

-- --------------------------------------------------------------- tablas ---
create table if not exists metis.cw_consultants (
  user_id     uuid primary key references metis.profiles(id) on delete cascade,
  active      boolean not null default true,
  can_publish boolean not null default false,
  created_by  uuid references metis.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create or replace function metis.cw_valid_stages(s jsonb)
returns boolean language plpgsql immutable as $$
declare k text; v text;
begin
  if s is null or jsonb_typeof(s) <> 'object' then return false; end if;
  if not (s ?& array['discover','design','align','execute','evolve']) then return false; end if;
  for k, v in select key, value from jsonb_each_text(s) loop
    if k not in ('discover','design','align','execute','evolve') then return false; end if;
    if v not in ('completed','in_progress','pending','not_contracted','not_applicable') then return false; end if;
  end loop;
  return true;
end $$;

create table if not exists metis.cw_engagements (
  id                  uuid primary key default gen_random_uuid(),
  tenant_id           uuid not null references metis.tenants(id) on delete cascade,
  name                text not null check (char_length(btrim(name)) between 1 and 120),
  kind                text not null default 'implementation' check (kind in ('diagnosis','implementation','growth','other')),
  status              text not null default 'active' check (status in ('active','paused','closed')),
  stages              jsonb not null default '{"discover":"pending","design":"pending","align":"pending","execute":"pending","evolve":"not_contracted"}'::jsonb
                      check (metis.cw_valid_stages(stages)),
  methodology_version text not null default '1' check (methodology_version ~ '^[0-9]{1,3}$'),
  starts_on           date,
  ends_on             date,
  exec_team_size      int check (exec_team_size is null or exec_team_size between 1 and 500),
  created_by          uuid references metis.profiles(id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
-- Por si 0032 ya se corrió en una versión previa de este archivo.
alter table metis.cw_engagements add column if not exists exec_team_size int check (exec_team_size is null or exec_team_size between 1 and 500);
create index if not exists cw_engagements_tenant_idx on metis.cw_engagements (tenant_id);

create table if not exists metis.cw_assignments (
  engagement_id uuid not null references metis.cw_engagements(id) on delete cascade,
  user_id       uuid not null references metis.cw_consultants(user_id) on delete cascade,
  role          text not null check (role in ('lead','collaborator')),
  can_publish   boolean not null default false,
  created_by    uuid references metis.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  primary key (engagement_id, user_id),
  constraint cw_assignments_publish_lead check (role = 'lead' or not can_publish)
);
create unique index if not exists cw_assignments_one_lead on metis.cw_assignments (engagement_id) where role = 'lead';
create index if not exists cw_assignments_user_idx on metis.cw_assignments (user_id);

create table if not exists metis.cw_activities (
  id            uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references metis.cw_engagements(id) on delete cascade,
  tenant_id     uuid not null references metis.tenants(id) on delete cascade,
  template_id   text not null check (template_id ~ '^[a-z][a-z0-9_-]{0,30}$'),
  stage         text not null check (stage in ('discover','design','align','execute','evolve')),
  state         text not null default 'pending' check (state in ('pending','in_progress','done','not_applicable')),
  owner_id      uuid references metis.profiles(id) on delete set null,
  due_on        date,
  criterion_met boolean not null default false,
  updated_by    uuid references metis.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (engagement_id, template_id)
);

create table if not exists metis.cw_evidence (
  id            uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references metis.cw_engagements(id) on delete cascade,
  tenant_id     uuid not null references metis.tenants(id) on delete cascade,
  activity_id   uuid references metis.cw_activities(id) on delete set null,
  kind          text not null check (kind in ('document','quote','data','observation','link')),
  title         text not null check (char_length(btrim(title)) between 1 and 200),
  body          text check (body is null or char_length(body) <= 4000),
  source        text check (source is null or char_length(source) <= 200),
  url           text check (url is null or (char_length(url) <= 1000 and url ~* '^https?://')),
  visibility    text not null default 'private' check (visibility in ('private','shared')),
  created_by    uuid references metis.profiles(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists cw_evidence_eng_idx on metis.cw_evidence (engagement_id);

create table if not exists metis.cw_notes (
  id            uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references metis.cw_engagements(id) on delete cascade,
  tenant_id     uuid not null references metis.tenants(id) on delete cascade,
  activity_id   uuid references metis.cw_activities(id) on delete cascade,
  body          text not null check (char_length(btrim(body)) between 1 and 8000),
  author_id     uuid references metis.profiles(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists metis.cw_info_requests (
  id            uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references metis.cw_engagements(id) on delete cascade,
  tenant_id     uuid not null references metis.tenants(id) on delete cascade,
  title         text not null check (char_length(btrim(title)) between 1 and 200),
  holder        text check (holder is null or char_length(holder) <= 120),
  due_on        date,
  status        text not null default 'requested' check (status in ('requested','received','reviewed','missing')),
  evidence_id   uuid references metis.cw_evidence(id) on delete set null,
  created_by    uuid references metis.profiles(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists metis.cw_interviews (
  id                 uuid primary key default gen_random_uuid(),
  engagement_id      uuid not null references metis.cw_engagements(id) on delete cascade,
  tenant_id          uuid not null references metis.tenants(id) on delete cascade,
  person             text not null check (char_length(btrim(person)) between 1 and 120),
  role               text check (role is null or char_length(role) <= 120),
  held_on            date,
  status             text not null default 'planned' check (status in ('planned','done','cancelled')),
  notes              text check (notes is null or char_length(notes) <= 20000),
  consent_transcript boolean not null default false,
  consent_note       text check (consent_note is null or char_length(consent_note) <= 500),
  transcript         text check (transcript is null or char_length(transcript) <= 100000),
  created_by         uuid references metis.profiles(id) on delete set null default auth.uid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  -- Una transcripción sólo se guarda con consentimiento documentado.
  constraint cw_interviews_consent check (
    transcript is null or (consent_transcript and char_length(btrim(coalesce(consent_note, ''))) >= 5))
);

create table if not exists metis.cw_findings (
  id            uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references metis.cw_engagements(id) on delete cascade,
  tenant_id     uuid not null references metis.tenants(id) on delete cascade,
  statement     text not null check (char_length(btrim(statement)) between 1 and 500),
  dimension     int check (dimension is null or dimension between 1 and 5),
  kind          text not null default 'hypothesis' check (kind in ('symptom','problem','hypothesis','backed_cause')),
  impact        text not null default 'medium' check (impact in ('high','medium','low')),
  priority      int not null default 2 check (priority between 1 and 3),
  uncertainty   text check (uncertainty is null or char_length(uncertainty) <= 300),
  included      boolean not null default true,
  created_by    uuid references metis.profiles(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists metis.cw_finding_evidence (
  finding_id  uuid not null references metis.cw_findings(id) on delete cascade,
  evidence_id uuid not null references metis.cw_evidence(id) on delete cascade,
  primary key (finding_id, evidence_id)
);

create table if not exists metis.cw_index_responses (
  id             uuid primary key default gen_random_uuid(),
  engagement_id  uuid not null references metis.cw_engagements(id) on delete cascade,
  tenant_id      uuid not null references metis.tenants(id) on delete cascade,
  respondent     text not null check (char_length(btrim(respondent)) between 1 and 120),
  role           text check (role is null or char_length(role) <= 120),
  answers        jsonb not null check (jsonb_typeof(answers) = 'object'),
  indice_version text not null default '2' check (indice_version ~ '^[0-9]{1,3}$'),
  created_by     uuid references metis.profiles(id) on delete set null default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists metis.cw_decisions (
  id            uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references metis.cw_engagements(id) on delete cascade,
  tenant_id     uuid not null references metis.tenants(id) on delete cascade,
  stage         text not null check (stage in ('discover','design','align','execute','evolve')),
  title         text not null check (char_length(btrim(title)) between 1 and 200),
  decision      text not null check (char_length(btrim(decision)) between 1 and 2000),
  rationale     text check (rationale is null or char_length(rationale) <= 2000),
  decided_by    text check (decided_by is null or char_length(decided_by) <= 120),
  decided_on    date,
  created_by    uuid references metis.profiles(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists metis.cw_deliverables (
  id                uuid primary key default gen_random_uuid(),
  engagement_id     uuid not null references metis.cw_engagements(id) on delete cascade,
  tenant_id         uuid not null references metis.tenants(id) on delete cascade,
  stage             text not null check (stage in ('discover','design','align','execute','evolve')),
  kind              text not null check (kind in ('diagnosis','blueprint','generic')),
  title             text not null check (char_length(btrim(title)) between 1 and 160),
  published_version int,
  created_by        uuid references metis.profiles(id) on delete set null default auth.uid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table if not exists metis.cw_approvers (
  id             uuid primary key default gen_random_uuid(),
  engagement_id  uuid not null references metis.cw_engagements(id) on delete cascade,
  tenant_id      uuid not null references metis.tenants(id) on delete cascade,
  user_id        uuid not null references metis.profiles(id) on delete cascade,
  deliverable_id uuid references metis.cw_deliverables(id) on delete cascade,
  created_by     uuid references metis.profiles(id) on delete set null default auth.uid(),
  created_at     timestamptz not null default now(),
  constraint cw_approvers_uniq unique nulls not distinct (engagement_id, user_id, deliverable_id)
);

create table if not exists metis.cw_versions (
  id            uuid primary key default gen_random_uuid(),
  deliverable_id uuid not null references metis.cw_deliverables(id) on delete cascade,
  engagement_id uuid not null references metis.cw_engagements(id) on delete cascade,
  tenant_id     uuid not null references metis.tenants(id) on delete cascade,
  n             int not null check (n >= 1),
  content       jsonb not null default '{}'::jsonb check (jsonb_typeof(content) = 'object'),
  status        text not null default 'draft' check (status in ('draft','in_review','changes','approved','published','superseded')),
  base_snapshot jsonb,
  created_by    uuid references metis.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  submitted_by  uuid references metis.profiles(id) on delete set null,
  submitted_at  timestamptz,
  unique (deliverable_id, n)
);

create table if not exists metis.cw_reviews (
  id          uuid primary key default gen_random_uuid(),
  version_id  uuid not null references metis.cw_versions(id) on delete cascade,
  tenant_id   uuid not null references metis.tenants(id) on delete cascade,
  reviewer_id uuid references metis.profiles(id) on delete set null,
  decision    text not null check (decision in ('approved','changes')),
  comment     text check (comment is null or char_length(comment) <= 2000),
  created_at  timestamptz not null default now()
);

create table if not exists metis.cw_publications (
  id             uuid primary key default gen_random_uuid(),
  version_id     uuid not null unique references metis.cw_versions(id) on delete cascade,
  deliverable_id uuid not null references metis.cw_deliverables(id) on delete cascade,
  engagement_id  uuid not null references metis.cw_engagements(id) on delete cascade,
  tenant_id      uuid not null references metis.tenants(id) on delete cascade,
  published_by   uuid references metis.profiles(id) on delete set null,
  published_at   timestamptz not null default now(),
  changes        jsonb not null default '[]'::jsonb
);

create table if not exists metis.cw_audit (
  id            bigserial primary key,
  engagement_id uuid references metis.cw_engagements(id) on delete cascade,
  tenant_id     uuid references metis.tenants(id) on delete cascade,
  actor_id      uuid,
  action        text not null,
  detail        jsonb,
  at            timestamptz not null default now()
);
create index if not exists cw_audit_eng_idx on metis.cw_audit (engagement_id, at desc);

-- Growth (Evolve): oportunidades comerciales priorizadas y experimentos con hipótesis, métrica y decisión.
create table if not exists metis.cw_opportunities (
  id            uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references metis.cw_engagements(id) on delete cascade,
  tenant_id     uuid not null references metis.tenants(id) on delete cascade,
  title         text not null check (char_length(btrim(title)) between 1 and 200),
  description   text check (description is null or char_length(description) <= 2000),
  lever         text not null default 'acquisition' check (lever in ('acquisition','activation','retention','monetization','referral','efficiency')),
  segment       text check (segment is null or char_length(segment) <= 120),
  impact        int not null default 3 check (impact between 1 and 5),
  confidence    int not null default 3 check (confidence between 1 and 5),
  ease          int not null default 3 check (ease between 1 and 5),
  status        text not null default 'idea' check (status in ('idea','prioritized','testing','adopted','discarded')),
  lae_id        uuid references metis.laes(id) on delete set null,
  evidence_id   uuid references metis.cw_evidence(id) on delete set null,
  created_by    uuid references metis.profiles(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists metis.cw_experiments (
  id             uuid primary key default gen_random_uuid(),
  engagement_id  uuid not null references metis.cw_engagements(id) on delete cascade,
  tenant_id      uuid not null references metis.tenants(id) on delete cascade,
  opportunity_id uuid not null references metis.cw_opportunities(id) on delete cascade,
  hypothesis     text not null check (char_length(btrim(hypothesis)) between 10 and 600),
  metric         text not null check (char_length(btrim(metric)) between 1 and 160),
  unit           text check (unit is null or char_length(unit) <= 20),
  baseline       numeric,
  target         numeric,
  result         numeric,
  owner          text check (owner is null or char_length(owner) <= 120),
  starts_on      date,
  ends_on        date,
  status         text not null default 'designed' check (status in ('designed','running','finished')),
  decision       text check (decision in ('scale','iterate','pause','discard')),
  learning       text check (learning is null or char_length(learning) <= 2000),
  created_by     uuid references metis.profiles(id) on delete set null default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint cw_experiments_dates check (ends_on is null or starts_on is null or ends_on >= starts_on),
  -- Decidir (escalar, iterar, pausar o descartar) exige experimento terminado, resultado y aprendizaje.
  constraint cw_experiments_decision check (
    decision is null or (status = 'finished' and result is not null and char_length(btrim(coalesce(learning, ''))) >= 5))
);
create index if not exists cw_experiments_opp_idx on metis.cw_experiments (opportunity_id);

-- ------------------------------------------------------------ permisos ---
create or replace function metis.cw_is_consultant()
returns boolean language sql stable security definer set search_path = metis, public as $$
  select metis.is_platform_admin()
      or exists (select 1 from metis.cw_consultants where user_id = auth.uid() and active);
$$;

create or replace function metis.cw_can_work(p_eng uuid)
returns boolean language sql stable security definer set search_path = metis, public as $$
  select metis.is_platform_admin() or exists (
    select 1 from metis.cw_assignments a
    join metis.cw_consultants c on c.user_id = a.user_id and c.active
    where a.engagement_id = p_eng and a.user_id = auth.uid());
$$;

create or replace function metis.cw_is_lead(p_eng uuid)
returns boolean language sql stable security definer set search_path = metis, public as $$
  select metis.is_platform_admin() or exists (
    select 1 from metis.cw_assignments a
    join metis.cw_consultants c on c.user_id = a.user_id and c.active
    where a.engagement_id = p_eng and a.user_id = auth.uid() and a.role = 'lead');
$$;

create or replace function metis.cw_can_publish(p_eng uuid)
returns boolean language sql stable security definer set search_path = metis, public as $$
  select metis.is_platform_admin() or exists (
    select 1 from metis.cw_assignments a
    join metis.cw_consultants c on c.user_id = a.user_id and c.active and c.can_publish
    where a.engagement_id = p_eng and a.user_id = auth.uid() and a.role = 'lead' and a.can_publish);
$$;

-- Aprobador: el dueño del portal siempre; además los configurados para el encargo o el entregable.
create or replace function metis.cw_is_approver(p_eng uuid, p_deliverable uuid)
returns boolean language sql stable security definer set search_path = metis, public as $$
  select exists (
    select 1 from metis.cw_engagements e
    join metis.memberships m on m.tenant_id = e.tenant_id and m.user_id = auth.uid() and m.active
    where e.id = p_eng and (
      m.role = 'owner' or exists (
        select 1 from metis.cw_approvers ap
        where ap.engagement_id = e.id and ap.user_id = auth.uid()
          and (ap.deliverable_id is null or ap.deliverable_id is not distinct from p_deliverable))));
$$;

-- ------------------------------------------------------------- triggers ---
-- Las filas hijas toman la empresa del encargo (el navegador no la puede elegir) y no se mudan.
create or replace function metis.cw_child_guard()
returns trigger language plpgsql security definer set search_path = metis, public as $$
declare v_tenant uuid;
begin
  if tg_op = 'UPDATE' then
    if new.engagement_id is distinct from old.engagement_id or new.tenant_id is distinct from old.tenant_id then
      raise exception 'CW: no se puede mover un registro a otro encargo' using errcode = '42501';
    end if;
  else
    select tenant_id into v_tenant from metis.cw_engagements where id = new.engagement_id;
    if v_tenant is null then raise exception 'CW: encargo inexistente' using errcode = '23503'; end if;
    new.tenant_id := v_tenant;
  end if;
  if tg_op = 'UPDATE' then new.updated_at := now(); end if;
  return new;
end $$;

-- Las referencias internas (actividad, evidencia, entregable) deben ser del mismo encargo.
create or replace function metis.cw_ref_guard()
returns trigger language plpgsql security definer set search_path = metis, public as $$
declare v jsonb := to_jsonb(new); ref uuid;
begin
  if v ? 'activity_id' and (v->>'activity_id') is not null then
    ref := (v->>'activity_id')::uuid;
    if not exists (select 1 from metis.cw_activities where id = ref and engagement_id = new.engagement_id) then
      raise exception 'CW: la actividad es de otro encargo' using errcode = '42501';
    end if;
  end if;
  if v ? 'evidence_id' and (v->>'evidence_id') is not null then
    ref := (v->>'evidence_id')::uuid;
    if not exists (select 1 from metis.cw_evidence where id = ref and engagement_id = new.engagement_id) then
      raise exception 'CW: la evidencia es de otro encargo' using errcode = '42501';
    end if;
  end if;
  if v ? 'deliverable_id' and (v->>'deliverable_id') is not null then
    ref := (v->>'deliverable_id')::uuid;
    if not exists (select 1 from metis.cw_deliverables where id = ref and engagement_id = new.engagement_id) then
      raise exception 'CW: el entregable es de otro encargo' using errcode = '42501';
    end if;
  end if;
  if v ? 'opportunity_id' and (v->>'opportunity_id') is not null then
    ref := (v->>'opportunity_id')::uuid;
    if not exists (select 1 from metis.cw_opportunities where id = ref and engagement_id = new.engagement_id) then
      raise exception 'CW: la oportunidad es de otro encargo' using errcode = '42501';
    end if;
  end if;
  if v ? 'lae_id' and (v->>'lae_id') is not null then
    ref := (v->>'lae_id')::uuid;
    if not exists (select 1 from metis.laes l join metis.cw_engagements e on e.tenant_id = l.tenant_id
                   where l.id = ref and e.id = new.engagement_id) then
      raise exception 'CW: la LAE es de otra empresa' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['cw_activities','cw_evidence','cw_notes','cw_info_requests','cw_interviews','cw_findings',
                           'cw_index_responses','cw_decisions','cw_deliverables','cw_approvers','cw_opportunities','cw_experiments']
  loop
    execute format('drop trigger if exists cw_child_guard on metis.%I', t);
    execute format('create trigger cw_child_guard before insert or update on metis.%I for each row execute function metis.cw_child_guard()', t);
  end loop;
  foreach t in array array['cw_evidence','cw_notes','cw_info_requests','cw_approvers','cw_opportunities','cw_experiments']
  loop
    execute format('drop trigger if exists cw_ref_guard on metis.%I', t);
    execute format('create trigger cw_ref_guard before insert or update on metis.%I for each row execute function metis.cw_ref_guard()', t);
  end loop;
end $$;

create or replace function metis.cw_touch()
returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists cw_touch on metis.cw_engagements;
create trigger cw_touch before update on metis.cw_engagements for each row execute function metis.cw_touch();
drop trigger if exists cw_touch on metis.cw_consultants;
create trigger cw_touch before update on metis.cw_consultants for each row execute function metis.cw_touch();

-- El encargo no cambia de empresa.
drop trigger if exists trg_forbid_tenant_change on metis.cw_engagements;
create trigger trg_forbid_tenant_change before update on metis.cw_engagements
  for each row execute function metis.forbid_tenant_change();

-- Un hallazgo y su evidencia deben ser del mismo encargo.
create or replace function metis.cw_finding_evidence_guard()
returns trigger language plpgsql security definer set search_path = metis, public as $$
begin
  if (select engagement_id from metis.cw_findings where id = new.finding_id)
     is distinct from (select engagement_id from metis.cw_evidence where id = new.evidence_id) then
    raise exception 'CW: la evidencia es de otro encargo' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists cw_finding_evidence_guard on metis.cw_finding_evidence;
create trigger cw_finding_evidence_guard before insert or update on metis.cw_finding_evidence
  for each row execute function metis.cw_finding_evidence_guard();

-- Un aprobador adicional tiene que ser persona activa de la empresa.
create or replace function metis.cw_approver_guard()
returns trigger language plpgsql security definer set search_path = metis, public as $$
declare v_tenant uuid;
begin
  -- Se toma la empresa del encargo (este disparador corre antes de cw_child_guard).
  select tenant_id into v_tenant from metis.cw_engagements where id = new.engagement_id;
  if not exists (select 1 from metis.memberships where tenant_id = v_tenant and user_id = new.user_id and active) then
    raise exception 'CW: el aprobador debe ser una persona activa de la empresa' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists cw_approver_guard on metis.cw_approvers;
create trigger cw_approver_guard before insert or update on metis.cw_approvers
  for each row execute function metis.cw_approver_guard();

-- Entregable: al crearlo nace la versión 1 en borrador. La versión publicada sólo la cambia la publicación.
create or replace function metis.cw_deliverable_guard()
returns trigger language plpgsql set search_path = metis, public as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' and new.published_version is not null then
      raise exception 'CW: un entregable nuevo no puede nacer publicado' using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and (new.published_version is distinct from old.published_version
        or new.stage is distinct from old.stage or new.kind is distinct from old.kind) then
      raise exception 'CW: la etapa, el tipo y la versión publicada no se cambian a mano' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists cw_deliverable_guard on metis.cw_deliverables;
create trigger cw_deliverable_guard before insert or update on metis.cw_deliverables
  for each row execute function metis.cw_deliverable_guard();

-- Un entregable ya publicado no se borra (su publicación es el historial de lo que se llevó al portal).
create or replace function metis.cw_deliverable_keep()
returns trigger language plpgsql set search_path = metis, public as $$
begin
  if current_user in ('authenticated', 'anon') and old.published_version is not null then
    raise exception 'CW: un entregable publicado no se puede borrar' using errcode = '42501';
  end if;
  return old;
end $$;
drop trigger if exists cw_deliverable_keep on metis.cw_deliverables;
create trigger cw_deliverable_keep before delete on metis.cw_deliverables
  for each row execute function metis.cw_deliverable_keep();

create or replace function metis.cw_deliverable_first_version()
returns trigger language plpgsql security definer set search_path = metis, public as $$
begin
  insert into metis.cw_versions (deliverable_id, engagement_id, tenant_id, n, content, status, created_by)
  values (new.id, new.engagement_id, new.tenant_id, 1, '{}'::jsonb, 'draft', auth.uid());
  return new;
end $$;
drop trigger if exists cw_deliverable_first_version on metis.cw_deliverables;
create trigger cw_deliverable_first_version after insert on metis.cw_deliverables
  for each row execute function metis.cw_deliverable_first_version();

-- Versión: sólo el contenido de un borrador se edita a mano. Estado, número y base sólo por funciones.
create or replace function metis.cw_version_guard()
returns trigger language plpgsql set search_path = metis, public as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.status is distinct from old.status or new.n is distinct from old.n
       or new.deliverable_id is distinct from old.deliverable_id or new.engagement_id is distinct from old.engagement_id
       or new.tenant_id is distinct from old.tenant_id or new.base_snapshot is distinct from old.base_snapshot
       or new.submitted_by is distinct from old.submitted_by or new.submitted_at is distinct from old.submitted_at
       or new.created_by is distinct from old.created_by then
      raise exception 'VERSION: el estado de una versión sólo cambia al enviar, validar o publicar' using errcode = '42501';
    end if;
    if new.content is distinct from old.content and old.status <> 'draft' then
      raise exception 'VERSION: una versión enviada ya no se edita; crea una versión nueva' using errcode = '42501';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists cw_version_guard on metis.cw_versions;
create trigger cw_version_guard before update on metis.cw_versions
  for each row execute function metis.cw_version_guard();

-- Bitácora de cambios de permisos.
create or replace function metis.cw_audit_perm()
returns trigger language plpgsql security definer set search_path = metis, public as $$
declare r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
  values (case when r ? 'engagement_id' then (r->>'engagement_id')::uuid end,
          case when r ? 'tenant_id' then (r->>'tenant_id')::uuid end,
          auth.uid(), tg_table_name || ':' || lower(tg_op),
          jsonb_strip_nulls(jsonb_build_object('user_id', r->>'user_id', 'role', r->>'role', 'can_publish', r->>'can_publish',
                                               'active', r->>'active', 'deliverable_id', r->>'deliverable_id')));
  return null;
end $$;
do $$
declare t text;
begin
  foreach t in array array['cw_consultants','cw_assignments','cw_approvers'] loop
    execute format('drop trigger if exists cw_audit_perm on metis.%I', t);
    execute format('create trigger cw_audit_perm after insert or update or delete on metis.%I for each row execute function metis.cw_audit_perm()', t);
  end loop;
end $$;

-- ------------------------------------------------------------------ RLS ---
do $$
declare t text;
begin
  foreach t in array array['cw_consultants','cw_engagements','cw_assignments','cw_activities','cw_evidence','cw_notes',
                           'cw_info_requests','cw_interviews','cw_findings','cw_finding_evidence','cw_index_responses',
                           'cw_decisions','cw_deliverables','cw_approvers','cw_versions','cw_reviews','cw_publications','cw_audit',
                           'cw_opportunities','cw_experiments']
  loop
    execute format('alter table metis.%I enable row level security', t);
  end loop;
end $$;

drop policy if exists cw_consultants_read on metis.cw_consultants;
create policy cw_consultants_read on metis.cw_consultants for select using (user_id = auth.uid() or metis.is_platform_admin());
drop policy if exists cw_consultants_admin on metis.cw_consultants;
create policy cw_consultants_admin on metis.cw_consultants for all using (metis.is_platform_admin()) with check (metis.is_platform_admin());

drop policy if exists cw_engagements_read on metis.cw_engagements;
create policy cw_engagements_read on metis.cw_engagements for select
  using (metis.cw_can_work(id) or metis.cw_is_approver(id, null));
drop policy if exists cw_engagements_admin on metis.cw_engagements;
create policy cw_engagements_admin on metis.cw_engagements for all using (metis.is_platform_admin()) with check (metis.is_platform_admin());
drop policy if exists cw_engagements_lead on metis.cw_engagements;
create policy cw_engagements_lead on metis.cw_engagements for update using (metis.cw_is_lead(id)) with check (metis.cw_is_lead(id));

drop policy if exists cw_assignments_read on metis.cw_assignments;
create policy cw_assignments_read on metis.cw_assignments for select using (metis.cw_can_work(engagement_id));
drop policy if exists cw_assignments_admin on metis.cw_assignments;
create policy cw_assignments_admin on metis.cw_assignments for all using (metis.is_platform_admin()) with check (metis.is_platform_admin());

-- Tablas de trabajo del equipo consultor (el cliente no las ve).
do $$
declare t text;
begin
  foreach t in array array['cw_activities','cw_info_requests','cw_interviews','cw_findings','cw_index_responses','cw_decisions',
                           'cw_opportunities','cw_experiments']
  loop
    execute format('drop policy if exists cw_work on metis.%I', t);
    execute format('create policy cw_work on metis.%I for all using (metis.cw_can_work(engagement_id)) with check (metis.cw_can_work(engagement_id))', t);
  end loop;
end $$;

drop policy if exists cw_work on metis.cw_finding_evidence;
create policy cw_work on metis.cw_finding_evidence for all
  using (exists (select 1 from metis.cw_findings f where f.id = finding_id and metis.cw_can_work(f.engagement_id)))
  with check (exists (select 1 from metis.cw_findings f where f.id = finding_id and metis.cw_can_work(f.engagement_id)));

-- Notas: las ve el equipo del encargo; sólo su autor (o el administrador métis) las edita o borra. El cliente nunca.
drop policy if exists cw_notes_read on metis.cw_notes;
create policy cw_notes_read on metis.cw_notes for select using (metis.cw_can_work(engagement_id));
drop policy if exists cw_notes_insert on metis.cw_notes;
create policy cw_notes_insert on metis.cw_notes for insert with check (metis.cw_can_work(engagement_id) and author_id = auth.uid());
drop policy if exists cw_notes_update on metis.cw_notes;
create policy cw_notes_update on metis.cw_notes for update
  using (metis.cw_can_work(engagement_id) and (author_id = auth.uid() or metis.is_platform_admin()))
  with check (metis.cw_can_work(engagement_id) and (author_id = auth.uid() or metis.is_platform_admin()));
drop policy if exists cw_notes_delete on metis.cw_notes;
create policy cw_notes_delete on metis.cw_notes for delete
  using (metis.cw_can_work(engagement_id) and (author_id = auth.uid() or metis.is_platform_admin()));

-- Evidencia: el equipo todo; el aprobador sólo la marcada como compartida.
drop policy if exists cw_work on metis.cw_evidence;
create policy cw_work on metis.cw_evidence for all using (metis.cw_can_work(engagement_id)) with check (metis.cw_can_work(engagement_id));
drop policy if exists cw_evidence_shared on metis.cw_evidence;
create policy cw_evidence_shared on metis.cw_evidence for select
  using (visibility = 'shared' and metis.cw_is_approver(engagement_id, null));

drop policy if exists cw_work on metis.cw_deliverables;
create policy cw_work on metis.cw_deliverables for all using (metis.cw_can_work(engagement_id)) with check (metis.cw_can_work(engagement_id));
drop policy if exists cw_deliverables_approver on metis.cw_deliverables;
create policy cw_deliverables_approver on metis.cw_deliverables for select using (metis.cw_is_approver(engagement_id, id));

drop policy if exists cw_approvers_read on metis.cw_approvers;
create policy cw_approvers_read on metis.cw_approvers for select using (metis.cw_can_work(engagement_id) or user_id = auth.uid());
drop policy if exists cw_approvers_lead on metis.cw_approvers;
create policy cw_approvers_lead on metis.cw_approvers for all using (metis.cw_is_lead(engagement_id)) with check (metis.cw_is_lead(engagement_id));

-- Versiones: el equipo lee todas y edita el contenido del borrador. Se crean, envían, validan y publican por funciones.
drop policy if exists cw_versions_read on metis.cw_versions;
create policy cw_versions_read on metis.cw_versions for select using (metis.cw_can_work(engagement_id));
drop policy if exists cw_versions_edit on metis.cw_versions;
create policy cw_versions_edit on metis.cw_versions for update
  using (metis.cw_can_work(engagement_id) and status = 'draft') with check (metis.cw_can_work(engagement_id));
drop policy if exists cw_versions_approver on metis.cw_versions;
create policy cw_versions_approver on metis.cw_versions for select
  using (status <> 'draft' and metis.cw_is_approver(engagement_id, deliverable_id));

drop policy if exists cw_reviews_read on metis.cw_reviews;
create policy cw_reviews_read on metis.cw_reviews for select using (exists (
  select 1 from metis.cw_versions v where v.id = version_id
    and (metis.cw_can_work(v.engagement_id) or metis.cw_is_approver(v.engagement_id, v.deliverable_id))));

drop policy if exists cw_publications_read on metis.cw_publications;
create policy cw_publications_read on metis.cw_publications for select
  using (metis.cw_can_work(engagement_id) or metis.cw_is_approver(engagement_id, deliverable_id));

drop policy if exists cw_audit_read on metis.cw_audit;
create policy cw_audit_read on metis.cw_audit for select
  using (metis.is_platform_admin() or (engagement_id is not null and metis.cw_can_work(engagement_id)));

-- --------------------------------------------------- estrategia oficial ---
create or replace function metis.cw_official_snapshot(p_tenant uuid)
returns jsonb language sql stable security definer set search_path = metis, public as $$
  select jsonb_build_object(
    'objectives', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'horizon', o.horizon, 'description', o.description) order by o.sort_order, o.created_at, o.id)
                            from metis.objectives o where o.tenant_id = p_tenant), '[]'::jsonb),
    'laes', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'objective_id', l.objective_id, 'name', l.name, 'description', l.description) order by l.sort_order, l.created_at, l.id)
                      from metis.laes l where l.tenant_id = p_tenant), '[]'::jsonb));
$$;
revoke all on function metis.cw_official_snapshot(uuid) from public, anon, authenticated;

create or replace function metis.cw_official_strategy(p_eng uuid)
returns jsonb language plpgsql stable security definer set search_path = metis, public as $$
declare v_tenant uuid;
begin
  if not (metis.cw_can_work(p_eng) or metis.cw_is_approver(p_eng, null)) then raise exception 'forbidden' using errcode = '42501'; end if;
  select tenant_id into v_tenant from metis.cw_engagements where id = p_eng;
  return metis.cw_official_snapshot(v_tenant);
end $$;

-- Reglas del Strategy Blueprint (documento rector, fase Design): MEGA en una frase con número y fecha; de 3 a 5 LAE.
create or replace function metis.cw_blueprint_errors(p_tenant uuid, c jsonb)
returns text[] language plpgsql stable security definer set search_path = metis, public as $$
declare errs text[] := '{}'; m jsonb := c->'mega'; l jsonb; n int; names text[] := '{}'; nm text; hz text;
begin
  if m is null or jsonb_typeof(m) <> 'object' then return array['Falta la MEGA']; end if;
  nm := btrim(coalesce(m->>'name', ''));
  if nm = '' then errs := errs || 'Falta el texto de la MEGA'::text;
  elsif char_length(nm) > 300 then errs := errs || 'La MEGA debe caber en una frase (300 caracteres como máximo)'::text;
  elsif nm !~ '[0-9]' then errs := errs || 'La MEGA debe tener un número medible'::text; end if;
  hz := m->>'horizon';
  if hz is null or hz !~ '^[0-9]{4}$' or hz::int not between 2000 and 2100 then errs := errs || 'La MEGA necesita un año objetivo'::text; end if;
  if m ? 'official_id' and (m->>'official_id') is not null then
    if (m->>'official_id') !~ '^[0-9a-f-]{36}$' or not exists (select 1 from metis.objectives where id = (m->>'official_id')::uuid and tenant_id = p_tenant) then
      errs := errs || 'La MEGA vigente ya no existe en el portal'::text;
    end if;
  end if;
  if jsonb_typeof(c->'laes') <> 'array' then return errs || 'Faltan las LAE'::text; end if;
  n := jsonb_array_length(c->'laes');
  if n < 3 or n > 5 then errs := errs || 'Deben ser de 3 a 5 LAE'::text; end if;
  for l in select * from jsonb_array_elements(c->'laes') loop
    nm := lower(btrim(coalesce(l->>'name', '')));
    if nm = '' then errs := errs || 'Hay una LAE sin nombre'::text;
    elsif char_length(nm) > 120 then errs := errs || 'El nombre de una LAE es demasiado largo'::text;
    elsif nm = any(names) then errs := errs || ('LAE repetida: ' || (l->>'name'))::text;
    else names := names || nm; end if;
    if l ? 'official_id' and (l->>'official_id') is not null then
      if (l->>'official_id') !~ '^[0-9a-f-]{36}$' or not exists (select 1 from metis.laes where id = (l->>'official_id')::uuid and tenant_id = p_tenant) then
        errs := errs || ('La LAE vigente ya no existe en el portal: ' || coalesce(l->>'name', ''))::text;
      end if;
    end if;
  end loop;
  return errs;
end $$;
revoke all on function metis.cw_blueprint_errors(uuid, jsonb) from public, anon, authenticated;

-- Plan de publicación del Blueprint: qué se crea, qué se actualiza y qué se conserva. No escribe nada.
create or replace function metis.cw_blueprint_ops(p_tenant uuid, c jsonb)
returns jsonb language plpgsql stable security definer set search_path = metis, public as $$
declare ops jsonb := '[]'::jsonb; m jsonb := c->'mega'; l jsonb; o record; x record; ids uuid[] := '{}'; oid uuid;
begin
  oid := nullif(m->>'official_id', '')::uuid;
  if oid is not null then
    select * into o from metis.objectives where id = oid and tenant_id = p_tenant;
    if o.name is distinct from btrim(m->>'name') or o.horizon is distinct from (m->>'horizon')::int
       or coalesce(o.description, '') is distinct from coalesce(btrim(m->>'description'), '') then
      ops := ops || jsonb_build_object('op', 'update', 'entity', 'mega', 'id', oid, 'before', o.name, 'after', btrim(m->>'name'),
                                       'before_horizon', o.horizon, 'after_horizon', (m->>'horizon')::int);
    else
      ops := ops || jsonb_build_object('op', 'same', 'entity', 'mega', 'id', oid, 'after', o.name);
    end if;
  else
    ops := ops || jsonb_build_object('op', 'create', 'entity', 'mega', 'after', btrim(m->>'name'), 'after_horizon', (m->>'horizon')::int);
  end if;
  for l in select * from jsonb_array_elements(coalesce(c->'laes', '[]'::jsonb)) loop
    if nullif(l->>'official_id', '') is not null then
      select * into x from metis.laes where id = (l->>'official_id')::uuid and tenant_id = p_tenant;
      ids := ids || x.id;
      if x.name is distinct from btrim(l->>'name') or coalesce(x.description, '') is distinct from coalesce(btrim(l->>'description'), '')
         or (oid is not null and x.objective_id is distinct from oid) then
        ops := ops || jsonb_build_object('op', 'update', 'entity', 'lae', 'id', x.id, 'before', x.name, 'after', btrim(l->>'name'));
      else
        ops := ops || jsonb_build_object('op', 'same', 'entity', 'lae', 'id', x.id, 'after', x.name);
      end if;
    else
      ops := ops || jsonb_build_object('op', 'create', 'entity', 'lae', 'after', btrim(l->>'name'));
    end if;
  end loop;
  -- Lo que existe en el portal y no viene en el Blueprint se conserva (nunca se borra desde consultoría).
  for x in select id, name, objective_id from metis.laes where tenant_id = p_tenant and not (id = any(ids))
           and (oid is null or objective_id = oid) order by sort_order, created_at loop
    ops := ops || jsonb_build_object('op', 'keep', 'entity', 'lae', 'id', x.id, 'after', x.name);
  end loop;
  if oid is null then
    for o in select id, name from metis.objectives where tenant_id = p_tenant order by sort_order, created_at loop
      ops := ops || jsonb_build_object('op', 'keep', 'entity', 'mega', 'id', o.id, 'after', o.name);
    end loop;
  end if;
  return ops;
end $$;
revoke all on function metis.cw_blueprint_ops(uuid, jsonb) from public, anon, authenticated;

-- ----------------------------------------------------- ciclo de versiones ---
create or replace function metis.cw_new_version(p_deliverable uuid)
returns uuid language plpgsql security definer set search_path = metis, public as $$
declare d record; last record; v_id uuid;
begin
  select * into d from metis.cw_deliverables where id = p_deliverable for update;
  if d.id is null or not metis.cw_can_work(d.engagement_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into last from metis.cw_versions where deliverable_id = d.id order by n desc limit 1;
  if last.status = 'draft' then raise exception 'VERSION: ya hay un borrador abierto (versión %)', last.n using errcode = 'P0001'; end if;
  -- Una versión enviada o aprobada que no llegó a publicarse queda sustituida: su aprobación ya no sirve para publicar.
  update metis.cw_versions set status = 'superseded'
    where deliverable_id = d.id and status in ('in_review','changes','approved');
  insert into metis.cw_versions (deliverable_id, engagement_id, tenant_id, n, content, status, created_by)
  values (d.id, d.engagement_id, d.tenant_id, last.n + 1, last.content, 'draft', auth.uid())
  returning id into v_id;
  insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
  values (d.engagement_id, d.tenant_id, auth.uid(), 'version:new', jsonb_build_object('deliverable_id', d.id, 'n', last.n + 1));
  return v_id;
end $$;

create or replace function metis.cw_submit(p_version uuid)
returns jsonb language plpgsql security definer set search_path = metis, public as $$
declare v record; d record; errs text[] := '{}'; c jsonb; f record; ev jsonb; n_priv int;
begin
  select * into v from metis.cw_versions where id = p_version for update;
  if v.id is null or not metis.cw_can_work(v.engagement_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into d from metis.cw_deliverables where id = v.deliverable_id;
  if v.status <> 'draft' then raise exception 'VERSION: sólo un borrador se envía a validación' using errcode = 'P0001'; end if;
  if exists (select 1 from metis.cw_versions where deliverable_id = v.deliverable_id and n > v.n) then
    raise exception 'VERSION: hay una versión más nueva' using errcode = 'P0001';
  end if;
  c := v.content;
  if d.kind = 'blueprint' then
    errs := metis.cw_blueprint_errors(v.tenant_id, c);
  elsif d.kind = 'diagnosis' then
    -- Cada hallazgo incluido debe tener evidencia (criterio de aceptación de Discover).
    if not exists (select 1 from metis.cw_findings where engagement_id = v.engagement_id and included) then
      errs := errs || 'El diagnóstico no tiene hallazgos'::text;
    end if;
    for f in select * from metis.cw_findings x where x.engagement_id = v.engagement_id and x.included
             and not exists (select 1 from metis.cw_finding_evidence fe where fe.finding_id = x.id) loop
      errs := errs || ('Hallazgo sin evidencia: ' || f.statement)::text;
    end loop;
    if errs = '{}' then
      -- Se congela lo que verá el aprobador: hallazgos con su evidencia compartida; la privada sólo se cuenta.
      c := c || jsonb_build_object('findings', coalesce((
        select jsonb_agg(jsonb_build_object(
          'statement', x.statement, 'dimension', x.dimension, 'kind', x.kind, 'impact', x.impact, 'priority', x.priority,
          'uncertainty', x.uncertainty,
          'evidence', coalesce((select jsonb_agg(jsonb_build_object('kind', e.kind, 'title', e.title, 'body', e.body, 'source', e.source, 'url', e.url) order by e.created_at)
                                from metis.cw_finding_evidence fe join metis.cw_evidence e on e.id = fe.evidence_id
                                where fe.finding_id = x.id and e.visibility = 'shared'), '[]'::jsonb),
          'private_evidence', (select count(*) from metis.cw_finding_evidence fe join metis.cw_evidence e on e.id = fe.evidence_id
                               where fe.finding_id = x.id and e.visibility = 'private'))
          order by x.priority, x.created_at)
        from metis.cw_findings x where x.engagement_id = v.engagement_id and x.included), '[]'::jsonb));
    end if;
  else
    if btrim(coalesce(c->>'body', '')) = '' then errs := errs || 'El entregable está vacío'::text; end if;
  end if;
  if array_length(errs, 1) > 0 then
    raise exception 'VALIDACION: %', array_to_string(errs, ' · ') using errcode = 'P0001';
  end if;
  update metis.cw_versions set status = 'in_review', content = c, submitted_by = auth.uid(), submitted_at = now(),
         base_snapshot = case when d.kind = 'blueprint' then metis.cw_official_snapshot(v.tenant_id) else null end
   where id = v.id;
  insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
  values (v.engagement_id, v.tenant_id, auth.uid(), 'version:submit', jsonb_build_object('deliverable_id', d.id, 'n', v.n));
  return jsonb_build_object('ok', true, 'n', v.n);
end $$;

create or replace function metis.cw_review(p_version uuid, p_decision text, p_comment text default null)
returns jsonb language plpgsql security definer set search_path = metis, public as $$
declare v record;
begin
  if p_decision not in ('approved','changes') then raise exception 'VALIDACION: decisión inválida' using errcode = 'P0001'; end if;
  select * into v from metis.cw_versions where id = p_version for update;
  if v.id is null or not metis.cw_is_approver(v.engagement_id, v.deliverable_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v.status <> 'in_review' then raise exception 'VERSION: esta versión ya no está por validar' using errcode = 'P0001'; end if;
  if v.submitted_by = auth.uid() then raise exception 'VERSION: quien envía una versión no puede validarla' using errcode = '42501'; end if;
  if p_decision = 'changes' and btrim(coalesce(p_comment, '')) = '' then
    raise exception 'VALIDACION: explica qué cambios pides' using errcode = 'P0001';
  end if;
  insert into metis.cw_reviews (version_id, tenant_id, reviewer_id, decision, comment)
  values (v.id, v.tenant_id, auth.uid(), p_decision, nullif(btrim(coalesce(p_comment, '')), ''));
  update metis.cw_versions set status = p_decision where id = v.id;
  insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
  values (v.engagement_id, v.tenant_id, auth.uid(), 'version:' || p_decision, jsonb_build_object('deliverable_id', v.deliverable_id, 'n', v.n));
  return jsonb_build_object('ok', true, 'status', p_decision);
end $$;

-- Vista previa de la publicación (no escribe).
create or replace function metis.cw_plan(p_version uuid)
returns jsonb language plpgsql stable security definer set search_path = metis, public as $$
declare v record; d record;
begin
  select * into v from metis.cw_versions where id = p_version;
  if v.id is null or not (metis.cw_can_work(v.engagement_id) or (v.status <> 'draft' and metis.cw_is_approver(v.engagement_id, v.deliverable_id))) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into d from metis.cw_deliverables where id = v.deliverable_id;
  if d.kind <> 'blueprint' then
    return jsonb_build_object('kind', d.kind, 'ops', '[]'::jsonb, 'conflict', false, 'errors', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'kind', d.kind,
    'errors', to_jsonb(metis.cw_blueprint_errors(v.tenant_id, v.content)),
    'ops', case when cardinality(metis.cw_blueprint_errors(v.tenant_id, v.content)) = 0 then metis.cw_blueprint_ops(v.tenant_id, v.content) else '[]'::jsonb end,
    'conflict', v.base_snapshot is not null and v.base_snapshot is distinct from metis.cw_official_snapshot(v.tenant_id));
end $$;

create or replace function metis.cw_publish(p_version uuid)
returns jsonb language plpgsql security definer set search_path = metis, public as $$
declare v record; d record; pub record; ops jsonb; op jsonb; c jsonb; m_id uuid; l jsonb; i int := 0; errs text[];
begin
  select * into v from metis.cw_versions where id = p_version;
  if v.id is null then raise exception 'forbidden' using errcode = '42501'; end if;
  -- Un solo publicador a la vez por entregable.
  select * into d from metis.cw_deliverables where id = v.deliverable_id for update;
  if not metis.cw_can_publish(v.engagement_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  -- Idempotente: si ya se publicó, se regresa lo mismo sin tocar nada.
  select * into pub from metis.cw_publications where version_id = v.id;
  if pub.id is not null then
    return jsonb_build_object('ok', true, 'already', true, 'publication_id', pub.id, 'changes', pub.changes);
  end if;
  select * into v from metis.cw_versions where id = p_version for update;
  if v.status <> 'approved' then raise exception 'VERSION: sólo se publica una versión aprobada' using errcode = 'P0001'; end if;
  if exists (select 1 from metis.cw_versions where deliverable_id = v.deliverable_id and n > v.n) then
    raise exception 'VERSION: hay una versión más nueva; la aprobación de ésta ya no sirve' using errcode = 'P0001';
  end if;
  c := v.content;
  ops := '[]'::jsonb;
  if d.kind = 'blueprint' then
    errs := metis.cw_blueprint_errors(v.tenant_id, c);
    if cardinality(errs) > 0 then raise exception 'VALIDACION: %', array_to_string(errs, ' · ') using errcode = 'P0001'; end if;
    if v.base_snapshot is distinct from metis.cw_official_snapshot(v.tenant_id) then
      raise exception 'CONFLICTO: la estrategia del portal cambió después de enviar esta versión; crea una versión nueva para revisar los cambios' using errcode = 'P0001';
    end if;
    ops := metis.cw_blueprint_ops(v.tenant_id, c);
    m_id := nullif(c->'mega'->>'official_id', '')::uuid;
    if m_id is null then
      insert into metis.objectives (tenant_id, name, horizon, description, sort_order)
      values (v.tenant_id, btrim(c->'mega'->>'name'), (c->'mega'->>'horizon')::int, nullif(btrim(coalesce(c->'mega'->>'description', '')), ''),
              coalesce((select max(sort_order) + 1 from metis.objectives where tenant_id = v.tenant_id), 0))
      returning id into m_id;
    else
      update metis.objectives set name = btrim(c->'mega'->>'name'), horizon = (c->'mega'->>'horizon')::int,
             description = nullif(btrim(coalesce(c->'mega'->>'description', '')), '')
       where id = m_id and tenant_id = v.tenant_id
         and (name, horizon, coalesce(description, '')) is distinct from (btrim(c->'mega'->>'name'), (c->'mega'->>'horizon')::int, coalesce(nullif(btrim(coalesce(c->'mega'->>'description', '')), ''), ''));
    end if;
    for l in select * from jsonb_array_elements(c->'laes') loop
      i := i + 1;
      if nullif(l->>'official_id', '') is null then
        insert into metis.laes (tenant_id, objective_id, name, description, sort_order)
        values (v.tenant_id, m_id, btrim(l->>'name'), nullif(btrim(coalesce(l->>'description', '')), ''), i);
      else
        update metis.laes set name = btrim(l->>'name'), description = nullif(btrim(coalesce(l->>'description', '')), ''), objective_id = m_id
         where id = (l->>'official_id')::uuid and tenant_id = v.tenant_id
           and (name, coalesce(description, ''), objective_id) is distinct from (btrim(l->>'name'), coalesce(nullif(btrim(coalesce(l->>'description', '')), ''), ''), m_id);
      end if;
    end loop;
  end if;
  insert into metis.cw_publications (version_id, deliverable_id, engagement_id, tenant_id, published_by, changes)
  values (v.id, d.id, v.engagement_id, v.tenant_id, auth.uid(), ops)
  returning * into pub;
  update metis.cw_versions set status = 'superseded' where deliverable_id = d.id and status = 'published';
  update metis.cw_versions set status = 'published' where id = v.id;
  update metis.cw_deliverables set published_version = v.n, updated_at = now() where id = d.id;
  insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
  values (v.engagement_id, v.tenant_id, auth.uid(), 'version:publish', jsonb_build_object('deliverable_id', d.id, 'n', v.n, 'ops', jsonb_array_length(ops)));
  return jsonb_build_object('ok', true, 'already', false, 'publication_id', pub.id, 'changes', ops);
end $$;

-- ------------------------------------------------------ lecturas de apoyo ---
create or replace function metis.cw_portfolio()
returns table (engagement_id uuid, tenant_id uuid, tenant_name text, name text, kind text, status text, stages jsonb,
               lead_id uuid, lead_name text, my_role text, in_review bigint, changes bigint, last_move timestamptz)
language plpgsql stable security definer set search_path = metis, public as $$
begin
  if not metis.cw_is_consultant() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select e.id, e.tenant_id, t.name, e.name, e.kind, e.status, e.stages,
           la.user_id, lp.full_name,
           case when metis.is_platform_admin() and ma.role is null then 'admin' else ma.role end,
           (select count(*) from metis.cw_versions v where v.engagement_id = e.id and v.status = 'in_review'),
           (select count(*) from metis.cw_versions v where v.engagement_id = e.id and v.status = 'changes'),
           greatest(e.updated_at, (select max(a.at) from metis.cw_audit a where a.engagement_id = e.id),
                    (select max(x.updated_at) from metis.cw_activities x where x.engagement_id = e.id))
    from metis.cw_engagements e
    join metis.tenants t on t.id = e.tenant_id
    left join metis.cw_assignments la on la.engagement_id = e.id and la.role = 'lead'
    left join metis.profiles lp on lp.id = la.user_id
    left join metis.cw_assignments ma on ma.engagement_id = e.id and ma.user_id = auth.uid()
    where metis.cw_can_work(e.id)
    order by e.status, e.updated_at desc;
end $$;

-- Equipo, personas del cliente y aprobadores de un encargo (sólo para quien trabaja en él).
create or replace function metis.cw_engagement_people(p_eng uuid)
returns jsonb language plpgsql stable security definer set search_path = metis, public as $$
declare e record;
begin
  if not metis.cw_can_work(p_eng) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into e from metis.cw_engagements where id = p_eng;
  return jsonb_build_object(
    'tenant_name', (select name from metis.tenants where id = e.tenant_id),
    'team', coalesce((select jsonb_agg(jsonb_build_object('user_id', a.user_id, 'name', p.full_name, 'email', p.email, 'role', a.role,
                                                         'can_publish', a.can_publish and c.can_publish, 'active', c.active) order by a.role desc, p.full_name)
                      from metis.cw_assignments a join metis.profiles p on p.id = a.user_id join metis.cw_consultants c on c.user_id = a.user_id
                      where a.engagement_id = p_eng), '[]'::jsonb),
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'name', p.full_name, 'email', p.email, 'role', m.role, 'title', m.title) order by p.full_name)
                         from metis.memberships m join metis.profiles p on p.id = m.user_id
                         where m.tenant_id = e.tenant_id and m.active
                           and not exists (select 1 from metis.platform_admins pa where pa.user_id = m.user_id)), '[]'::jsonb),
    'approvers', coalesce((select jsonb_agg(jsonb_build_object('id', ap.id, 'user_id', ap.user_id, 'name', p.full_name, 'deliverable_id', ap.deliverable_id) order by p.full_name)
                           from metis.cw_approvers ap join metis.profiles p on p.id = ap.user_id where ap.engagement_id = p_eng), '[]'::jsonb),
    'me', jsonb_build_object('lead', metis.cw_is_lead(p_eng), 'can_publish', metis.cw_can_publish(p_eng), 'platform_admin', metis.is_platform_admin()));
end $$;

-- Validaciones pendientes de la persona (lado cliente).
create or replace function metis.cw_my_reviews()
returns table (version_id uuid, n int, status text, deliverable_id uuid, title text, kind text, engagement_id uuid,
               engagement_name text, tenant_name text, submitted_at timestamptz)
language sql stable security definer set search_path = metis, public as $$
  select v.id, v.n, v.status, d.id, d.title, d.kind, e.id, e.name, t.name, v.submitted_at
  from metis.cw_versions v
  join metis.cw_deliverables d on d.id = v.deliverable_id
  join metis.cw_engagements e on e.id = v.engagement_id
  join metis.tenants t on t.id = e.tenant_id
  where v.status in ('in_review','changes','approved','published')
    and metis.cw_is_approver(e.id, d.id)
  order by (v.status = 'in_review') desc, v.submitted_at desc nulls last
  limit 100;
$$;

-- Administración de consultores (sólo el administrador métis).
create or replace function metis.cw_add_consultant(p_email text, p_can_publish boolean default false)
returns uuid language plpgsql security definer set search_path = metis, public as $$
declare v_id uuid;
begin
  if not metis.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select id into v_id from metis.profiles where lower(email) = lower(btrim(p_email)) limit 1;
  if v_id is null then raise exception 'NO_CUENTA: esa persona todavía no tiene cuenta en métis; pídele que entre una vez con su correo' using errcode = 'P0001'; end if;
  insert into metis.cw_consultants (user_id, active, can_publish, created_by)
  values (v_id, true, coalesce(p_can_publish, false), auth.uid())
  on conflict (user_id) do update set active = true, can_publish = excluded.can_publish;
  return v_id;
end $$;

create or replace function metis.cw_consultant_list()
returns table (user_id uuid, name text, email text, active boolean, can_publish boolean, engagements bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = metis, public as $$
begin
  if not metis.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select c.user_id, p.full_name, p.email, c.active, c.can_publish,
           (select count(*) from metis.cw_assignments a where a.user_id = c.user_id), c.created_at
    from metis.cw_consultants c join metis.profiles p on p.id = c.user_id
    order by c.active desc, p.full_name;
end $$;

-- ---------------------------------------------------------------- grants ---
do $$
declare t text;
begin
  foreach t in array array['cw_consultants','cw_engagements','cw_assignments','cw_activities','cw_evidence','cw_notes',
                           'cw_info_requests','cw_interviews','cw_findings','cw_finding_evidence','cw_index_responses',
                           'cw_decisions','cw_deliverables','cw_approvers','cw_versions','cw_reviews','cw_publications','cw_audit',
                           'cw_opportunities','cw_experiments']
  loop
    execute format('revoke all on metis.%I from anon', t);
    execute format('grant select, insert, update, delete on metis.%I to authenticated', t);
    execute format('grant all on metis.%I to service_role', t);
  end loop;
end $$;
-- Reseñas, publicaciones y bitácora sólo se escriben desde las funciones.
revoke insert, update, delete on metis.cw_reviews, metis.cw_publications, metis.cw_audit from authenticated;
revoke insert, delete on metis.cw_versions from authenticated;
grant usage on sequence metis.cw_audit_id_seq to service_role;

do $$
declare f text;
begin
  foreach f in array array['metis.cw_is_consultant()','metis.cw_can_work(uuid)','metis.cw_is_lead(uuid)','metis.cw_can_publish(uuid)',
                           'metis.cw_is_approver(uuid, uuid)','metis.cw_official_strategy(uuid)','metis.cw_new_version(uuid)',
                           'metis.cw_submit(uuid)','metis.cw_review(uuid, text, text)','metis.cw_plan(uuid)','metis.cw_publish(uuid)',
                           'metis.cw_portfolio()','metis.cw_engagement_people(uuid)','metis.cw_my_reviews()',
                           'metis.cw_add_consultant(text, boolean)','metis.cw_consultant_list()']
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;
