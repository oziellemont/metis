-- =============================================================================
-- METIS · 0034 · Align desde el encargo (P1b)
--
-- Nuevo tipo de entregable «Paquete de alineación» (kind = 'alignment') para la etapa Align:
--   · Catálogo único: indicadores nuevos y ajustes a los vigentes, sin nombres repetidos.
--   · Alcances nuevos.
--   · Owners: cada indicador en su alcance con Owner (único que captura) y fuente del dato.
--   · Scorecards en borrador por persona: suman 100 %, tres niveles de meta en orden.
-- Sigue el mismo ciclo de P1: borrador → validación del cliente → aprobada → publicada.
--
-- Publicar escribe en las tablas que ya usa el portal (elements, scopes, element_scopes,
-- scorecards, scorecard_items) con las mismas reglas de siempre. Nunca borra nada.
-- Los scorecards se crean en BORRADOR: la aprobación jefe-colaborador sigue igual que hoy.
-- No toca un scorecard ya enviado o aprobado. Si el portal cambió después de enviar el paquete,
-- se bloquea (CONFLICTO) y pide versión nueva.
--
-- Cambios a lo existente: amplía la regla de tipos de cw_deliverables y vuelve a definir
-- cw_submit, cw_plan y cw_publish (el Blueprint y el diagnóstico se comportan igual).
-- Tabla nueva: element_sources (la fuente del dato de cada Owner; RLS como el catálogo).
-- No cambia columnas de ninguna tabla existente. Reversa: 0034_revertir.sql. Idempotente.
-- =============================================================================

alter table metis.cw_deliverables drop constraint if exists cw_deliverables_kind_check;
alter table metis.cw_deliverables add constraint cw_deliverables_kind_check
  check (kind in ('diagnosis','blueprint','generic','alignment'));

-- Referencia dentro del paquete: «n:clave» (algo nuevo del paquete) o el id de algo vigente del portal.
create or replace function metis.cw_al_isref(r text)
returns boolean language sql immutable as $$
  select r ~ '^n:[A-Za-z0-9_-]{1,40}$' or r ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
$$;

