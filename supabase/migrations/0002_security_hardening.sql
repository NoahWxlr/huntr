-- Fixes from Supabase security advisors after 0001_init.

-- Trigger-only functions must not be callable through the REST RPC surface.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- Pin search_path on trigger functions.
alter function public.set_updated_at() set search_path = public;

-- Keep extensions out of the public schema.
drop extension if exists pg_net;
create extension pg_net with schema extensions;
