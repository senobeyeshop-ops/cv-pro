-- Perf 30 : Core Web Vitals mesurés chez les vrais utilisateurs (LCP, INP, CLS, FCP, TTFB).
-- Aucune donnée personnelle : ni user_id, ni IP, seulement la page et la mesure.
create table public.web_vitals (
  id          bigint generated always as identity primary key,
  name        text not null check (name in ('LCP', 'INP', 'CLS', 'FCP', 'TTFB')),
  value       double precision not null,
  rating      text check (rating in ('good', 'needs-improvement', 'poor')),
  path        text not null check (char_length(path) <= 200),
  connection  text check (char_length(connection) <= 20),
  created_at  timestamptz not null default now()
);
create index web_vitals_name_created_idx on public.web_vitals (name, created_at desc);
alter table public.web_vitals enable row level security;
revoke all on public.web_vitals from anon, authenticated;

-- p75 par métrique sur N jours (lecture admin via le serveur)
create or replace function public.web_vitals_p75(p_days integer)
returns table (name text, p75 double precision, samples bigint)
language sql stable security definer set search_path = ''
as $$
  select name, percentile_cont(0.75) within group (order by value), count(*)
  from public.web_vitals
  where created_at >= now() - make_interval(days => p_days)
  group by name;
$$;
revoke all on function public.web_vitals_p75(integer) from public, anon, authenticated;
grant execute on function public.web_vitals_p75(integer) to service_role;
