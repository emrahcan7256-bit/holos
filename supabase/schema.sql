create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,24}$'),
  role text not null default 'member' check (role in ('member', 'owner')),
  created_at timestamptz not null default now()
);

create unique index if not exists profiles_username_lower_unique
  on public.profiles (lower(username));

create table if not exists public.site_settings (
  id integer primary key check (id = 1),
  site_name text not null default 'www.holos.com' check (char_length(site_name) between 1 and 40),
  rooms jsonb not null default '{
    "bulent": {"name": "Bülent", "theme": "purple"},
    "game": {"name": "Oyun Odası", "theme": "teal"},
    "afk": {"name": "AFK", "theme": "gold"}
  }'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id)
values (1)
on conflict (id) do nothing;

create or replace function public.handle_holos_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, new.raw_user_meta_data ->> 'username');
  return new;
end;
$$;

drop trigger if exists on_holos_auth_user_created on auth.users;
create trigger on_holos_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_holos_signup();

create or replace function public.is_holos_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'owner'
  );
$$;

revoke all on function public.is_holos_owner() from public;
grant execute on function public.is_holos_owner() to authenticated;

alter table public.profiles enable row level security;
alter table public.site_settings enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (username) on public.profiles to authenticated;

drop policy if exists profiles_read_self_or_owner on public.profiles;
create policy profiles_read_self_or_owner
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()) or (select public.is_holos_owner()));

drop policy if exists profiles_update_self_or_owner on public.profiles;
create policy profiles_update_self_or_owner
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()) or (select public.is_holos_owner()))
  with check (id = (select auth.uid()) or (select public.is_holos_owner()));

revoke all on public.site_settings from anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant update (site_name, rooms, updated_at) on public.site_settings to authenticated;

drop policy if exists site_settings_public_read on public.site_settings;
create policy site_settings_public_read
  on public.site_settings for select
  to anon, authenticated
  using (true);

drop policy if exists site_settings_owner_update on public.site_settings;
create policy site_settings_owner_update
  on public.site_settings for update
  to authenticated
  using ((select public.is_holos_owner()))
  with check ((select public.is_holos_owner()));

create or replace function public.touch_site_settings_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists touch_holos_site_settings on public.site_settings;
create trigger touch_holos_site_settings
  before update on public.site_settings
  for each row execute function public.touch_site_settings_updated_at();

drop policy if exists holos_lobby_presence_read on realtime.messages;
create policy holos_lobby_presence_read
  on realtime.messages for select
  to authenticated
  using ((select realtime.topic()) = 'holos:lobby' and extension = 'presence');

drop policy if exists holos_lobby_presence_write on realtime.messages;
create policy holos_lobby_presence_write
  on realtime.messages for insert
  to authenticated
  with check ((select realtime.topic()) = 'holos:lobby' and extension = 'presence');

drop policy if exists holos_room_broadcast_read on realtime.messages;
create policy holos_room_broadcast_read
  on realtime.messages for select
  to authenticated
  using (
    (select realtime.topic()) ~ '^holos:room:(bulent|game|afk)$'
    and extension = 'broadcast'
  );

drop policy if exists holos_room_broadcast_write on realtime.messages;
create policy holos_room_broadcast_write
  on realtime.messages for insert
  to authenticated
  with check (
    (select realtime.topic()) ~ '^holos:room:(bulent|game|afk)$'
    and extension = 'broadcast'
  );
