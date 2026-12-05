-- Règles d'accès : rien n'est ouvert par défaut.
-- anon (visiteur non connecté) n'a accès à AUCUNE table.
-- authenticated ne voit que ses propres lignes.
-- service_role (serveur uniquement, jamais dans le navigateur) contourne RLS.

alter table public.profiles       enable row level security;
alter table public.cvs            enable row level security;
alter table public.job_offers     enable row level security;
alter table public.matches        enable row level security;
alter table public.applications   enable row level security;
alter table public.subscriptions  enable row level security;
alter table public.stripe_events  enable row level security;
alter table public.ai_usage       enable row level security;
alter table public.jobs           enable row level security;
alter table public.rate_limits    enable row level security;

-- Fermer la porte aux visiteurs anonymes
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;
-- Supabase accorde par défaut EXECUTE sur toutes les fonctions à anon ET authenticated :
-- sans ce revoke, un utilisateur connecté pourrait appeler claim_jobs() ou rate_limit_hit().
revoke all on all functions in schema public from anon, authenticated, public;
alter default privileges in schema public revoke execute on functions from anon, authenticated, public;

-- Tables internes : aucun accès client (pas de politique = refus)
revoke all on public.stripe_events, public.jobs, public.rate_limits from authenticated;

-- Fonctions internes : serveur uniquement
grant execute on function public.claim_jobs(integer)              to service_role;
grant execute on function public.fail_job(bigint, text)           to service_role;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;
grant execute on function public.ai_spend_microeur(uuid, timestamptz)   to service_role;
grant execute on function public.is_admin()                       to authenticated, service_role;

-- ----- profiles : lire/modifier le sien ; le rôle et le plafond IA ne sont pas modifiables par l'utilisateur
create policy "profil: lire le sien" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy "profil: modifier le sien" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name, country, target_title, target_location) on public.profiles to authenticated;

-- ----- cvs : ses propres CV ; l'insertion passe par le serveur (contrôle type/taille)
create policy "cv: lire les siens" on public.cvs
  for select to authenticated using (user_id = (select auth.uid()));
create policy "cv: supprimer les siens" on public.cvs
  for delete to authenticated using (user_id = (select auth.uid()));
revoke insert, update on public.cvs from authenticated;

-- ----- job_offers : lecture seule pour les connectés
create policy "offres: lecture connectés" on public.job_offers
  for select to authenticated using (true);
revoke insert, update, delete on public.job_offers from authenticated;

-- ----- matches : les siens, lecture seule
create policy "affinités: lire les siennes" on public.matches
  for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.matches from authenticated;

-- ----- applications : les siennes (statut modifiable par l'utilisateur)
create policy "candidatures: lire les siennes" on public.applications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "candidatures: modifier les siennes" on public.applications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "candidatures: supprimer les siennes" on public.applications
  for delete to authenticated using (user_id = (select auth.uid()));
revoke insert, update on public.applications from authenticated;
grant update (status) on public.applications to authenticated;

-- ----- subscriptions : lecture de la sienne ; écriture par webhook uniquement
create policy "abonnement: lire le sien" on public.subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.subscriptions from authenticated;

-- ----- ai_usage : lecture de sa consommation
create policy "conso IA: lire la sienne" on public.ai_usage
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
revoke insert, update, delete on public.ai_usage from authenticated;
