-- Nhịp Sống v3: one decorated page per calendar day (Trang trí tab).
create table if not exists public.day_decor (
  space_id uuid not null references public.spaces on delete cascade,
  date date not null,
  page jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (space_id, date),
  check (pg_column_size(page) < 1500000)   -- ~1.5 MB per page is plenty for strokes + stickers
);

alter table public.day_decor enable row level security;
drop policy if exists "members all" on public.day_decor;
create policy "members all" on public.day_decor
  for all using (is_member(space_id)) with check (is_member(space_id));
grant select, insert, update, delete on public.day_decor to authenticated;
