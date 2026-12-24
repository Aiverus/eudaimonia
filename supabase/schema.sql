-- Eudaimonia Supabase Schema (Postgres 17 + Hardened Row-Level Security)

create table if not exists public.character_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  archetype_class text not null,
  current_day_key text not null,
  punishment_locked boolean not null default false,
  disciplined_streak integer not null default 0,
  plan_tier text not null default 'free' check (plan_tier in ('free', 'pro')),
  working_style_profile jsonb,
  psych_profile jsonb,
  state_json jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Idempotent migrations for existing deployments
alter table public.character_states
  add column if not exists plan_tier text not null default 'free' check (plan_tier in ('free', 'pro'));
alter table public.character_states
  add column if not exists working_style_profile jsonb;
alter table public.character_states
  add column if not exists psych_profile jsonb;

alter table public.character_states enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.character_states to authenticated;

create policy "Users can read own character state"
  on public.character_states for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own character state"
  on public.character_states for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own character state"
  on public.character_states for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own character state"
  on public.character_states for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Private storage bucket for Milestone / Boss proof images
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'boss-proofs',
  'boss-proofs',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Users can upload own boss proofs"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'boss-proofs'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

create policy "Users can view own boss proofs"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'boss-proofs'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

create policy "Users can update own boss proofs"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'boss-proofs'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'boss-proofs'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

create policy "Users can delete own boss proofs"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'boss-proofs'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );
