-- Eudaimonia Supabase Schema (Postgres 17 + Hardened Row-Level Security)

create table if not exists public.character_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  archetype_class text not null,
  current_day_key text not null,
  punishment_locked boolean not null default false,
  disciplined_streak integer not null default 0,
  plan_tier text not null default 'free' check (plan_tier in ('free', 'pro')),
  storage_used_bytes bigint not null default 0,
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
  add column if not exists storage_used_bytes bigint not null default 0;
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

-- Private storage bucket for Milestone / Boss / Chronicle proof images
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'boss-proofs',
  'boss-proofs',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can upload own boss proofs" on storage.objects;
create policy "Users can upload own boss proofs"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'boss-proofs'
    and (select auth.uid())::text = (storage.foldername(name))[1]
    and exists (
      select 1
      from public.character_states cs
      where cs.user_id = (select auth.uid())
        and cs.storage_used_bytes <= case when cs.plan_tier = 'pro' then 524288000 else 26214400 end
    )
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

-- ============================================================================
-- Shared Quests (1-on-1 Accountability & Blind Reflection Exchange)
-- ============================================================================

create table if not exists public.shared_quests (
  id uuid primary key default gen_random_uuid(),
  invite_code text unique not null,
  creator_id uuid not null references auth.users(id) on delete cascade,
  partner_id uuid references auth.users(id) on delete set null,
  creator_name text not null,
  partner_name text,
  status text not null default 'pending' check (status in ('pending', 'active', 'completed', 'expired', 'cancelled')),
  target_days integer not null default 7 check (target_days between 1 and 30),
  min_minutes integer not null default 15 check (min_minutes between 5 and 180),
  start_date date,
  end_date date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.shared_quest_logs (
  id uuid primary key default gen_random_uuid(),
  shared_quest_id uuid not null references public.shared_quests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  quest_title text not null,
  minutes_focused integer not null check (minutes_focused >= 0),
  reflection_text text not null,
  created_at timestamptz not null default now(),
  unique (shared_quest_id, user_id, log_date)
);

create index if not exists idx_shared_quests_creator_id on public.shared_quests (creator_id);
create index if not exists idx_shared_quests_partner_id on public.shared_quests (partner_id);
create index if not exists idx_shared_quests_status on public.shared_quests (status);
create index if not exists idx_shared_quest_logs_quest_date on public.shared_quest_logs (shared_quest_id, log_date);
create index if not exists idx_shared_quest_logs_user_id on public.shared_quest_logs (user_id);

alter table public.shared_quests enable row level security;
alter table public.shared_quest_logs enable row level security;

grant select, insert, update on table public.shared_quests to authenticated;
grant select, insert on table public.shared_quest_logs to authenticated;

drop policy if exists "Participants can read own shared quests" on public.shared_quests;
create policy "Participants can read own shared quests"
  on public.shared_quests for select
  to authenticated
  using (
    (select auth.uid()) = creator_id
    or (select auth.uid()) = partner_id
  );

drop policy if exists "Creators can insert shared quests" on public.shared_quests;
create policy "Creators can insert shared quests"
  on public.shared_quests for insert
  to authenticated
  with check ((select auth.uid()) = creator_id);

drop policy if exists "Participants can update own shared quests" on public.shared_quests;
create policy "Participants can update own shared quests"
  on public.shared_quests for update
  to authenticated
  using (
    (select auth.uid()) = creator_id
    or (select auth.uid()) = partner_id
  )
  with check (
    (select auth.uid()) = creator_id
    or (select auth.uid()) = partner_id
  );

-- Blind reflection exchange RLS:
-- A participant can always read their own logs, and can read their partner's log for a given
-- (shared_quest_id, log_date) ONLY after submitting their own log for that same date.
drop policy if exists "Participants can read own or mutually completed logs" on public.shared_quest_logs;
create policy "Participants can read own or mutually completed logs"
  on public.shared_quest_logs for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or (
      exists (
        select 1
        from public.shared_quests sq
        where sq.id = shared_quest_logs.shared_quest_id
          and ((select auth.uid()) = sq.creator_id or (select auth.uid()) = sq.partner_id)
      )
      and exists (
        select 1
        from public.shared_quest_logs my_log
        where my_log.shared_quest_id = shared_quest_logs.shared_quest_id
          and my_log.log_date = shared_quest_logs.log_date
          and my_log.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists "Participants can insert own shared quest logs" on public.shared_quest_logs;
create policy "Participants can insert own shared quest logs"
  on public.shared_quest_logs for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.shared_quests sq
      where sq.id = shared_quest_logs.shared_quest_id
        and sq.status = 'active'
        and ((select auth.uid()) = sq.creator_id or (select auth.uid()) = sq.partner_id)
    )
  );

-- RPC 1: create_shared_quest
create or replace function public.create_shared_quest(
  p_min_minutes int default 15,
  p_creator_name text default 'Adventurer',
  p_target_days int default 7
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_row public.shared_quests;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if exists (
    select 1
    from public.shared_quests
    where (creator_id = v_uid or partner_id = v_uid)
      and status in ('pending', 'active')
  ) then
    raise exception 'You already have an active or pending shared quest';
  end if;

  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  insert into public.shared_quests (
    invite_code,
    creator_id,
    creator_name,
    status,
    target_days,
    min_minutes
  )
  values (
    v_code,
    v_uid,
    coalesce(nullif(trim(p_creator_name), ''), 'Adventurer'),
    'pending',
    greatest(1, least(30, coalesce(p_target_days, 7))),
    greatest(5, least(180, coalesce(p_min_minutes, 15)))
  )
  returning * into v_row;

  return to_jsonb(v_row);
end;
$$;

-- RPC 2: get_shared_quest_by_invite
create or replace function public.get_shared_quest_by_invite(
  p_invite_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.shared_quests;
begin
  select *
  into v_row
  from public.shared_quests
  where lower(invite_code) = lower(trim(coalesce(p_invite_code, '')))
  limit 1;

  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'id', v_row.id,
    'invite_code', v_row.invite_code,
    'creator_name', v_row.creator_name,
    'partner_name', v_row.partner_name,
    'status', v_row.status,
    'target_days', v_row.target_days,
    'min_minutes', v_row.min_minutes,
    'start_date', v_row.start_date,
    'end_date', v_row.end_date,
    'is_creator', (v_uid is not null and v_row.creator_id = v_uid),
    'is_partner', (v_uid is not null and v_row.partner_id = v_uid),
    'has_partner', (v_row.partner_id is not null)
  );
end;
$$;

-- RPC 3: accept_shared_quest
create or replace function public.accept_shared_quest(
  p_invite_code text,
  p_partner_name text,
  p_today date
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.shared_quests;
  v_start date := coalesce(p_today, current_date);
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select *
  into v_row
  from public.shared_quests
  where lower(invite_code) = lower(trim(coalesce(p_invite_code, '')))
  for update;

  if not found then
    raise exception 'Invite not found';
  end if;

  if v_row.creator_id = v_uid then
    raise exception 'You cannot join your own shared quest invite';
  end if;

  if v_row.status <> 'pending' or v_row.partner_id is not null then
    raise exception 'This shared quest invite is no longer available';
  end if;

  if exists (
    select 1
    from public.shared_quests
    where (creator_id = v_uid or partner_id = v_uid)
      and status in ('pending', 'active')
      and id <> v_row.id
  ) then
    raise exception 'You already have an active or pending shared quest';
  end if;

  update public.shared_quests
  set
    partner_id = v_uid,
    partner_name = coalesce(nullif(trim(p_partner_name), ''), 'Adventurer'),
    status = 'active',
    start_date = v_start,
    end_date = v_start + (v_row.target_days - 1),
    updated_at = now()
  where id = v_row.id
  returning * into v_row;

  return to_jsonb(v_row);
end;
$$;

-- RPC 4: get_my_shared_quest_state
create or replace function public.get_my_shared_quest_state(
  p_today date
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := coalesce(p_today, current_date);
  v_quest public.shared_quests;
  v_is_creator boolean;
  v_partner_id uuid;
  v_partner_name text;
  v_mutual_days int := 0;
  v_my_log public.shared_quest_logs;
  v_has_my_log boolean := false;
  v_partner_log public.shared_quest_logs;
  v_has_partner_log boolean := false;
  v_history jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select *
  into v_quest
  from public.shared_quests
  where creator_id = v_uid or partner_id = v_uid
  order by
    case status
      when 'active' then 1
      when 'pending' then 2
      when 'completed' then 3
      when 'expired' then 4
      else 5
    end,
    updated_at desc
  limit 1;

  if not found then
    return jsonb_build_object(
      'quest', null,
      'is_creator', false,
      'partner_name', null,
      'mutual_days', 0,
      'today', v_today,
      'my_completed_today', false,
      'my_today_log', null,
      'partner_completed_today', false,
      'partner_reflection', null,
      'partner_quest_title', null,
      'partner_minutes', null,
      'history', '[]'::jsonb
    );
  end if;

  -- Auto-expire active quests past end_date if mutual target not reached
  select count(*)
  into v_mutual_days
  from (
    select log_date
    from public.shared_quest_logs
    where shared_quest_id = v_quest.id
    group by log_date
    having count(distinct user_id) = 2
  ) m;

  if v_quest.status = 'active' and v_mutual_days >= v_quest.target_days then
    update public.shared_quests
    set status = 'completed', completed_at = coalesce(completed_at, now()), updated_at = now()
    where id = v_quest.id
    returning * into v_quest;
  elsif v_quest.status = 'active' and v_quest.end_date is not null and v_today > v_quest.end_date then
    update public.shared_quests
    set status = 'expired', updated_at = now()
    where id = v_quest.id
    returning * into v_quest;
  end if;

  v_is_creator := (v_quest.creator_id = v_uid);
  if v_is_creator then
    v_partner_id := v_quest.partner_id;
    v_partner_name := v_quest.partner_name;
  else
    v_partner_id := v_quest.creator_id;
    v_partner_name := v_quest.creator_name;
  end if;

  select *
  into v_my_log
  from public.shared_quest_logs
  where shared_quest_id = v_quest.id
    and user_id = v_uid
    and log_date = v_today
  limit 1;
  v_has_my_log := found;

  if v_partner_id is not null then
    select *
    into v_partner_log
    from public.shared_quest_logs
    where shared_quest_id = v_quest.id
      and user_id = v_partner_id
      and log_date = v_today
    limit 1;
    v_has_partner_log := found;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'log_date', d.log_date,
        'my_completed', (ml.id is not null),
        'partner_completed', (pl.id is not null),
        'mutual', (ml.id is not null and pl.id is not null),
        'my_quest_title', ml.quest_title,
        'my_minutes', ml.minutes_focused,
        'my_reflection', ml.reflection_text,
        'partner_quest_title', case when ml.id is not null then pl.quest_title else null end,
        'partner_minutes', case when ml.id is not null then pl.minutes_focused else null end,
        'partner_reflection', case when ml.id is not null and pl.id is not null then pl.reflection_text else null end
      )
      order by d.log_date desc
    ),
    '[]'::jsonb
  )
  into v_history
  from (
    select distinct log_date
    from public.shared_quest_logs
    where shared_quest_id = v_quest.id
  ) d
  left join public.shared_quest_logs ml
    on ml.shared_quest_id = v_quest.id
   and ml.user_id = v_uid
   and ml.log_date = d.log_date
  left join public.shared_quest_logs pl
    on pl.shared_quest_id = v_quest.id
   and pl.user_id = v_partner_id
   and pl.log_date = d.log_date;

  return jsonb_build_object(
    'quest', to_jsonb(v_quest),
    'is_creator', v_is_creator,
    'partner_name', v_partner_name,
    'mutual_days', v_mutual_days,
    'today', v_today,
    'my_completed_today', v_has_my_log,
    'my_today_log', case when v_has_my_log then to_jsonb(v_my_log) else null end,
    'partner_completed_today', v_has_partner_log,
    'partner_reflection', case when v_has_my_log and v_has_partner_log then v_partner_log.reflection_text else null end,
    'partner_quest_title', case when v_has_my_log and v_has_partner_log then v_partner_log.quest_title else null end,
    'partner_minutes', case when v_has_my_log and v_has_partner_log then v_partner_log.minutes_focused else null end,
    'history', v_history
  );
end;
$$;

-- RPC 5: submit_shared_quest_log
create or replace function public.submit_shared_quest_log(
  p_shared_quest_id uuid,
  p_log_date date,
  p_quest_title text,
  p_minutes_focused int,
  p_reflection_text text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_quest public.shared_quests;
  v_log_date date := coalesce(p_log_date, current_date);
  v_mutual_days int := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select *
  into v_quest
  from public.shared_quests
  where id = p_shared_quest_id
    and (creator_id = v_uid or partner_id = v_uid)
  for update;

  if not found then
    raise exception 'Shared quest not found';
  end if;

  if v_quest.status <> 'active' then
    raise exception 'Shared quest is not active';
  end if;

  if coalesce(p_minutes_focused, 0) < v_quest.min_minutes then
    raise exception 'Session must be at least % minutes', v_quest.min_minutes;
  end if;

  if length(trim(coalesce(p_reflection_text, ''))) < 5 then
    raise exception 'Reflection must be at least 5 characters';
  end if;

  insert into public.shared_quest_logs (
    shared_quest_id,
    user_id,
    log_date,
    quest_title,
    minutes_focused,
    reflection_text
  )
  values (
    v_quest.id,
    v_uid,
    v_log_date,
    coalesce(nullif(trim(p_quest_title), ''), 'Focused Session'),
    p_minutes_focused,
    trim(p_reflection_text)
  )
  on conflict (shared_quest_id, user_id, log_date)
  do update set
    quest_title = excluded.quest_title,
    minutes_focused = excluded.minutes_focused,
    reflection_text = excluded.reflection_text;

  select count(*)
  into v_mutual_days
  from (
    select log_date
    from public.shared_quest_logs
    where shared_quest_id = v_quest.id
    group by log_date
    having count(distinct user_id) = 2
  ) m;

  if v_mutual_days >= v_quest.target_days then
    update public.shared_quests
    set
      status = 'completed',
      completed_at = coalesce(completed_at, now()),
      updated_at = now()
    where id = v_quest.id;
  else
    update public.shared_quests
    set updated_at = now()
    where id = v_quest.id;
  end if;

  return public.get_my_shared_quest_state(v_log_date);
end;
$$;

-- RPC 6: leave_shared_quest
create or replace function public.leave_shared_quest(
  p_shared_quest_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_quest public.shared_quests;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  update public.shared_quests
  set
    status = 'cancelled',
    updated_at = now()
  where id = p_shared_quest_id
    and (creator_id = v_uid or partner_id = v_uid)
    and status in ('pending', 'active')
  returning * into v_quest;

  if not found then
    raise exception 'Active or pending shared quest not found';
  end if;

  return to_jsonb(v_quest);
end;
$$;

grant execute on function public.create_shared_quest(int, text, int) to authenticated;
grant execute on function public.get_shared_quest_by_invite(text) to anon, authenticated;
grant execute on function public.accept_shared_quest(text, text, date) to authenticated;
grant execute on function public.get_my_shared_quest_state(date) to authenticated;
grant execute on function public.submit_shared_quest_log(uuid, date, text, int, text) to authenticated;
grant execute on function public.leave_shared_quest(uuid) to authenticated;

-- ============================================================================
-- Cloud Proof Media Storage Quota RPCs (25MB Free / 500MB Pro)
-- ============================================================================

create or replace function public.get_storage_quota_status()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_used bigint := 0;
  v_tier text := 'free';
  v_quota bigint := 26214400;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select coalesce(storage_used_bytes, 0), coalesce(plan_tier, 'free')
  into v_used, v_tier
  from public.character_states
  where user_id = v_uid;

  if not found then
    v_used := 0;
    v_tier := 'free';
  end if;

  v_quota := case when v_tier = 'pro' then 524288000 else 26214400 end;

  return jsonb_build_object(
    'storage_used_bytes', v_used,
    'quota_bytes', v_quota,
    'plan_tier', v_tier
  );
end;
$$;

create or replace function public.reserve_proof_storage_bytes(
  p_bytes bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_bytes bigint := greatest(0, coalesce(p_bytes, 0));
  v_used bigint := 0;
  v_tier text := 'free';
  v_quota bigint := 26214400;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select coalesce(storage_used_bytes, 0), coalesce(plan_tier, 'free')
  into v_used, v_tier
  from public.character_states
  where user_id = v_uid
  for update;

  if not found then
    raise exception 'Character state not found';
  end if;

  v_quota := case when v_tier = 'pro' then 524288000 else 26214400 end;

  if v_used + v_bytes > v_quota then
    raise exception 'STORAGE_QUOTA_EXCEEDED';
  end if;

  update public.character_states
  set
    storage_used_bytes = v_used + v_bytes,
    updated_at = now()
  where user_id = v_uid
  returning storage_used_bytes into v_used;

  return jsonb_build_object(
    'storage_used_bytes', v_used,
    'quota_bytes', v_quota,
    'plan_tier', v_tier
  );
end;
$$;

create or replace function public.release_proof_storage_bytes(
  p_bytes bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_bytes bigint := greatest(0, coalesce(p_bytes, 0));
  v_used bigint := 0;
  v_tier text := 'free';
  v_quota bigint := 26214400;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  update public.character_states
  set
    storage_used_bytes = greatest(0, coalesce(storage_used_bytes, 0) - v_bytes),
    updated_at = now()
  where user_id = v_uid
  returning storage_used_bytes, coalesce(plan_tier, 'free')
  into v_used, v_tier;

  if not found then
    v_used := 0;
    v_tier := 'free';
  end if;

  v_quota := case when v_tier = 'pro' then 524288000 else 26214400 end;

  return jsonb_build_object(
    'storage_used_bytes', v_used,
    'quota_bytes', v_quota,
    'plan_tier', v_tier
  );
end;
$$;

revoke all on function public.get_storage_quota_status() from public;
revoke all on function public.reserve_proof_storage_bytes(bigint) from public;
revoke all on function public.release_proof_storage_bytes(bigint) from public;

grant execute on function public.get_storage_quota_status() to authenticated;
grant execute on function public.reserve_proof_storage_bytes(bigint) to authenticated;
grant execute on function public.release_proof_storage_bytes(bigint) to authenticated;
