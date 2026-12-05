-- Protection des données (loi sénégalaise n° 2008-12, Acte additionnel CEDEAO A/SA.1/01/10, RGPD si applicable)

-- 1. Les paiements sont des pièces comptables : conservés 10 ans (OHADA) même après suppression du compte.
--    Ils ne gardent alors plus aucun lien avec la personne (user_id vidé).
alter table public.payments alter column user_id drop not null;
alter table public.payments drop constraint if exists payments_user_id_fkey;
alter table public.payments add constraint payments_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete set null;
alter table public.template_purchases drop constraint if exists template_purchases_payment_ref_fkey;
alter table public.template_purchases add constraint template_purchases_payment_ref_fkey
  foreign key (payment_ref) references public.payments (ref_command) on delete set null;

-- 2. Préavis avant suppression pour inactivité (2 ans), envoyé 30 jours avant.
alter table public.profiles add column if not exists inactivity_notice_at timestamptz;

-- 3. Journal des suppressions : aucune donnée personnelle, seulement une empreinte de l'identifiant.
create table if not exists public.data_deletions (
  id          bigint generated always as identity primary key,
  user_hash   text not null,
  reason      text not null check (reason in ('user_request', 'inactivity')),
  deleted_at  timestamptz not null default now()
);
alter table public.data_deletions enable row level security;
revoke all on public.data_deletions from anon, authenticated;
grant select, insert on public.data_deletions to service_role;

-- 4. Nouvelle tâche planifiée : suppression des comptes inactifs.
alter table public.jobs drop constraint if exists jobs_kind_check;
alter table public.jobs add constraint jobs_kind_check
  check (kind in ('parse_cv', 'sync_offers', 'match_offers', 'send_email', 'cleanup', 'inactivity'));
