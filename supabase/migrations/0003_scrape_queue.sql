-- Scrape queue RPCs, seed companies, and cron schedules.
--
-- Self-hosters: replace PROJECT_URL and ANON_KEY in the cron.schedule call at
-- the bottom with your own project's values (the anon/publishable key is not a
-- secret). Applied migrations in this repo use the huntr reference deployment.

-- Claim up to p_limit queued tasks (re-claims tasks stuck 'running' > 5 min).
create or replace function public.claim_scrape_tasks(p_limit integer)
returns setof public.scrape_tasks
language sql
security definer
set search_path = public
as $$
  update public.scrape_tasks
  set status = 'running', claimed_at = now(), attempts = attempts + 1
  where id in (
    select id from public.scrape_tasks
    where status = 'queued'
       or (status = 'running' and claimed_at < now() - interval '5 minutes')
    order by created_at
    limit p_limit
    for update skip locked
  )
  returning *;
$$;
revoke execute on function public.claim_scrape_tasks(integer) from public, anon, authenticated;

-- Expand watchlists into ATS scrape tasks. One task per company, shared by all
-- watchers. p_user_id scopes a manual run; null = weekly run for everyone.
create or replace function public.enqueue_scrape_tasks(p_user_id uuid default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_run_id uuid;
  v_count integer;
begin
  insert into public.scrape_runs (trigger, user_id)
  values (case when p_user_id is null then 'cron' else 'manual' end, p_user_id)
  returning id into v_run_id;

  insert into public.scrape_tasks (run_id, source, payload)
  select
    v_run_id,
    c.ats_type::text::public.job_source,
    jsonb_build_object(
      'kind', 'ats',
      'companyId', c.id,
      'atsType', c.ats_type,
      'atsSlug', c.ats_slug,
      'companyName', c.name
    )
  from public.companies c
  where exists (
    select 1
    from public.company_watchlist w
    join public.search_configs sc on sc.user_id = w.user_id and sc.is_active
    where w.company_id = c.id
      and (p_user_id is null or w.user_id = p_user_id)
  )
  and not exists (
    select 1 from public.scrape_tasks t
    where t.status in ('queued', 'running')
      and t.payload->>'companyId' = c.id::text
  );

  get diagnostics v_count = row_count;
  update public.scrape_runs
  set stats = jsonb_build_object('tasks_enqueued', v_count),
      finished_at = case when v_count = 0 then now() else null end
  where id = v_run_id;
  return v_count;
end;
$$;
revoke execute on function public.enqueue_scrape_tasks(uuid) from public, anon, authenticated;

-- User-facing "Run search now": enqueues only that user's watched companies.
create or replace function public.request_scrape()
returns integer
language sql
security definer
set search_path = public
as $$
  select public.enqueue_scrape_tasks(auth.uid());
$$;
revoke execute on function public.request_scrape() from public, anon;
grant execute on function public.request_scrape() to authenticated;

-- Add (or find) a company after the app validated its board against the live
-- ATS API. Global table, so writes go through this controlled RPC.
create or replace function public.add_company(
  p_name text,
  p_ats_type public.ats_type,
  p_ats_slug text,
  p_careers_url text default null
)
returns public.companies
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company public.companies;
begin
  if length(trim(p_name)) = 0 or length(trim(p_ats_slug)) = 0 then
    raise exception 'name and slug are required';
  end if;
  insert into public.companies (name, ats_type, ats_slug, careers_url, discovered_via)
  values (trim(p_name), p_ats_type, lower(trim(p_ats_slug)), p_careers_url, 'manual')
  on conflict (ats_type, ats_slug) do update set careers_url = coalesce(companies.careers_url, excluded.careers_url)
  returning * into v_company;
  return v_company;
end;
$$;
revoke execute on function public.add_company(text, public.ats_type, text, text) from public, anon;
grant execute on function public.add_company(text, public.ats_type, text, text) to authenticated;

-- ── Seed: well-known design/product-hiring companies ─────────────────────────
insert into public.companies (name, ats_type, ats_slug) values
  ('Figma', 'greenhouse', 'figma'),
  ('Stripe', 'greenhouse', 'stripe'),
  ('Notion', 'ashby', 'notion'),
  ('Duolingo', 'greenhouse', 'duolingo'),
  ('Robinhood', 'greenhouse', 'robinhood'),
  ('Airbnb', 'greenhouse', 'airbnb'),
  ('Reddit', 'greenhouse', 'reddit'),
  ('Pinterest', 'greenhouse', 'pinterest'),
  ('Dropbox', 'greenhouse', 'dropbox'),
  ('Coinbase', 'greenhouse', 'coinbase'),
  ('Instacart', 'greenhouse', 'instacart'),
  ('GitLab', 'greenhouse', 'gitlab'),
  ('Datadog', 'greenhouse', 'datadog'),
  ('Cloudflare', 'greenhouse', 'cloudflare'),
  ('MongoDB', 'greenhouse', 'mongodb'),
  ('Twilio', 'greenhouse', 'twilio'),
  ('Asana', 'greenhouse', 'asana'),
  ('Calendly', 'greenhouse', 'calendly'),
  ('Webflow', 'greenhouse', 'webflow'),
  ('Amplitude', 'greenhouse', 'amplitude'),
  ('Brex', 'greenhouse', 'brex'),
  ('Discord', 'greenhouse', 'discord'),
  ('Gusto', 'greenhouse', 'gusto'),
  ('Lyft', 'greenhouse', 'lyft'),
  ('Strava', 'ashby', 'strava'),
  ('Zapier', 'ashby', 'zapier'),
  ('Vercel', 'greenhouse', 'vercel'),
  ('Anthropic', 'greenhouse', 'anthropic'),
  ('Sentry', 'ashby', 'sentry'),
  ('SoFi', 'greenhouse', 'sofi'),
  ('Palantir', 'lever', 'palantir'),
  ('Canva', 'smartrecruiters', 'Canva'),
  ('Plaid', 'lever', 'plaid'),
  ('Linear', 'ashby', 'linear'),
  ('Ramp', 'ashby', 'ramp'),
  ('Supabase', 'ashby', 'supabase'),
  ('Replit', 'ashby', 'replit'),
  ('Cursor', 'ashby', 'cursor'),
  ('OpenAI', 'ashby', 'openai'),
  ('Deel', 'ashby', 'deel'),
  ('Blueground', 'workable', 'blueground'),
  ('Typeform', 'workable', 'typeform'),
  ('Hotjar', 'workable', 'hotjar'),
  ('Printify', 'workable', 'printify'),
  ('Semrush', 'workable', 'semrush')
on conflict (ats_type, ats_slug) do nothing;

-- ── Cron schedules ───────────────────────────────────────────────────────────
-- Weekly enqueue: Sundays 22:00 UTC (~6pm US Eastern).
select cron.schedule('huntr-weekly-enqueue', '0 22 * * 0',
  $$select public.enqueue_scrape_tasks()$$);

-- Worker: every minute, but only invokes the Edge Function when work exists.
select cron.schedule('huntr-scrape-worker', '* * * * *', $cron$
  select net.http_post(
    url := 'https://PROJECT_URL.supabase.co/functions/v1/scraper?action=work',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ANON_KEY'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  )
  where exists (
    select 1 from public.scrape_tasks
    where status = 'queued'
       or (status = 'running' and claimed_at < now() - interval '5 minutes')
  );
$cron$);
