-- =============================================================================
-- METIS · 0036 · Presentaciones: edición, aprobación y compartir (D3)
--
-- Sobre las presentaciones de 0035 (cw_decks) agrega:
--   · Ediciones guardadas aparte de la fotografía: textos de cada lámina (sólo etiqueta, título, subtítulo y
--     párrafo), orden y láminas ocultas. Las cifras, listas, barras y el pie «Datos al…» NO se editan: siguen
--     saliendo de la fotografía. Una lámina se identifica por una clave estable (p. ej. «Hallazgos#1»).
--   · Duplicar una versión: crea la siguiente (n+1) con la misma fotografía y fecha de corte y las mismas ediciones.
--   · Estados: borrador → en validación → aprobada, o cambios solicitados (vuelve a borrador al editar).
--     Mismo flujo que los entregables de P1: valida el dueño del portal o los aprobadores del encargo, en
--     /validaciones; quien envía no puede validar; pedir cambios exige comentario. Todo queda en la bitácora.
--   · Compartir con cuenta: sólo una versión aprobada, sólo con personas activas de la empresa del cliente y
--     sólo lo hace el líder del encargo. Quien la recibe la ve al entrar a métis, en /validaciones. No hay enlaces
--     públicos.
--
-- Permisos de lectura de cw_decks: el equipo del encargo (como en 0035); el aprobador ve las versiones que se le
-- enviaron (no los borradores); la persona con quien se compartió ve sólo esa versión aprobada mientras siga
-- activa en la empresa. Otra empresa, un consultor sin asignación y un anónimo no ven nada.
-- Borrar: sólo el líder y sólo borradores o versiones con cambios solicitados (lo enviado o aprobado no se borra).
--
-- Cambios a lo existente: agrega columnas a cw_decks (las presentaciones de D2 quedan como borradores sin
-- ediciones, se ven igual) y reemplaza dos políticas de cw_decks (lectura y borrado). No toca P1 ni el portal.
-- Idempotente. Reversa: 0036_revertir.sql.
-- =============================================================================

alter table metis.cw_decks add column if not exists edits jsonb not null default '{}'::jsonb;
alter table metis.cw_decks add column if not exists status text not null default 'draft';
alter table metis.cw_decks add column if not exists edited_by uuid references metis.profiles(id) on delete set null;
alter table metis.cw_decks add column if not exists edited_at timestamptz;
alter table metis.cw_decks add column if not exists submitted_by uuid references metis.profiles(id) on delete set null;
alter table metis.cw_decks add column if not exists submitted_at timestamptz;
alter table metis.cw_decks add column if not exists approved_at timestamptz;
alter table metis.cw_decks drop constraint if exists cw_decks_status_chk;
alter table metis.cw_decks add constraint cw_decks_status_chk check (status in ('draft','in_review','changes','approved'));
alter table metis.cw_decks drop constraint if exists cw_decks_edits_chk;
alter table metis.cw_decks add constraint cw_decks_edits_chk check (jsonb_typeof(edits) = 'object');

create table if not exists metis.cw_deck_reviews (
  id          uuid primary key default gen_random_uuid(),
  deck_id     uuid not null references metis.cw_decks(id) on delete cascade,
  tenant_id   uuid not null references metis.tenants(id) on delete cascade,
  reviewer_id uuid references metis.profiles(id) on delete set null,
  decision    text not null check (decision in ('approved','changes')),
  comment     text check (comment is null or char_length(comment) <= 2000),
  created_at  timestamptz not null default now()
);
create index if not exists cw_deck_reviews_deck_idx on metis.cw_deck_reviews (deck_id, created_at);

create table if not exists metis.cw_deck_shares (
  deck_id    uuid not null references metis.cw_decks(id) on delete cascade,
  tenant_id  uuid not null references metis.tenants(id) on delete cascade,
  user_id    uuid not null references metis.profiles(id) on delete cascade,
  created_by uuid references metis.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (deck_id, user_id)
);
create index if not exists cw_deck_shares_user_idx on metis.cw_deck_shares (user_id);

-- ¿La persona actual recibió esta presentación y sigue activa en la empresa?
create or replace function metis.cw_deck_shared_with_me(p_deck uuid)
returns boolean language sql stable security definer set search_path = metis, public as $$
  select exists (
    select 1 from metis.cw_deck_shares s
    join metis.memberships m on m.tenant_id = s.tenant_id and m.user_id = s.user_id and m.active
    where s.deck_id = p_deck and s.user_id = auth.uid());
$$;
revoke all on function metis.cw_deck_shared_with_me(uuid) from public, anon;
grant execute on function metis.cw_deck_shared_with_me(uuid) to authenticated, service_role;

alter table metis.cw_deck_reviews enable row level security;
alter table metis.cw_deck_shares enable row level security;

drop policy if exists cw_decks_read on metis.cw_decks;
create policy cw_decks_read on metis.cw_decks for select using (
  metis.cw_can_work(engagement_id)
  or (status <> 'draft' and metis.cw_is_approver(engagement_id, null))
  or (status = 'approved' and metis.cw_deck_shared_with_me(id)));
drop policy if exists cw_decks_delete on metis.cw_decks;
create policy cw_decks_delete on metis.cw_decks for delete
  using (metis.cw_is_lead(engagement_id) and status in ('draft','changes'));

drop policy if exists cw_deck_reviews_read on metis.cw_deck_reviews;
create policy cw_deck_reviews_read on metis.cw_deck_reviews for select using (exists (
  select 1 from metis.cw_decks d where d.id = deck_id
    and (metis.cw_can_work(d.engagement_id) or metis.cw_is_approver(d.engagement_id, null))));
drop policy if exists cw_deck_shares_read on metis.cw_deck_shares;
create policy cw_deck_shares_read on metis.cw_deck_shares for select using (
  user_id = auth.uid() or exists (select 1 from metis.cw_decks d where d.id = deck_id and metis.cw_can_work(d.engagement_id)));

-- Sólo lectura desde el navegador; todo cambio pasa por las funciones de abajo.
revoke all on metis.cw_deck_reviews, metis.cw_deck_shares from public, anon, authenticated;
grant select on metis.cw_deck_reviews, metis.cw_deck_shares to authenticated;
grant all on metis.cw_deck_reviews, metis.cw_deck_shares to service_role;

-- Revisa la forma de las ediciones. Regresa la lista de errores (vacía si está bien).
create or replace function metis.cw_deck_edits_errors(e jsonb)
returns text[] language plpgsql immutable set search_path = metis, public as $$
declare errs text[] := '{}'; k text; v jsonb; f text; x jsonb; lim int;
begin
  if e is null or jsonb_typeof(e) <> 'object' then return array['Las ediciones no tienen la forma esperada']; end if;
  if length(e::text) > 40000 then errs := errs || 'Las ediciones son demasiado largas'::text; end if;
  for k in select jsonb_object_keys(e) loop
    if k not in ('order','hidden','text') then errs := errs || ('Campo no permitido: ' || left(k, 40))::text; end if;
  end loop;
  foreach f in array array['order','hidden'] loop
    if e ? f then
      if jsonb_typeof(e->f) <> 'array' or jsonb_array_length(e->f) > 80 then errs := errs || ('Lista inválida: ' || f)::text;
      else
        for x in select * from jsonb_array_elements(e->f) loop
          if jsonb_typeof(x) <> 'string' or char_length(x #>> '{}') not between 1 and 60 then errs := errs || ('Clave de lámina inválida en ' || f)::text; exit; end if;
        end loop;
      end if;
    end if;
  end loop;
  if e ? 'text' then
    if jsonb_typeof(e->'text') <> 'object' then errs := errs || 'Textos inválidos'::text;
    else
      for k, v in select * from jsonb_each(e->'text') loop
        if char_length(k) not between 1 and 60 or jsonb_typeof(v) <> 'object' then errs := errs || 'Texto de lámina inválido'::text; exit; end if;
        for f in select jsonb_object_keys(v) loop
          lim := (case f when 'kicker' then 120 when 'title' then 300 else 600 end);
          if f not in ('kicker','title','subtitle','body') then errs := errs || ('Sólo se editan etiqueta, título, subtítulo y párrafo; no ' || left(f, 30))::text;
          elsif jsonb_typeof(v->f) <> 'string' then errs := errs || 'Cada texto debe ser texto'::text;
          elsif char_length(v->>f) > lim then
            errs := errs || ('Texto demasiado largo en ' || left(k, 40))::text;
          elsif f = 'title' and btrim(v->>f) = '' then errs := errs || ('El título no puede quedar vacío en ' || left(k, 40))::text;
          end if;
        end loop;
      end loop;
    end if;
  end if;
  return errs;
end $$;
revoke all on function metis.cw_deck_edits_errors(jsonb) from public, anon, authenticated;

-- Guarda las ediciones de un borrador (o de una versión con cambios solicitados, que vuelve a borrador).
create or replace function metis.cw_deck_save(p_deck uuid, p_edits jsonb)
returns jsonb language plpgsql security definer set search_path = metis, public as $$
declare d record; errs text[];
begin
  select * into d from metis.cw_decks where id = p_deck for update;
  if d.id is null or not metis.cw_can_work(d.engagement_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if d.status not in ('draft','changes') then raise exception 'VERSION: sólo se edita un borrador; duplica esta versión para cambiarla' using errcode = 'P0001'; end if;
  errs := metis.cw_deck_edits_errors(p_edits);
  if array_length(errs, 1) > 0 then raise exception 'VALIDACION: %', array_to_string(errs, ' · ') using errcode = 'P0001'; end if;
  update metis.cw_decks set edits = p_edits, status = 'draft', edited_by = auth.uid(), edited_at = now() where id = d.id;
  insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
  values (d.engagement_id, d.tenant_id, auth.uid(), 'deck:save', jsonb_build_object('deck_id', d.id, 'stage', d.stage, 'n', d.n));
  return jsonb_build_object('ok', true, 'status', 'draft');
end $$;

-- Duplica una versión: la siguiente (n+1) con la misma fotografía, fecha de corte y ediciones, como borrador.
create or replace function metis.cw_deck_duplicate(p_deck uuid)
returns uuid language plpgsql security definer set search_path = metis, public as $$
declare d record; v_n int; v_id uuid;
begin
  select * into d from metis.cw_decks where id = p_deck;
  if d.id is null or not metis.cw_can_work(d.engagement_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  perform 1 from metis.cw_engagements where id = d.engagement_id for update;
  select coalesce(max(n), 0) + 1 into v_n from metis.cw_decks where engagement_id = d.engagement_id and stage = d.stage;
  insert into metis.cw_decks (engagement_id, tenant_id, stage, n, title, cutoff, snapshot, edits, created_by)
  values (d.engagement_id, d.tenant_id, d.stage, v_n, d.title, d.cutoff, d.snapshot, d.edits, auth.uid())
  returning id into v_id;
  insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
  values (d.engagement_id, d.tenant_id, auth.uid(), 'deck:duplicate', jsonb_build_object('deck_id', v_id, 'stage', d.stage, 'n', v_n, 'from_n', d.n));
  return v_id;
end $$;

-- Envía un borrador a validación del cliente. Sólo la versión más nueva de su etapa.
create or replace function metis.cw_deck_submit(p_deck uuid)
returns jsonb language plpgsql security definer set search_path = metis, public as $$
declare d record;
begin
  select * into d from metis.cw_decks where id = p_deck for update;
  if d.id is null or not metis.cw_can_work(d.engagement_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if d.status not in ('draft','changes') then raise exception 'VERSION: sólo un borrador se envía a validación' using errcode = 'P0001'; end if;
  if exists (select 1 from metis.cw_decks where engagement_id = d.engagement_id and stage = d.stage and n > d.n) then
    raise exception 'VERSION: hay una versión más nueva de esta presentación' using errcode = 'P0001';
  end if;
  update metis.cw_decks set status = 'in_review', submitted_by = auth.uid(), submitted_at = now() where id = d.id;
  insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
  values (d.engagement_id, d.tenant_id, auth.uid(), 'deck:submit', jsonb_build_object('deck_id', d.id, 'stage', d.stage, 'n', d.n));
  return jsonb_build_object('ok', true, 'status', 'in_review');
end $$;

-- El aprobador del cliente aprueba o pide cambios (con comentario).
create or replace function metis.cw_deck_review(p_deck uuid, p_decision text, p_comment text default null)
returns jsonb language plpgsql security definer set search_path = metis, public as $$
declare d record;
begin
  if p_decision is null or p_decision not in ('approved','changes') then raise exception 'VALIDACION: decisión inválida' using errcode = 'P0001'; end if;
  select * into d from metis.cw_decks where id = p_deck for update;
  if d.id is null or not metis.cw_is_approver(d.engagement_id, null) then raise exception 'forbidden' using errcode = '42501'; end if;
  if d.status <> 'in_review' then raise exception 'VERSION: esta versión ya no está por validar' using errcode = 'P0001'; end if;
  if d.submitted_by = auth.uid() then raise exception 'VERSION: quien envía una versión no puede validarla' using errcode = '42501'; end if;
  if p_decision = 'changes' and btrim(coalesce(p_comment, '')) = '' then
    raise exception 'VALIDACION: explica qué cambios pides' using errcode = 'P0001';
  end if;
  insert into metis.cw_deck_reviews (deck_id, tenant_id, reviewer_id, decision, comment)
  values (d.id, d.tenant_id, auth.uid(), p_decision, nullif(btrim(coalesce(p_comment, '')), ''));
  update metis.cw_decks set status = p_decision, approved_at = case when p_decision = 'approved' then now() end where id = d.id;
  insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
  values (d.engagement_id, d.tenant_id, auth.uid(), 'deck:' || p_decision, jsonb_build_object('deck_id', d.id, 'stage', d.stage, 'n', d.n));
  return jsonb_build_object('ok', true, 'status', p_decision);
end $$;

-- El líder comparte (o deja de compartir) una versión aprobada con una persona activa de la empresa del cliente.
create or replace function metis.cw_deck_share(p_deck uuid, p_user uuid, p_share boolean default true)
returns jsonb language plpgsql security definer set search_path = metis, public as $$
declare d record;
begin
  select * into d from metis.cw_decks where id = p_deck for update;
  if d.id is null or not metis.cw_is_lead(d.engagement_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not coalesce(p_share, true) then
    delete from metis.cw_deck_shares where deck_id = d.id and user_id = p_user;
    if found then
      insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
      values (d.engagement_id, d.tenant_id, auth.uid(), 'deck:unshare', jsonb_build_object('deck_id', d.id, 'n', d.n, 'user_id', p_user));
    end if;
    return jsonb_build_object('ok', true, 'shared', false);
  end if;
  if d.status <> 'approved' then raise exception 'VERSION: sólo se comparte una versión aprobada por el cliente' using errcode = 'P0001'; end if;
  if p_user is null or not exists (select 1 from metis.memberships m where m.tenant_id = d.tenant_id and m.user_id = p_user and m.active) then
    raise exception 'VALIDACION: esa persona no es parte activa de la empresa del cliente' using errcode = 'P0001';
  end if;
  insert into metis.cw_deck_shares (deck_id, tenant_id, user_id) values (d.id, d.tenant_id, p_user) on conflict do nothing;
  if found then
    insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
    values (d.engagement_id, d.tenant_id, auth.uid(), 'deck:share', jsonb_build_object('deck_id', d.id, 'n', d.n, 'user_id', p_user));
  end if;
  return jsonb_build_object('ok', true, 'shared', true);
end $$;

-- Lado cliente: presentaciones por validar (aprobador) y compartidas conmigo.
create or replace function metis.cw_my_decks()
returns table (deck_id uuid, n int, stage text, title text, status text, cutoff timestamptz, submitted_at timestamptz,
               approved_at timestamptz, engagement_id uuid, engagement_name text, tenant_name text, as_approver boolean)
language sql stable security definer set search_path = metis, public as $$
  select d.id, d.n, d.stage, d.title, d.status, d.cutoff, d.submitted_at, d.approved_at, e.id, e.name, t.name,
         metis.cw_is_approver(e.id, null)
  from metis.cw_decks d
  join metis.cw_engagements e on e.id = d.engagement_id
  join metis.tenants t on t.id = e.tenant_id
  where (d.status in ('in_review','changes','approved') and metis.cw_is_approver(e.id, null))
     or (d.status = 'approved' and metis.cw_deck_shared_with_me(d.id))
  order by (d.status = 'in_review') desc, coalesce(d.approved_at, d.submitted_at) desc nulls last
  limit 100;
$$;

-- Personas con quienes se compartió cada versión de un encargo (sólo para el equipo).
create or replace function metis.cw_deck_shares_of(p_eng uuid)
returns table (deck_id uuid, user_id uuid, name text, email text, created_at timestamptz)
language plpgsql stable security definer set search_path = metis, public as $$
begin
  if not metis.cw_can_work(p_eng) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select s.deck_id, s.user_id, p.full_name, p.email, s.created_at
    from metis.cw_deck_shares s join metis.cw_decks d on d.id = s.deck_id join metis.profiles p on p.id = s.user_id
    where d.engagement_id = p_eng order by p.full_name;
end $$;

do $$
declare f text;
begin
  foreach f in array array['cw_deck_save(uuid, jsonb)', 'cw_deck_duplicate(uuid)', 'cw_deck_submit(uuid)',
                           'cw_deck_review(uuid, text, text)', 'cw_deck_share(uuid, uuid, boolean)', 'cw_my_decks()',
                           'cw_deck_shares_of(uuid)'] loop
    execute format('revoke all on function metis.%s from public, anon', f);
    execute format('grant execute on function metis.%s to authenticated, service_role', f);
  end loop;
end $$;
