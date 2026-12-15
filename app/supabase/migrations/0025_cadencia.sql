-- =============================================================================
-- METIS · 0025 · Mêtis Management Cadence (ritmo completo de gestión)
--
--  - Dos tipos nuevos de sesión, además de WTW (semanal), WTM (mensual) y RV (1 a 1):
--      'qsr' = Strategic Review (trimestral): prioridades, iniciativas y recursos.
--      'asp' = Strategy & Planning Session (anual): decisiones estratégicas, metas y presupuesto.
--  - Registro de decisiones dentro de cada sesión (sessions.decisions, jsonb):
--      [{ id, text, why?, ownerId?, elementScopeId?, createdAt, createdBy? }]
--    Las decisiones se guardan con la sesión y heredan sus permisos (las escribe el líder o un admin;
--    las leen los miembros de la empresa, igual que la sesión).
--
--  La aplicación detecta si esta migración ya corrió (columna sessions.decisions). Mientras no
--  corra, la plataforma sigue funcionando igual que antes y no ofrece los tipos nuevos.
--
-- Idempotente: se puede correr más de una vez. Reversa: docs/sql/0025_revertir.sql
-- =============================================================================

alter table metis.sessions drop constraint if exists sessions_kind_check;
alter table metis.sessions add constraint sessions_kind_check check (kind in ('wtw', 'wtm', 'rv', 'qsr', 'asp'));

alter table metis.sessions add column if not exists decisions jsonb not null default '[]'::jsonb;

alter table metis.sessions drop constraint if exists sessions_decisions_array_check;
alter table metis.sessions add constraint sessions_decisions_array_check check (jsonb_typeof(decisions) = 'array');

-- Periodo que revisa una sesión trimestral (1-4) o anual (año en period_year).
alter table metis.sessions add column if not exists period_quarter int;
alter table metis.sessions drop constraint if exists sessions_period_quarter_check;
alter table metis.sessions add constraint sessions_period_quarter_check check (period_quarter is null or period_quarter between 1 and 4);
