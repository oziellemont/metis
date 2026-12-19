-- =============================================================================
-- METIS · Reversa de 0034 · Paquete de alineación (P1b)
--
-- Deja la base como estaba con 0032 + 0033:
--   · quita las funciones cw_al_* , cw_alignment_* y cw_official_alignment;
--   · quita la tabla element_sources (la «fuente» de cada Owner);
--   · regresa cw_submit, cw_plan y cw_publish a su texto de 0032;
--   · regresa los tipos de entregable a diagnóstico, Blueprint y genérico.
-- NO toca lo ya publicado al portal: elementos, alcances, Owners y scorecards se quedan.
-- ATENCIÓN: borra los entregables «Paquete de alineación» del espacio de consultoría
-- (sus versiones y revisiones) y las fuentes guardadas. Exporta antes lo que quieras conservar.
-- Una sola transacción: o se aplica completa o no cambia nada.
-- =============================================================================
begin;

delete from metis.cw_deliverables where kind = 'alignment';

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'metis' and (p.proname like 'cw\_al\_%' or p.proname like 'cw\_alignment\_%' or p.proname = 'cw_official_alignment') loop
    execute format('drop function if exists %s', r.sig);
  end loop;
end $$;

drop table if exists metis.element_sources;

alter table metis.cw_deliverables drop constraint if exists cw_deliverables_kind_check;
alter table metis.cw_deliverables add constraint cw_deliverables_kind_check
  check (kind in ('diagnosis','blueprint','generic'));

-- Texto original de 0032.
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

do $$
declare f text;
begin
  foreach f in array array['metis.cw_submit(uuid)','metis.cw_plan(uuid)','metis.cw_publish(uuid)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;

commit;
