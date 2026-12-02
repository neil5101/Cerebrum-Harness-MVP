-- Cerebrium MVP Initial Schema (Supabase Postgres)
-- Supabase Postgres is the shared data contract so a future Python/LSEG worker
-- can write directly into these tables without touching the Next.js app.

create extension if not exists "pgcrypto";

-- 1. Users (keyed by Firebase UID; username-first login)
create table if not exists public.users (
  firebase_uid text primary key,
  username text unique not null,
  display_name text not null,
  role text not null default 'user' check (role in ('admin', 'user')),
  created_at timestamptz not null default now()
);

-- 2. Today: Market Pulse Snapshots (14 core instruments + extensible)
create table if not exists public.market_snapshots (
  id uuid primary key default gen_random_uuid(),
  symbol text not null,
  display_name text not null,
  asset_class text not null check (asset_class in ('equity_index', 'rates', 'commodity')),
  price numeric,
  change_1d numeric,
  change_unit text not null check (change_unit in ('pct', 'bps')),
  zscore_1y numeric,
  lookback_days integer not null default 0,
  is_outlier boolean not null default false,
  is_stale boolean not null default false,
  provider text not null check (provider in ('yahoo', 'fred', 'lseg', 'fallback')),
  as_of timestamptz,
  fetched_at timestamptz not null default now()
);

create index if not exists idx_market_snapshots_symbol_fetched
  on public.market_snapshots (symbol, fetched_at desc);

-- 3. Today: Core Macro Calendar (US, EU, JP, IN)
create table if not exists public.macro_events (
  id uuid primary key default gen_random_uuid(),
  region text not null check (region in ('US', 'EU', 'JP', 'IN')),
  event_name text not null,
  release_at timestamptz not null,
  importance text not null default 'medium' check (importance in ('high', 'medium', 'low')),
  actual text,
  consensus text,
  prior text,
  source text not null default 'upload' check (source in ('upload', 'lseg')),
  updated_at timestamptz not null default now(),
  unique (region, event_name, release_at)
);

create index if not exists idx_macro_events_release_at
  on public.macro_events (release_at asc);

-- 4. Today: Curated Developments (Configurable Topics + Headline Spotlight)
create table if not exists public.news_topics (
  slug text primary key,
  label text not null,
  query_hint text not null,
  sort_order integer not null default 100,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.curated_briefs (
  id uuid primary key default gen_random_uuid(),
  brief_date date not null,
  model_id text not null,
  status text not null default 'completed' check (status in ('running', 'completed', 'failed')),
  created_at timestamptz not null default now()
);

create table if not exists public.curated_headlines (
  id uuid primary key default gen_random_uuid(),
  brief_id uuid not null references public.curated_briefs(id) on delete cascade,
  is_spotlight boolean not null default false,
  topic_slug text not null,
  topic_label text not null,
  title text not null,
  summary text not null,
  market_impact text not null,
  source_url text not null,
  source_domain text not null,
  published_at timestamptz,
  related_links jsonb not null default '[]'::jsonb,
  rank_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_curated_headlines_brief
  on public.curated_headlines (brief_id, is_spotlight desc, rank_order asc);

-- 5. Monitor Tab (HILT Monitor)
create table if not exists public.monitors (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(firebase_uid) on delete cascade,
  title text not null,
  topic text not null,
  plan_json jsonb not null default '{}'::jsonb,
  cadence text not null check (cadence in ('hourly', '6h', 'daily', 'weekly')),
  status text not null default 'active' check (status in ('active', 'paused')),
  last_run_at timestamptz,
  next_run_at timestamptz not null default now(),
  locked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_monitors_user_status
  on public.monitors (user_id, status, updated_at desc);

create index if not exists idx_monitors_due
  on public.monitors (status, next_run_at asc)
  where status = 'active';

create table if not exists public.monitor_runs (
  id uuid primary key default gen_random_uuid(),
  monitor_id uuid not null references public.monitors(id) on delete cascade,
  user_id text not null references public.users(firebase_uid) on delete cascade,
  status text not null check (status in ('running', 'completed', 'failed')),
  delta_summary text,
  findings_json jsonb not null default '[]'::jsonb,
  citations_json jsonb not null default '[]'::jsonb,
  error text,
  ran_at timestamptz not null default now()
);

create index if not exists idx_monitor_runs_monitor
  on public.monitor_runs (monitor_id, ran_at desc);

-- 6. Council Tab (11 Schools of Thought + Open Debate + Chair Synthesis)
create table if not exists public.council_runs (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(firebase_uid) on delete cascade,
  thesis text not null,
  idea text not null,
  question text not null,
  attached_evidence_json jsonb not null default '[]'::jsonb,
  status text not null default 'running' check (status in ('running', 'partial_failure', 'completed', 'failed')),
  prompt_pack_version text not null,
  model_id text not null,
  debate_json jsonb,
  synthesis_json jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_council_runs_user
  on public.council_runs (user_id, created_at desc);

create table if not exists public.council_steps (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.council_runs(id) on delete cascade,
  step_key text not null,
  step_type text not null check (step_type in ('school', 'debate', 'chair_synthesis')),
  status text not null default 'pending' check (status in ('pending', 'running', 'completed', 'failed')),
  output_json jsonb,
  error text,
  attempts integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (run_id, step_key)
);

create index if not exists idx_council_steps_run
  on public.council_steps (run_id, step_type, step_key);
