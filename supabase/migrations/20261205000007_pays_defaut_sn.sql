-- Les nouveaux comptes cherchent par défaut au Sénégal (offres emploidakar.com).
-- Chacun peut changer de pays dans « Mes offres ».
alter table public.profiles alter column country set default 'SN';
