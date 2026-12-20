-- =============================================================================
-- METIS · 0038 · Presentaciones D4: pitch y propuesta comercial, enlace con vencimiento y Métis Intelligence
--
-- 1) Versiones guardadas del pitch y de la propuesta de un prospecto (metis.prospect_decks). Cada versión es una
--    fotografía de la ficha con su fecha de corte: no lleva el correo ni las notas internas. Sobre ella el equipo
--    ajusta textos, orden, láminas ocultas, notas del presentador y (en la propuesta) etapas y siguientes pasos.
--    Sin precios. Sólo el administrador métis las ve y las cambia, como los prospectos (0033).
-- 2) Enlace con vencimiento sólo para pitches comerciales (decisión 4): sólo de una versión marcada como revisada,
--    de 1 a 30 días, se puede revocar, cuenta las visitas. El enlace se entrega una sola vez; la base guarda sólo su
--    huella (sha256). Quien lo abre ve esa versión y nada más: ni notas del presentador ni otras versiones.
-- 3) Métis Intelligence en presentaciones (doc 07 §4): propone narrativa, orden, textos y notas del presentador por
--    audiencia. Sólo corre cuando alguien la pide, sólo sobre borradores y su resultado se guarda aparte: nada cambia
--    hasta que una persona lo aplica y lo revisa. Mismos candados que P2: interruptor global, tope global, máximo
--    diario por persona y una consulta a la vez. Para encargos: autorización y tope de la empresa (0037). Para
--    prospectos: interruptor y tope propios del equipo métis (arrancan apagado y en 20 USD).
-- 4) Notas del presentador para las presentaciones de encargos (cw_deck_notes): internas del equipo, el cliente no
--    las ve.
--
-- No modifica tablas existentes (sólo suma y resta en cw_ai_usage con los alcances que ya existen).
-- Reversa: docs/sql/0038_revertir.sql. Idempotente.
-- =============================================================================

-- --------------------------------------------------------------- tablas ---
create table if not exists metis.prospect_decks (
  id          uuid primary key default gen_random_uuid(),
  prospect_id uuid not null references metis.prospects(id) on delete cascade,
  kind        text not null check (kind in ('pitch','proposal')),
  n           int not null check (n >= 1),
  title       text not null check (char_length(btrim(title)) between 1 and 200),
  lang        text not null check (lang in ('es','en')),
  cutoff      timestamptz not null default now(),
  snapshot    jsonb not null check (jsonb_typeof(snapshot) = 'object' and pg_column_size(snapshot) < 100000),
  proposal    jsonb not null default '{}'::jsonb check (jsonb_typeof(proposal) = 'object'),
  edits       jsonb not null default '{}'::jsonb check (jsonb_typeof(edits) = 'object'),
  notes       jsonb not null default '{}'::jsonb check (jsonb_typeof(notes) = 'object'),
  audience    text check (audience in ('board','ceo','managers')),
  status      text not null default 'draft' check (status in ('draft','ready')),
  created_by  uuid references metis.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  edited_by   uuid references metis.profiles(id) on delete set null,
  edited_at   timestamptz,
  reviewed_by uuid references metis.profiles(id) on delete set null,
  reviewed_at timestamptz,
  unique (prospect_id, kind, n)
);
create index if not exists prospect_decks_prospect_idx on metis.prospect_decks (prospect_id, created_at desc);

create table if not exists metis.prospect_deck_links (
  id             uuid primary key default gen_random_uuid(),
  deck_id        uuid not null references metis.prospect_decks(id) on delete cascade,
  token_hash     text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  label          text check (label is null or char_length(label) <= 120),
  expires_at     timestamptz not null,
  revoked_at     timestamptz,
  views          int not null default 0,
  last_viewed_at timestamptz,
  created_by     uuid references metis.profiles(id) on delete set null,
  created_at     timestamptz not null default now()
);
create index if not exists prospect_deck_links_deck_idx on metis.prospect_deck_links (deck_id);

create table if not exists metis.prospect_deck_log (
  id          bigserial primary key,
  deck_id     uuid,
  prospect_id uuid,
  actor_id    uuid,
  action      text not null,
  detail      jsonb,
  at          timestamptz not null default now()
);
create index if not exists prospect_deck_log_prospect_idx on metis.prospect_deck_log (prospect_id, at desc);

create table if not exists metis.cw_deck_notes (
  deck_id       uuid primary key references metis.cw_decks(id) on delete cascade,
  engagement_id uuid not null references metis.cw_engagements(id) on delete cascade,
  notes         jsonb not null default '{}'::jsonb check (jsonb_typeof(notes) = 'object'),
  updated_by    uuid references metis.profiles(id) on delete set null,
  updated_at    timestamptz not null default now()
);

