-- Reversa de 0025_cadencia.sql
-- ATENCIÓN: borra las sesiones trimestrales y anuales (y deja sus compromisos sin sesión)
-- y el registro de decisiones. Respaldar antes si ya hay datos reales.

delete from metis.sessions where kind in ('qsr', 'asp');

alter table metis.sessions drop constraint if exists sessions_period_quarter_check;
alter table metis.sessions drop column if exists period_quarter;
alter table metis.sessions drop constraint if exists sessions_decisions_array_check;
alter table metis.sessions drop column if exists decisions;

alter table metis.sessions drop constraint if exists sessions_kind_check;
alter table metis.sessions add constraint sessions_kind_check check (kind in ('wtw', 'wtm', 'rv'));
