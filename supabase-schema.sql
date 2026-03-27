-- Rossinni starter schema for Supabase
-- Run in Supabase SQL Editor

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  phone text,
  avatar_emoji text default '😎',
  is_anonymous boolean default true,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  contact_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(owner_id, contact_id),
  check (owner_id <> contact_id)
);

create table if not exists public.chats (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete cascade,
  is_group boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.direct_chats (
  chat_id uuid primary key references public.chats(id) on delete cascade,
  user_a uuid not null references auth.users(id) on delete cascade,
  user_b uuid not null references auth.users(id) on delete cascade,
  unique(user_a, user_b),
  check (user_a <> user_b),
  check (user_a < user_b)
);

create table if not exists public.chat_members (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique(chat_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.contacts enable row level security;
alter table public.chats enable row level security;
alter table public.direct_chats enable row level security;
alter table public.chat_members enable row level security;
alter table public.messages enable row level security;

create policy "profiles are visible to authenticated users"
on public.profiles for select to authenticated using (true);

create policy "users can upsert own profile"
on public.profiles for insert to authenticated with check (auth.uid() = id);

create policy "users can update own profile"
on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create policy "users can see own contacts"
on public.contacts for select to authenticated using (auth.uid() = owner_id);

create policy "users can create own contacts"
on public.contacts for insert to authenticated with check (auth.uid() = owner_id);

create policy "users can delete own contacts"
on public.contacts for delete to authenticated using (auth.uid() = owner_id);

create policy "chat members can read chats"
on public.chats for select to authenticated using (
  exists (
    select 1 from public.chat_members cm
    where cm.chat_id = chats.id and cm.user_id = auth.uid()
  )
);

create policy "authenticated users can create chats"
on public.chats for insert to authenticated with check (auth.uid() = created_by);

create policy "chat members can read direct chats"
on public.direct_chats for select to authenticated using (
  auth.uid() in (user_a, user_b)
);

create policy "authenticated users can create direct chats"
on public.direct_chats for insert to authenticated with check (
  auth.uid() in (user_a, user_b)
);

create policy "chat members can read memberships"
on public.chat_members for select to authenticated using (auth.uid() = user_id);

create policy "authenticated users can create memberships for themselves or chats they created"
on public.chat_members for insert to authenticated with check (
  auth.uid() = user_id
  or exists (
    select 1 from public.chats c
    where c.id = chat_members.chat_id and c.created_by = auth.uid()
  )
);

create policy "chat members can read messages"
on public.messages for select to authenticated using (
  exists (
    select 1 from public.chat_members cm
    where cm.chat_id = messages.chat_id and cm.user_id = auth.uid()
  )
);

create policy "chat members can write messages"
on public.messages for insert to authenticated with check (
  auth.uid() = sender_id
  and exists (
    select 1 from public.chat_members cm
    where cm.chat_id = messages.chat_id and cm.user_id = auth.uid()
  )
);

-- Realtime for messages
alter publication supabase_realtime add table public.messages;
