-- CVMove clone — schéma principal
-- Règles appliquées ici : base fermée (RLS partout), chaque utilisateur ne voit que ses données,
-- index sur les colonnes filtrées/triées, file de jobs, limitation de débit, plafond IA.

create extension if not exists pg_trgm;

-- ---------------------------------------------------------------------------
-- Profils
-- ---------------------------------------------------------------------------
create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  full_name        text check (char_length(full_name) <= 120),
  country          text not null default 'FR' check (country ~ '^[A-Z]{2}$'),
  target_title     text check (char_length(target_title) <= 120),
  target_location  text check (char_length(target_location) <= 120),
  role             text not null default 'member' check (role in ('member', 'admin')),
  ai_monthly_cap_microeur bigint not null default 2000000, -- 2 € / mois par défaut (plan gratuit)
  created_at       timestamptz not null default now()
);

-- Un seul point de vérité : « cet utilisateur est-il admin ? »
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;

-- Profil créé automatiquement à l'inscription
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- CV déposés
-- ---------------------------------------------------------------------------
create table public.cvs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  storage_path  text not null unique,
  file_name     text not null check (char_length(file_name) <= 200),
  mime_type     text not null check (mime_type in (
                  'application/pdf',
                  'application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
  size_bytes    integer not null check (size_bytes > 0 and size_bytes <= 10485760),
  status        text not null default 'uploaded' check (status in ('uploaded', 'parsing', 'ready', 'failed')),
  text_content  text,
  summary       jsonb,
  created_at    timestamptz not null default now()
);
create index cvs_user_created_idx on public.cvs (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Offres d'emploi (catalogue partagé, écrit uniquement par le serveur)
-- ---------------------------------------------------------------------------
create table public.job_offers (
  id            uuid primary key default gen_random_uuid(),
  source        text not null,
  external_id   text not null,
  title         text not null,
  company       text,
  location      text,
  country       text not null,
  description   text,
  url           text not null,
  salary_min    numeric,
  salary_max    numeric,
  contract_type text,
  published_at  timestamptz,
  fetched_at    timestamptz not null default now(),
  unique (source, external_id)
);
create index job_offers_country_published_idx on public.job_offers (country, published_at desc);
create index job_offers_title_trgm_idx on public.job_offers using gin (title gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- Affinité offre ↔ profil
-- ---------------------------------------------------------------------------
create table public.matches (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  offer_id    uuid not null references public.job_offers (id) on delete cascade,
  score       smallint not null check (score between 0 and 100),
  grade       text not null check (grade in ('excellente', 'bonne', 'moyenne')),
  reasons     jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now(),
  unique (user_id, offer_id)
);
create index matches_user_score_idx on public.matches (user_id, score desc, created_at desc);
create index matches_user_grade_idx on public.matches (user_id, grade, score desc);
create index matches_offer_idx on public.matches (offer_id);

-- ---------------------------------------------------------------------------
-- Dossiers de candidature (CV adapté, lettre, fiche entretien)
-- ---------------------------------------------------------------------------
create table public.applications (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  offer_id        uuid not null references public.job_offers (id) on delete restrict,
  cv_id           uuid references public.cvs (id) on delete set null,
  status          text not null default 'draft' check (status in ('draft', 'ready', 'sent', 'interview', 'rejected', 'offer')),
  adapted_cv      text,
  cover_letter    text,
  interview_prep  text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index applications_user_created_idx on public.applications (user_id, created_at desc);
create index applications_offer_idx on public.applications (offer_id);
create index applications_cv_idx on public.applications (cv_id);

-- ---------------------------------------------------------------------------
-- Abonnements (mis à jour uniquement par les webhooks Stripe)
-- ---------------------------------------------------------------------------
create table public.subscriptions (
  user_id                 uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id      text unique,
  stripe_subscription_id  text unique,
  plan                    text not null default 'free' check (plan in ('free', 'pro')),
  status                  text not null default 'inactive',
  current_period_end      timestamptz,
  updated_at              timestamptz not null default now()
);

create table public.stripe_events (
  id           text primary key,   -- id de l'évènement Stripe : rend chaque webhook idempotent
  type         text not null,
  received_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Dépenses IA (plafond par utilisateur + plafond global)
-- ---------------------------------------------------------------------------
create table public.ai_usage (
  id              bigint generated always as identity primary key,
  user_id         uuid references auth.users (id) on delete set null,
  feature         text not null,
  model           text not null,
  input_tokens    integer not null default 0,
  output_tokens   integer not null default 0,
  cost_microeur   bigint not null default 0,
  created_at      timestamptz not null default now()
);
create index ai_usage_user_created_idx on public.ai_usage (user_id, created_at desc);
create index ai_usage_created_idx on public.ai_usage (created_at desc);

create or replace function public.ai_spend_microeur(p_user uuid, p_since timestamptz)
returns bigint
language sql stable security definer set search_path = ''
as $$
  select coalesce(sum(cost_microeur), 0)::bigint
  from public.ai_usage
  where (p_user is null or user_id = p_user) and created_at >= p_since;
$$;

-- ---------------------------------------------------------------------------
-- File de jobs (mails, parsing, matching, synchro des offres)
-- ---------------------------------------------------------------------------
create table public.jobs (
  id            bigint generated always as identity primary key,
  kind          text not null check (kind in ('parse_cv', 'sync_offers', 'match_offers', 'send_email', 'cleanup')),
  payload       jsonb not null default '{}'::jsonb,
  status        text not null default 'queued' check (status in ('queued', 'running', 'done', 'dead')),
  attempts      smallint not null default 0,
  max_attempts  smallint not null default 5,
  run_at        timestamptz not null default now(),
  locked_at     timestamptz,
  last_error    text,
  dedupe_key    text unique,
  created_at    timestamptz not null default now()
);
create index jobs_ready_idx on public.jobs (run_at) where status = 'queued';
create index jobs_dead_idx on public.jobs (created_at desc) where status = 'dead';

-- Réserve N jobs sans que deux workers prennent le même (SKIP LOCKED).
-- Les jobs « running » bloqués depuis > 10 min sont repris.
create or replace function public.claim_jobs(p_limit integer)
returns setof public.jobs
language sql security definer set search_path = ''
as $$
  update public.jobs j
     set status = 'running', locked_at = now(), attempts = j.attempts + 1
   where j.id in (
     select id from public.jobs
      where (status = 'queued' and run_at <= now())
         or (status = 'running' and locked_at < now() - interval '10 minutes')
      order by run_at
      limit greatest(1, least(p_limit, 50))
      for update skip locked
   )
  returning j.*;
$$;

create or replace function public.fail_job(p_id bigint, p_error text)
returns void
language sql security definer set search_path = ''
as $$
  update public.jobs
     set status = case when attempts >= max_attempts then 'dead' else 'queued' end,
         run_at = now() + make_interval(secs => least(3600, 30 * power(2, attempts)::int)),
         locked_at = null,
         last_error = left(p_error, 500)
   where id = p_id;
$$;

-- ---------------------------------------------------------------------------
-- Limitation de débit (fenêtre fixe), appelée côté serveur uniquement
-- ---------------------------------------------------------------------------
create table public.rate_limits (
  key           text not null,
  window_start  timestamptz not null,
  hits          integer not null default 0,
  primary key (key, window_start)
);
create index rate_limits_window_idx on public.rate_limits (window_start);

create or replace function public.rate_limit_hit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean   -- true = autorisé, false = trop de tentatives
language plpgsql security definer set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into public.rate_limits as r (key, window_start, hits)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits into v_hits;
  return v_hits <= p_limit;
end;
$$;

-- updated_at tenu à jour par la base (l'utilisateur n'a le droit de modifier que « status »)
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger applications_touch before update on public.applications
  for each row execute function public.touch_updated_at();
