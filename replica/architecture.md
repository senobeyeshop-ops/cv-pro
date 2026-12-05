# Clone CVMove — architecture

Original : https://cvmove.com/fr — « Trouve les offres où tu as le plus de chances, adapte ton CV et ta lettre à chacune, prépare l'entretien. »
Nom de travail du clone : **CVMove clone** (à renommer : nom, logo, textes et modèles écrits à neuf, aucune reprise de la marque d'origine).

## Écrans (recon depuis la page publique)

| Écran | Route | Rendu |
|---|---|---|
| Accueil marketing | `/` | statique (build) |
| Connexion / inscription / lien magique / mot de passe oublié | `/connexion` | statique + Server Action |
| Dépôt du CV (PDF/Word, 10 Mo max) | `/app/cv` | serveur |
| Mes offres (tri Excellente / Bonne / Moyenne, recherche, pagination) | `/app/offres` | serveur + client (cache de requêtes) |
| Dossier de candidature (CV adapté, lettre, fiche entretien) | `/app/candidatures/[id]` | serveur + streaming IA |
| Abonnement | `/app/abonnement` | serveur → Stripe Checkout / Portal |
| Compte (suppression) | `/app/compte` | serveur |
| Admin (jobs, coûts IA, utilisateurs) | `/admin` | serveur, rôle admin |

## Flux principaux

1. Inscription (email vérifié ou Google OAuth) → profil créé par trigger.
2. Dépôt du CV → bucket privé `cvs` (type + taille contrôlés) → job `parse_cv` (extraction texte + résumé IA).
3. Job planifié quotidien `sync_offers` → API officielle d'offres (Adzuna, clés de l'utilisateur) → table `job_offers` → job `match_offers` par profil.
4. « Préparer ma candidature » → crée `applications` → génération IA en streaming (CV adapté, lettre, questions d'entretien), plafond de dépense vérifié avant chaque appel.
5. Abonnement Pro → Stripe Checkout (test) → webhooks signés → `subscriptions`.

## Stack (choix « ennuyeux » et managés)

- **Next.js 16** (App Router, Proxy, Server Components, Route Handlers) hébergé sur **Netlify** (CDN, HTTPS, Brotli).
- **Supabase** : Postgres + Auth + Storage, RLS sur toutes les tables, Supavisor (pool de connexions). Région : **eu-west (Paris ou Francfort)**, même région que les fonctions Netlify.
- **IA** : API compatible OpenAI (Groq par défaut, gratuit) en streaming, plafond mensuel en FCFA/€ par utilisateur et global.
- **Paiement** : Stripe Checkout + Customer Portal, mode test.
- **Emails** : Resend depuis ton domaine (emails d'auth via le SMTP Supabase → Resend).
- **Jobs** : file `jobs` dans Postgres (verrou `SKIP LOCKED`, reprises, dead-letter), dépilée chaque minute par une fonction planifiée Netlify.

## Modèle de données

Voir `supabase/migrations/`. Tables : `profiles`, `cvs`, `job_offers`, `matches`, `applications`, `subscriptions`, `stripe_events`, `ai_usage`, `jobs`, `rate_limits`.

## Ordre de construction (tranche verticale)

1. Auth + profil + RLS → 2. Dépôt CV + parsing → 3. Offres + matching → 4. Génération IA → 5. Stripe → 6. Admin.
