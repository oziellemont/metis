-- METIS · Reversa de 0040 (subcompromisos con responsable, fecha, estado y nota).
-- Borra esos datos de los subcompromisos; los subcompromisos y su avance (0039) se conservan.

drop policy if exists commitment_steps_owner_update on metis.commitment_steps;
drop trigger if exists commitment_steps_owner_guard on metis.commitment_steps;
drop function if exists metis.commitment_steps_owner_guard();

drop trigger if exists trg_tenant_guard on metis.commitment_steps;
create trigger trg_tenant_guard before insert or update on metis.commitment_steps
  for each row execute function metis.assert_same_tenant('commitment_id', 'commitments', 'created_by', '@member');

drop index if exists metis.commitment_steps_owner_idx;
alter table metis.commitment_steps drop constraint if exists commitment_steps_progress_check;
alter table metis.commitment_steps drop constraint if exists commitment_steps_note_check;
alter table metis.commitment_steps drop column if exists note;
alter table metis.commitment_steps drop column if exists progress;
alter table metis.commitment_steps drop column if exists due_date;
alter table metis.commitment_steps drop column if exists owner_id;
