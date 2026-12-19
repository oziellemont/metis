-- =============================================================================
-- METIS · 0037 · Métis Intelligence en el espacio de consultoría (P2)
--
-- Dos capacidades iniciales: Diagnóstico (Discover) y revisión de Estrategia (Design).
--
-- Candados (todos en la base, no sólo en la pantalla):
--   · Interruptor global (cw_ai_global), que sólo cambia el administrador métis. Arranca APAGADO.
--   · Autorización por empresa (cw_ai_settings): la activa o la apaga el dueño del portal, o el administrador
--     métis dejando escrita la autorización del cliente. Arranca APAGADA para todas.
--   · Tope mensual por empresa (20 USD por omisión) y tope mensual global. Antes de llamar al proveedor se
--     reserva el costo estimado; al terminar se ajusta al costo real. Si no alcanza, no se llama.
--   · Una sola consulta en curso por encargo y un máximo diario por persona.
--   · Sólo quien trabaja en el encargo consulta y ve los resultados. El cliente nunca ve la bitácora.
--
-- El contexto que se manda al proveedor lo arma esta base (cw_ai_context) y sólo puede salir del encargo
-- pedido: nunca de otra empresa. No incluye las notas privadas del consultor ni nombres de quien respondió
-- el Índice. Las transcripciones sólo existen con consentimiento (regla de 0032).
--
-- La IA no escribe nada: el servidor guarda su resultado en la bitácora (cw_ai_finish, sólo con la llave
-- de servicio) y el consultor decide si le sirve, lo descarta o lo convierte en hallazgo con sus permisos.
--
-- No modifica tablas existentes. Reversa: docs/sql/0037_revertir.sql. Idempotente.
-- =============================================================================

-- --------------------------------------------------------------- tablas ---
create table if not exists metis.cw_ai_global (
  id                 int primary key default 1 check (id = 1),
  enabled            boolean not null default false,
  monthly_cap_usd    numeric(10,2) not null default 100 check (monthly_cap_usd between 0 and 10000),
  tenant_default_usd numeric(10,2) not null default 20 check (tenant_default_usd between 0 and 1000),
  user_daily_runs    int not null default 40 check (user_daily_runs between 1 and 500),
  model              text not null default 'gpt-4.1-mini' check (model in ('gpt-4.1-mini','gpt-4o-mini','gpt-4.1')),
  price_in_per_m     numeric(10,4) not null default 0.40,
  price_out_per_m    numeric(10,4) not null default 1.60,
  max_output_tokens  int not null default 1800 check (max_output_tokens between 200 and 4000),
  updated_by         uuid references metis.profiles(id) on delete set null,
  updated_at         timestamptz not null default now()
);
insert into metis.cw_ai_global (id) values (1) on conflict (id) do nothing;

create table if not exists metis.cw_ai_settings (
  tenant_id          uuid primary key references metis.tenants(id) on delete cascade,
  enabled            boolean not null default false,
  monthly_cap_usd    numeric(10,2) check (monthly_cap_usd is null or monthly_cap_usd between 0 and 1000),
  authorized_by      uuid references metis.profiles(id) on delete set null,
  authorized_at      timestamptz,
  authorization_note text check (authorization_note is null or char_length(authorization_note) <= 500),
  updated_by         uuid references metis.profiles(id) on delete set null,
  updated_at         timestamptz not null default now()
);

-- Gasto por mes: scope = 'global' o 'tenant:<id>'; period = 'YYYY-MM' (hora de Monterrey).
create table if not exists metis.cw_ai_usage (
  scope    text not null check (scope = 'global' or scope ~ '^tenant:[0-9a-f-]{36}$'),
  period   text not null check (period ~ '^[0-9]{4}-[0-9]{2}$'),
  cost_usd numeric(12,6) not null default 0,
  calls    int not null default 0,
  primary key (scope, period)
);