create or replace function metis.cw_al_num(j jsonb)
returns numeric language sql immutable as $$
  select case when jsonb_typeof(j) = 'number' then (j #>> '{}')::numeric else null end;
$$;

create or replace function metis.cw_al_person(p_user uuid)
returns text language sql stable security definer set search_path = metis, public as $$
  select coalesce(nullif(btrim(full_name), ''), email, 'persona') from metis.profiles where id = p_user;
$$;
revoke all on function metis.cw_al_person(uuid) from public, anon, authenticated;

create or replace function metis.cw_al_ref(r text)
returns text language sql immutable as $$
  select case when coalesce(r, '') ~ '^n:' then r else lower(coalesce(r, '')) end;
$$;

create or replace function metis.cw_al_uuid(r text)
returns uuid language sql immutable as $$
  select case when r ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then r::uuid else null end;
$$;

-- Nombre de un indicador o alcance del paquete (nuevo) o del portal (vigente), para mensajes y plan.
create or replace function metis.cw_al_elname(p_tenant uuid, c jsonb, r text)
returns text language sql stable security definer set search_path = metis, public as $$
  select coalesce(
    (select btrim(x->>'name') from jsonb_array_elements(coalesce(c->'elements', '[]'::jsonb)) x where x->>'key' = r limit 1),
    (select name from metis.elements where id = metis.cw_al_uuid(r) and tenant_id = p_tenant),
    'indicador');
$$;
create or replace function metis.cw_al_scname(p_tenant uuid, c jsonb, r text)
returns text language sql stable security definer set search_path = metis, public as $$
  select coalesce(
    (select btrim(x->>'name') from jsonb_array_elements(coalesce(c->'scopes', '[]'::jsonb)) x where x->>'key' = r limit 1),
    (select name from metis.scopes where id = metis.cw_al_uuid(r) and tenant_id = p_tenant),
    'alcance');
$$;
create or replace function metis.cw_al_dir(p_tenant uuid, c jsonb, r text)
returns text language sql stable security definer set search_path = metis, public as $$
  select coalesce(
    (select x->>'direction' from jsonb_array_elements(coalesce(c->'elements', '[]'::jsonb)) x where x->>'key' = r limit 1),
    (select direction::text from metis.elements where id = metis.cw_al_uuid(r) and tenant_id = p_tenant),
    'up');
$$;
revoke all on function metis.cw_al_elname(uuid, jsonb, text) from public, anon, authenticated;
revoke all on function metis.cw_al_scname(uuid, jsonb, text) from public, anon, authenticated;
revoke all on function metis.cw_al_dir(uuid, jsonb, text) from public, anon, authenticated;

-- Reglas del paquete de alineación (documento rector, etapa Align):
-- catálogo sin duplicados · cada indicador nuevo con alcance, Owner y fuente · scorecards que suman 100 %
-- con tres niveles de meta en orden · nunca encima de un scorecard ya enviado o aprobado.
create or replace function metis.cw_alignment_errors(p_tenant uuid, c jsonb)
returns text[] language plpgsql stable security definer set search_path = metis, public as $$
declare
  errs text[] := '{}'; x jsonb; y jsonb; k text; nm text; ek text; sk text; pr text;
  keys text[] := '{}'; names text[] := '{}'; skeys text[] := '{}'; snames text[] := '{}';
  pairs text[] := '{}'; used text[] := '{}'; ipairs text[]; users uuid[] := '{}';
  yr int; u uuid; ap uuid; who text; en text; tot numeric; w numeric; mn numeric; st numeric; ou numeric;
  sc record; r record; stype uuid; allowed uuid[]; n_all int;
begin
  if c is null or jsonb_typeof(c) <> 'object' then return array['El paquete está vacío']; end if;
  foreach k in array array['elements','scopes','owners','scorecards'] loop
    if c ? k and jsonb_typeof(c->k) <> 'array' then return array['El paquete tiene un formato inválido']; end if;
  end loop;
  n_all := coalesce(jsonb_array_length(c->'elements'), 0) + coalesce(jsonb_array_length(c->'scopes'), 0)
         + coalesce(jsonb_array_length(c->'owners'), 0) + coalesce(jsonb_array_length(c->'scorecards'), 0);
  if n_all = 0 then return array['El paquete está vacío']; end if;
  if (c->>'year') is null or (c->>'year') !~ '^[0-9]{4}$' or (c->>'year')::int not between 2000 and 2100 then
    errs := errs || 'Falta el año de los scorecards'::text;
  else yr := (c->>'year')::int; end if;

  -- Catálogo
  for x in select * from jsonb_array_elements(coalesce(c->'elements', '[]'::jsonb)) loop
    k := metis.cw_al_ref(x->>'key'); nm := btrim(coalesce(x->>'name', ''));
    if not metis.cw_al_isref(k) then errs := errs || ('Indicador con clave inválida: ' || nm)::text; continue; end if;
    if k = any(keys) then errs := errs || ('Indicador repetido en el paquete: ' || nm)::text; continue; end if;
    keys := keys || k;
    if k !~ '^n:' and not exists (select 1 from metis.elements where id = k::uuid and tenant_id = p_tenant) then
      errs := errs || ('El indicador ya no existe en el portal: ' || nm)::text;
    end if;
    if nm = '' then errs := errs || 'Hay un indicador sin nombre'::text;
    elsif char_length(nm) > 200 then errs := errs || ('Nombre de indicador demasiado largo: ' || left(nm, 40))::text;
    elsif lower(nm) = any(names) then errs := errs || ('Indicador duplicado en el paquete: ' || nm)::text;
    else names := names || lower(nm); end if;
    if not exists (select 1 from metis.laes where id = metis.cw_al_uuid(x->>'lae_id') and tenant_id = p_tenant) then
      errs := errs || ('Elige la LAE de: ' || nm)::text;
    end if;
    if coalesce(x->>'type', 'kpi') not in ('kpi','project','other') then errs := errs || ('Tipo inválido en: ' || nm)::text; end if;
    if coalesce(x->>'direction', '') not in ('up','down') then errs := errs || ('Indica si sube o baja: ' || nm)::text; end if;
    if coalesce(x->>'period', 'monthly') not in ('monthly','bimonthly','quarterly','semiannual','annual') then errs := errs || ('Periodicidad inválida en: ' || nm)::text; end if;
    if not exists (select 1 from metis.units where tenant_id = p_tenant and symbol = x->>'unit') then
      errs := errs || ('Elige una unidad del portal para: ' || nm)::text;
    end if;
    if char_length(coalesce(x->>'formula', '')) > 500 or char_length(coalesce(x->>'description', '')) > 2000 then
      errs := errs || ('Texto demasiado largo en: ' || nm)::text;
    end if;
  end loop;
  -- Un indicador nuevo o renombrado no puede llamarse igual que otro del catálogo vigente.
  for r in select e.name from metis.elements e where e.tenant_id = p_tenant and not (e.id::text = any(keys))
           and lower(btrim(e.name)) = any(names) loop
    errs := errs || ('Ya existe en el catálogo: ' || r.name)::text;
  end loop;

  -- Alcances nuevos
  for x in select * from jsonb_array_elements(coalesce(c->'scopes', '[]'::jsonb)) loop
    k := coalesce(x->>'key', ''); nm := btrim(coalesce(x->>'name', ''));
    if k !~ '^n:[A-Za-z0-9_-]{1,40}$' then errs := errs || ('Alcance con clave inválida: ' || nm)::text; continue; end if;
    if k = any(skeys) then errs := errs || ('Alcance repetido en el paquete: ' || nm)::text; continue; end if;
    if nm = '' then errs := errs || 'Hay un alcance sin nombre'::text;
    elsif char_length(nm) > 120 then errs := errs || ('Nombre de alcance demasiado largo: ' || left(nm, 40))::text;
    elsif lower(nm) = any(snames) or exists (select 1 from metis.scopes where tenant_id = p_tenant and lower(btrim(name)) = lower(nm)) then
      errs := errs || ('Ya existe un alcance llamado: ' || nm)::text;
    else snames := snames || lower(nm); end if;
    if not exists (select 1 from metis.scope_types where id = metis.cw_al_uuid(x->>'scope_type_id') and tenant_id = p_tenant) then
      errs := errs || ('Elige el tipo del alcance: ' || nm)::text;
    end if;
    if nullif(x->>'parent', '') is not null then
      if (x->>'parent') ~ '^n:' then
        if not ((x->>'parent') = any(skeys)) then errs := errs || ('El alcance superior de ' || nm || ' debe ir antes en la lista')::text; end if;
      elsif not exists (select 1 from metis.scopes where id = metis.cw_al_uuid(x->>'parent') and tenant_id = p_tenant) then
        errs := errs || ('El alcance superior de ' || nm || ' no existe')::text;
      end if;
    end if;
    skeys := skeys || k;
  end loop;

  -- Alcances y Owners: cada indicador en su alcance con un Owner (único que captura) y la fuente del dato.
  for x in select * from jsonb_array_elements(coalesce(c->'owners', '[]'::jsonb)) loop
    ek := metis.cw_al_ref(x->>'element'); sk := metis.cw_al_ref(x->>'scope');
    en := metis.cw_al_elname(p_tenant, c, ek);
    if ek ~ '^n:' then
      if not (ek = any(keys)) then errs := errs || 'Hay un Owner de un indicador que no está en el paquete'::text; continue; end if;
    elsif not exists (select 1 from metis.elements where id = metis.cw_al_uuid(ek) and tenant_id = p_tenant) then
      errs := errs || 'Hay un Owner de un indicador que no existe en el portal'::text; continue;
    end if;
    if sk ~ '^n:' then
      if not (sk = any(skeys)) then errs := errs || ('Elige el alcance de: ' || en)::text; continue; end if;
      select metis.cw_al_uuid(s->>'scope_type_id') into stype from jsonb_array_elements(c->'scopes') s where s->>'key' = sk limit 1;
    else
      select scope_type_id into stype from metis.scopes where id = metis.cw_al_uuid(sk) and tenant_id = p_tenant;
      if stype is null then errs := errs || ('Elige el alcance de: ' || en)::text; continue; end if;
    end if;
    pr := ek || '|' || sk;
    if pr = any(pairs) then errs := errs || ('Indicador repetido en el mismo alcance: ' || en)::text; continue; end if;
    pairs := pairs || pr; used := used || ek;
    if not exists (select 1 from metis.memberships where tenant_id = p_tenant and user_id = metis.cw_al_uuid(x->>'owner_id') and active) then
      errs := errs || ('Falta el Owner de ' || en || ' en ' || metis.cw_al_scname(p_tenant, c, sk))::text;
    end if;
    if btrim(coalesce(x->>'source', '')) = '' then
      errs := errs || ('Falta la fuente del dato de ' || en || ' en ' || metis.cw_al_scname(p_tenant, c, sk))::text;
    elsif char_length(x->>'source') > 300 then errs := errs || ('Fuente demasiado larga en: ' || en)::text;
    end if;
    if ek !~ '^n:' then
      allowed := array(select scope_type_id from metis.element_allowed_scope_types where element_id = ek::uuid);
      if cardinality(allowed) > 0 and not (stype = any(allowed)) then
        errs := errs || (en || ' no se puede medir en ' || metis.cw_al_scname(p_tenant, c, sk) || ' (tipo de alcance no permitido)')::text;
      end if;
    end if;
  end loop;
  foreach k in array keys loop
    if k ~ '^n:' and not (k = any(used)) then errs := errs || ('Falta asignar alcance y Owner a: ' || metis.cw_al_elname(p_tenant, c, k))::text; end if;
  end loop;

  -- Scorecards en borrador por persona
  for x in select * from jsonb_array_elements(coalesce(c->'scorecards', '[]'::jsonb)) loop
    u := metis.cw_al_uuid(x->>'user_id');
    if u is null or not exists (select 1 from metis.memberships where tenant_id = p_tenant and user_id = u and active) then
      errs := errs || 'Hay un scorecard de alguien que no está en la empresa'::text; continue;
    end if;
    who := metis.cw_al_person(u);
    if u = any(users) then errs := errs || ('Hay dos scorecards para ' || who)::text; continue; end if;
    users := users || u;
    if (x->>'approver_id') is not null then
      ap := metis.cw_al_uuid(x->>'approver_id');
      if ap is null or not exists (select 1 from metis.memberships where tenant_id = p_tenant and user_id = ap and active) then
        errs := errs || ('Quien aprueba el scorecard de ' || who || ' no está en la empresa')::text;
      elsif ap = u then errs := errs || ('Nadie aprueba su propio scorecard: ' || who)::text; end if;
    end if;
    sc := null;
    if yr is not null then
      select * into sc from metis.scorecards where tenant_id = p_tenant and user_id = u and year = yr;
      if sc.id is not null and sc.status not in ('draft','changes_requested') then
        errs := errs || ('El scorecard ' || yr || ' de ' || who || ' ya fue enviado o aprobado en el portal; quítalo del paquete')::text;
      end if;
    end if;
    if jsonb_typeof(x->'items') <> 'array' or jsonb_array_length(x->'items') = 0 then
      errs := errs || ('El scorecard de ' || who || ' no tiene indicadores')::text; continue;
    end if;
    tot := 0; ipairs := '{}';
    for y in select * from jsonb_array_elements(x->'items') loop
      ek := metis.cw_al_ref(y->>'element'); sk := metis.cw_al_ref(y->>'scope');
      en := metis.cw_al_elname(p_tenant, c, ek);
      pr := ek || '|' || sk;
      if not (pr = any(pairs) or exists (select 1 from metis.element_scopes es where es.tenant_id = p_tenant
               and es.element_id = metis.cw_al_uuid(ek) and es.scope_id = metis.cw_al_uuid(sk))) then
        errs := errs || ('En el scorecard de ' || who || ', ' || en || ' no tiene alcance ni Owner')::text; continue;
      end if;
      if pr = any(ipairs) then errs := errs || ('En el scorecard de ' || who || ' se repite: ' || en)::text; continue; end if;
      ipairs := ipairs || pr;
      w := metis.cw_al_num(y->'weight');
      if w is null or w <= 0 or w > 100 or w <> round(w, 2) then errs := errs || ('Peso inválido de ' || en || ' en el scorecard de ' || who)::text;
      else tot := tot + w; end if;
      mn := metis.cw_al_num(y->'min'); st := metis.cw_al_num(y->'sat'); ou := metis.cw_al_num(y->'out');
      if mn is null or st is null or ou is null then
        errs := errs || ('Faltan las tres metas de ' || en || ' en el scorecard de ' || who)::text;
      elsif metis.cw_al_dir(p_tenant, c, ek) = 'down' and not (mn >= st and st >= ou) then
        errs := errs || ('Metas de ' || en || ' (' || who || '): en un indicador que baja, mínimo ≥ satisfactorio ≥ sobresaliente')::text;
      elsif metis.cw_al_dir(p_tenant, c, ek) <> 'down' and not (mn <= st and st <= ou) then
        errs := errs || ('Metas de ' || en || ' (' || who || '): mínimo ≤ satisfactorio ≤ sobresaliente')::text;
      end if;
    end loop;
    if abs(tot - 100) >= 0.001 then
      errs := errs || ('El scorecard de ' || who || ' suma ' || trim(trailing '.' from trim(trailing '0' from round(tot, 2)::text)) || ' % (debe sumar 100 %)')::text;
    end if;
    -- Lo que el borrador del portal ya tiene debe venir en el paquete: publicar nunca borra.
    if sc.id is not null then
      for r in select es.element_id, es.scope_id from metis.scorecard_items si join metis.element_scopes es on es.id = si.element_scope_id
               where si.scorecard_id = sc.id loop
        if not ((r.element_id::text || '|' || r.scope_id::text) = any(ipairs)) then
          errs := errs || ('El scorecard de ' || who || ' en el portal ya tiene «' || metis.cw_al_elname(p_tenant, c, r.element_id::text)
                           || '» y no viene en el paquete; usa «Partir del portal»')::text;
        end if;
      end loop;
    end if;
  end loop;
  return errs;
end $$;
revoke all on function metis.cw_alignment_errors(uuid, jsonb) from public, anon, authenticated;

-- Fuente del dato de cada indicador en su alcance (dónde sale el número que captura el Owner).
-- Tabla nueva: no se agregan columnas a las existentes.
create table if not exists metis.element_sources (
  element_scope_id uuid primary key references metis.element_scopes(id) on delete cascade,
  tenant_id        uuid not null references metis.tenants(id) on delete cascade,
  source           text not null check (char_length(btrim(source)) between 1 and 300),
  updated_by       uuid references metis.profiles(id) on delete set null default auth.uid(),
  updated_at       timestamptz not null default now()
);
alter table metis.element_sources enable row level security;
drop trigger if exists trg_tenant_guard on metis.element_sources;
create trigger trg_tenant_guard before insert or update on metis.element_sources
  for each row execute function metis.assert_same_tenant('element_scope_id', 'element_scopes');
drop trigger if exists trg_forbid_tenant_change on metis.element_sources;
create trigger trg_forbid_tenant_change before update on metis.element_sources
  for each row execute function metis.forbid_tenant_change();
drop policy if exists element_sources_select on metis.element_sources;
create policy element_sources_select on metis.element_sources for select
  using (tenant_id in (select metis.current_tenant_ids()));
drop policy if exists element_sources_admin on metis.element_sources;
create policy element_sources_admin on metis.element_sources for all
  using (metis.has_role(tenant_id, 'owner', 'admin')) with check (metis.has_role(tenant_id, 'owner', 'admin'));
revoke all on metis.element_sources from anon;
grant select, insert, update, delete on metis.element_sources to authenticated;
grant all on metis.element_sources to service_role;

-- Fotografía de lo que el paquete toca en el portal. Si cambia entre el envío y la publicación, se bloquea.
create or replace function metis.cw_alignment_snapshot(p_tenant uuid, c jsonb)
returns jsonb language sql stable security definer set search_path = metis, public as $$
  with yr as (select case when (c->>'year') ~ '^[0-9]{4}$' then (c->>'year')::int end as y),
  us as (select metis.cw_al_uuid(x->>'user_id') as u from jsonb_array_elements(coalesce(c->'scorecards', '[]'::jsonb)) x)
  select jsonb_build_object(
    'elements', coalesce((select jsonb_agg(jsonb_build_array(e.id, e.name, e.lae_id, e.unit, e.direction, e.period, e.type, coalesce(e.formula, ''), coalesce(e.description, ''), e.active) order by e.id)
                          from metis.elements e where e.tenant_id = p_tenant), '[]'::jsonb),
    'scopes', coalesce((select jsonb_agg(jsonb_build_array(s.id, s.name, s.scope_type_id, s.parent_id) order by s.id)
                        from metis.scopes s where s.tenant_id = p_tenant), '[]'::jsonb),
    'owners', coalesce((select jsonb_agg(jsonb_build_array(es.id, es.element_id, es.scope_id, es.owner_user_id, es.active, src.source) order by es.id)
                        from metis.element_scopes es left join metis.element_sources src on src.element_scope_id = es.id
                        where es.tenant_id = p_tenant), '[]'::jsonb),
    'scorecards', coalesce((select jsonb_agg(jsonb_build_array(s.id, s.user_id, s.status, s.approver_id,
                              coalesce((select jsonb_agg(jsonb_build_array(i.element_scope_id, i.weight, i.target_min, i.target_sat, i.target_out) order by i.element_scope_id)
                                        from metis.scorecard_items i where i.scorecard_id = s.id), '[]'::jsonb)) order by s.id)
                            from metis.scorecards s, yr where s.tenant_id = p_tenant and s.year = yr.y and s.user_id in (select u from us)), '[]'::jsonb));
$$;
revoke all on function metis.cw_alignment_snapshot(uuid, jsonb) from public, anon, authenticated;

-- Lo vigente del portal que necesita el editor del paquete. El consultor no es miembro del portal,
-- así que lo lee por aquí y sólo para su encargo (o el aprobador, para ver lo que valida).
create or replace function metis.cw_official_alignment(p_eng uuid, p_year int default null)
returns jsonb language plpgsql stable security definer set search_path = metis, public as $$
declare v_tenant uuid; yr int;
begin
  if not (metis.cw_can_work(p_eng) or metis.cw_is_approver(p_eng, null)) then raise exception 'forbidden' using errcode = '42501'; end if;
  select e.tenant_id, coalesce(p_year, t.fiscal_year, extract(year from now())::int) into v_tenant, yr
    from metis.cw_engagements e join metis.tenants t on t.id = e.tenant_id where e.id = p_eng;
  return jsonb_build_object(
    'year', yr,
    'laes', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'code', l.code) order by l.sort_order, l.created_at) from metis.laes l where l.tenant_id = v_tenant), '[]'::jsonb),
    'units', coalesce((select jsonb_agg(jsonb_build_object('symbol', u.symbol, 'name', u.name) order by u.is_system desc, u.name) from metis.units u where u.tenant_id = v_tenant), '[]'::jsonb),
    'scope_types', coalesce((select jsonb_agg(jsonb_build_object('id', st.id, 'name', st.name, 'level', st.level) order by st.level, st.name) from metis.scope_types st where st.tenant_id = v_tenant), '[]'::jsonb),
    'scopes', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'scope_type_id', s.scope_type_id, 'parent_id', s.parent_id) order by s.name) from metis.scopes s where s.tenant_id = v_tenant), '[]'::jsonb),
    'elements', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'name', e.name, 'lae_id', e.lae_id, 'type', e.type, 'unit', e.unit, 'direction', e.direction,
                                 'period', e.period, 'formula', e.formula, 'description', e.description, 'active', e.active,
                                 'allowed', coalesce((select jsonb_agg(a.scope_type_id) from metis.element_allowed_scope_types a where a.element_id = e.id), '[]'::jsonb)) order by e.name)
                          from metis.elements e where e.tenant_id = v_tenant), '[]'::jsonb),
    'owners', coalesce((select jsonb_agg(jsonb_build_object('id', es.id, 'element_id', es.element_id, 'scope_id', es.scope_id, 'owner_id', es.owner_user_id, 'active', es.active, 'source', src.source))
                        from metis.element_scopes es left join metis.element_sources src on src.element_scope_id = es.id where es.tenant_id = v_tenant), '[]'::jsonb),
    'people', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'name', p.full_name, 'email', p.email, 'title', m.title, 'manager_id', m.manager_id, 'role', m.role) order by p.full_name)
                        from metis.memberships m join metis.profiles p on p.id = m.user_id
                        where m.tenant_id = v_tenant and m.active and not exists (select 1 from metis.platform_admins pa where pa.user_id = m.user_id)), '[]'::jsonb),
    'scorecards', coalesce((select jsonb_agg(jsonb_build_object('user_id', s.user_id, 'status', s.status, 'approver_id', s.approver_id,
                              'items', coalesce((select jsonb_agg(jsonb_build_object('element', es.element_id, 'scope', es.scope_id, 'weight', i.weight, 'min', i.target_min, 'sat', i.target_sat, 'out', i.target_out) order by i.sort_order)
                                                 from metis.scorecard_items i join metis.element_scopes es on es.id = i.element_scope_id where i.scorecard_id = s.id), '[]'::jsonb)))
                            from metis.scorecards s where s.tenant_id = v_tenant and s.year = yr), '[]'::jsonb));
