-- Healthy Life Tracker: cloud sync setup.
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- It is safe to run more than once.

-- Food saves -------------------------------------------------------------
create table if not exists public.entries (
  id          text primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date_key    text not null,
  created_at  bigint not null,
  updated_at  bigint not null,
  name        text not null default '',
  note        text not null default '',
  food_id     text not null default 'custom',
  portion     real not null default 1,
  kcal        integer not null default 0,
  has_photo   boolean not null default false,
  sticker     boolean not null default false,
  ai          jsonb,
  photo_path  text,
  deleted     boolean not null default false
);
create index if not exists entries_user_idx on public.entries (user_id);

-- Water per day ----------------------------------------------------------
create table if not exists public.water (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date_key    text not null,
  glasses     real not null default 0,
  updated_at  bigint not null,
  primary key (user_id, date_key)
);

-- Half glasses: older setups made this a whole number
alter table public.water alter column glasses type real;

-- Daily checklist (probiotics and so on) ----------------------------------
create table if not exists public.checks (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date_key    text not null,
  item        text not null,
  done        boolean not null default false,
  updated_at  bigint not null,
  primary key (user_id, date_key, item)
);

-- Only you can see and change your own rows ------------------------------
alter table public.entries enable row level security;
alter table public.water enable row level security;
alter table public.checks enable row level security;

drop policy if exists "own entries" on public.entries;
create policy "own entries" on public.entries
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "own water" on public.water;
create policy "own water" on public.water
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "own checks" on public.checks;
create policy "own checks" on public.checks
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Live updates between your devices -------------------------------------
do $$
begin
  begin alter publication supabase_realtime add table public.entries; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.water;   exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.checks;  exception when duplicate_object then null; end;
end $$;

-- Private photo storage: each account gets its own folder ----------------
insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;

drop policy if exists "own photos read" on storage.objects;
create policy "own photos read" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "own photos write" on storage.objects;
create policy "own photos write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "own photos update" on storage.objects;
create policy "own photos update" on storage.objects
  for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "own photos delete" on storage.objects;
create policy "own photos delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
