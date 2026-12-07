-- Nhịp Học — schema. One "space" is a shared timetable that both partners can edit.

create extension if not exists pgcrypto;

create table public.spaces (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Lịch của chúng mình',
  join_code text not null unique default upper(substr(md5(random()::text), 1, 6)),
  created_at timestamptz not null default now()
);

create table public.space_members (
  space_id uuid not null references public.spaces on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  display_name text not null default '',
  primary key (space_id, user_id)
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces on delete cascade,
  name text not null,
  color text not null default '#f6a5c0'
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces on delete cascade,
  subject_id uuid not null references public.subjects on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  start_period smallint not null check (start_period between 1 and 15),
  end_period smallint not null check (end_period between start_period and 15),
  room text not null default '',
  term_start date not null,
  term_end date not null check (term_end >= term_start)
);

create table public.course_exceptions (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces on delete cascade,
  course_id uuid not null references public.courses on delete cascade,
  date date not null,
  kind text not null check (kind in ('cancel', 'makeup')),
  start_period smallint check (start_period between 1 and 15),
  end_period smallint check (end_period between 1 and 15),
  room text
);

create table public.study_blocks (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces on delete cascade,
  subject_id uuid references public.subjects on delete set null,
  title text not null default '',
  date date not null,
  start_min smallint not null check (start_min between 0 and 1439),
  duration_min smallint not null check (duration_min in (15, 30, 45, 60)),
  status text not null default 'todo' check (status in ('todo', 'done', 'missed')),
  created_at timestamptz not null default now()
);
create index on public.study_blocks (space_id, date);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces on delete cascade,
  block_id uuid not null references public.study_blocks on delete cascade,
  author_id uuid not null default auth.uid() references auth.users on delete cascade,
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  space_id uuid not null references public.spaces on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- Prevents sending the same reminder twice (written only by the service role).
create table public.sent_reminders (
  key text primary key,
  sent_at timestamptz not null default now()
);

-- ── Access control ────────────────────────────────────────────────────────────
create or replace function public.is_member(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from space_members where space_id = sid and user_id = auth.uid());
$$;

alter table public.spaces enable row level security;
alter table public.space_members enable row level security;
alter table public.sent_reminders enable row level security;

create policy "members read space" on public.spaces for select using (is_member(id));
create policy "members update space" on public.spaces for update using (is_member(id));
create policy "members read members" on public.space_members for select using (is_member(space_id));
create policy "self update member" on public.space_members for update using (user_id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['subjects', 'courses', 'course_exceptions', 'study_blocks', 'notes', 'push_subscriptions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "members all" on public.%I for all using (is_member(space_id)) with check (is_member(space_id))', t);
  end loop;
end $$;

-- ── RPCs ──────────────────────────────────────────────────────────────────────
-- Returns the caller's space, creating a personal one on first login.
create or replace function public.ensure_space(p_display_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  select space_id into sid from space_members where user_id = auth.uid() limit 1;
  if sid is null then
    insert into spaces default values returning id into sid;
    insert into space_members (space_id, user_id, display_name) values (sid, auth.uid(), p_display_name);
  end if;
  return sid;
end $$;

-- Moves the caller into the partner's space using its 6-character code.
create or replace function public.join_space(p_code text, p_display_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  select id into sid from spaces where join_code = upper(trim(p_code));
  if sid is null then raise exception 'Mã không đúng'; end if;
  delete from space_members where user_id = auth.uid() and space_id <> sid;
  insert into space_members (space_id, user_id, display_name)
    values (sid, auth.uid(), p_display_name) on conflict do nothing;
  return sid;
end $$;

grant usage on schema public to authenticated;
grant select, update on public.spaces, public.space_members to authenticated;
grant select, insert, update, delete on
  public.subjects,
  public.courses,
  public.course_exceptions,
  public.study_blocks,
  public.notes,
  public.push_subscriptions
to authenticated;
grant execute on function public.ensure_space(text), public.join_space(text, text) to authenticated;

-- ── Realtime ──────────────────────────────────────────────────────────────────
alter publication supabase_realtime
  add table public.subjects, public.courses, public.course_exceptions, public.study_blocks, public.notes;