end $$;

-- Plan de publicación del paquete: qué se crea, qué se actualiza y qué queda igual. No escribe nada.
create or replace function metis.cw_alignment_ops(p_tenant uuid, c jsonb)
returns jsonb language plpgsql stable security definer set search_path = metis, public as $$
declare
  ops jsonb := '[]'::jsonb; x jsonb; y jsonb; e record; sc record; yr int := (c->>'year')::int;
  ek text; sk text; nm text; chg text[]; n_new int; n_upd int; u uuid; ap uuid;
  es_id uuid; es_owner uuid; es_active boolean; es_src text; it_id uuid; it_vals numeric[];
begin
  for x in select * from jsonb_array_elements(coalesce(c->'scopes', '[]'::jsonb)) loop
    ops := ops || jsonb_build_object('op', 'create', 'entity', 'scope', 'after', btrim(x->>'name'),
      'detail', (select name from metis.scope_types where id = metis.cw_al_uuid(x->>'scope_type_id')));
  end loop;
  for x in select * from jsonb_array_elements(coalesce(c->'elements', '[]'::jsonb)) loop
    ek := metis.cw_al_ref(x->>'key'); nm := btrim(x->>'name');
    if ek ~ '^n:' then
      ops := ops || jsonb_build_object('op', 'create', 'entity', 'element', 'after', nm,
        'detail', (select name from metis.laes where id = metis.cw_al_uuid(x->>'lae_id')) || ' · ' || (x->>'unit') || ' · ' || case when x->>'direction' = 'down' then 'baja' else 'sube' end);
    else
      select * into e from metis.elements where id = ek::uuid and tenant_id = p_tenant;
      chg := '{}';
      if e.name is distinct from nm then chg := chg || 'nombre'::text; end if;
      if e.lae_id is distinct from metis.cw_al_uuid(x->>'lae_id') then chg := chg || 'LAE'::text; end if;
      if e.unit is distinct from x->>'unit' then chg := chg || 'unidad'::text; end if;
      if e.direction::text is distinct from x->>'direction' then chg := chg || 'dirección'::text; end if;
      if e.period::text is distinct from coalesce(x->>'period', 'monthly') then chg := chg || 'periodicidad'::text; end if;
      if e.type::text is distinct from coalesce(x->>'type', 'kpi') then chg := chg || 'tipo'::text; end if;
      if coalesce(e.formula, '') is distinct from btrim(coalesce(x->>'formula', '')) then chg := chg || 'fórmula'::text; end if;
      if coalesce(e.description, '') is distinct from btrim(coalesce(x->>'description', '')) then chg := chg || 'descripción'::text; end if;
      ops := ops || jsonb_build_object('op', case when cardinality(chg) > 0 then 'update' else 'same' end, 'entity', 'element',
        'before', e.name, 'after', nm, 'detail', array_to_string(chg, ', '));
    end if;
  end loop;
  for x in select * from jsonb_array_elements(coalesce(c->'owners', '[]'::jsonb)) loop
    ek := metis.cw_al_ref(x->>'element'); sk := metis.cw_al_ref(x->>'scope'); u := metis.cw_al_uuid(x->>'owner_id');
    nm := metis.cw_al_elname(p_tenant, c, ek) || ' · ' || metis.cw_al_scname(p_tenant, c, sk);
    es_id := null; es_owner := null; es_active := null; es_src := null;
    if ek !~ '^n:' and sk !~ '^n:' then
      select es2.id, es2.owner_user_id, es2.active, src.source into es_id, es_owner, es_active, es_src
        from metis.element_scopes es2 left join metis.element_sources src on src.element_scope_id = es2.id
       where es2.tenant_id = p_tenant and es2.element_id = ek::uuid and es2.scope_id = sk::uuid;
    end if;
    if es_id is null then
      ops := ops || jsonb_build_object('op', 'create', 'entity', 'owner', 'after', nm,
        'detail', 'Owner: ' || metis.cw_al_person(u) || ' · fuente: ' || btrim(x->>'source'));
    else
      chg := '{}';
      if es_owner is distinct from u then chg := chg || ('Owner: ' || coalesce(metis.cw_al_person(es_owner), 'sin Owner') || ' → ' || metis.cw_al_person(u))::text; end if;
      if es_src is distinct from btrim(x->>'source') then chg := chg || ('fuente: ' || coalesce(es_src, 'sin fuente') || ' → ' || btrim(x->>'source'))::text; end if;
      if not es_active then chg := chg || 'se reactiva'::text; end if;
      ops := ops || jsonb_build_object('op', case when cardinality(chg) > 0 then 'update' else 'same' end, 'entity', 'owner', 'after', nm,
        'detail', case when cardinality(chg) > 0 then array_to_string(chg, ' · ') else 'Owner: ' || metis.cw_al_person(u) end);
    end if;
  end loop;
  for x in select * from jsonb_array_elements(coalesce(c->'scorecards', '[]'::jsonb)) loop
    u := metis.cw_al_uuid(x->>'user_id'); ap := metis.cw_al_uuid(x->>'approver_id');
    sc := null;
    select * into sc from metis.scorecards where tenant_id = p_tenant and user_id = u and year = yr;
    nm := 'Scorecard ' || yr || ' de ' || metis.cw_al_person(u);
    if sc.id is null then
      ops := ops || jsonb_build_object('op', 'create', 'entity', 'scorecard', 'after', nm,
        'detail', jsonb_array_length(x->'items') || ' indicadores · en borrador' || coalesce(' · aprueba ' || metis.cw_al_person(ap), ''));
    else
      n_new := 0; n_upd := 0;
      for y in select * from jsonb_array_elements(x->'items') loop
        ek := metis.cw_al_ref(y->>'element'); sk := metis.cw_al_ref(y->>'scope');
        it_id := null; it_vals := null;
        select i.id, array[i.weight, i.target_min, i.target_sat, i.target_out] into it_id, it_vals
          from metis.scorecard_items i join metis.element_scopes es2 on es2.id = i.element_scope_id
          where i.scorecard_id = sc.id and es2.element_id = metis.cw_al_uuid(ek) and es2.scope_id = metis.cw_al_uuid(sk);
        if it_id is null then n_new := n_new + 1;
        elsif it_vals is distinct from array[metis.cw_al_num(y->'weight'), metis.cw_al_num(y->'min'), metis.cw_al_num(y->'sat'), metis.cw_al_num(y->'out')] then n_upd := n_upd + 1; end if;
      end loop;
      chg := '{}';
      if n_new > 0 then chg := chg || (n_new || ' indicador' || case when n_new > 1 then 'es' else '' end || ' nuevo' || case when n_new > 1 then 's' else '' end)::text; end if;
      if n_upd > 0 then chg := chg || (n_upd || ' con peso o metas nuevos')::text; end if;
      if ap is not null and sc.approver_id is distinct from ap then chg := chg || ('aprueba ' || metis.cw_al_person(ap))::text; end if;
      ops := ops || jsonb_build_object('op', case when cardinality(chg) > 0 then 'update' else 'same' end, 'entity', 'scorecard', 'after', nm,
        'detail', case when cardinality(chg) > 0 then array_to_string(chg, ' · ') || ' · sigue en borrador' else 'sin cambios' end);
    end if;
  end loop;
  return ops;
