-- Aggregator job upsert RPC + nightly liveness recheck cron.
--
-- Aggregator scraping (Adzuna/JSearch) runs in the Next.js app because it
-- needs each user's decrypted API keys (ENCRYPTION_KEY lives there). Writes to
-- the shared jobs table therefore go through this controlled, validated RPC.
--
-- Self-hosters: replace PROJECT_URL and ANON_KEY in cron.schedule below.

create or replace function public.upsert_jobs(p_rows jsonb)
returns table (id uuid, title text, location_raw text, work_type public.work_type, salary_max integer)
language plpgsql
security definer
set search_path = public
as $$
begin
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then
    raise exception 'p_rows must be an array of at most 500 jobs';
  end if;

  return query
  insert into public.jobs
    (source, external_id, company_name, title, location_raw, work_type,
     salary_min, salary_max, salary_currency, url, url_hash,
     company_title_hash, description_md, posted_at, last_seen_at,
     last_checked_at, liveness, raw)
  select
    r.source::public.job_source, r.external_id, r.company_name, r.title,
    r.location_raw, coalesce(r.work_type, 'unknown')::public.work_type,
    r.salary_min, r.salary_max, r.salary_currency, r.url, r.url_hash,
    r.company_title_hash, r.description_md,
    r.posted_at::timestamptz, now(), now(), 'live', r.raw
  from jsonb_to_recordset(p_rows) as r(
    source text, external_id text, company_name text, title text,
    location_raw text, work_type text, salary_min integer, salary_max integer,
    salary_currency text, url text, url_hash text, company_title_hash text,
    description_md text, posted_at text, raw jsonb
  )
  -- Only aggregator sources may write through this path.
  where r.source in ('adzuna', 'jsearch', 'jobspy', 'manual')
    and r.url is not null and r.url_hash is not null and r.title is not null
    -- ATS rows are authoritative: skip aggregator rows for the same role.
    and not exists (
      select 1 from public.jobs j2
      where j2.company_title_hash = r.company_title_hash
        and j2.source in ('greenhouse', 'lever', 'ashby', 'smartrecruiters', 'workable')
    )
  on conflict (url_hash) do update
    set last_seen_at = now(), last_checked_at = now(), liveness = 'live'
  returning jobs.id, jobs.title, jobs.location_raw, jobs.work_type, jobs.salary_max;
end;
$$;
revoke execute on function public.upsert_jobs(jsonb) from public, anon;
grant execute on function public.upsert_jobs(jsonb) to authenticated;

-- Nightly liveness recheck at 04:10 UTC.
select cron.schedule('huntr-liveness-recheck', '10 4 * * *', $cron$
  select net.http_post(
    url := 'https://PROJECT_URL.supabase.co/functions/v1/scraper?action=recheck',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ANON_KEY'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
$cron$);
