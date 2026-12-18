-- Prueba de 0031. Corre dentro de una transacción y no deja datos.
begin;
-- En Supabase, anon tiene permisos de tabla en public y la RLS decide; aquí se simula igual.
grant insert, select on public.leads to anon;
insert into public.leads (name, email, company, score) values ('Sin versión', 'a@x.mx', 'A', 40);
do $$ begin
  if (select indice_version from public.leads where email = 'a@x.mx') <> '1' then raise exception '1: default'; end if;
end $$;
set local role anon;
insert into public.leads (name, email, company, score, indice_version) values ('V2', 'b@x.mx', 'B', 50, '2');
reset role;
do $$ begin
  if (select indice_version from public.leads where email = 'b@x.mx') <> '2' then raise exception '2: v2 anónimo'; end if;
  begin
    insert into public.leads (name, email, company, indice_version) values ('Mala', 'c@x.mx', 'C', 'v2; drop');
    raise exception '3: debió rechazar';
  exception when check_violation then null;
  end;
  begin
    insert into public.leads (name, email, company, indice_version) values ('Nula', 'd@x.mx', 'D', null);
    raise exception '4: debió rechazar nulo';
  exception when not_null_violation then null;
  end;
end $$;
set local role anon;
do $$ declare n int; begin
  begin
    select count(*) into n from public.leads;
    if n > 0 then raise exception '5: anónimo no debe leer'; end if;
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
select 'OK: indice_version' as resultado;
rollback;