create table if not exists metis.cw_ai_runs (
  id             uuid primary key default gen_random_uuid(),
  engagement_id  uuid not null references metis.cw_engagements(id) on delete cascade,
  tenant_id      uuid not null references metis.tenants(id) on delete cascade,
  user_id        uuid references metis.profiles(id) on delete set null,
  capability     text not null check (capability in ('diagnosis','strategy')),
  stage          text not null check (stage in ('discover','design','align','execute','evolve')),
  model          text not null,
  prompt_version text check (prompt_version is null or char_length(prompt_version) <= 40),
  status         text not null default 'running' check (status in ('running','ok','error')),
  sources        jsonb not null default '[]'::jsonb check (jsonb_typeof(sources) = 'array'),
  result         jsonb check (result is null or (jsonb_typeof(result) = 'object' and pg_column_size(result) < 200000)),
  est_usd        numeric(12,6) not null default 0,
  cost_usd       numeric(12,6),
  input_tokens   int,
  output_tokens  int,
  latency_ms     int,
  error          text check (error is null or char_length(error) <= 300),
  decision       text check (decision in ('useful','discarded')),
  applied        int[] not null default '{}',
  decided_by     uuid references metis.profiles(id) on delete set null,
  decided_at     timestamptz,
  period         text not null,
  created_at     timestamptz not null default now(),
  finished_at    timestamptz
);
create index if not exists cw_ai_runs_eng_idx on metis.cw_ai_runs (engagement_id, created_at desc);
create index if not exists cw_ai_runs_user_idx on metis.cw_ai_runs (user_id, created_at desc);

-- ------------------------------------------------------------------ RLS ---
alter table metis.cw_ai_global enable row level security;
alter table metis.cw_ai_settings enable row level security;
alter table metis.cw_ai_usage enable row level security;
alter table metis.cw_ai_runs enable row level security;

drop policy if exists cw_ai_global_admin on metis.cw_ai_global;
create policy cw_ai_global_admin on metis.cw_ai_global for select using (metis.is_platform_admin());
drop policy if exists cw_ai_settings_read on metis.cw_ai_settings;
create policy cw_ai_settings_read on metis.cw_ai_settings for select using (
  metis.is_platform_admin() or exists (select 1 from metis.memberships m where m.tenant_id = cw_ai_settings.tenant_id
                                         and m.user_id = auth.uid() and m.active and m.role = 'owner'));
drop policy if exists cw_ai_usage_admin on metis.cw_ai_usage;
create policy cw_ai_usage_admin on metis.cw_ai_usage for select using (metis.is_platform_admin());
drop policy if exists cw_ai_runs_read on metis.cw_ai_runs;
create policy cw_ai_runs_read on metis.cw_ai_runs for select using (metis.cw_can_work(engagement_id));

revoke all on metis.cw_ai_global, metis.cw_ai_settings, metis.cw_ai_usage, metis.cw_ai_runs from anon, authenticated;
grant select on metis.cw_ai_global, metis.cw_ai_settings, metis.cw_ai_usage, metis.cw_ai_runs to authenticated;
grant all on metis.cw_ai_global, metis.cw_ai_settings, metis.cw_ai_usage, metis.cw_ai_runs to service_role;

-- ------------------------------------------------------------ utilerías ---
create or replace function metis.cw_ai_period()
returns text language sql stable as $$ select to_char(now() at time zone 'America/Monterrey', 'YYYY-MM') $$;

create or replace function metis.cw_ai_is_owner(p_tenant uuid)
returns boolean language sql stable security definer set search_path = metis, public as $$
  select exists (select 1 from metis.memberships m where m.tenant_id = p_tenant and m.user_id = auth.uid() and m.active and m.role = 'owner');
$$;

create or replace function metis.cw_ai_cap_of(p_tenant uuid)
returns numeric language sql stable security definer set search_path = metis, public as $$
  select coalesce((select monthly_cap_usd from metis.cw_ai_settings where tenant_id = p_tenant),
                  (select tenant_default_usd from metis.cw_ai_global where id = 1), 20);
$$;

create or replace function metis.cw_ai_spent(p_scope text)
returns numeric language sql stable security definer set search_path = metis, public as $$
  select coalesce((select cost_usd from metis.cw_ai_usage where scope = p_scope and period = metis.cw_ai_period()), 0);
$$;

-- ------------------------------------------------------------- contexto ---
-- Lo que se manda al proveedor. Sólo del encargo pedido. Cada elemento lleva una referencia corta (E3, H2…)
-- que la IA debe citar; 'refs' guarda a qué registro apunta cada una. No incluye notas privadas del consultor
-- (cw_notes) ni el nombre de quien respondió el Índice.
create or replace function metis.cw_ai_context(p_eng uuid, p_cap text)
returns jsonb language plpgsql stable security definer set search_path = metis, public as $$
declare
  e metis.cw_engagements; ev jsonb; fi jsonb; iv jsonb; rq jsonb; ix jsonb; bp jsonb; de jsonb; refs jsonb := '[]'::jsonb;
  bpv record;
