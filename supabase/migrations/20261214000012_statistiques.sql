-- Statistiques : nombre d'abonnés Pro et chiffre d'affaires encaissé.
--
-- Deux fonctions, deux niveaux d'accès :
--  - pro_subscriber_count() : un seul nombre (abonnés Pro actifs), lisible par tout membre connecté.
--    Aucun nom, aucun montant. Sert au compteur « X professionnels déjà Pro » (affiché à partir de 50).
--  - admin_business_stats() : chiffres détaillés (inscrits, abonnés par formule, CA par mois et par produit).
--    Réservée au serveur (service_role) ; la page /admin/statistiques vérifie d'abord le rôle admin.
--
-- Les comptes admin sont exclus des abonnés, pour ne pas gonfler les chiffres avec les comptes de test.
-- Le chiffre d'affaires ne compte que les paiements au statut « paid » (les paiements « pending »
-- sont des paiements commencés mais jamais finalisés).

create or replace function public.pro_subscriber_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
    from public.subscriptions s
    join public.profiles p on p.id = s.user_id
   where s.plan = 'pro'
     and s.status in ('active', 'trialing')
     and (s.current_period_end is null or s.current_period_end > now())
     and p.role <> 'admin';
$$;

create or replace function public.admin_business_stats(p_months integer default 12)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with
  months as (
    select generate_series(
             date_trunc('month', now() at time zone 'Africa/Dakar') - make_interval(months => greatest(least(p_months, 36), 1) - 1),
             date_trunc('month', now() at time zone 'Africa/Dakar'),
             interval '1 month'
           ) as m
  ),
  paid as (
    select date_trunc('month', coalesce(paid_at, created_at) at time zone 'Africa/Dakar') as m,
           product, amount_xof, lower(coalesce(payment_method, 'autre')) as method
      from public.payments
     where status = 'paid'
  ),
  active_pro as (
    select s.user_id
      from public.subscriptions s
      join public.profiles p on p.id = s.user_id
     where s.plan = 'pro'
       and s.status in ('active', 'trialing')
       and (s.current_period_end is null or s.current_period_end > now())
       and p.role <> 'admin'
  ),
  -- Formule de chaque abonné actif = celle de son dernier paiement Pro encaissé.
  last_interval as (
    select distinct on (pay.user_id) pay.user_id, coalesce(pay.billing_interval, 'month') as billing_interval
      from public.payments pay
      join active_pro a on a.user_id = pay.user_id
     where pay.status = 'paid' and pay.product = 'pro'
     order by pay.user_id, coalesce(pay.paid_at, pay.created_at) desc
  )
  select jsonb_build_object(
    'members', (select count(*) from public.profiles where role <> 'admin'),
    'members_this_month', (select count(*) from public.profiles
                            where role <> 'admin'
                              and created_at >= date_trunc('month', now() at time zone 'Africa/Dakar') at time zone 'Africa/Dakar'),
    'pro_active', (select count(*) from active_pro),
    'pro_by_interval', coalesce((
        select jsonb_object_agg(billing_interval, n)
          from (select coalesce(l.billing_interval, 'inconnue') as billing_interval, count(*) as n
                  from active_pro a left join last_interval l on l.user_id = a.user_id
                 group by 1) t), '{}'::jsonb),
    'revenue_total', (select coalesce(sum(amount_xof), 0) from paid),
    'revenue_this_month', (select coalesce(sum(amount_xof), 0) from paid
                            where m = date_trunc('month', now() at time zone 'Africa/Dakar')),
    'paid_count', (select count(*) from paid),
    'revenue_by_product', coalesce((
        select jsonb_object_agg(product, total)
          from (select product, sum(amount_xof) as total from paid group by product) t), '{}'::jsonb),
    'revenue_by_method', coalesce((
        select jsonb_object_agg(method, total)
          from (select method, sum(amount_xof) as total from paid group by method) t), '{}'::jsonb),
    'revenue_by_month', (
        select jsonb_agg(jsonb_build_object(
                 'month', to_char(months.m, 'YYYY-MM'),
                 'pro', coalesce((select sum(amount_xof) from paid where paid.m = months.m and product = 'pro'), 0),
                 'templates', coalesce((select sum(amount_xof) from paid where paid.m = months.m and product <> 'pro'), 0)
               ) order by months.m desc)
          from months),
    'pending_requests', (select count(*) from public.payment_requests where status = 'pending'),
    'unfinished_payments', (select count(*) from public.payments where status = 'pending')
  );
$$;

revoke all on function public.pro_subscriber_count() from public, anon, authenticated;
revoke all on function public.admin_business_stats(integer) from public, anon, authenticated;
grant execute on function public.pro_subscriber_count() to authenticated, service_role;
grant execute on function public.admin_business_stats(integer) to service_role;
