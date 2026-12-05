-- Données fictives (entreprises et offres inventées, aucune personne réelle).
insert into public.job_offers (source, external_id, title, company, location, country, description, url, salary_min, salary_max, contract_type, published_at)
values
  ('seed', 's-001', 'Chef de projet digital', 'Atelier Nordique', 'Lille', 'FR', 'Pilotage de la refonte e-commerce, coordination agile, anglais courant.', 'https://example.org/offres/s-001', 45000, 55000, 'CDI', now() - interval '1 day'),
  ('seed', 's-002', 'Product owner e-commerce', 'Maison Vélan', 'Paris', 'FR', 'Backlog, priorisation, analytics, 4 ans d''expérience.', 'https://example.org/offres/s-002', 50000, 60000, 'CDI', now() - interval '2 days'),
  ('seed', 's-003', 'Responsable marketing', 'Kora Studio', 'Dakar', 'SN', 'Stratégie de marque, réseaux sociaux, budget média.', 'https://example.org/offres/s-003', null, null, 'CDI', now() - interval '3 days'),
  ('seed', 's-004', 'Comptable confirmé SYSCOHADA', 'Baobab Conseil', 'Dakar', 'SN', 'Tenue comptable, déclarations DGID, clôtures mensuelles.', 'https://example.org/offres/s-004', null, null, 'CDD', now() - interval '1 day'),
  ('seed', 's-005', 'Conseiller clientèle', 'Banque Lémanique', 'Genève', 'CH', 'Gestion d''un portefeuille de clients particuliers.', 'https://example.org/offres/s-005', 65000, 70000, 'CDI', now() - interval '5 days'),
  ('seed', 's-006', 'Chargé de communication', 'Orme & Cie', 'Lyon', 'FR', 'Relations presse, rédaction, événementiel.', 'https://example.org/offres/s-006', 36000, 42000, 'CDI', now() - interval '4 days')
on conflict (source, external_id) do nothing;
