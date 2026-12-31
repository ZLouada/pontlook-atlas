begin;
create schema atlas_private;
revoke all on schema atlas_private from public, anon, authenticated;
create table atlas_private.gateway (singleton boolean primary key default true check(singleton), fingerprint bytea not null);
revoke all on atlas_private.gateway from public,anon,authenticated;
alter table atlas_private.gateway enable row level security;
create table atlas_private.roster (
 slot smallint primary key check(slot between 1 and 3),
 email text not null unique check(email=lower(trim(email)) and email like '%@%'),
 active boolean not null default true
);
revoke all on atlas_private.roster from public, anon, authenticated;
alter table atlas_private.roster enable row level security;

-- Dedicated Supabase project only. Admin invitations must match a provisioned slot.
create function atlas_private.check_invitation() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from atlas_private.roster where email=lower(new.email) and active)
 or (tg_op='UPDATE' and old.email is distinct from new.email)
 then raise exception 'Identity unavailable'; end if;
 return new;
end $$;
create trigger atlas_invite before insert or update of email on auth.users
for each row execute function atlas_private.check_invitation();

create function public.atlas_slot() returns integer
language sql stable security definer set search_path='' as $$
 select r.slot::int from atlas_private.roster r
 join auth.users u on lower(u.email)=r.email
 join auth.sessions s on s.user_id=u.id
 where u.id=auth.uid() and s.id::text=auth.jwt()->>'session_id'
 and exists (select from atlas_private.gateway where fingerprint=pg_catalog.sha256(
    convert_to(current_setting('request.headers',true)::jsonb->>'x-atlas-gate','UTF8')))
 and r.active and u.email_confirmed_at is not null
 and (u.banned_until is null or u.banned_until<now())
 and (s.not_after is null or s.not_after>now())
 and (auth.jwt()->>'aal'='aal2' or not exists(
 select from auth.mfa_factors f where f.user_id=u.id and f.status='verified'))
$$;
revoke all on function public.atlas_slot() from public,anon;
grant execute on function public.atlas_slot() to authenticated;

create table public.atlas_work (
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('task','lead')),
 payload jsonb not null check(jsonb_typeof(payload)='object' and payload ?& array['kind','title','stage','archived','owner','due','notes']
 and payload->>'kind'=kind and length(trim(payload->>'title')) between 1 and 160
 and jsonb_typeof(payload->'archived')='boolean' and length(payload->>'notes')<=5000
 and case when kind='lead' then payload->>'stage' in ('new','contacted','qualified','proposal','won','lost','blocked')
 else payload->>'stage' in ('todo','doing','done') end),
 revision integer not null default 1, created bigint not null, updated bigint not null
);
create unique index atlas_tender on public.atlas_work ((payload->>'notice')) where kind='lead';
create unique index atlas_contact on public.atlas_work (lower(trim(payload->>'title')), lower(trim(payload->>'email')))
 where kind='lead' and coalesce(payload->>'email','')<>'' and payload->>'archived'='false';
create table public.atlas_requests (
 id uuid primary key default gen_random_uuid(), team text not null check(length(trim(team)) between 2 and 65),
 country text not null check(country in ('AE','OM','SA','QA','BH','KW')),
 city text not null check(length(city)<=55), topic text not null check(length(topic)<=50),
 language text not null check(language in ('en','ar')), format text not null check(format in ('onsite','remote')),
 month text not null check(month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
 seats integer not null check(seats between 1 and 1000),
 created bigint not null default (extract(epoch from now())*1000)::bigint
);
create table public.atlas_audit (
 id bigint generated always as identity primary key, at timestamptz not null default now(),
 actor integer, entity text not null, operation text not null, record_id uuid
);
create table public.atlas_presence(slot integer primary key, seen timestamptz not null default now());
alter table public.atlas_work enable row level security;
alter table public.atlas_requests enable row level security;
alter table public.atlas_audit enable row level security;
alter table public.atlas_presence enable row level security;
revoke all on public.atlas_work,public.atlas_requests,public.atlas_audit,public.atlas_presence from public,anon,authenticated;
grant select,insert(kind,payload),update(payload) on public.atlas_work to authenticated;
grant select,insert(team,country,city,topic,language,format,month,seats),delete on public.atlas_requests to authenticated;
grant select on public.atlas_audit to authenticated;
create policy team_work on public.atlas_work for all to authenticated using ((select public.atlas_slot()) is not null) with check ((select public.atlas_slot()) is not null);
create policy team_view on public.atlas_requests for select to authenticated using ((select public.atlas_slot()) is not null);
create policy team_add on public.atlas_requests for insert to authenticated with check ((select public.atlas_slot()) is not null);
create policy owner_remove on public.atlas_requests for delete to authenticated using ((select public.atlas_slot())=1);
create policy owner_logs on public.atlas_audit for select to authenticated using ((select public.atlas_slot())=1);

create function atlas_private.stamp() returns trigger language plpgsql set search_path='' as $$
declare
 ms bigint := (extract(epoch from now())*1000)::bigint;
 previous jsonb := '[]';
 event text := 'created';
begin
 if auth.uid() is null and current_user='postgres' then return new; end if;
 if new.kind='task' and coalesce(new.payload->>'leadId','')<>'' and not exists(
 select from public.atlas_work where kind='lead' and id=(new.payload->>'leadId')::uuid)
 then raise exception 'Missing lead' using errcode='23503'; end if;
 if tg_op='UPDATE' then
   previous := (old.payload->'history') - 34;
   new.revision := old.revision+1;
   event := case when new.payload->>'archived'<>old.payload->>'archived' then
     case when new.payload->>'archived'='true' then 'archived' else 'restored' end
     when new.payload->>'stage'<>old.payload->>'stage' then new.payload->>'stage'
     when new.payload->>'due'<>old.payload->>'due' then 'scheduled' else 'edited' end;
 else new.created := ms; end if;
 new.updated := ms;
 new.payload := new.payload || jsonb_build_object('history',jsonb_build_array(jsonb_build_object(
 'when',ms,'event',event,'by',(array['Zakaria','Said','Aymen'])[public.atlas_slot()])) || previous);
 return new;
end $$;
create trigger stamp before insert or update on public.atlas_work for each row execute function atlas_private.stamp();

create function atlas_private.audit() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.atlas_audit(actor,entity,operation,record_id)
 values(public.atlas_slot(),tg_table_name,tg_op,case when tg_op='DELETE' then old.id else new.id end);
 return null;
end $$;
create trigger log_work after insert or update on public.atlas_work for each row execute function atlas_private.audit();
create trigger log_request after insert or delete on public.atlas_requests for each row execute function atlas_private.audit();
create function public.atlas_online() returns integer[] language plpgsql security definer set search_path='' as $$
declare me integer := public.atlas_slot();
begin
 if me is null then raise insufficient_privilege; end if;
 insert into public.atlas_presence(slot) values(me) on conflict(slot) do update set seen=now();
 return array(select slot from public.atlas_presence where seen>now()-interval '90 seconds');
end $$;
revoke all on function public.atlas_online() from public,anon;
grant execute on function public.atlas_online() to authenticated;
commit;
