-- Paiements manuels Wave / Orange Money (PayTech suspendu, en attendant l'API Wave).
-- Le client paie via les liens marchands, puis déclare son paiement (« J'ai payé ») ;
-- un admin vérifie la transaction et valide ou refuse la demande.
--
-- Règles d'accès :
--  - un utilisateur ne voit et ne crée QUE ses demandes, toujours au statut « pending » ;
--  - il ne peut ni modifier ni supprimer une demande (statut, montant, admin…) ;
--  - le montant est fixé par la base d'après la formule (règle 14), jamais par le navigateur ;
--  - la validation passe par approve_payment_request(), réservée au serveur (service_role),
--    qui réutilise apply_paytech_payment() : même logique d'activation, idempotente.

-- Prix Pro en FCFA, d'après la formule. À garder identique à PRO_OFFERS (src/lib/plans.ts).
create or replace function public.pro_price_xof(p_interval text)
returns integer
language sql immutable
set search_path = ''
as $$
  select case p_interval
    when 'month'    then 1000
    when 'quarter'  then 2000
    when 'semester' then 4000
    when 'year'     then 10000
  end;
$$;

create table public.payment_requests (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  billing_interval  text not null check (billing_interval in ('month', 'quarter', 'semester', 'year')),
  amount_xof        integer not null check (amount_xof > 0),
  method            text not null check (method in ('wave', 'orange_money')),
  phone             text not null check (phone ~ '^\+?[0-9]{8,15}$'),
  reference         text not null check (char_length(reference) between 4 and 64 and reference ~ '^[A-Za-z0-9._/-]+$'),
  status            text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason  text check (char_length(rejection_reason) <= 300),
  reviewed_by       uuid references auth.users (id) on delete set null,
  reviewed_at       timestamptz,
  pro_until         timestamptz,              -- fin de la période Pro après validation
  payment_ref       text,                     -- ligne correspondante dans public.payments
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- Une référence de transaction ne peut servir qu'une fois (sans tenir compte de la casse).
-- Une demande refusée (ex. faute de frappe) libère sa référence.
create unique index payment_requests_reference_uniq
  on public.payment_requests (upper(reference)) where status <> 'rejected';
create index payment_requests_user_created_idx on public.payment_requests (user_id, created_at desc);
create index payment_requests_pending_idx on public.payment_requests (created_at) where status = 'pending';

-- Avant chaque insertion : la base impose le statut, le montant et vide les champs réservés à l'admin.
-- Limite anti-abus : 3 demandes en attente maximum par utilisateur.
create or replace function public.payment_requests_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and new.user_id <> auth.uid() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  new.status := 'pending';
  new.amount_xof := public.pro_price_xof(new.billing_interval);
  new.rejection_reason := null;
  new.reviewed_by := null;
  new.reviewed_at := null;
  new.pro_until := null;
  new.payment_ref := null;
  new.created_at := now();
  new.updated_at := now();
  new.reference := btrim(new.reference);
  if (select count(*) from public.payment_requests r
       where r.user_id = new.user_id and r.status = 'pending') >= 3 then
    raise exception 'too_many_pending' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger payment_requests_before_insert
  before insert on public.payment_requests
  for each row execute function public.payment_requests_before_insert();

alter table public.payment_requests enable row level security;
revoke all on public.payment_requests from anon, authenticated;
grant select on public.payment_requests to authenticated;
grant insert (billing_interval, method, phone, reference) on public.payment_requests to authenticated;
grant select, insert, update, delete on public.payment_requests to service_role;

create policy "demandes de paiement: lire les siennes" on public.payment_requests
  for select to authenticated using (user_id = (select auth.uid()));
create policy "demandes de paiement: créer les siennes" on public.payment_requests
  for insert to authenticated with check (user_id = (select auth.uid()) and status = 'pending');
-- Aucune politique update/delete : le client ne peut pas changer le statut.

-- Validation par un admin : idempotente (un double clic ne prolonge pas deux fois).
-- Crée un paiement « pro » dans public.payments puis appelle apply_paytech_payment(),
-- qui prolonge à partir de la fin de période en cours si elle est encore valide, sinon d'aujourd'hui.
create or replace function public.approve_payment_request(p_id uuid, p_admin uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.payment_requests%rowtype;
  v_ref text;
  v_res text;
  v_end timestamptz;
begin
  if not exists (select 1 from public.profiles p where p.id = p_admin and p.role = 'admin') then
    return 'forbidden';
  end if;

  select * into v_req from public.payment_requests where id = p_id for update;
  if not found then return 'unknown'; end if;
  if v_req.status = 'approved' then return 'duplicate'; end if;
  if v_req.status = 'rejected' then return 'already_rejected'; end if;

  v_ref := 'MAN-' || v_req.id::text;
  insert into public.payments (ref_command, user_id, billing_interval, amount_xof, product, payment_method)
  values (v_ref, v_req.user_id, v_req.billing_interval, v_req.amount_xof, 'pro', v_req.method)
  on conflict (ref_command) do nothing;

  v_res := public.apply_paytech_payment(v_ref, v_req.amount_xof, v_req.reference, v_req.method);
  if v_res not in ('applied', 'duplicate') then
    raise exception 'activation impossible : %', v_res;
  end if;

  select s.current_period_end into v_end from public.subscriptions s where s.user_id = v_req.user_id;

  update public.payment_requests
     set status = 'approved', reviewed_by = p_admin, reviewed_at = now(),
         pro_until = v_end, payment_ref = v_ref, updated_at = now()
   where id = p_id;

  return 'approved';
end;
$$;

-- Refus par un admin, avec un motif visible par le client.
create or replace function public.reject_payment_request(p_id uuid, p_admin uuid, p_reason text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
begin
  if not exists (select 1 from public.profiles p where p.id = p_admin and p.role = 'admin') then
    return 'forbidden';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 300 then
    return 'invalid_reason';
  end if;

  select status into v_status from public.payment_requests where id = p_id for update;
  if not found then return 'unknown'; end if;
  if v_status = 'rejected' then return 'duplicate'; end if;
  if v_status <> 'pending' then return 'already_approved'; end if;

  update public.payment_requests
     set status = 'rejected', rejection_reason = btrim(p_reason),
         reviewed_by = p_admin, reviewed_at = now(), updated_at = now()
   where id = p_id;
  return 'rejected';
end;
$$;

revoke all on function public.pro_price_xof(text) from public, anon, authenticated;
revoke all on function public.payment_requests_before_insert() from public, anon, authenticated;
revoke all on function public.approve_payment_request(uuid, uuid) from public, anon, authenticated;
revoke all on function public.reject_payment_request(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.pro_price_xof(text) to service_role;
grant execute on function public.approve_payment_request(uuid, uuid) to service_role;
grant execute on function public.reject_payment_request(uuid, uuid, text) to service_role;
