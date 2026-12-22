-- METIS · Reversa de 0041 (número de cada indicador y proyecto).
-- Quita el número; los elementos no cambian.

drop trigger if exists elements_number on metis.elements;
drop function if exists metis.elements_number();
drop table if exists metis.element_counters;
alter table metis.elements drop constraint if exists elements_num_unique;
alter table metis.elements drop constraint if exists elements_num_check;
alter table metis.elements drop column if exists num;
