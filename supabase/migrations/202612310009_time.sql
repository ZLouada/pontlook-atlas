begin;
create table public.atlas_time (
 id uuid primary key default gen_random_uuid(),
 slot integer not null default public.atlas_slot() check(slot between 1 and 3),
 category text not null check(category in ('travel','focus','sales','meeting','operations')),
 label text not null check(length(trim(label)) between 1 and 120),
 started timestamptz not null,
 ended timestamptz not null,
 archived boolean not null default false,
 check(ended > started and ended-started <= interval '24 hours' and ended <= now()+interval '1 minute'),
 exclude using gist (int4range(slot,slot,'[]') with &&,tstzrange(started,ended,'[)') with &&) where (not archived)
);
alter table public.atlas_time enable row level security;
revoke all on public.atlas_time from public,anon,authenticated;
grant select,insert(category,label,started,ended),update(archived) on public.atlas_time to authenticated;
create policy team_hours on public.atlas_time for select to authenticated using ((select public.atlas_slot()) is not null);
create policy own_hours on public.atlas_time for insert to authenticated with check (slot=(select public.atlas_slot()));
create policy correct_hours on public.atlas_time for update to authenticated using (slot=(select public.atlas_slot())) with check (slot=(select public.atlas_slot()));
create trigger log_time after insert or update on public.atlas_time for each row execute function atlas_private.audit();
notify pgrst,'reload schema';
commit;
