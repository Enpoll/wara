-- The public feedback form writes through the Edge Function's service role.
-- Visitors cannot insert into or read from this table directly.
grant insert on table public.feedback to service_role;
