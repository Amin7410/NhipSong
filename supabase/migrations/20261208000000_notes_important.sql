-- Nhịp Sống v2: content notes + "important" flag for activities and for single class sessions.

alter table public.study_blocks
  add column if not exists note text not null default '' check (length(note) <= 2000),
  add column if not exists important boolean not null default false;

create table if not exists public.course_session_notes (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces on delete cascade,
  course_id uuid not null references public.courses on delete cascade,
  date date not null,
  note text not null default '' check (length(note) <= 2000),
  important boolean not null default false,
  unique (course_id, date)
);

alter table public.course_session_notes enable row level security;
drop policy if exists "members all" on public.course_session_notes;
create policy "members all" on public.course_session_notes
  for all using (is_member(space_id)) with check (is_member(space_id));
grant select, insert, update, delete on public.course_session_notes to authenticated;

alter publication supabase_realtime add table public.course_session_notes;
