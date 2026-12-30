-- Run after provisioning and before inviting anyone, in a disposable staging project.
begin;
do $$
begin
 if (select count(*) from atlas_private.roster where active)<>3
 or (select count(*) from atlas_private.gateway)<>1 then raise exception 'Roster missing'; end if;
 if exists(select from pg_class where oid in ('public.atlas_work'::regclass,
 'public.atlas_requests'::regclass,'public.atlas_audit'::regclass,'public.atlas_presence'::regclass)
 and not relrowsecurity) then raise exception 'Missing RLS'; end if;
 if has_table_privilege('anon','public.atlas_work','SELECT')
 or has_column_privilege('authenticated','public.atlas_work','revision','UPDATE')
 or has_table_privilege('authenticated','public.atlas_work','DELETE')
 or has_table_privilege('authenticated','public.atlas_audit','INSERT')
 or has_table_privilege('authenticated','public.atlas_presence','SELECT')
 then raise exception 'Unexpected grants'; end if;
end $$;
set local role authenticated;
do $$
begin
 if public.atlas_slot() is not null or exists(select from public.atlas_work)
 or exists(select from public.atlas_requests) or exists(select from public.atlas_audit)
 then raise exception 'No-identity read succeeded'; end if;
 begin
  perform public.atlas_online();
  raise exception 'No-identity heartbeat succeeded';
 exception when insufficient_privilege then null;
 end;
end $$;
rollback;
