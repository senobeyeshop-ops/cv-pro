-- Les projets Supabase récents n'accordent plus de droits par défaut sur les nouvelles tables.
-- On donne explicitement : tout au serveur (service_role), et au client connecté seulement
-- ce que les règles RLS prévoient déjà. anon : rien.

grant usage on schema public to service_role, authenticated;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;

grant select on public.profiles, public.cvs, public.job_offers, public.matches,
               public.applications, public.subscriptions, public.ai_usage to authenticated;
grant update (full_name, country, target_title, target_location) on public.profiles to authenticated;
grant delete on public.cvs, public.applications to authenticated;
grant update (status) on public.applications to authenticated;
