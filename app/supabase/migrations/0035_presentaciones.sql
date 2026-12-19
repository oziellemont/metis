-- =============================================================================
-- METIS · 0035 · Presentaciones de consultoría por etapa (D2)
--
-- Cada encargo puede guardar presentaciones de Discover, Design, Align, Execute, Evolve y de cierre.
-- Una presentación es una FOTOGRAFÍA de los datos del encargo con su fecha de corte: se toma una vez,
-- en la base, y ya no cambia aunque los datos cambien después. Para actualizar se crea otra (versión n+1).
--
-- Lo privado no sale solo: la fotografía NUNCA incluye notas del consultor, entrevistas ni transcripciones,
-- evidencia marcada como privada (sólo se cuenta) ni el nombre de quien respondió el Índice.
-- Del Blueprint y del paquete de alineación sólo se toma la última versión aprobada o publicada.
--
-- Permisos: sólo el equipo del encargo (cw_can_work) ve y crea; sólo el líder borra. El cliente todavía
-- no las ve: compartir y aprobar presentaciones es la fase D3.
--
-- Cambios a lo existente: ninguno. Sólo agrega una tabla y funciones nuevas. Idempotente.
-- Reversa: 0035_revertir.sql.
-- =============================================================================

create table if not exists metis.cw_decks (
  id            uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references metis.cw_engagements(id) on delete cascade,
  tenant_id     uuid not null references metis.tenants(id) on delete cascade,
  stage         text not null check (stage in ('discover','design','align','execute','evolve','closing')),
  n             int  not null check (n >= 1),
  title         text not null check (char_length(btrim(title)) between 1 and 160),
  cutoff        timestamptz not null default now(),
  snapshot      jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  created_by    uuid references metis.profiles(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  unique (engagement_id, stage, n)
);
create index if not exists cw_decks_eng_idx on metis.cw_decks (engagement_id, stage, n desc);

alter table metis.cw_decks enable row level security;
drop policy if exists cw_decks_read on metis.cw_decks;
create policy cw_decks_read on metis.cw_decks for select using (metis.cw_can_work(engagement_id));
drop policy if exists cw_decks_delete on metis.cw_decks;
create policy cw_decks_delete on metis.cw_decks for delete using (metis.cw_is_lead(engagement_id));
-- Sin políticas de alta ni de cambio: sólo se crean con cw_deck_create y nunca se editan (fotografía congelada).
revoke all on metis.cw_decks from public, anon, authenticated;
grant select, delete on metis.cw_decks to authenticated;
grant all on metis.cw_decks to service_role;

-- Nombre de un indicador o alcance del paquete: primero lo que trae el paquete, si no, el del portal (misma empresa).
create or replace function metis.cw_deck_ref(p_tenant uuid, c jsonb, p_list text, p_ref text)
returns text language plpgsql stable security definer set search_path = metis, public as $$
declare v text;
begin
  select x->>'name' into v from jsonb_array_elements(coalesce(c->p_list, '[]'::jsonb)) x where x->>'key' = p_ref limit 1;
  if v is not null then return v; end if;
  if p_ref is null or p_ref !~ '^[0-9a-f-]{36}$' then return null; end if;
  if p_list = 'elements' then select name into v from metis.elements where id = p_ref::uuid and tenant_id = p_tenant;
  else select name into v from metis.scopes where id = p_ref::uuid and tenant_id = p_tenant; end if;
  return v;
end $$;
revoke all on function metis.cw_deck_ref(uuid, jsonb, text, text) from public, anon, authenticated;

create or replace function metis.cw_deck_person(p_tenant uuid, p_user text)
returns text language sql stable security definer set search_path = metis, public as $$
  select coalesce(nullif(btrim(p.full_name), ''), p.email)
    from metis.profiles p join metis.memberships m on m.user_id = p.id and m.tenant_id = p_tenant
   where p_user ~ '^[0-9a-f-]{36}$' and p.id = p_user::uuid limit 1;
$$;
revoke all on function metis.cw_deck_person(uuid, text) from public, anon, authenticated;

-- Última versión aprobada o publicada de un entregable del tipo pedido (la más nueva entre todos los del encargo).
create or replace function metis.cw_deck_approved(p_eng uuid, p_kind text)
returns jsonb language sql stable security definer set search_path = metis, public as $$
  select jsonb_build_object('n', v.n, 'status', v.status, 'title', d.title, 'content', v.content,
           'approved_at', (select max(r.created_at) from metis.cw_reviews r where r.version_id = v.id and r.decision = 'approved'))
    from metis.cw_versions v join metis.cw_deliverables d on d.id = v.deliverable_id
   where v.engagement_id = p_eng and d.kind = p_kind and v.status in ('approved','published')
   order by (v.status = 'published') desc, v.updated_at desc, v.n desc limit 1;
$$;
revoke all on function metis.cw_deck_approved(uuid, text) from public, anon, authenticated;

-- Fotografía de datos para la presentación de una etapa (o de cierre). Sólo lectura; uso interno.
create or replace function metis.cw_deck_snapshot(p_eng uuid, p_stage text)
returns jsonb language plpgsql stable security definer set search_path = metis, public as $$
declare e record; snap jsonb; all_ boolean := p_stage = 'closing'; bp jsonb; al jsonb; c jsonb;
begin
  select g.*, t.name as tenant_name into e from metis.cw_engagements g join metis.tenants t on t.id = g.tenant_id where g.id = p_eng;
  snap := jsonb_build_object(
    'v', 1,
    'stage', p_stage,
    'engagement', jsonb_build_object('name', e.name, 'tenant', e.tenant_name, 'kind', e.kind, 'stages', e.stages),
    'activities', coalesce((select jsonb_agg(jsonb_build_object('template_id', a.template_id, 'stage', a.stage, 'state', a.state, 'criterion_met', a.criterion_met) order by a.stage, a.template_id)
                            from metis.cw_activities a where a.engagement_id = p_eng and (all_ or a.stage = p_stage)), '[]'::jsonb),
    'decisions', coalesce((select jsonb_agg(jsonb_build_object('stage', x.stage, 'title', x.title, 'decision', x.decision, 'rationale', x.rationale,
                                                               'decided_by', x.decided_by, 'decided_on', x.decided_on) order by x.decided_on nulls last, x.created_at)
                           from metis.cw_decisions x where x.engagement_id = p_eng and (all_ or x.stage = p_stage)), '[]'::jsonb));

  if all_ or p_stage = 'discover' then
    snap := snap || jsonb_build_object(
      -- Respuestas del Índice SIN el nombre de quien respondió.
      'index', jsonb_build_object('team_size', e.exec_team_size,
        'responses', coalesce((select jsonb_agg(jsonb_build_object('answers', r.answers, 'version', r.indice_version) order by r.created_at)
                               from metis.cw_index_responses r where r.engagement_id = p_eng), '[]'::jsonb)),
      -- Hallazgos incluidos, con su evidencia COMPARTIDA; la privada sólo se cuenta.
      'findings', coalesce((select jsonb_agg(jsonb_build_object(
          'statement', f.statement, 'dimension', f.dimension, 'kind', f.kind, 'impact', f.impact, 'priority', f.priority, 'uncertainty', f.uncertainty,
          'evidence', coalesce((select jsonb_agg(jsonb_build_object('kind', ev.kind, 'title', ev.title, 'body', ev.body, 'source', ev.source) order by ev.created_at)
                                from metis.cw_finding_evidence fe join metis.cw_evidence ev on ev.id = fe.evidence_id
                                where fe.finding_id = f.id and ev.visibility = 'shared'), '[]'::jsonb),
          'private_evidence', (select count(*) from metis.cw_finding_evidence fe join metis.cw_evidence ev on ev.id = fe.evidence_id
                               where fe.finding_id = f.id and ev.visibility = 'private'))
          order by f.priority, f.created_at)
        from metis.cw_findings f where f.engagement_id = p_eng and f.included), '[]'::jsonb),
      'diagnosis', (select x - 'content' from metis.cw_deck_approved(p_eng, 'diagnosis') x));
  end if;

  if all_ or p_stage = 'design' then
    bp := metis.cw_deck_approved(p_eng, 'blueprint');
    snap := snap || jsonb_build_object('blueprint', case when bp is null then null else jsonb_build_object(
      'n', bp->'n', 'status', bp->'status', 'approved_at', bp->'approved_at',
      'mega', jsonb_build_object('name', bp#>>'{content,mega,name}', 'horizon', bp#>>'{content,mega,horizon}', 'description', bp#>>'{content,mega,description}'),
      'laes', coalesce((select jsonb_agg(jsonb_build_object('name', l->>'name', 'description', l->>'description'))
                        from jsonb_array_elements(coalesce(bp#>'{content,laes}', '[]'::jsonb)) l), '[]'::jsonb),
      'renuncias', coalesce(bp#>'{content,renuncias}', '[]'::jsonb)) end);
  end if;

  if all_ or p_stage = 'align' then
    al := metis.cw_deck_approved(p_eng, 'alignment');
    if al is not null then
      c := al->'content';
      snap := snap || jsonb_build_object('alignment', jsonb_build_object(
        'n', al->'n', 'status', al->'status', 'approved_at', al->'approved_at', 'year', c->'year',
        'elements', coalesce((select jsonb_agg(jsonb_build_object('name', x->>'name', 'type', x->>'type', 'unit', x->>'unit', 'direction', x->>'direction',
                                    'period', x->>'period', 'new', (x->>'key') like 'n:%',
                                    'lae', (select l.name from metis.laes l where l.tenant_id = e.tenant_id and (x->>'lae_id') ~ '^[0-9a-f-]{36}$' and l.id = (x->>'lae_id')::uuid)))
                              from jsonb_array_elements(coalesce(c->'elements', '[]'::jsonb)) x), '[]'::jsonb),
        'owners', coalesce((select jsonb_agg(jsonb_build_object('element', metis.cw_deck_ref(e.tenant_id, c, 'elements', o->>'element'),
                                  'scope', metis.cw_deck_ref(e.tenant_id, c, 'scopes', o->>'scope'),
                                  'owner', metis.cw_deck_person(e.tenant_id, o->>'owner_id'), 'source', o->>'source'))
                            from jsonb_array_elements(coalesce(c->'owners', '[]'::jsonb)) o), '[]'::jsonb),
        'scorecards', coalesce((select jsonb_agg(jsonb_build_object('person', metis.cw_deck_person(e.tenant_id, s->>'user_id'),
                                  'items', coalesce((select jsonb_agg(jsonb_build_object('element', metis.cw_deck_ref(e.tenant_id, c, 'elements', i->>'element'),
                                                                                       'scope', metis.cw_deck_ref(e.tenant_id, c, 'scopes', i->>'scope'),
                                                                                       'weight', i->'weight'))
                                                     from jsonb_array_elements(coalesce(s->'items', '[]'::jsonb)) i), '[]'::jsonb)))
                                from jsonb_array_elements(coalesce(c->'scorecards', '[]'::jsonb)) s), '[]'::jsonb)));
    else
      snap := snap || jsonb_build_object('alignment', null);
    end if;
  end if;

  if all_ or p_stage = 'evolve' then
    snap := snap || jsonb_build_object(
      'opportunities', coalesce((select jsonb_agg(jsonb_build_object('title', o.title, 'lever', o.lever, 'impact', o.impact, 'confidence', o.confidence,
                                  'ease', o.ease, 'status', o.status, 'lae', (select l.name from metis.laes l where l.id = o.lae_id)) order by o.created_at)
                                 from metis.cw_opportunities o where o.engagement_id = p_eng), '[]'::jsonb),
      'experiments', coalesce((select jsonb_agg(jsonb_build_object('hypothesis', x.hypothesis, 'metric', x.metric, 'unit', x.unit, 'baseline', x.baseline,
                                'target', x.target, 'result', x.result, 'status', x.status, 'decision', x.decision, 'learning', x.learning,
                                'starts_on', x.starts_on, 'ends_on', x.ends_on, 'opportunity', o.title) order by x.created_at)
                               from metis.cw_experiments x join metis.cw_opportunities o on o.id = x.opportunity_id
                               where x.engagement_id = p_eng), '[]'::jsonb));
  end if;
  return snap;
end $$;
revoke all on function metis.cw_deck_snapshot(uuid, text) from public, anon, authenticated;

-- Crea la presentación de una etapa con los datos de este momento. Regresa su id.
create or replace function metis.cw_deck_create(p_eng uuid, p_stage text)
returns uuid language plpgsql security definer set search_path = metis, public as $$
declare e record; v_n int; v_id uuid; v_title text;
begin
  if p_eng is null or not metis.cw_can_work(p_eng) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_stage is null or p_stage not in ('discover','design','align','execute','evolve','closing') then
    raise exception 'VALIDACION: etapa inválida' using errcode = 'P0001';
  end if;
  select * into e from metis.cw_engagements where id = p_eng for update;
  if p_stage <> 'closing' and coalesce(e.stages->>p_stage, 'pending') in ('not_contracted','not_applicable') then
    raise exception 'VALIDACION: esta etapa no forma parte del encargo' using errcode = 'P0001';
  end if;
  select coalesce(max(n), 0) + 1 into v_n from metis.cw_decks where engagement_id = p_eng and stage = p_stage;
  v_title := case p_stage when 'closing' then 'Cierre del encargo' else initcap(p_stage) end || ' · ' || e.name;
  insert into metis.cw_decks (engagement_id, tenant_id, stage, n, title, cutoff, snapshot, created_by)
  values (p_eng, e.tenant_id, p_stage, v_n, left(v_title, 160), now(), metis.cw_deck_snapshot(p_eng, p_stage), auth.uid())
  returning id into v_id;
  insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
  values (p_eng, e.tenant_id, auth.uid(), 'deck:create', jsonb_build_object('deck_id', v_id, 'stage', p_stage, 'n', v_n));
  return v_id;
end $$;
revoke all on function metis.cw_deck_create(uuid, text) from public, anon;
grant execute on function metis.cw_deck_create(uuid, text) to authenticated, service_role;
