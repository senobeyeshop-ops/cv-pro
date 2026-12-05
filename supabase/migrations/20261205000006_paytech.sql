-- Paiements PayTech (Wave, Orange Money, Free Money, carte) en FCFA.
-- PayTech encaisse des paiements uniques : chaque paiement réussi prolonge la période Pro
-- d'un mois ou d'un an. La table et la fonction ne sont accessibles qu'au serveur.

create table public.payments (
  ref_command       text primary key,                 -- référence envoyée à PayTech, générée côté serveur
  user_id           uuid not null references auth.users (id) on delete cascade,
  billing_interval  text not null check (billing_interval in ('month', 'year')),
  amount_xof        integer not null check (amount_xof > 0),  -- prix fixé côté serveur (règle 14)
  status            text not null default 'pending' check (status in ('pending', 'paid', 'canceled')),
  provider_token    text,
  payment_method    text,
  created_at        timestamptz not null default now(),
  paid_at           timestamptz
);
create index payments_user_created_idx on public.payments (user_id, created_at desc);

alter table public.payments enable row level security;
revoke all on public.payments from anon, authenticated;
grant select, insert, update, delete on public.payments to service_role;

-- Applique un paiement confirmé par l'IPN, en une seule transaction :
--  - idempotent (un IPN rejoué ne prolonge pas deux fois),
--  - refuse un montant différent de celui enregistré à la création,
--  - prolonge à partir de la fin de période en cours si elle est encore valide.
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
