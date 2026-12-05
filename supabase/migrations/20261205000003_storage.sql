-- Bucket privé pour les CV : 10 Mo max, PDF et Word uniquement.
-- Fichiers rangés sous <user_id>/<uuid>.<ext> ; chacun ne lit que son dossier.
-- Les téléchargements passent par des URL signées de courte durée (60 s).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cvs', 'cvs', false, 10485760, array[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "cvs: lire son dossier" on storage.objects
  for select to authenticated
  using (bucket_id = 'cvs' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "cvs: supprimer son dossier" on storage.objects
  for delete to authenticated
  using (bucket_id = 'cvs' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Pas de politique d'insertion : l'upload passe par la route serveur /api/cv (contrôle type, taille, signature du fichier).