begin
  select * into e from metis.cw_engagements where id = p_eng;
  if e.id is null then raise exception 'CW: encargo inexistente' using errcode = '23503'; end if;

  -- Evidencia (todas las del encargo; en Estrategia sólo la ligada a hallazgos incluidos).
  with x as (
    select v.*, row_number() over (order by v.created_at, v.id) rn from metis.cw_evidence v
    where v.engagement_id = p_eng
      and (p_cap = 'diagnosis' or exists (select 1 from metis.cw_finding_evidence fe join metis.cw_findings f on f.id = fe.finding_id
                                          where fe.evidence_id = v.id and f.included))
    order by v.created_at, v.id limit 60)
  select coalesce(jsonb_agg(jsonb_build_object('ref', 'E' || rn, 'tipo', kind, 'titulo', title, 'texto', left(coalesce(body, ''), 600),
                                               'fuente', source, 'visibilidad', visibility) order by rn), '[]'::jsonb),
         coalesce(jsonb_agg(jsonb_build_object('ref', 'E' || rn, 'kind', 'evidence', 'id', id, 'label', left(title, 120)) order by rn), '[]'::jsonb)
    into ev, refs from x;

  -- Hallazgos con sus evidencias (por referencia).
  with ex as (
    select v.id, 'E' || row_number() over (order by v.created_at, v.id) ref from metis.cw_evidence v
    where v.engagement_id = p_eng
      and (p_cap = 'diagnosis' or exists (select 1 from metis.cw_finding_evidence fe join metis.cw_findings f on f.id = fe.finding_id
                                          where fe.evidence_id = v.id and f.included))
    order by v.created_at, v.id limit 60),
  x as (
    select f.*, row_number() over (order by f.priority, f.created_at, f.id) rn from metis.cw_findings f
    where f.engagement_id = p_eng and (p_cap = 'diagnosis' or f.included)
    order by f.priority, f.created_at, f.id limit 40)
  select coalesce(jsonb_agg(jsonb_build_object('ref', 'H' || rn, 'enunciado', statement, 'tipo', kind, 'impacto', impact, 'prioridad', priority,
                                               'dimension', dimension, 'incluido', included, 'incertidumbre', uncertainty,
                                               'evidencia', coalesce((select jsonb_agg(ex.ref order by ex.ref) from metis.cw_finding_evidence fe
                                                                      join ex on ex.id = fe.evidence_id where fe.finding_id = x.id), '[]'::jsonb)) order by rn), '[]'::jsonb),
         refs || coalesce(jsonb_agg(jsonb_build_object('ref', 'H' || rn, 'kind', 'finding', 'id', id, 'label', left(statement, 120)) order by rn), '[]'::jsonb)
    into fi, refs from x;

  -- Índice del equipo: sólo respuestas, sin nombre ni puesto.
  select coalesce(jsonb_agg(jsonb_build_object('r', 'R' || rn, 'respuestas', answers, 'version', indice_version) order by rn), '[]'::jsonb)
    into ix from (select answers, indice_version, row_number() over (order by created_at, id) rn
                  from metis.cw_index_responses where engagement_id = p_eng order by created_at, id limit 60) r;
  if jsonb_array_length(ix) > 0 then
    refs := refs || jsonb_build_object('ref', 'IDX', 'kind', 'index', 'id', p_eng, 'label', 'Índice del equipo directivo');
  end if;

  if p_cap = 'diagnosis' then
    with x as (
      select i.*, row_number() over (order by i.held_on nulls last, i.created_at, i.id) rn from metis.cw_interviews i
      where i.engagement_id = p_eng and i.status = 'done' and (coalesce(i.notes, '') <> '' or i.transcript is not null)
      order by i.held_on nulls last, i.created_at, i.id limit 20)
    select coalesce(jsonb_agg(jsonb_build_object('ref', 'N' || rn, 'puesto', coalesce(role, 'Sin puesto'), 'fecha', held_on,
                                                 'notas', left(coalesce(notes, ''), 2500),
                                                 'transcripcion', case when consent_transcript then left(transcript, 4000) end) order by rn), '[]'::jsonb),
           refs || coalesce(jsonb_agg(jsonb_build_object('ref', 'N' || rn, 'kind', 'interview', 'id', id,
                                                         'label', 'Entrevista · ' || coalesce(role, 'sin puesto')) order by rn), '[]'::jsonb)
      into iv, refs from x;
    with x as (
      select q.*, row_number() over (order by q.created_at, q.id) rn from metis.cw_info_requests q
      where q.engagement_id = p_eng order by q.created_at, q.id limit 30)
    select coalesce(jsonb_agg(jsonb_build_object('ref', 'S' || rn, 'solicitud', title, 'estado', status, 'fecha_limite', due_on) order by rn), '[]'::jsonb),
           refs || coalesce(jsonb_agg(jsonb_build_object('ref', 'S' || rn, 'kind', 'request', 'id', id, 'label', left(title, 120)) order by rn), '[]'::jsonb)
      into rq, refs from x;
    return jsonb_build_object('capacidad', 'diagnosis', 'empresa_equipo_directivo', e.exec_team_size,
      'indice', ix, 'hallazgos', fi, 'evidencia', ev, 'entrevistas', iv, 'solicitudes', rq, 'refs', refs);
  end if;

  -- Estrategia: la última versión del Blueprint (cualquier estado), la estrategia oficial y las decisiones de Design.
  select v.n, v.status, v.content into bpv from metis.cw_versions v join metis.cw_deliverables d on d.id = v.deliverable_id
   where v.engagement_id = p_eng and d.kind = 'blueprint' order by v.created_at desc, v.n desc limit 1;
  bp := case when bpv.n is null then null else jsonb_build_object('ref', 'BP', 'version', bpv.n, 'estado', bpv.status,
          'mega', bpv.content->'mega', 'laes', bpv.content->'laes', 'renuncias', bpv.content->'renuncias') end;
  if bp is not null then refs := refs || jsonb_build_object('ref', 'BP', 'kind', 'blueprint', 'id', p_eng, 'label', 'Blueprint v' || bpv.n); end if;
  refs := refs || jsonb_build_object('ref', 'OF', 'kind', 'official', 'id', e.tenant_id, 'label', 'Estrategia vigente del portal');
  with x as (
    select d.*, row_number() over (order by d.created_at, d.id) rn from metis.cw_decisions d
    where d.engagement_id = p_eng and d.stage = 'design' order by d.created_at, d.id limit 20)
  select coalesce(jsonb_agg(jsonb_build_object('ref', 'D' || rn, 'titulo', title, 'decision', left(decision, 800), 'razon', left(coalesce(rationale, ''), 800)) order by rn), '[]'::jsonb),
         refs || coalesce(jsonb_agg(jsonb_build_object('ref', 'D' || rn, 'kind', 'decision', 'id', id, 'label', left(title, 120)) order by rn), '[]'::jsonb)
    into de, refs from x;
  return jsonb_build_object('capacidad', 'strategy', 'blueprint', bp, 'estrategia_oficial', metis.cw_official_snapshot(e.tenant_id),
    'hallazgos', fi, 'evidencia', ev, 'indice', ix, 'decisiones', de, 'refs', refs);
