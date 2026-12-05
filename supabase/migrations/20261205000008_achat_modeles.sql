-- Achat de modèles de CV Premium à l'unité ou en pack, payés par PayTech.
-- Les paiements existants restent des abonnements Pro (product = 'pro').

alter table public.payments add column product text not null default 'pro'
  check (product in ('pro', 'template', 'template_pack'));
alter table public.payments add column template_ids text[];
alter table public.payments alter column billing_interval drop not null;
alter table public.payments drop constraint if exists payments_billing_interval_check;
alter table public.payments add constraint payments_billing_interval_check
  check (billing_interval in ('month', 'year') or (billing_interval is null and product <> 'pro'));

-- Modèles achetés : accès définitif, quel que soit le plan.
create table public.template_purchases (
  user_id      uuid not null references auth.users (id) on delete cascade,
  template_id  text not null check (template_id ~ '^[a-z]{2,20}$'),
  payment_ref  text references public.payments (ref_command) on delete set null,
  created_at   timestamptz not null default now(),
  primary key (user_id, template_id)
);
alter table public.template_purchases enable row level security;
revoke all on public.template_purchases from anon, authenticated;
grant select, insert, update, delete on public.template_purchases to service_role;

-- Même fonction qu'avant, qui sait maintenant aussi débloquer des modèles.
create or replace function public.apply_paytech_payment(p_ref text, p_amount integer, p_token text, p_method text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pay  public.payments%rowtype;
  v_base timestamptz;
begin
  select * into v_pay from public.payments where ref_command = p_ref for update;
  if not found then return 'unknown'; end if;
  if v_pay.status = 'paid' then return 'duplicate'; end if;
  if v_pay.amount_xof <> p_amount then return 'amount_mismatch'; end if;

  update public.payments
     set status = 'paid', paid_at = now(), provider_token = p_token, payment_method = p_method
   where ref_command = p_ref;

  if v_pay.product in ('template', 'template_pack') then
    insert into public.template_purchases (user_id, template_id, payment_ref)
    select v_pay.user_id, t, v_pay.ref_command from unnest(coalesce(v_pay.template_ids, '{}')) as t
    on conflict (user_id, template_id) do nothing;
    return 'applied';
  end if;

  select greatest(coalesce(s.current_period_end, now()), now())
    into v_base
    from public.subscriptions s
   where s.user_id = v_pay.user_id
     and s.plan = 'pro'
     for update;
  v_base := coalesce(v_base, now());

  insert into public.subscriptions (user_id, plan, status, current_period_end, updated_at)
  values (
    v_pay.user_id, 'pro', 'active',
    v_base + case when v_pay.billing_interval = 'year' then interval '1 year' else interval '1 month' end,
    now()
  )
  on conflict (user_id) do update
     set plan = 'pro', status = 'active',
         current_period_end = excluded.current_period_end, updated_at = now();

  return 'applied';
end;
$$;

revoke all on function public.apply_paytech_payment(text, integer, text, text) from public, anon, authenticated;
grant execute on function public.apply_paytech_payment(text, integer, text, text) to service_role;
