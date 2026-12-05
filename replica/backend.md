# Backend — clone CVMove

## Ce qui est en place

| Bloc | Statut | Fichiers |
|---|---|---|
| Auth : email vérifié, mot de passe oublié, lien magique, Google OAuth, déconnexion partout | prêt | `src/app/connexion/*`, `src/app/auth/callback`, `src/proxy.ts` |
| Rôles member / admin + fonction `can()` | prêt | `src/lib/auth.ts`, `is_admin()` en SQL |
| Suppression de compte réelle (Stripe résilié, fichiers et données effacés) | prêt | `src/app/api/compte/route.ts` |
| Migrations + RLS + index + seed fictif | prêt, testé | `supabase/migrations/*`, `supabase/seed.sql`, `npm run test:rls` |
| Dépôt et analyse du CV (PDF/Word) | prêt | `api/cv`, job `parse_cv` |
| Offres (API officielle Adzuna) + calcul d'affinité | prêt | `lib/offers/adzuna.ts`, `lib/matching.ts`, jobs `sync_offers`, `match_offers` |
| Génération IA en streaming (CV adapté, lettre, entretien) | prêt | `api/candidatures/[id]/generer`, `lib/ai.ts`, `lib/prompts.ts` |
| Paiement : Stripe Checkout + Customer Portal + webhooks (mode test) | prêt | `api/stripe/*` |
| Emails transactionnels (Resend) via jobs | prêt | `lib/email.ts` |
| Jobs : file Postgres, reprises, dead-letter, cron Netlify (UTC) | prêt, testé | `lib/jobs.ts`, `netlify/functions/*` |

## Comptes et clés à créer par toi

Claude ne crée aucun compte et ne manipule aucune clé. Mets chaque valeur dans `.env.local` (local) et dans Netlify > Environment variables (en ligne).

1. **Supabase** : 2 projets (dev, prod), même région que Netlify. `supabase link` puis `supabase db push`. Storage : le bucket `cvs` est créé par la migration.
2. **Google OAuth** : un projet Google Cloud, écran de consentement (scopes `openid email profile` seulement, pas de vérification longue), identifiants OAuth → Supabase > Auth > Providers > Google.
3. **Stripe (mode test)** : un produit « Pro » avec 2 prix (mensuel, annuel) → `STRIPE_PRICE_PRO_*`. Webhook vers `/api/stripe/webhook` avec les 4 évènements : `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`. Active le Customer Portal (résiliation autorisée).
   ⚠ Stripe n'ouvre pas de compte marchand à une entreprise basée au Sénégal. Pour encaisser depuis Dakar, il faudra remplacer Stripe par un prestataire local (PayDunya, Wave Business…) ; le principe reste le même : prix côté serveur, webhook signé, statut en base.
4. **Groq** (IA) : clé API gratuite → `AI_API_KEY`.
5. **Adzuna** : compte développeur gratuit → `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`. Couvre France, Suisse, Royaume-Uni, Canada, USA, Australie… pas le Sénégal.
6. **Resend** : domaine vérifié (SPF/DKIM) → `RESEND_API_KEY`, `EMAIL_FROM`. Branche aussi Resend comme SMTP dans Supabase > Auth pour les emails de connexion.
7. **CRON_SECRET** : une chaîne aléatoire de 32+ caractères.

## Checklist sécurité

- [x] secrets uniquement en variables d'env, `.env*` dans `.gitignore`, rien dans le bundle client (scan OK)
- [x] saisies validées côté serveur (zod) sur chaque route
- [x] autorisation vérifiée sur chaque lecture/écriture, testée avec un 2e utilisateur (36 tests)
- [x] limites sur connexion, inscription, lien magique, reset, upload, IA, paiement
- [x] webhooks : signature vérifiée, idempotents
- [x] uploads : taille + signature du fichier, bucket privé séparé
- [x] aucune donnée utilisateur dans les URL ni les logs
- [x] dépendances auditées (`npm audit` : 0)
- [ ] politique de confidentialité listant chaque sous-traitant : Supabase, Netlify, Stripe, Groq, Adzuna, Resend (à rédiger avant le lancement)

Audit détaillé des 57 règles : `replica/audit.md`. Suite : `/replica-test`.