end $$;
revoke all on function metis.cw_ai_context(uuid, text) from public, anon, authenticated;

-- --------------------------------------------------------------- estado ---
-- Lo que ve el consultor en el panel: si está encendida, por qué no, y cuánto lleva la empresa en el mes.
create or replace function metis.cw_ai_status(p_eng uuid)
returns jsonb language plpgsql stable security definer set search_path = metis, public as $$
declare e metis.cw_engagements; g metis.cw_ai_global; s metis.cw_ai_settings;
begin
  if not metis.cw_can_work(p_eng) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into e from metis.cw_engagements where id = p_eng;
  select * into g from metis.cw_ai_global where id = 1;
  select * into s from metis.cw_ai_settings where tenant_id = e.tenant_id;
  return jsonb_build_object(
    'global_enabled', coalesce(g.enabled, false),
    'tenant_enabled', coalesce(s.enabled, false),
    'cap_usd', metis.cw_ai_cap_of(e.tenant_id),
    'spent_usd', metis.cw_ai_spent('tenant:' || e.tenant_id),
    'global_left', coalesce(g.monthly_cap_usd, 0) - metis.cw_ai_spent('global'),
    'authorized_at', s.authorized_at,
    'authorized_by', (select full_name from metis.profiles where id = s.authorized_by),
    'model', g.model);
