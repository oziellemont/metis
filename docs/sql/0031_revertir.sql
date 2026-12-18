-- Reversa de 0031 (versión del Índice en leads). El sitio sigue guardando respuestas sin la columna.
drop index if exists public.leads_indice_version_idx;
alter table public.leads drop constraint if exists leads_indice_version_chk;
alter table public.leads drop column if exists indice_version;