end $$;
revoke all on function metis.cw_alignment_ops(uuid, jsonb) from public, anon, authenticated;

-- Publicación del paquete: escribe en las tablas del portal. Sólo la llama cw_publish, después de validar.
create or replace function metis.cw_alignment_apply(p_tenant uuid, c jsonb)
returns void language plpgsql security definer set search_path = metis, public as $$
declare
  m jsonb := '{}'::jsonb; x jsonb; y jsonb; k text; v_id uuid; u uuid; ap uuid; sc_id uuid; es_id uuid; el uuid; sp uuid;
  yr int := (c->>'year')::int; i int; per metis.period; resp metis.responsibility;
begin
  -- Alcances nuevos (en orden: un alcance superior va antes que sus hijos).
  for x in select * from jsonb_array_elements(coalesce(c->'scopes', '[]'::jsonb)) loop
    insert into metis.scopes (tenant_id, scope_type_id, parent_id, name)
    values (p_tenant, (x->>'scope_type_id')::uuid,
            case when nullif(x->>'parent', '') is null then null
                 when (x->>'parent') ~ '^n:' then (m->>(x->>'parent'))::uuid else (x->>'parent')::uuid end,
            btrim(x->>'name'))
    returning id into v_id;
    m := m || jsonb_build_object(x->>'key', v_id);
  end loop;
  -- Catálogo: nuevos y ajustes a los vigentes (nunca se borra un indicador).
  for x in select * from jsonb_array_elements(coalesce(c->'elements', '[]'::jsonb)) loop
    k := metis.cw_al_ref(x->>'key');
    if k ~ '^n:' then
      insert into metis.elements (tenant_id, lae_id, type, name, formula, unit_id, unit, direction, period, description)
      values (p_tenant, (x->>'lae_id')::uuid, coalesce(x->>'type', 'kpi')::metis.element_type, btrim(x->>'name'),
              nullif(btrim(coalesce(x->>'formula', '')), ''),
              (select id from metis.units where tenant_id = p_tenant and symbol = x->>'unit'), x->>'unit',
              (x->>'direction')::metis.direction, coalesce(x->>'period', 'monthly')::metis.period,
              nullif(btrim(coalesce(x->>'description', '')), ''))
      returning id into v_id;
      m := m || jsonb_build_object(k, v_id);
    else
      update metis.elements set lae_id = (x->>'lae_id')::uuid, type = coalesce(x->>'type', 'kpi')::metis.element_type, name = btrim(x->>'name'),
             formula = nullif(btrim(coalesce(x->>'formula', '')), ''), unit_id = (select id from metis.units where tenant_id = p_tenant and symbol = x->>'unit'),
             unit = x->>'unit', direction = (x->>'direction')::metis.direction, period = coalesce(x->>'period', 'monthly')::metis.period,
             description = nullif(btrim(coalesce(x->>'description', '')), '')
       where id = k::uuid and tenant_id = p_tenant
         and (lae_id, type::text, name, coalesce(formula, ''), unit, direction::text, period::text, coalesce(description, '')) is distinct from
             ((x->>'lae_id')::uuid, coalesce(x->>'type', 'kpi'), btrim(x->>'name'), btrim(coalesce(x->>'formula', '')), x->>'unit',
              x->>'direction', coalesce(x->>'period', 'monthly'), btrim(coalesce(x->>'description', '')));
    end if;
  end loop;
  -- Owners y fuente del dato.
  for x in select * from jsonb_array_elements(coalesce(c->'owners', '[]'::jsonb)) loop
    k := metis.cw_al_ref(x->>'element'); el := case when k ~ '^n:' then (m->>k)::uuid else k::uuid end;
    k := metis.cw_al_ref(x->>'scope');   sp := case when k ~ '^n:' then (m->>k)::uuid else k::uuid end;
    insert into metis.element_scopes (tenant_id, element_id, scope_id, owner_user_id, active)
    values (p_tenant, el, sp, (x->>'owner_id')::uuid, true)
    on conflict (element_id, scope_id) do update set owner_user_id = excluded.owner_user_id, active = true
      where (metis.element_scopes.owner_user_id, metis.element_scopes.active) is distinct from (excluded.owner_user_id, true)
    returning id into es_id;
    if es_id is null then select id into es_id from metis.element_scopes where element_id = el and scope_id = sp; end if;
    insert into metis.element_sources (element_scope_id, tenant_id, source, updated_by)
    values (es_id, p_tenant, btrim(x->>'source'), auth.uid())
    on conflict (element_scope_id) do update set source = excluded.source, updated_by = excluded.updated_by, updated_at = now()
      where metis.element_sources.source is distinct from excluded.source;
  end loop;
  -- Scorecards en borrador (la aprobación jefe-colaborador sigue igual que hoy).
  for x in select * from jsonb_array_elements(coalesce(c->'scorecards', '[]'::jsonb)) loop
    u := (x->>'user_id')::uuid; ap := metis.cw_al_uuid(x->>'approver_id');
    select id into sc_id from metis.scorecards where tenant_id = p_tenant and user_id = u and year = yr;
    if sc_id is null then
      insert into metis.scorecards (tenant_id, user_id, year, status, approver_id)
      values (p_tenant, u, yr, 'draft', coalesce(ap, (select manager_id from metis.memberships where tenant_id = p_tenant and user_id = u and manager_id <> u)))
      returning id into sc_id;
    elsif ap is not null then
      update metis.scorecards set approver_id = ap where id = sc_id and approver_id is distinct from ap;
    end if;
    i := 0;
    for y in select * from jsonb_array_elements(x->'items') loop
      i := i + 1;
      k := metis.cw_al_ref(y->>'element'); el := case when k ~ '^n:' then (m->>k)::uuid else k::uuid end;
      k := metis.cw_al_ref(y->>'scope');   sp := case when k ~ '^n:' then (m->>k)::uuid else k::uuid end;
      select es.id, e.period, case when es.owner_user_id = u then 'owner' else 'contributor' end::metis.responsibility
        into es_id, per, resp
        from metis.element_scopes es join metis.elements e on e.id = es.element_id where es.element_id = el and es.scope_id = sp;
      insert into metis.scorecard_items (tenant_id, scorecard_id, element_scope_id, responsibility, weight, target_min, target_sat, target_out, period, sort_order)
      values (p_tenant, sc_id, es_id, resp, metis.cw_al_num(y->'weight'), metis.cw_al_num(y->'min'), metis.cw_al_num(y->'sat'), metis.cw_al_num(y->'out'), per, i)
      on conflict (scorecard_id, element_scope_id) do update
        set weight = excluded.weight, target_min = excluded.target_min, target_sat = excluded.target_sat, target_out = excluded.target_out,
            responsibility = excluded.responsibility, sort_order = excluded.sort_order
        where (metis.scorecard_items.weight, metis.scorecard_items.target_min, metis.scorecard_items.target_sat, metis.scorecard_items.target_out,
               metis.scorecard_items.responsibility, metis.scorecard_items.sort_order) is distinct from
              (excluded.weight, excluded.target_min, excluded.target_sat, excluded.target_out, excluded.responsibility, excluded.sort_order);
    end loop;
  end loop;
