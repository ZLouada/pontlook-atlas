-- Synthetic fixtures only. Supabase local stack on the disposable CI runner.
begin;
set local plpgsql.check_asserts=on;
insert into atlas_private.roster(slot,email) values
(1,'owner@example.invalid'),(2,'one@example.invalid'),(3,'two@example.invalid');
insert into atlas_private.gateway(fingerprint) values(sha256(convert_to('test-only','UTF8')));
do $$
begin
  begin
    insert into auth.users(id,email) values(gen_random_uuid(),'other@example.invalid');
    raise exception 'Unlisted identity created';
  exception when raise_exception then
    if sqlerrm <> 'Identity unavailable' then raise; end if;
  end;
  assert not has_table_privilege('anon','public.atlas_work','SELECT');
  assert not has_table_privilege('authenticated','public.atlas_audit','INSERT');
  assert not has_column_privilege('authenticated','public.atlas_work','revision','UPDATE');
end $$;
insert into auth.users(id,email,email_confirmed_at)
 select md5(slot::text)::uuid,email,case when slot<>3 then now() end from atlas_private.roster;
insert into auth.sessions(id,user_id)
 select md5('session'||slot)::uuid,md5(slot::text)::uuid from atlas_private.roster;
create function pg_temp.identity_for(n int,level text default 'aal1') returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',md5(n::text)::uuid,'session_id',md5('session'||n)::uuid,'aal',level)::text,true);
$$;
set local role authenticated;
select pg_temp.identity_for(2);
do $$ begin assert public.atlas_slot() is null; end $$;
set local request.headers='{"x-atlas-gate":"test-only"}';
select pg_temp.identity_for(3);
do $$ begin assert public.atlas_slot() is null; end $$;
select pg_temp.identity_for(2);
do $$
declare lead uuid;
begin
 assert public.atlas_slot()=2;
 assert public.atlas_online()=array[2];
 insert into public.atlas_work(kind,payload) values('lead',
 '{"kind":"lead","stage":"new","title":"Sample","archived":false,"owner":"","due":"","notes":"","notice":10}') returning id into lead;
 update public.atlas_work set payload=payload||'{"stage":"won"}'::jsonb where id=lead and revision=1;
 assert (select revision=2 and payload#>>'{history,0,event}'='won' and jsonb_array_length(payload->'history')=2 from public.atlas_work where id=lead);
 update public.atlas_work set payload=payload where id=lead and revision=1;
 assert not found;
 begin
   insert into public.atlas_work(kind,payload) select kind,payload from public.atlas_work where id=lead;
   raise exception 'Duplicate tender accepted';
 exception when unique_violation then null; end;
 insert into public.atlas_requests(team,country,city,topic,language,format,month,seats) values('Sample','AE','Dubai','lead','en','onsite','2099-01',5);
 delete from public.atlas_requests;
 assert not found;
 assert not exists(select from public.atlas_audit);
end $$;
select pg_temp.identity_for(1);
do $$ begin
 assert public.atlas_slot()=1;
 assert (select count(*)=3 from public.atlas_audit);
 delete from public.atlas_requests;
 assert found;
 assert (select count(*)=4 from public.atlas_audit);
end $$;
select pg_temp.identity_for(2);
do $$ begin
 assert not has_table_privilege('anon','public.atlas_time','SELECT');
 assert not has_column_privilege('authenticated','public.atlas_time','slot','INSERT');
 insert into public.atlas_time(category,label,started,ended) values ('travel','Example',now()-interval '1 hour',now());
 begin
   insert into public.atlas_time(category,label,started,ended) values ('focus','Overlap',now()-interval '10 minutes',now());
   raise exception 'Time overlap accepted';
 exception when exclusion_violation then null; end;
end $$;
select pg_temp.identity_for(1);
do $$ begin
 assert exists(select from public.atlas_time where slot=2);
 update public.atlas_time set archived=true where slot=2;
 assert not found;
 assert exists(select from public.atlas_audit where entity='atlas_time' and actor=2);
end $$;
select pg_temp.identity_for(2);
do $$ begin
 update public.atlas_time set archived=true where slot=2;
 assert found;
end $$;
select pg_temp.identity_for(1);
reset role;
update atlas_private.roster set active=false where slot=1;
set local role authenticated;
do $$ begin
 assert public.atlas_slot() is null;
 assert not exists(select from public.atlas_work);
 begin
   perform public.atlas_online();
   raise exception 'Revoked access accepted';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
begin;
set local plpgsql.check_asserts=on;
insert into atlas_private.gateway(fingerprint) values(sha256(convert_to('test-only','UTF8')));
insert into atlas_private.drive_key values('example',repeat('a',64));
set local role anon;
set local request.headers='{"x-atlas-gate":"test-only"}';
do $$ begin
 assert not has_table_privilege('anon','public.atlas_feed','SELECT');
 assert not has_table_privilege('authenticated','public.atlas_feed','INSERT');
 begin
 perform public.atlas_publish_drive('example','incorrect','[]');
 raise exception 'invalid proof accepted';
 exception when insufficient_privilege then null; end;
 assert public.atlas_publish_drive('example',repeat('a',64),'[]');
end $$;
rollback;
