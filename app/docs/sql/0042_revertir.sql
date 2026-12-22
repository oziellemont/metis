-- METIS · Reversa de 0042 (ficha de proyecto, tareas y avance automático).
-- Quita la ficha y el vínculo de las tareas con su proyecto. Los compromisos siguen existiendo
-- (como compromisos normales) y los datos de avance ya guardados se quedan como estaban.

drop trigger if exists steps_project_sync on metis.commitment_steps;
drop trigger if exists commitments_project_sync on metis.commitments;
drop function if exists metis.steps_project_sync();
drop function if exists metis.commitments_project_sync();
drop function if exists metis.sync_project_progress(uuid);
drop function if exists metis.project_progress(uuid);

-- regla de escritura de compromisos y subcompromisos como en 0008 / 0039
drop policy if exists commitments_people_write on metis.commitments;
create policy commitments_people_write on metis.commitments for all
  using (tenant_id in (select metis.current_tenant_ids()) and (
         owner_id = auth.uid() or created_by = auth.uid() or requested_by = auth.uid()
         or (session_id is not null and metis.session_leader(session_id) = auth.uid())
         or metis.is_manager_of(tenant_id, owner_id)
         or metis.has_role(tenant_id, 'owner', 'admin')))
  with check (tenant_id in (select metis.current_tenant_ids()) and (
         owner_id = auth.uid() or created_by = auth.uid() or requested_by = auth.uid()
         or (session_id is not null and metis.session_leader(session_id) = auth.uid())
         or metis.is_manager_of(tenant_id, owner_id)
         or metis.has_role(tenant_id, 'owner', 'admin')));

create or replace function metis.can_write_commitment(p_commitment uuid)
returns boolean language sql stable security definer set search_path = metis, public as $$
  select exists (
    select 1 from metis.commitments c
    where c.id = p_commitment
      and c.tenant_id in (select metis.current_tenant_ids())
      and (c.owner_id = auth.uid() or c.created_by = auth.uid() or c.requested_by = auth.uid()
           or (c.session_id is not null and metis.session_leader(c.session_id) = auth.uid())
           or metis.is_manager_of(c.tenant_id, c.owner_id)
           or metis.has_role(c.tenant_id, 'owner', 'admin')));
$$;

drop trigger if exists trg_tenant_guard on metis.commitments;
create trigger trg_tenant_guard before insert or update on metis.commitments
  for each row execute function metis.assert_same_tenant('element_scope_id', 'element_scopes', 'owner_id', '@member', 'session_id', 'sessions',
                                                       'requested_by', '@member', 'created_by', '@member');

drop index if exists metis.commitments_project_idx;
alter table metis.commitments drop column if exists start_date;
alter table metis.commitments drop column if exists project_id;

drop table if exists metis.project_details;
drop function if exists metis.project_details_check();
drop function if exists metis.can_edit_project(uuid);
