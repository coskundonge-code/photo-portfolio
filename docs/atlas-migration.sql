-- Run once after the main schema, on staging first. No changes to travel_log or existing policies.
begin;
create table if not exists public.atlas_chapters (
 cc text not null check (cc ~ '^[A-Z]{2}$'),
 state text not null check (state in ('draft','public')),
 content jsonb not null check (jsonb_typeof(content)='object'),
 rev bigint not null check (rev>0),
 updated_at timestamptz not null default now(),
 primary key(cc,state)
);
alter table public.atlas_chapters enable row level security;
revoke all on public.atlas_chapters from anon,authenticated;
grant select on public.atlas_chapters to anon,authenticated;
do $$ begin
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='atlas_chapters' and policyname='atlas_released') then
    create policy atlas_released on public.atlas_chapters for select to anon,authenticated using (state='public');
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='atlas_chapters' and policyname='atlas_editor') then
    create policy atlas_editor on public.atlas_chapters for select to authenticated using (public.is_admin());
  end if;
end $$;
create or replace function public.save_atlas_chapter(country_code text, base_revision bigint, working jsonb, released jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare current_revision bigint;
begin
 if public.is_admin() is not true then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtext('atlas:' || country_code));
 select rev into current_revision from public.atlas_chapters where cc=country_code and state='draft';
 if coalesce(current_revision,0) is distinct from base_revision then return -1; end if;
 insert into public.atlas_chapters(cc,state,content,rev) values(country_code,'draft',working,base_revision+1)
 on conflict (cc,state) do update set content=excluded.content,rev=excluded.rev,updated_at=now();
 if released is not null then
   insert into public.atlas_chapters(cc,state,content,rev) values(country_code,'public',released,base_revision+1)
   on conflict (cc,state) do update set content=excluded.content,rev=excluded.rev,updated_at=now();
 end if;
 return base_revision+1;
end;$$;
revoke all on function public.save_atlas_chapter(text,bigint,jsonb,jsonb) from public,anon;
grant execute on function public.save_atlas_chapter(text,bigint,jsonb,jsonb) to authenticated;
commit;
