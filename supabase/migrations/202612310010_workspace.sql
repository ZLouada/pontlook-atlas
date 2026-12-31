begin;
create table public.atlas_feed (
 source text primary key check(source in ('notion','drive')),
 scope text not null,
 entries jsonb not null check(jsonb_typeof(entries)='array'),
 synced timestamptz not null default now(),
 automatic boolean not null default false
);
alter table public.atlas_feed enable row level security;
revoke all on public.atlas_feed from public,anon,authenticated;
grant select on public.atlas_feed to authenticated;
create policy view_feed on public.atlas_feed for select to authenticated using ((select public.atlas_slot()) is not null);
create table atlas_private.drive_key (
 folder text primary key,
 digest text not null check(digest ~ '^[a-f0-9]{64}$')
);
revoke all on atlas_private.drive_key from public,anon,authenticated;
alter table atlas_private.drive_key enable row level security;
create function public.atlas_publish_drive(folder_id text,proof text,files jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from atlas_private.gateway where fingerprint=sha256(convert_to(current_setting('request.headers',true)::jsonb->>'x-atlas-gate','UTF8')))
 or not exists(select from atlas_private.drive_key where folder=folder_id and digest=proof)
 or jsonb_typeof(files) is distinct from 'array' or jsonb_array_length(files)>100 then
 raise insufficient_privilege;
 end if;
 insert into public.atlas_feed(source,scope,entries,automatic) values('drive',folder_id,files,true)
 on conflict(source) do update set entries=excluded.entries,synced=now(),scope=excluded.scope,automatic=true;
 return true;
end $$;
revoke all on function public.atlas_publish_drive(text,text,jsonb) from public,authenticated,anon;
grant execute on function public.atlas_publish_drive(text,text,jsonb) to anon;
notify pgrst,'reload schema';
commit;