end $$;

-- ---------------------------------------------------------- consultar ---
-- Paso 1 (con la sesión del consultor): revisa permisos, candados y topes; reserva el costo estimado,
-- abre la consulta en la bitácora y regresa el contexto autorizado. No llama al proveedor.
create or replace function metis.cw_ai_begin(p_eng uuid, p_capability text)
returns jsonb language plpgsql security definer set search_path = metis, public as $$
declare
  e metis.cw_engagements; g metis.cw_ai_global; s metis.cw_ai_settings; ctx jsonb; est numeric; per text := metis.cw_ai_period();
  ts text; spent_t numeric; spent_g numeric; v_run uuid; v_stage text;
begin
  if auth.uid() is null or not metis.cw_can_work(p_eng) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_capability not in ('diagnosis','strategy') then raise exception 'IA_CAPACIDAD: esa capacidad todavía no existe' using errcode = 'P0001'; end if;
  v_stage := case p_capability when 'diagnosis' then 'discover' else 'design' end;
  select * into e from metis.cw_engagements where id = p_eng;
  select * into g from metis.cw_ai_global where id = 1;
  if not coalesce(g.enabled, false) then raise exception 'IA_APAGADA: Métis Intelligence está apagada para toda la plataforma' using errcode = 'P0001'; end if;
  select * into s from metis.cw_ai_settings where tenant_id = e.tenant_id;
  if not coalesce(s.enabled, false) then raise exception 'IA_NO_AUTORIZADA: la empresa no ha autorizado el uso de IA sobre su información' using errcode = 'P0001'; end if;
  if e.status <> 'active' then raise exception 'IA_ENCARGO: el encargo no está activo' using errcode = 'P0001'; end if;
  if (e.stages->>v_stage) in ('not_contracted','not_applicable') then raise exception 'IA_ETAPA: esa etapa no forma parte del encargo' using errcode = 'P0001'; end if;

  -- Una consulta a la vez por encargo (las que se quedaron colgadas más de 3 minutos se cierran como error).
  update metis.cw_ai_runs set status = 'error', error = 'Sin respuesta del servidor', finished_at = now()
   where engagement_id = p_eng and status = 'running' and created_at < now() - interval '3 minutes';
  perform pg_advisory_xact_lock(hashtext('cw_ai:' || p_eng::text));
  if exists (select 1 from metis.cw_ai_runs where engagement_id = p_eng and status = 'running') then
    raise exception 'IA_EN_CURSO: ya hay una consulta en curso para este encargo; espera a que termine' using errcode = 'P0001';
  end if;
  if (select count(*) from metis.cw_ai_runs where user_id = auth.uid() and created_at > now() - interval '1 day') >= g.user_daily_runs then
    raise exception 'IA_TOPE: llegaste al máximo de consultas por día' using errcode = 'P0001';
  end if;

  ctx := metis.cw_ai_context(p_eng, p_capability);
  -- Abstención: sin material suficiente no se llama al proveedor ni se cobra.
  if p_capability = 'diagnosis' and jsonb_array_length(ctx->'evidencia') = 0 and jsonb_array_length(ctx->'entrevistas') = 0
     and jsonb_array_length(ctx->'hallazgos') = 0 then
    raise exception 'SIN_CONTEXTO: agrega evidencia, notas de entrevistas o hallazgos antes de pedir un diagnóstico' using errcode = 'P0001';
  end if;
  if p_capability = 'strategy' and ctx->'blueprint' is null and jsonb_array_length(ctx#>'{estrategia_oficial,objectives}') = 0 then
    raise exception 'SIN_CONTEXTO: no hay Blueprint ni estrategia en el portal que revisar' using errcode = 'P0001';
  end if;

  est := round(((char_length((ctx - 'refs')::text) / 3.2 + 2000) * g.price_in_per_m + g.max_output_tokens * g.price_out_per_m) / 1000000.0, 6);
  ts := 'tenant:' || e.tenant_id;
  insert into metis.cw_ai_usage (scope, period) values ('global', per), (ts, per) on conflict do nothing;
  select cost_usd into spent_g from metis.cw_ai_usage where scope = 'global' and period = per for update;
  select cost_usd into spent_t from metis.cw_ai_usage where scope = ts and period = per for update;
  if spent_t + est > metis.cw_ai_cap_of(e.tenant_id) then
    raise exception 'IA_TOPE: la empresa llegó a su tope mensual de IA' using errcode = 'P0001';
  end if;
  if spent_g + est > g.monthly_cap_usd then
    raise exception 'IA_TOPE: se alcanzó el tope mensual global de IA' using errcode = 'P0001';
  end if;
  update metis.cw_ai_usage set cost_usd = cost_usd + est, calls = calls + 1 where period = per and scope in ('global', ts);

  insert into metis.cw_ai_runs (engagement_id, tenant_id, user_id, capability, stage, model, sources, est_usd, period)
  values (p_eng, e.tenant_id, auth.uid(), p_capability, v_stage, g.model, ctx->'refs', est, per)
  returning id into v_run;
  insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
  values (p_eng, e.tenant_id, auth.uid(), 'ai:run', jsonb_build_object('run', v_run, 'capability', p_capability));
  return jsonb_build_object('run_id', v_run, 'model', g.model, 'max_output_tokens', g.max_output_tokens, 'context', ctx - 'refs', 'refs', ctx->'refs');
end $$;

-- Paso 2 (sólo el servidor, con la llave de servicio): guarda el resultado y ajusta el gasto al costo real.
create or replace function metis.cw_ai_finish(p_run uuid, p_status text, p_result jsonb, p_input_tokens int, p_output_tokens int,
                                              p_latency_ms int, p_error text, p_prompt_version text)
returns void language plpgsql security definer set search_path = metis, public as $$
declare r metis.cw_ai_runs; g metis.cw_ai_global; cost numeric;
begin
  if p_status not in ('ok','error') then raise exception 'CW: estado inválido' using errcode = '22023'; end if;
  select * into r from metis.cw_ai_runs where id = p_run for update;
  if r.id is null or r.status <> 'running' then return; end if;
  select * into g from metis.cw_ai_global where id = 1;
  cost := round((greatest(coalesce(p_input_tokens, 0), 0) * g.price_in_per_m + greatest(coalesce(p_output_tokens, 0), 0) * g.price_out_per_m) / 1000000.0, 6);
  update metis.cw_ai_usage set cost_usd = greatest(cost_usd + cost - r.est_usd, 0)
   where period = r.period and scope in ('global', 'tenant:' || r.tenant_id);
  update metis.cw_ai_runs set status = p_status, result = case when p_status = 'ok' then p_result end, cost_usd = cost,
         input_tokens = p_input_tokens, output_tokens = p_output_tokens, latency_ms = p_latency_ms,
         error = left(p_error, 300), prompt_version = left(p_prompt_version, 40), finished_at = now()
   where id = p_run;
end $$;

-- Revisión humana: le sirvió, la descartó o convirtió un punto en hallazgo (el hallazgo lo crea el consultor aparte).
create or replace function metis.cw_ai_decide(p_run uuid, p_decision text, p_item int default null)
returns void language plpgsql security definer set search_path = metis, public as $$
declare r metis.cw_ai_runs;
begin
  select * into r from metis.cw_ai_runs where id = p_run;
  if r.id is null or not metis.cw_can_work(r.engagement_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if r.status <> 'ok' then raise exception 'IA_ESTADO: sólo se revisa una consulta terminada' using errcode = 'P0001'; end if;
  if p_item is not null then
    if p_item < 0 or p_item > 200 then raise exception 'CW: punto inválido' using errcode = '22023'; end if;
    update metis.cw_ai_runs set applied = case when p_item = any(applied) then applied else applied || p_item end,
           decision = coalesce(decision, 'useful'), decided_by = auth.uid(), decided_at = now() where id = p_run;
  else
    if p_decision not in ('useful','discarded') then raise exception 'CW: decisión inválida' using errcode = '22023'; end if;
    update metis.cw_ai_runs set decision = p_decision, decided_by = auth.uid(), decided_at = now() where id = p_run;
  end if;
  insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
  values (r.engagement_id, r.tenant_id, auth.uid(), 'ai:decide', jsonb_strip_nulls(jsonb_build_object('run', p_run, 'decision', p_decision, 'item', p_item)));
end $$;

-- ------------------------------------------------------- autorización ---
-- Empresas donde la persona es dueña y hay un encargo de consultoría: para decidir si autoriza la IA.
create or replace function metis.cw_ai_client()
returns table (tenant_id uuid, tenant_name text, enabled boolean, authorized_at timestamptz, authorized_by text, cap_usd numeric, spent_usd numeric)
language sql stable security definer set search_path = metis, public as $$
  select t.id, t.name, coalesce(s.enabled, false), s.authorized_at, (select full_name from metis.profiles where id = s.authorized_by),
         metis.cw_ai_cap_of(t.id), metis.cw_ai_spent('tenant:' || t.id)
  from metis.tenants t left join metis.cw_ai_settings s on s.tenant_id = t.id
  where metis.cw_ai_is_owner(t.id) and exists (select 1 from metis.cw_engagements e where e.tenant_id = t.id)
  order by t.name;
$$;

create or replace function metis.cw_ai_set(p_tenant uuid, p_enabled boolean, p_note text default null)
returns void language plpgsql security definer set search_path = metis, public as $$
declare owner boolean := metis.cw_ai_is_owner(p_tenant); note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if auth.uid() is null or not (owner or metis.is_platform_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_enabled is null then raise exception 'CW: falta la decisión' using errcode = '22023'; end if;
  if p_enabled and not owner and char_length(coalesce(note, '')) < 10 then
    raise exception 'IA_NOTA: escribe cómo autorizó el cliente (quién, cuándo y por qué medio)' using errcode = 'P0001';
  end if;
  if char_length(coalesce(note, '')) > 500 then raise exception 'CW: la nota es demasiado larga' using errcode = '22023'; end if;
  insert into metis.cw_ai_settings (tenant_id, enabled, authorized_by, authorized_at, authorization_note, updated_by, updated_at)
  values (p_tenant, p_enabled, case when p_enabled then auth.uid() end, case when p_enabled then now() end,
          case when p_enabled then coalesce(note, 'Autorizado por el dueño del portal') end, auth.uid(), now())
  on conflict (tenant_id) do update set enabled = excluded.enabled,
    authorized_by = case when excluded.enabled then excluded.authorized_by else metis.cw_ai_settings.authorized_by end,
    authorized_at = case when excluded.enabled then excluded.authorized_at else metis.cw_ai_settings.authorized_at end,
    authorization_note = case when excluded.enabled then excluded.authorization_note else metis.cw_ai_settings.authorization_note end,
    updated_by = excluded.updated_by, updated_at = now();
  insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
  values (null, p_tenant, auth.uid(), case when p_enabled then 'ai:on' else 'ai:off' end,
          jsonb_strip_nulls(jsonb_build_object('by', case when owner then 'owner' else 'admin' end, 'note', note)));
end $$;

-- ------------------------------------------------------ administración ---
create or replace function metis.cw_ai_cap_set(p_tenant uuid, p_cap numeric)
returns void language plpgsql security definer set search_path = metis, public as $$
begin
  if not metis.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_cap is null or p_cap < 0 or p_cap > 1000 then raise exception 'IA_TOPE_INVALIDO: el tope va de 0 a 1,000 dólares' using errcode = 'P0001'; end if;
  insert into metis.cw_ai_settings (tenant_id, monthly_cap_usd, updated_by) values (p_tenant, p_cap, auth.uid())
  on conflict (tenant_id) do update set monthly_cap_usd = excluded.monthly_cap_usd, updated_by = auth.uid(), updated_at = now();
  insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
  values (null, p_tenant, auth.uid(), 'ai:cap', jsonb_build_object('cap', p_cap));
end $$;

create or replace function metis.cw_ai_global_set(p_enabled boolean, p_cap numeric, p_model text default null)
returns void language plpgsql security definer set search_path = metis, public as $$
declare m text;
begin
  if not metis.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_cap is null or p_cap < 0 or p_cap > 10000 then raise exception 'IA_TOPE_INVALIDO: el tope global va de 0 a 10,000 dólares' using errcode = 'P0001'; end if;
  m := coalesce(p_model, (select model from metis.cw_ai_global where id = 1));
  if m not in ('gpt-4.1-mini','gpt-4o-mini','gpt-4.1') then raise exception 'IA_MODELO: modelo no permitido' using errcode = 'P0001'; end if;
  update metis.cw_ai_global set enabled = coalesce(p_enabled, false), monthly_cap_usd = p_cap, model = m,
         price_in_per_m = case m when 'gpt-4.1-mini' then 0.40 when 'gpt-4o-mini' then 0.15 else 2.00 end,
         price_out_per_m = case m when 'gpt-4.1-mini' then 1.60 when 'gpt-4o-mini' then 0.60 else 8.00 end,
         updated_by = auth.uid(), updated_at = now()
   where id = 1;
  insert into metis.cw_audit (engagement_id, tenant_id, actor_id, action, detail)
  values (null, null, auth.uid(), 'ai:global', jsonb_build_object('enabled', coalesce(p_enabled, false), 'cap', p_cap, 'model', m));
end $$;

-- Tablero del administrador: candado global, empresas con encargo, gasto del mes y calidad (revisión humana).
create or replace function metis.cw_ai_admin()
returns jsonb language plpgsql stable security definer set search_path = metis, public as $$
declare g metis.cw_ai_global; per text := metis.cw_ai_period();
begin
  if not metis.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into g from metis.cw_ai_global where id = 1;
  return jsonb_build_object(
    'global', jsonb_build_object('enabled', g.enabled, 'cap_usd', g.monthly_cap_usd, 'model', g.model, 'tenant_default_usd', g.tenant_default_usd,
                                 'user_daily_runs', g.user_daily_runs, 'spent_usd', metis.cw_ai_spent('global'), 'period', per),
    'tenants', coalesce((select jsonb_agg(jsonb_build_object('tenant_id', t.id, 'name', t.name, 'enabled', coalesce(s.enabled, false),
                                                             'cap_usd', metis.cw_ai_cap_of(t.id), 'spent_usd', metis.cw_ai_spent('tenant:' || t.id),
                                                             'authorized_at', s.authorized_at, 'note', s.authorization_note,
                                                             'authorized_by', (select full_name from metis.profiles where id = s.authorized_by)) order by t.name)
                         from metis.tenants t left join metis.cw_ai_settings s on s.tenant_id = t.id
                         where exists (select 1 from metis.cw_engagements e where e.tenant_id = t.id)), '[]'::jsonb),
    'quality', (select jsonb_build_object(
                  'runs', count(*), 'ok', count(*) filter (where status = 'ok'), 'errors', count(*) filter (where status = 'error'),
                  'reviewed', count(*) filter (where decision is not null), 'useful', count(*) filter (where decision = 'useful'),
                  'discarded', count(*) filter (where decision = 'discarded'), 'applied_items', coalesce(sum(cardinality(applied)), 0),
                  'cost_usd', coalesce(sum(cost_usd), 0), 'avg_latency_ms', coalesce(round(avg(latency_ms)), 0))
                from metis.cw_ai_runs where period = per));
end $$;

-- --------------------------------------------------------------- grants ---
do $$
declare f text;
begin
  foreach f in array array['metis.cw_ai_period()','metis.cw_ai_is_owner(uuid)','metis.cw_ai_cap_of(uuid)','metis.cw_ai_spent(text)']
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
  foreach f in array array['metis.cw_ai_status(uuid)','metis.cw_ai_begin(uuid, text)','metis.cw_ai_decide(uuid, text, integer)',
                           'metis.cw_ai_client()','metis.cw_ai_set(uuid, boolean, text)','metis.cw_ai_cap_set(uuid, numeric)',
                           'metis.cw_ai_global_set(boolean, numeric, text)','metis.cw_ai_admin()']
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;
-- Guardar el resultado sólo lo puede hacer el servidor (llave de servicio): ni el consultor ni el cliente.
revoke all on function metis.cw_ai_finish(uuid, text, jsonb, int, int, int, text, text) from public, anon, authenticated;
grant execute on function metis.cw_ai_finish(uuid, text, jsonb, int, int, int, text, text) to service_role;
revoke all on function metis.cw_ai_context(uuid, text) from public, anon, authenticated;
grant execute on function metis.cw_ai_context(uuid, text) to service_role;