create table if not exists metis.deck_ai_settings (
  id               int primary key default 1 check (id = 1),
  prospect_enabled boolean not null default false,
  prospect_cap_usd numeric(10,2) not null default 20 check (prospect_cap_usd between 0 and 1000),
  updated_by       uuid references metis.profiles(id) on delete set null,
  updated_at       timestamptz not null default now()
);
insert into metis.deck_ai_settings (id) values (1) on conflict (id) do nothing;

create table if not exists metis.deck_ai_runs (
  id               uuid primary key default gen_random_uuid(),
  prospect_deck_id uuid references metis.prospect_decks(id) on delete cascade,
  cw_deck_id       uuid references metis.cw_decks(id) on delete cascade,
  engagement_id    uuid references metis.cw_engagements(id) on delete cascade,
  tenant_id        uuid references metis.tenants(id) on delete cascade,
  user_id          uuid references metis.profiles(id) on delete set null,
  audience         text not null check (audience in ('board','ceo','managers')),
  model            text not null,
  prompt_version   text check (prompt_version is null or char_length(prompt_version) <= 40),
  status           text not null default 'running' check (status in ('running','ok','error')),
  result           jsonb check (result is null or (jsonb_typeof(result) = 'object' and pg_column_size(result) < 200000)),
  est_usd          numeric(12,6) not null default 0,
  cost_usd         numeric(12,6),
  input_tokens     int,
  output_tokens    int,
  latency_ms       int,
  error            text check (error is null or char_length(error) <= 300),
  decision         text check (decision in ('applied','discarded')),
  decided_by       uuid references metis.profiles(id) on delete set null,
  decided_at       timestamptz,
  period           text not null,
  created_at       timestamptz not null default now(),
  finished_at      timestamptz,
  check ((prospect_deck_id is not null and cw_deck_id is null and engagement_id is null and tenant_id is null)
      or (prospect_deck_id is null and cw_deck_id is not null and engagement_id is not null and tenant_id is not null))
);
create index if not exists deck_ai_runs_pdeck_idx on metis.deck_ai_runs (prospect_deck_id, created_at desc);
create index if not exists deck_ai_runs_cwdeck_idx on metis.deck_ai_runs (cw_deck_id, created_at desc);
create index if not exists deck_ai_runs_user_idx on metis.deck_ai_runs (user_id, created_at desc);

-- ------------------------------------------------------------------ RLS ---
alter table metis.prospect_decks enable row level security;
alter table metis.prospect_deck_links enable row level security;
alter table metis.prospect_deck_log enable row level security;
alter table metis.cw_deck_notes enable row level security;
alter table metis.deck_ai_settings enable row level security;
alter table metis.deck_ai_runs enable row level security;

drop policy if exists prospect_decks_read on metis.prospect_decks;
create policy prospect_decks_read on metis.prospect_decks for select using (metis.is_platform_admin());
-- Sólo se borra un borrador. Lo revisado (y lo que pudo salir por enlace) se conserva.
drop policy if exists prospect_decks_delete on metis.prospect_decks;
create policy prospect_decks_delete on metis.prospect_decks for delete using (metis.is_platform_admin() and status = 'draft');
drop policy if exists prospect_deck_links_read on metis.prospect_deck_links;
create policy prospect_deck_links_read on metis.prospect_deck_links for select using (metis.is_platform_admin());
drop policy if exists prospect_deck_log_read on metis.prospect_deck_log;
create policy prospect_deck_log_read on metis.prospect_deck_log for select using (metis.is_platform_admin());
drop policy if exists cw_deck_notes_read on metis.cw_deck_notes;
create policy cw_deck_notes_read on metis.cw_deck_notes for select using (metis.cw_can_work(engagement_id));
drop policy if exists deck_ai_settings_read on metis.deck_ai_settings;
create policy deck_ai_settings_read on metis.deck_ai_settings for select using (metis.is_platform_admin());
drop policy if exists deck_ai_runs_read on metis.deck_ai_runs;
create policy deck_ai_runs_read on metis.deck_ai_runs for select using (
  (prospect_deck_id is not null and metis.is_platform_admin()) or (engagement_id is not null and metis.cw_can_work(engagement_id)));

revoke all on metis.prospect_decks, metis.prospect_deck_links, metis.prospect_deck_log, metis.cw_deck_notes,
              metis.deck_ai_settings, metis.deck_ai_runs from public, anon, authenticated;
grant select on metis.prospect_decks, metis.prospect_deck_links, metis.prospect_deck_log, metis.cw_deck_notes,
               metis.deck_ai_settings, metis.deck_ai_runs to authenticated;
grant delete on metis.prospect_decks to authenticated;
grant all on metis.prospect_decks, metis.prospect_deck_links, metis.prospect_deck_log, metis.cw_deck_notes,
             metis.deck_ai_settings, metis.deck_ai_runs to service_role;
grant usage on sequence metis.prospect_deck_log_id_seq to service_role;

