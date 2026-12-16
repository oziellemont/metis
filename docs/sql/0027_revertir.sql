-- Reversa de 0027_compromisos_tablero.sql
-- ATENCIÓN: borra comentarios, enlaces e historial de los compromisos y el avance (En curso/Bloqueado).
-- Los compromisos y su estado (abierto, cumplido, no cumplido, cancelado) no se tocan.

drop trigger if exists commitments_audit on metis.commitments;
drop function if exists metis.commitments_audit();
drop table if exists metis.commitment_events;
alter table metis.commitments drop constraint if exists commitments_progress_check;
alter table metis.commitments drop column if exists progress;
