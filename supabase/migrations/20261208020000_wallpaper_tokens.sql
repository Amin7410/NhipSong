-- Nhịp Sống v4: secret links for the auto-updating lock-screen wallpaper (iOS Shortcuts).
create table if not exists public.wallpaper_tokens (
  token text primary key,
  user_id uuid not null unique references auth.users on delete cascade,
  space_id uuid not null references public.spaces on delete cascade,
  created_at timestamptz not null default now()
);

-- Only the Edge Function (service role) reads tokens; users manage theirs through the RPC below.
alter table public.wallpaper_tokens enable row level security;

-- Returns the caller's token for their current space, creating it (or a fresh one when p_rotate) as needed.
create or replace function public.wallpaper_token(p_rotate boolean default false) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  sid uuid;
  tok text;
begin
  select space_id into sid from space_members where user_id = auth.uid() limit 1;
  if sid is null then raise exception 'Chưa có lịch'; end if;

  if p_rotate then
    delete from wallpaper_tokens where user_id = auth.uid();
  end if;

  select token into tok from wallpaper_tokens where user_id = auth.uid() and space_id = sid;
  if tok is null then
    delete from wallpaper_tokens where user_id = auth.uid(); -- moved to another space
    tok := encode(gen_random_bytes(20), 'hex');
    insert into wallpaper_tokens (token, user_id, space_id) values (tok, auth.uid(), sid);
  end if;
  return tok;
end $$;

revoke all on function public.wallpaper_token(boolean) from public;
grant execute on function public.wallpaper_token(boolean) to authenticated;