-- ---------------------------------------------------------- validaciones ---
-- Notas del presentador: { "<clave de lámina>": "texto" }, hasta 1000 caracteres por lámina.
create or replace function metis.deck_notes_errors(e jsonb)
returns text[] language plpgsql immutable set search_path = metis, public as $$
declare errs text[] := '{}'; k text; v jsonb;
begin
  if e is null or jsonb_typeof(e) <> 'object' then return array['Las notas no tienen la forma esperada']; end if;
  if length(e::text) > 60000 then errs := errs || 'Las notas son demasiado largas'::text; end if;
  if (select count(*) from jsonb_object_keys(e)) > 80 then errs := errs || 'Demasiadas notas'::text; end if;
  for k, v in select * from jsonb_each(e) loop
    if char_length(k) not between 1 and 60 then errs := errs || 'Clave de lámina inválida en las notas'::text; exit; end if;
    if jsonb_typeof(v) <> 'string' then errs := errs || 'Cada nota debe ser texto'::text; exit; end if;
    if char_length(v #>> '{}') > 1000 then errs := errs || ('Nota demasiado larga en ' || left(k, 40))::text; end if;
  end loop;
  return errs;
end $$;

-- Alcance de la propuesta: etapas (Discover…Evolve) y hasta 6 siguientes pasos. Sin precios.
create or replace function metis.pd_proposal_errors(e jsonb)
returns text[] language plpgsql immutable set search_path = metis, public as $$
declare errs text[] := '{}'; k text; x jsonb;
begin
  if e is null or jsonb_typeof(e) <> 'object' then return array['El alcance no tiene la forma esperada']; end if;
  for k in select jsonb_object_keys(e) loop
    if k not in ('stages','steps') then errs := errs || ('Campo no permitido en el alcance: ' || left(k, 40))::text; end if;
  end loop;
  if e ? 'stages' then
    if jsonb_typeof(e->'stages') <> 'array' or jsonb_array_length(e->'stages') > 5 then errs := errs || 'Etapas inválidas'::text;
    else
      for x in select * from jsonb_array_elements(e->'stages') loop
        if jsonb_typeof(x) <> 'string' or (x #>> '{}') not in ('discover','design','align','execute','evolve') then
          errs := errs || 'Etapa desconocida en el alcance'::text; exit;
        end if;
      end loop;
      if (select count(distinct v) from jsonb_array_elements_text(e->'stages') v) <> jsonb_array_length(e->'stages') then
        errs := errs || 'Etapa repetida en el alcance'::text;
      end if;
    end if;
  end if;
  if e ? 'steps' then
    if jsonb_typeof(e->'steps') <> 'array' or jsonb_array_length(e->'steps') > 6 then errs := errs || 'Máximo 6 siguientes pasos'::text;
    else
      for x in select * from jsonb_array_elements(e->'steps') loop
        if jsonb_typeof(x) <> 'string' or char_length(btrim(x #>> '{}')) not between 1 and 200 then
          errs := errs || 'Cada siguiente paso lleva de 1 a 200 caracteres'::text; exit;
        end if;
      end loop;
    end if;
  end if;
  return errs;
end $$;
revoke all on function metis.deck_notes_errors(jsonb) from public, anon, authenticated;
revoke all on function metis.pd_proposal_errors(jsonb) from public, anon, authenticated;

-- ------------------------------------------------- versiones de prospecto ---
create or replace function metis.pd_log(p_deck uuid, p_prospect uuid, p_action text, p_detail jsonb default null)
returns void language sql security definer set search_path = metis, public as $$
  insert into metis.prospect_deck_log (deck_id, prospect_id, actor_id, action, detail) values (p_deck, p_prospect, auth.uid(), p_action, p_detail);
$$;
revoke all on function metis.pd_log(uuid, uuid, text, jsonb) from public, anon, authenticated;

-- Crea una versión con la ficha de hoy. La fotografía NO lleva el correo, el consentimiento ni las notas internas.
create or replace function metis.pd_create(p_prospect uuid, p_kind text)
returns uuid language plpgsql security definer set search_path = metis, public as $$
declare p metis.prospects; v_n int; v_id uuid; snap jsonb;
begin
  if auth.uid() is null or not metis.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_kind is null or p_kind not in ('pitch','proposal') then raise exception 'VALIDACION: tipo de presentación inválido' using errcode = 'P0001'; end if;
  select * into p from metis.prospects where id = p_prospect for update;
  if p.id is null then raise exception 'VALIDACION: el prospecto no existe' using errcode = 'P0001'; end if;
  snap := jsonb_build_object(
    'id', p.id, 'source', p.source, 'company', p.company, 'contact_name', p.contact_name, 'contact_title', p.contact_title,
    'industry', p.industry, 'size', p.size, 'city', p.city, 'lang', p.lang, 'context', p.context, 'needs', p.needs, 'goals', p.goals,
    'index_score', p.index_score, 'index_dims', p.index_dims, 'index_version', p.index_version, 'index_at', p.index_at,
    'index_retakes', p.index_retakes, 'index_prev', p.index_prev);
  select coalesce(max(n), 0) + 1 into v_n from metis.prospect_decks where prospect_id = p.id and kind = p_kind;
  insert into metis.prospect_decks (prospect_id, kind, n, title, lang, snapshot, created_by)
  values (p.id, p_kind, v_n,
          left((case when p_kind = 'pitch' then 'Pitch' when p.lang = 'en' then 'Proposal' else 'Propuesta' end) || ' · ' || btrim(p.company), 200),
          p.lang, snap, auth.uid())
  returning id into v_id;
  perform metis.pd_log(v_id, p.id, 'deck:create', jsonb_build_object('kind', p_kind, 'n', v_n));
  return v_id;
end $$;

-- Guarda un borrador: textos/orden/ocultas, notas del presentador, audiencia y (propuesta) alcance.
create or replace function metis.pd_save(p_deck uuid, p_edits jsonb, p_notes jsonb, p_audience text default null, p_proposal jsonb default null)
returns jsonb language plpgsql security definer set search_path = metis, public as $$
declare d metis.prospect_decks; errs text[];
begin
  if auth.uid() is null or not metis.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into d from metis.prospect_decks where id = p_deck for update;
  if d.id is null then raise exception 'VALIDACION: la versión no existe' using errcode = 'P0001'; end if;
  if d.status <> 'draft' then raise exception 'VERSION: sólo se edita un borrador; duplica esta versión para cambiarla' using errcode = 'P0001'; end if;
  if p_audience is not null and p_audience not in ('board','ceo','managers') then raise exception 'VALIDACION: audiencia inválida' using errcode = 'P0001'; end if;
  errs := metis.cw_deck_edits_errors(coalesce(p_edits, '{}'::jsonb)) || metis.deck_notes_errors(coalesce(p_notes, '{}'::jsonb));
  if p_proposal is not null then
    if d.kind <> 'proposal' and p_proposal <> '{}'::jsonb then errs := errs || 'Sólo la propuesta lleva alcance'::text; end if;
    errs := errs || metis.pd_proposal_errors(p_proposal);
  end if;
  if array_length(errs, 1) > 0 then raise exception 'VALIDACION: %', array_to_string(errs, ' · ') using errcode = 'P0001'; end if;
  update metis.prospect_decks set edits = coalesce(p_edits, '{}'::jsonb), notes = coalesce(p_notes, '{}'::jsonb), audience = p_audience,
         proposal = coalesce(p_proposal, proposal), edited_by = auth.uid(), edited_at = now()
   where id = d.id;
  perform metis.pd_log(d.id, d.prospect_id, 'deck:save', jsonb_build_object('kind', d.kind, 'n', d.n));
  return jsonb_build_object('ok', true);
end $$;

-- Duplica: la versión siguiente con la misma fotografía y ajustes, como borrador.
create or replace function metis.pd_duplicate(p_deck uuid)
returns uuid language plpgsql security definer set search_path = metis, public as $$
declare d metis.prospect_decks; v_n int; v_id uuid;
begin
  if auth.uid() is null or not metis.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into d from metis.prospect_decks where id = p_deck;
  if d.id is null then raise exception 'VALIDACION: la versión no existe' using errcode = 'P0001'; end if;
  perform 1 from metis.prospects where id = d.prospect_id for update;
  select coalesce(max(n), 0) + 1 into v_n from metis.prospect_decks where prospect_id = d.prospect_id and kind = d.kind;
  insert into metis.prospect_decks (prospect_id, kind, n, title, lang, cutoff, snapshot, proposal, edits, notes, audience, created_by)
  values (d.prospect_id, d.kind, v_n, d.title, d.lang, d.cutoff, d.snapshot, d.proposal, d.edits, d.notes, d.audience, auth.uid())
  returning id into v_id;
  perform metis.pd_log(v_id, d.prospect_id, 'deck:duplicate', jsonb_build_object('kind', d.kind, 'n', v_n, 'from_n', d.n));
  return v_id;
end $$;

-- Una persona revisó la versión completa: queda fija y ya se puede compartir por enlace.
create or replace function metis.pd_ready(p_deck uuid)
returns jsonb language plpgsql security definer set search_path = metis, public as $$
declare d metis.prospect_decks;
begin
  if auth.uid() is null or not metis.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into d from metis.prospect_decks where id = p_deck for update;
  if d.id is null then raise exception 'VALIDACION: la versión no existe' using errcode = 'P0001'; end if;
  if d.status <> 'draft' then raise exception 'VERSION: esta versión ya está revisada' using errcode = 'P0001'; end if;
  if exists (select 1 from metis.deck_ai_runs where prospect_deck_id = d.id and status = 'running') then
    raise exception 'VERSION: espera a que termine la consulta de IA antes de marcarla como revisada' using errcode = 'P0001';
  end if;
  update metis.prospect_decks set status = 'ready', reviewed_by = auth.uid(), reviewed_at = now() where id = d.id;
  perform metis.pd_log(d.id, d.prospect_id, 'deck:ready', jsonb_build_object('kind', d.kind, 'n', d.n));
  return jsonb_build_object('ok', true, 'status', 'ready');
end $$;

-- ------------------------------------------------------------- enlaces ---
-- Crea un enlace con vencimiento. Regresa el token UNA sola vez; la base sólo guarda su huella.
create or replace function metis.pd_link_create(p_deck uuid, p_days int default 14, p_label text default null)
returns jsonb language plpgsql security definer set search_path = metis, public as $$
declare d metis.prospect_decks; tok text; v_id uuid; v_exp timestamptz;
begin
  if auth.uid() is null or not metis.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into d from metis.prospect_decks where id = p_deck for update;
  if d.id is null then raise exception 'VALIDACION: la versión no existe' using errcode = 'P0001'; end if;
  if d.kind <> 'pitch' and d.kind <> 'proposal' then raise exception 'VALIDACION: tipo inválido' using errcode = 'P0001'; end if;
  if d.status <> 'ready' then raise exception 'VERSION: sólo se comparte una versión revisada' using errcode = 'P0001'; end if;
  if p_days is null or p_days not between 1 and 30 then raise exception 'VALIDACION: el enlace dura de 1 a 30 días' using errcode = 'P0001'; end if;
  if p_label is not null and char_length(p_label) > 120 then raise exception 'VALIDACION: la etiqueta es muy larga' using errcode = 'P0001'; end if;
  if (select count(*) from metis.prospect_deck_links where deck_id = d.id and revoked_at is null and expires_at > now()) >= 5 then
    raise exception 'VALIDACION: esta versión ya tiene 5 enlaces vigentes; revoca alguno' using errcode = 'P0001';
  end if;
  tok := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  v_exp := now() + make_interval(days => p_days);
  insert into metis.prospect_deck_links (deck_id, token_hash, label, expires_at, created_by)
  values (d.id, encode(sha256(convert_to(tok, 'UTF8')), 'hex'), nullif(btrim(coalesce(p_label, '')), ''), v_exp, auth.uid())
  returning id into v_id;
  perform metis.pd_log(d.id, d.prospect_id, 'link:create', jsonb_build_object('link', v_id, 'days', p_days));
  return jsonb_build_object('id', v_id, 'token', tok, 'expires_at', v_exp);
end $$;

create or replace function metis.pd_link_revoke(p_link uuid)
returns void language plpgsql security definer set search_path = metis, public as $$
declare l metis.prospect_deck_links; v_prospect uuid;
begin
  if auth.uid() is null or not metis.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into l from metis.prospect_deck_links where id = p_link for update;
  if l.id is null then raise exception 'VALIDACION: el enlace no existe' using errcode = 'P0001'; end if;
  update metis.prospect_deck_links set revoked_at = coalesce(revoked_at, now()) where id = l.id;
  select prospect_id into v_prospect from metis.prospect_decks where id = l.deck_id;
  perform metis.pd_log(l.deck_id, v_prospect, 'link:revoke', jsonb_build_object('link', l.id));
end $$;

-- Lectura pública (sin sesión) de una versión por su enlace. Sólo esa versión, sin notas del presentador.
create or replace function metis.pd_public(p_token text)
returns jsonb language plpgsql security definer set search_path = metis, public as $$
declare l metis.prospect_deck_links; d metis.prospect_decks;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into l from metis.prospect_deck_links where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if l.id is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if l.revoked_at is not null or l.expires_at <= now() then return jsonb_build_object('ok', false, 'reason', 'expired'); end if;
  select * into d from metis.prospect_decks where id = l.deck_id;
  if d.id is null or d.status <> 'ready' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  update metis.prospect_deck_links set views = views + 1, last_viewed_at = now() where id = l.id;
  return jsonb_build_object('ok', true, 'kind', d.kind, 'n', d.n, 'title', d.title, 'lang', d.lang, 'cutoff', d.cutoff,
                            'snapshot', d.snapshot - 'id' - 'contact_title' - 'source', 'proposal', d.proposal, 'edits', d.edits,
                            'expires_at', l.expires_at);
end $$;

-- ----------------------------------------------- notas en encargos (D3+) ---
create or replace function metis.cw_deck_notes_save(p_deck uuid, p_notes jsonb)
returns jsonb language plpgsql security definer set search_path = metis, public as $$
declare d record; errs text[];
begin
  select * into d from metis.cw_decks where id = p_deck;
  if d.id is null or not metis.cw_can_work(d.engagement_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  errs := metis.deck_notes_errors(coalesce(p_notes, '{}'::jsonb));
  if array_length(errs, 1) > 0 then raise exception 'VALIDACION: %', array_to_string(errs, ' · ') using errcode = 'P0001'; end if;
  insert into metis.cw_deck_notes (deck_id, engagement_id, notes, updated_by, updated_at)
  values (d.id, d.engagement_id, coalesce(p_notes, '{}'::jsonb), auth.uid(), now())
  on conflict (deck_id) do update set notes = excluded.notes, updated_by = excluded.updated_by, updated_at = now();
  insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
  values (d.engagement_id, d.tenant_id, auth.uid(), 'deck:notes', jsonb_build_object('deck_id', d.id, 'n', d.n));
  return jsonb_build_object('ok', true);
end $$;

-- ------------------------------------------------------------- IA (D4) ---
create or replace function metis.deck_ai_spent_metis()
returns numeric language sql stable security definer set search_path = metis, public as $$
  select coalesce(sum(case when status = 'running' then est_usd else coalesce(cost_usd, 0) end), 0)
  from metis.deck_ai_runs where prospect_deck_id is not null and period = metis.cw_ai_period();
$$;

-- Qué ve quien edita: si puede pedir un borrador y por qué no.
create or replace function metis.deck_ai_status(p_type text, p_deck uuid)
returns jsonb language plpgsql stable security definer set search_path = metis, public as $$
declare g metis.cw_ai_global; s metis.deck_ai_settings; d record; ts metis.cw_ai_settings;
begin
  select * into g from metis.cw_ai_global where id = 1;
  if p_type = 'prospect' then
    if not metis.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
    select * into s from metis.deck_ai_settings where id = 1;
    return jsonb_build_object('global_enabled', coalesce(g.enabled, false), 'enabled', coalesce(s.prospect_enabled, false),
                              'cap_usd', coalesce(s.prospect_cap_usd, 0), 'spent_usd', metis.deck_ai_spent_metis(),
                              'budget', 'metis', 'model', g.model);
  elsif p_type = 'engagement' then
    select * into d from metis.cw_decks where id = p_deck;
    if d.id is null or not metis.cw_can_work(d.engagement_id) then raise exception 'forbidden' using errcode = '42501'; end if;
    select * into ts from metis.cw_ai_settings where tenant_id = d.tenant_id;
    return jsonb_build_object('global_enabled', coalesce(g.enabled, false), 'enabled', coalesce(ts.enabled, false),
                              'cap_usd', metis.cw_ai_cap_of(d.tenant_id), 'spent_usd', metis.cw_ai_spent('tenant:' || d.tenant_id),
                              'budget', 'tenant', 'model', g.model);
  end if;
  raise exception 'VALIDACION: tipo inválido' using errcode = 'P0001';
end $$;

-- Paso 1 (con la sesión de quien edita): permisos, candados, topes y reserva. No llama al proveedor.
-- p_chars = tamaño del texto de las láminas que el servidor va a mandar (para estimar el costo).
create or replace function metis.deck_ai_begin(p_type text, p_deck uuid, p_audience text, p_chars int)
returns jsonb language plpgsql security definer set search_path = metis, public as $$
declare
  g metis.cw_ai_global; s metis.deck_ai_settings; ts metis.cw_ai_settings; pd metis.prospect_decks; cd record; e metis.cw_engagements;
  per text := metis.cw_ai_period(); est numeric; maxout int; spent_g numeric; spent_t numeric; v_run uuid; tscope text; r record;
begin
  if auth.uid() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_type is null or p_type not in ('prospect','engagement') then raise exception 'VALIDACION: tipo inválido' using errcode = 'P0001'; end if;
  if p_audience is null or p_audience not in ('board','ceo','managers') then raise exception 'VALIDACION: elige la audiencia' using errcode = 'P0001'; end if;
  if p_chars is null or p_chars not between 1 and 60000 then raise exception 'VALIDACION: la presentación es demasiado grande para la IA' using errcode = 'P0001'; end if;

  if p_type = 'prospect' then
    if not metis.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
    select * into pd from metis.prospect_decks where id = p_deck;
    if pd.id is null then raise exception 'VALIDACION: la versión no existe' using errcode = 'P0001'; end if;
    if pd.status <> 'draft' then raise exception 'IA_ESTADO: la IA sólo trabaja sobre borradores' using errcode = 'P0001'; end if;
  else
    select * into cd from metis.cw_decks where id = p_deck;
    if cd.id is null or not metis.cw_can_work(cd.engagement_id) then raise exception 'forbidden' using errcode = '42501'; end if;
    if cd.status not in ('draft','changes') then raise exception 'IA_ESTADO: la IA sólo trabaja sobre borradores' using errcode = 'P0001'; end if;
  end if;

  select * into g from metis.cw_ai_global where id = 1;
  if not coalesce(g.enabled, false) then raise exception 'IA_APAGADA: Métis Intelligence está apagada para toda la plataforma' using errcode = 'P0001'; end if;
  if p_type = 'prospect' then
    select * into s from metis.deck_ai_settings where id = 1;
    if not coalesce(s.prospect_enabled, false) then raise exception 'IA_NO_AUTORIZADA: la IA para pitches comerciales está apagada (Consola › Consultoría › IA)' using errcode = 'P0001'; end if;
  else
    select * into e from metis.cw_engagements where id = cd.engagement_id;
    select * into ts from metis.cw_ai_settings where tenant_id = cd.tenant_id;
    if not coalesce(ts.enabled, false) then raise exception 'IA_NO_AUTORIZADA: la empresa no ha autorizado el uso de IA sobre su información' using errcode = 'P0001'; end if;
    if e.status <> 'active' then raise exception 'IA_ENCARGO: el encargo no está activo' using errcode = 'P0001'; end if;
  end if;

  -- Consultas colgadas (> 3 min): se cierran como error y se devuelve lo reservado.
  for r in select * from metis.deck_ai_runs where status = 'running' and created_at < now() - interval '3 minutes'
             and (prospect_deck_id = p_deck or cw_deck_id = p_deck) for update loop
    update metis.cw_ai_usage set cost_usd = greatest(cost_usd - r.est_usd, 0)
     where period = r.period and (scope = 'global' or (r.tenant_id is not null and scope = 'tenant:' || r.tenant_id));
    update metis.deck_ai_runs set status = 'error', error = 'Sin respuesta del servidor', cost_usd = 0, finished_at = now() where id = r.id;
  end loop;
  perform pg_advisory_xact_lock(hashtext('deck_ai:' || p_deck::text));
  if exists (select 1 from metis.deck_ai_runs where (prospect_deck_id = p_deck or cw_deck_id = p_deck) and status = 'running') then
    raise exception 'IA_EN_CURSO: ya hay una consulta en curso para esta presentación; espera a que termine' using errcode = 'P0001';
  end if;
  if (select count(*) from metis.cw_ai_runs where user_id = auth.uid() and created_at > now() - interval '1 day')
   + (select count(*) from metis.deck_ai_runs where user_id = auth.uid() and created_at > now() - interval '1 day') >= g.user_daily_runs then
    raise exception 'IA_TOPE: llegaste al máximo de consultas por día' using errcode = 'P0001';
  end if;

  maxout := least(4000, g.max_output_tokens + 1200);
  est := round(((p_chars / 3.2 + 1500) * g.price_in_per_m + maxout * g.price_out_per_m) / 1000000.0, 6);
  insert into metis.cw_ai_usage (scope, period) values ('global', per) on conflict do nothing;
  if p_type = 'prospect' then
    perform pg_advisory_xact_lock(hashtext('deck_ai:metis'));
    if metis.deck_ai_spent_metis() + est > s.prospect_cap_usd then
      raise exception 'IA_TOPE: se alcanzó el tope mensual de IA del equipo métis para pitches' using errcode = 'P0001';
    end if;
  else
    tscope := 'tenant:' || cd.tenant_id;
    insert into metis.cw_ai_usage (scope, period) values (tscope, per) on conflict do nothing;
    select cost_usd into spent_t from metis.cw_ai_usage where scope = tscope and period = per for update;
    if spent_t + est > metis.cw_ai_cap_of(cd.tenant_id) then
      raise exception 'IA_TOPE: la empresa llegó a su tope mensual de IA' using errcode = 'P0001';
    end if;
  end if;
  select cost_usd into spent_g from metis.cw_ai_usage where scope = 'global' and period = per for update;
  if spent_g + est > g.monthly_cap_usd then raise exception 'IA_TOPE: se alcanzó el tope mensual global de IA' using errcode = 'P0001'; end if;
  update metis.cw_ai_usage set cost_usd = cost_usd + est, calls = calls + 1
   where period = per and (scope = 'global' or (tscope is not null and scope = tscope));

  if p_type = 'prospect' then
    insert into metis.deck_ai_runs (prospect_deck_id, user_id, audience, model, est_usd, period)
    values (pd.id, auth.uid(), p_audience, g.model, est, per) returning id into v_run;
    perform metis.pd_log(pd.id, pd.prospect_id, 'ai:run', jsonb_build_object('run', v_run, 'audience', p_audience));
  else
    insert into metis.deck_ai_runs (cw_deck_id, engagement_id, tenant_id, user_id, audience, model, est_usd, period)
    values (cd.id, cd.engagement_id, cd.tenant_id, auth.uid(), p_audience, g.model, est, per) returning id into v_run;
    insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
    values (cd.engagement_id, cd.tenant_id, auth.uid(), 'ai:deck', jsonb_build_object('run', v_run, 'deck_id', cd.id, 'audience', p_audience));
  end if;
  return jsonb_build_object('run_id', v_run, 'model', g.model, 'max_output_tokens', maxout);
end $$;

-- Paso 2 (sólo el servidor, con la llave de servicio): guarda el resultado y ajusta el gasto al costo real.
create or replace function metis.deck_ai_finish(p_run uuid, p_status text, p_result jsonb, p_input_tokens int, p_output_tokens int,
                                                p_latency_ms int, p_error text, p_prompt_version text)
returns void language plpgsql security definer set search_path = metis, public as $$
declare r metis.deck_ai_runs; g metis.cw_ai_global; cost numeric;
begin
  if p_status not in ('ok','error') then raise exception 'CW: estado inválido' using errcode = '22023'; end if;
  select * into r from metis.deck_ai_runs where id = p_run for update;
  if r.id is null or r.status <> 'running' then return; end if;
  select * into g from metis.cw_ai_global where id = 1;
  cost := round((greatest(coalesce(p_input_tokens, 0), 0) * g.price_in_per_m + greatest(coalesce(p_output_tokens, 0), 0) * g.price_out_per_m) / 1000000.0, 6);
  update metis.cw_ai_usage set cost_usd = greatest(cost_usd + cost - r.est_usd, 0)
   where period = r.period and (scope = 'global' or (r.tenant_id is not null and scope = 'tenant:' || r.tenant_id));
  update metis.deck_ai_runs set status = p_status, result = case when p_status = 'ok' then p_result end, cost_usd = cost,
         input_tokens = p_input_tokens, output_tokens = p_output_tokens, latency_ms = p_latency_ms,
         error = left(p_error, 300), prompt_version = left(p_prompt_version, 40), finished_at = now()
   where id = p_run;
end $$;

-- Revisión humana: se aplicó al borrador o se descartó. (Aplicar lo hace la persona con pd_save / cw_deck_save.)
create or replace function metis.deck_ai_decide(p_run uuid, p_decision text)
returns void language plpgsql security definer set search_path = metis, public as $$
declare r metis.deck_ai_runs; v_prospect uuid;
begin
  if p_decision is null or p_decision not in ('applied','discarded') then raise exception 'CW: decisión inválida' using errcode = '22023'; end if;
  select * into r from metis.deck_ai_runs where id = p_run for update;
  if r.id is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if r.prospect_deck_id is not null and not metis.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if r.engagement_id is not null and not metis.cw_can_work(r.engagement_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if r.status <> 'ok' then raise exception 'IA_ESTADO: sólo se revisa una consulta terminada' using errcode = 'P0001'; end if;
  update metis.deck_ai_runs set decision = p_decision, decided_by = auth.uid(), decided_at = now() where id = r.id;
  if r.prospect_deck_id is not null then
    select prospect_id into v_prospect from metis.prospect_decks where id = r.prospect_deck_id;
    perform metis.pd_log(r.prospect_deck_id, v_prospect, 'ai:' || p_decision, jsonb_build_object('run', r.id));
  else
    insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
    values (r.engagement_id, r.tenant_id, auth.uid(), 'ai:deck:' || p_decision, jsonb_build_object('run', r.id, 'deck_id', r.cw_deck_id));
  end if;
end $$;

-- Interruptor y tope de la IA para pitches (presupuesto del equipo métis). Sólo el administrador.
create or replace function metis.deck_ai_set(p_enabled boolean, p_cap numeric default null)
returns jsonb language plpgsql security definer set search_path = metis, public as $$
begin
  if auth.uid() is null or not metis.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_cap is not null and (p_cap < 0 or p_cap > 1000) then raise exception 'VALIDACION: el tope va de 0 a 1000 USD' using errcode = 'P0001'; end if;
  update metis.deck_ai_settings set prospect_enabled = coalesce(p_enabled, prospect_enabled), prospect_cap_usd = coalesce(p_cap, prospect_cap_usd),
         updated_by = auth.uid(), updated_at = now() where id = 1;
  perform metis.pd_log(null, null, 'ai:settings', jsonb_build_object('enabled', p_enabled, 'cap', p_cap));
  return (select jsonb_build_object('enabled', prospect_enabled, 'cap_usd', prospect_cap_usd, 'spent_usd', metis.deck_ai_spent_metis())
          from metis.deck_ai_settings where id = 1);
end $$;

-- --------------------------------------------------------------- grants ---
do $$
declare f text;
begin
  foreach f in array array['metis.pd_create(uuid, text)','metis.pd_save(uuid, jsonb, jsonb, text, jsonb)','metis.pd_duplicate(uuid)',
                           'metis.pd_ready(uuid)','metis.pd_link_create(uuid, integer, text)','metis.pd_link_revoke(uuid)',
                           'metis.cw_deck_notes_save(uuid, jsonb)','metis.deck_ai_spent_metis()','metis.deck_ai_status(text, uuid)',
                           'metis.deck_ai_begin(text, uuid, text, integer)','metis.deck_ai_decide(uuid, text)','metis.deck_ai_set(boolean, numeric)']
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;
-- El enlace público lo abre cualquiera que tenga el token (sin sesión).
revoke all on function metis.pd_public(text) from public;
grant execute on function metis.pd_public(text) to anon, authenticated, service_role;
-- Guardar el resultado de la IA sólo lo puede hacer el servidor.
revoke all on function metis.deck_ai_finish(uuid, text, jsonb, int, int, int, text, text) from public, anon, authenticated;
grant execute on function metis.deck_ai_finish(uuid, text, jsonb, int, int, int, text, text) to service_role;
