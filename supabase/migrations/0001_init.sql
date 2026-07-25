-- huntr initial schema: enums, tables, RLS, storage, extensions

-- Extensions used by the scraping scheduler (cron schedules are added when the
-- Edge Functions are deployed; enabling here keeps self-hosted setup one-shot).
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- ── Enums ────────────────────────────────────────────────────────────────────
create type ats_type as enum ('greenhouse','lever','ashby','smartrecruiters','workable');
create type job_source as enum ('greenhouse','lever','ashby','smartrecruiters','workable','adzuna','jsearch','jobspy','manual');
create type work_type as enum ('remote','hybrid','onsite','unknown');
create type job_liveness as enum ('live','dead','unknown');
create type user_job_status as enum ('new','saved','applied','dismissed');
create type key_provider as enum ('anthropic','adzuna','jsearch');
create type resume_kind as enum ('base','tailored');

-- ── Shared helpers ───────────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ── Global tables (written only by service role) ─────────────────────────────
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  ats_type ats_type not null,
  ats_slug text not null,
  careers_url text,
  verified_at timestamptz,
  discovered_via job_source,
  created_at timestamptz not null default now(),
  unique (ats_type, ats_slug)
);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  source job_source not null,
  external_id text,
  company_id uuid references public.companies(id) on delete set null,
  company_name text not null,
  title text not null,
  location_raw text,
  work_type work_type not null default 'unknown',
  salary_min integer,
  salary_max integer,
  salary_currency text,
  url text not null,
  url_hash text not null unique,
  company_title_hash text not null,
  description_md text,
  posted_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  last_checked_at timestamptz,
  liveness job_liveness not null default 'live',
  raw jsonb,
  created_at timestamptz not null default now()
);
create unique index jobs_source_external_id_idx on public.jobs (source, external_id) where external_id is not null;
create index jobs_company_title_hash_idx on public.jobs (company_title_hash);
create index jobs_first_seen_at_idx on public.jobs (first_seen_at desc);
create index jobs_company_id_idx on public.jobs (company_id);

-- ── Per-user tables ──────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  phone text,
  location text,
  linkedin_url text,
  portfolio_url text,
  website_url text,
  work_authorization text,
  default_model text not null default 'claude-opus-4-8',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-create a profile row for each new auth user.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider key_provider not null,
  key_ciphertext text not null, -- base64(iv || ciphertext || gcm tag), AES-256-GCM, server-side ENCRYPTION_KEY
  key_last4 text not null,
  created_at timestamptz not null default now(),
  unique (user_id, provider)
);

create table public.search_configs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'My search',
  is_active boolean not null default true,
  role_keywords text[] not null default '{}',
  exclude_keywords text[] not null default '{}',
  locations jsonb not null default '[]', -- [{kind:'metro'|'remote_country'|'city', value:string}]
  work_types work_type[] not null default '{remote,hybrid}',
  salary_floor integer,
  include_no_salary boolean not null default true,
  sources_enabled job_source[] not null default '{greenhouse,lever,ashby,smartrecruiters,workable}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger search_configs_updated_at before update on public.search_configs
  for each row execute function public.set_updated_at();
create index search_configs_user_id_idx on public.search_configs (user_id);

create table public.company_watchlist (
  user_id uuid not null references auth.users(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, company_id)
);

create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind resume_kind not null,
  title text not null,
  markdown text not null default '',
  base_resume_id uuid references public.resumes(id) on delete set null,
  job_id uuid references public.jobs(id) on delete set null,
  model_used text,
  pdf_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger resumes_updated_at before update on public.resumes
  for each row execute function public.set_updated_at();
create index resumes_user_id_idx on public.resumes (user_id);

create table public.job_user_state (
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  status user_job_status not null default 'new',
  matched_config_id uuid references public.search_configs(id) on delete set null,
  match_reason jsonb,
  notes text,
  resume_id uuid references public.resumes(id) on delete set null,
  date_applied date,
  status_changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, job_id)
);
create index job_user_state_user_status_idx on public.job_user_state (user_id, status);

create table public.application_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid references public.jobs(id) on delete set null, -- null = reusable template
  question text not null,
  answer text not null default '',
  is_template boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger application_answers_updated_at before update on public.application_answers
  for each row execute function public.set_updated_at();
create index application_answers_user_id_idx on public.application_answers (user_id);

-- ── Ops tables (service role only; users may read their own runs) ────────────
create table public.scrape_runs (
  id uuid primary key default gen_random_uuid(),
  trigger text not null, -- 'cron' | 'manual'
  user_id uuid references auth.users(id) on delete set null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  stats jsonb
);

create table public.scrape_tasks (
  id uuid primary key default gen_random_uuid(),
  run_id uuid references public.scrape_runs(id) on delete cascade,
  source job_source not null,
  payload jsonb not null,
  status text not null default 'queued' check (status in ('queued','running','done','error')),
  attempts integer not null default 0,
  error text,
  claimed_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);
create index scrape_tasks_status_idx on public.scrape_tasks (status, created_at);

-- ── RLS (default deny; policies only where users need access) ────────────────
alter table public.companies enable row level security;
alter table public.jobs enable row level security;
alter table public.profiles enable row level security;
alter table public.api_keys enable row level security;
alter table public.search_configs enable row level security;
alter table public.company_watchlist enable row level security;
alter table public.resumes enable row level security;
alter table public.job_user_state enable row level security;
alter table public.application_answers enable row level security;
alter table public.scrape_runs enable row level security;
alter table public.scrape_tasks enable row level security;

create policy "companies are readable" on public.companies
  for select to authenticated using (true);
create policy "jobs are readable" on public.jobs
  for select to authenticated using (true);

create policy "own profile" on public.profiles
  for all to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "own api keys" on public.api_keys
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own search configs" on public.search_configs
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own watchlist" on public.company_watchlist
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own resumes" on public.resumes
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own job state" on public.job_user_state
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own answers" on public.application_answers
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own runs readable" on public.scrape_runs
  for select to authenticated using (user_id = auth.uid());

-- ── Storage: private resumes bucket, paths namespaced by user id ─────────────
insert into storage.buckets (id, name, public) values ('resumes', 'resumes', false)
on conflict (id) do nothing;

create policy "own resume files select" on storage.objects
  for select to authenticated using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own resume files insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own resume files update" on storage.objects
  for update to authenticated using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own resume files delete" on storage.objects
  for delete to authenticated using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);
