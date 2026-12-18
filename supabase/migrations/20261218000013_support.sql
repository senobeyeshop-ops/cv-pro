-- Agent IA de support : tickets transmis à un humain, et dépense IA du support.
--
-- Règles d'accès :
--  - un membre connecté ne lit que SES tickets ; il n'en crée, modifie ou supprime aucun directement ;
--  - la création passe par /api/support/tickets (serveur), après relecture et clic du client ;
--  - un visiteur sans compte peut écrire, avec une adresse email de réponse ;
--  - la suppression du compte supprime ses tickets (cascade).

create table public.support_tickets (
  id             uuid primary key default gen_random_uuid(),
  number         bigint generated always as identity unique,
  user_id        uuid references auth.users (id) on delete cascade,
  contact_email  text check (char_length(contact_email) <= 254),
  motif          text not null check (motif in ('paiement', 'remboursement', 'compte', 'bug', 'offre_suspecte', 'reclamation', 'autre')),
  urgence        text not null default 'normale' check (urgence in ('normale', 'haute')),
  resume         text not null check (char_length(resume) between 5 and 500),
  status         text not null default 'open' check (status in ('open', 'closed')),
  created_at     timestamptz not null default now(),
  closed_at      timestamptz,
  -- Membre : son email de compte suffit. Visiteur : une adresse de réponse est obligatoire.
  check (user_id is not null or contact_email is not null)
);
create index support_tickets_open_idx on public.support_tickets (created_at) where status = 'open';
create index support_tickets_user_created_idx on public.support_tickets (user_id, created_at desc);

alter table public.support_tickets enable row level security;
revoke all on public.support_tickets from anon, authenticated;
grant select on public.support_tickets to authenticated;
grant select, insert, update, delete on public.support_tickets to service_role;

create policy "tickets de support: lire les siens" on public.support_tickets
  for select to authenticated using (user_id = (select auth.uid()));

-- Dépense IA du support depuis une date. Elle est enregistrée sans identifiant (user_id null) :
-- le support n'entame jamais le quota IA du client.
create or replace function public.support_spend_microeur(p_since timestamptz)
returns bigint
language sql stable security definer set search_path = ''
as $$
  select coalesce(sum(cost_microeur), 0)::bigint
    from public.ai_usage
   where feature = 'support' and created_at >= p_since;
$$;
revoke all on function public.support_spend_microeur(timestamptz) from public, anon, authenticated;
grant execute on function public.support_spend_microeur(timestamptz) to service_role;
