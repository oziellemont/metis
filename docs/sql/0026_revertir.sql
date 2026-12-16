-- Reversa de 0026_biblioteca_etapa1.sql
-- ATENCIÓN: borra el historial de cambios de los datos y la bitácora de cierres de periodo.
-- Los datos (metis.results) no se tocan. Respaldar antes si ya hay información real.

drop trigger if exists results_audit on metis.results;
drop trigger if exists results_guard_closed on metis.results;
drop function if exists metis.results_audit();
drop function if exists metis.results_guard_closed();
drop function if exists metis.period_is_closed(uuid, int, int);

drop table if exists metis.result_history;
drop table if exists metis.period_closes;
