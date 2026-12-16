-- Eudaimonia Supabase Schema (Postgres 17 + Hardened Row-Level Security)

create table if not exists public.character_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  archetype_class text not null,
  current_day_key text not null,
  punishment_locked boolean not null default false,
  disciplined_streak integer not null default 0,
  state_json jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.character_states enable row level security;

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
insert into storage.buckets (id, name, public)
values ('boss-proofs', 'boss-proofs', false)
on conflict (id) do nothing;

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