end $$;
revoke all on function metis.cw_alignment_apply(uuid, jsonb) from public, anon, authenticated;

-- ------------------------------------------- ciclo de versiones (amplía 0032) ---
-- Mismo texto de 0032 más la rama del paquete de alineación. Blueprint y diagnóstico no cambian.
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
  elsif d.kind = 'alignment' then
    errs := metis.cw_alignment_errors(v.tenant_id, c);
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
         base_snapshot = case when d.kind = 'blueprint' then metis.cw_official_snapshot(v.tenant_id)
                              when d.kind = 'alignment' then metis.cw_alignment_snapshot(v.tenant_id, c) else null end
   where id = v.id;
  insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
  values (v.engagement_id, v.tenant_id, auth.uid(), 'version:submit', jsonb_build_object('deliverable_id', d.id, 'n', v.n));
  return jsonb_build_object('ok', true, 'n', v.n);
end $$;

create or replace function metis.cw_plan(p_version uuid)
returns jsonb language plpgsql stable security definer set search_path = metis, public as $$
declare v record; d record;
begin
  select * into v from metis.cw_versions where id = p_version;
  if v.id is null or not (metis.cw_can_work(v.engagement_id) or (v.status <> 'draft' and metis.cw_is_approver(v.engagement_id, v.deliverable_id))) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into d from metis.cw_deliverables where id = v.deliverable_id;
  if d.kind = 'alignment' then
    return jsonb_build_object(
      'kind', d.kind,
      'errors', to_jsonb(metis.cw_alignment_errors(v.tenant_id, v.content)),
      'ops', case when cardinality(metis.cw_alignment_errors(v.tenant_id, v.content)) = 0 then metis.cw_alignment_ops(v.tenant_id, v.content) else '[]'::jsonb end,
      'conflict', v.base_snapshot is not null and v.base_snapshot is distinct from metis.cw_alignment_snapshot(v.tenant_id, v.content));
  end if;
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
  if d.kind = 'alignment' then
    errs := metis.cw_alignment_errors(v.tenant_id, c);
    if cardinality(errs) > 0 then raise exception 'VALIDACION: %', array_to_string(errs, ' · ') using errcode = 'P0001'; end if;
    if v.base_snapshot is distinct from metis.cw_alignment_snapshot(v.tenant_id, c) then
      raise exception 'CONFLICTO: el portal cambió después de enviar este paquete (catálogo, alcances, Owners o scorecards); crea una versión nueva para revisar los cambios' using errcode = 'P0001';
    end if;
    ops := metis.cw_alignment_ops(v.tenant_id, c);
    perform metis.cw_alignment_apply(v.tenant_id, c);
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


-- --------------------------------------------------------------- permisos ---
revoke all on function metis.cw_al_isref(text) from public, anon;
revoke all on function metis.cw_al_ref(text) from public, anon;
revoke all on function metis.cw_al_uuid(text) from public, anon;
revoke all on function metis.cw_al_num(jsonb) from public, anon;
revoke all on function metis.cw_official_alignment(uuid, int) from public, anon;
grant execute on function metis.cw_official_alignment(uuid, int) to authenticated, service_role;
do $$
declare f text;
begin
  foreach f in array array['metis.cw_submit(uuid)','metis.cw_plan(uuid)','metis.cw_publish(uuid)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;
