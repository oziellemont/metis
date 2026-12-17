-- Reversa de 0028_revision_elementos.sql
-- ATENCIÓN: borra los Key Takeaways y Key Actions capturados en las sesiones.
-- Las sesiones, indicadores, proyectos y resultados no se tocan.

drop table if exists metis.session_element_reviews;
drop function if exists metis.element_scope_owner(uuid);
