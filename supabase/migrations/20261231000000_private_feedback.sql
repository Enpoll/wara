create extension if not exists pgcrypto;

create table if not exists public.feedback_admins (
  email text primary key check (email = lower(trim(email)))
);
revoke all on public.feedback_admins from anon, authenticated;
alter table public.feedback_admins enable row level security;

create or replace function public.is_feedback_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.feedback_admins a
    where a.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
  );
$$;
revoke all on function public.is_feedback_admin() from public, anon;
grant execute on function public.is_feedback_admin() to authenticated;

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('Error', 'Sugerencia', 'Comentario')),
  title text not null check (char_length(title) between 1 and 100),
  details text not null check (char_length(details) between 1 and 3000),
  email text check (email is null or char_length(email) <= 254),
  version text not null default 'Wara',
  status text not null default 'new' check (status in ('new', 'in_progress', 'resolved', 'archived')),
  created_at timestamptz not null default now()
);
create index if not exists feedback_created_at_idx on public.feedback (created_at desc);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
grant select, update on public.feedback to authenticated;
create policy "Admins can read private feedback" on public.feedback
  for select to authenticated using (public.is_feedback_admin());
create policy "Admins can update private feedback" on public.feedback
  for update to authenticated using (public.is_feedback_admin()) with check (public.is_feedback_admin());

create table if not exists public.feedback_rate_limits (
  ip_hash text primary key,
  window_start timestamptz not null,
  submissions integer not null check (submissions > 0)
);
alter table public.feedback_rate_limits enable row level security;
revoke all on public.feedback_rate_limits from public, anon, authenticated;

create or replace function public.feedback_allow_submission(p_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare allowed boolean;
begin
  insert into public.feedback_rate_limits as r (ip_hash, window_start, submissions)
  values (p_ip_hash, now(), 1)
  on conflict (ip_hash) do update set
    window_start = case when r.window_start < now() - interval '1 hour' then now() else r.window_start end,
    submissions = case when r.window_start < now() - interval '1 hour' then 1 else r.submissions + 1 end
  returning submissions <= 5 into allowed;
  delete from public.feedback_rate_limits where window_start < now() - interval '24 hours';
  return allowed;
end;
$$;
revoke all on function public.feedback_allow_submission(text) from public, anon, authenticated;
grant execute on function public.feedback_allow_submission(text) to service_role;
