# Audit sécurité (26 règles) et performance (31 règles) — clone CVMove

Date : 5 décembre 2026. Projet construit de zéro avec les règles appliquées dès le départ.
Légende : ✅ appliquée et vérifiée · 🟢 appliquée (vérifiable seulement une fois en ligne) · 👤 à faire par toi au déploiement · ➖ sans objet pour l'instant.

**Ce qui a été réellement testé ici** : 36 tests d'accès sur un vrai Postgres 16 (dont un second utilisateur qui essaie de lire et modifier les données du premier), build de production, typage, lint, appels HTTP sur le serveur démarré (en-têtes, CORS, webhooks, redirections, images AVIF, cache), contrôle des fichiers, masquage des logs, `npm audit`, vérification des paquets, scan des secrets.

**Faille trouvée et corrigée pendant les tests** : Supabase donne par défaut à tout utilisateur connecté le droit d'exécuter toutes les fonctions SQL. N'importe quel utilisateur aurait pu dépiler la file de jobs ou fausser les compteurs de tentatives. Corrigé dans `supabase/migrations/20261205000002_rls.sql` (revoke + privilèges par défaut), test ajouté.

---

## Sécurité

| # | Règle | Statut | Où | En clair |
|---|---|---|---|---|
| 1 | Clés secrètes en variables d'environnement | ✅ | `src/lib/env.ts`, `.env.example` | Aucune clé dans le code. `env.ts` est « server-only » : s'il est importé dans une page du navigateur, le build échoue. |
| 2 | `.env` dans `.gitignore` | ✅ | `.gitignore` | Tous les `.env*` sont ignorés sauf `.env.example` (sans valeurs). Sans ça, une clé partirait sur GitHub au premier `git push`. |
| 3 | Base de données fermée | ✅ testé | `migrations/…_rls.sql` | RLS activé sur les 11 tables ; un visiteur non connecté n'a accès à aucune table (testé sur 6 tables). |
| 4 | Chaque utilisateur ne voit que ses données | ✅ testé | `…_rls.sql`, `src/lib/auth.ts` (`can`) | Un 2e utilisateur ne récupère rien (CV, affinités, candidatures, abonnement, conso IA, fichiers). Quand le serveur utilise la clé admin, `assertCan` revérifie le propriétaire. |
| 5 | Pages admin protégées | ✅ testé | `src/proxy.ts`, `src/app/admin/page.tsx`, `auth.ts` | Triple barrière : redirection sans session, 404 si pas admin, et la base refuse qu'un utilisateur se nomme admin (testé). |
| 6 | Service de connexion reconnu | ✅ | `connexion/actions.ts`, `auth/callback` | Supabase Auth : email vérifié, lien magique, mot de passe oublié, Google OAuth. Aucun mot de passe stocké par nous. |
| 7 | Limiter les tentatives | ✅ testé | `src/lib/rate-limit.ts`, `supabase/config.toml` | 5 essais de connexion / 15 min par IP **et** par email ; limites sur inscription, upload, IA, paiement. La 6e tentative est refusée (testé). |
| 8 | Sessions qui expirent | 🟢 | `supabase/config.toml`, `proxy.ts` | Jeton d'1 h, refresh token à usage unique, cookies http-only. « Déconnexion de tous les appareils » disponible. Le délai d'inactivité (7 j) nécessite le plan Pro de Supabase. |
| 9 | Vérifier chaque saisie côté serveur | ✅ | `src/lib/validation.ts` | Chaque route et action relit les données avec zod (types, longueurs, formats) avant de faire quoi que ce soit. |
| 10 | Requêtes paramétrées | ✅ | `lib/queries.ts`, fonctions SQL | Aucune requête SQL construite par concaténation : supabase-js et les fonctions SQL passent des paramètres. Les `%` et `_` de la recherche sont échappés. |
| 11 | Type et taille des fichiers | ✅ testé | `src/lib/cv-file.ts`, `…_storage.sql` | On lit la signature du fichier (pas l'extension) : un .exe renommé en .pdf est refusé, > 10 Mo refusé. Bucket privé, limite répétée dans la base. |
| 12 | En-têtes de sécurité | ✅ testé | `next.config.ts` | CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy. `X-Powered-By` supprimé. |
| 13 | CORS limité à ton domaine | ✅ testé | `src/proxy.ts`, `next.config.ts` | Une écriture depuis un autre site reçoit 403 ; aucune autorisation CORS envoyée ; Server Actions limitées à ton domaine. |
| 14 | Prix calculés côté serveur | ✅ | `src/lib/plans.ts`, `api/stripe/checkout` | Le navigateur envoie seulement « mensuel/annuel ». Le prix et les quotas sont décidés par le serveur et la base. |
| 15 | Signature des webhooks de paiement | ✅ testé | `api/stripe/webhook/route.ts` | Signature fausse → 400. Chaque évènement n'est traité qu'une fois (id stocké), même si Stripe le renvoie. |
| 16 | Plafond des dépenses IA | ✅ | `src/lib/ai.ts` | Vérifié avant chaque appel : plafond par utilisateur (2 € gratuit / 60 € Pro), plafond global mensuel (30 € par défaut), max tokens par appel, 30 générations/h. |
| 17 | Cacher les erreurs détaillées | ✅ testé | `src/lib/http.ts`, `src/app/error.tsx` | L'utilisateur voit « Une erreur est survenue » + un code court ; le détail technique part dans les logs. |
| 18 | Aucune donnée personnelle dans les logs | ✅ testé | `src/lib/log.ts` | Emails, téléphones, clés, JWT et identifiants masqués automatiquement. La file de jobs ne contient que des identifiants. |
| 19 | Chaque paquet existe vraiment | ✅ testé | `scripts/check-packages.mjs` | Les 24 dépendances existent sur npm, ont plus de 30 jours et viennent du registre officiel. Lancé à chaque build Netlify. |
| 20 | Base de tests séparée | 👤 | `.env.example`, `env.ts`, `test-rls.ts` | Deux projets Supabase à créer (dev et prod). Le test refuse de tourner sur une base Supabase ; une clé Stripe live est refusée hors production. |
| 21 | Chercher les secrets oubliés | ✅ testé | `scripts/scan-secrets.mjs`, `ci.yml` | Scanne le code ET le JavaScript envoyé au navigateur : rien trouvé. gitleaks scanne tout l'historique Git en CI. |
| 22 | Corriger les dépendances à risque | ✅ testé | `ci.yml` | `npm audit` : 0 vulnérabilité. Bloque la CI si une faille « high » apparaît. |
| 23 | OWASP Top 10 | ✅ | voir tableau plus bas | Les 10 catégories sont couvertes. |
| 24 | Expliquer chaque faille simplement | ✅ | ce document | Colonne « En clair ». |
| 25 | Forcer le HTTPS | 🟢 + 👤 | `next.config.ts`, `netlify.toml` | HSTS + `upgrade-insecure-requests` déjà envoyés. Il te reste à cocher « Force HTTPS » dans Netlify. |
| 26 | Sauvegarde automatique de la base | 🟢 + 👤 | `.github/workflows/backup.yml` | Dump chiffré chaque nuit, gardé 30 jours. À activer : 2 secrets GitHub. Les sauvegardes Supabase quotidiennes demandent le plan Pro. |

### OWASP Top 10 (2021)

| Risque | Comment c'est couvert |
|---|---|
| A01 Contrôle d'accès | RLS sur toutes les tables, `assertCan`, colonnes modifiables limitées (testé) |
| A02 Cryptographie | HTTPS/HSTS, cookies Secure http-only, mots de passe gérés par Supabase, sauvegardes chiffrées AES-256 |
| A03 Injection | Requêtes paramétrées, zod, échappement HTML des emails, prompts IA qui traitent CV/annonces comme des données |
| A04 Conception | Prix et quotas côté serveur, file de jobs idempotente, webhooks idempotents |
| A05 Configuration | En-têtes de sécurité, droits par défaut de Supabase refermés, erreurs masquées |
| A06 Composants vulnérables | `npm audit` + vérification des paquets en CI |
| A07 Authentification | Supabase Auth, email vérifié, limites de tentatives, rotation des jetons, message identique si l'email n'existe pas |
| A08 Intégrité | Signature Stripe vérifiée, lockfile, paquets du registre officiel |
| A09 Journalisation | Logs avec code de référence, sans données personnelles, dead-letter visible dans l'admin |
| A10 SSRF | Le serveur n'appelle que des URL fixes (Supabase, Stripe, Groq, Adzuna, Resend) ; redirection après connexion limitée aux chemins internes |

---

## Performance

| # | Règle | Statut | Où | En clair |
|---|---|---|---|---|
| 1 | Squelettes au lieu de spinners | ✅ | `components/Skeleton.tsx`, `app/app/**/loading.tsx` | La forme de la page s'affiche tout de suite pendant le chargement. |
| 2 | Images WebP/AVIF, tailles adaptées | ✅ testé | `next.config.ts`, `app/page.tsx` | L'illustration sort en AVIF (1,4 Ko à 640 px) au lieu d'un PNG. |
| 3 | Pas d'appels API en double | ✅ | `components/Providers.tsx`, `auth.ts` (`cache`) | Cache de requêtes partagé ; l'utilisateur courant n'est lu qu'une fois par requête. |
| 4 | Debounce sur la recherche | ✅ | `lib/use-debounce.ts`, `OffersList.tsx` | Le serveur est appelé 300 ms après la dernière frappe, pas à chaque lettre. |
| 5 | Résultats paginés | ✅ | `lib/queries.ts`, `validation.ts` | 20 offres par page, 50 maximum, chargement progressif au défilement. |
| 6 | Fichiers statiques sur un CDN | 🟢 | `netlify.toml` | Netlify sert JS, CSS, images et polices depuis son CDN mondial. |
| 7 | Tâches lentes en file de jobs | ✅ testé | `lib/jobs.ts`, `netlify/functions/*` | Upload du CV → réponse immédiate (202), analyse en arrière-plan ; emails et synchro des offres aussi. 5 reprises puis dead-letter. |
| 8 | Requêtes N+1 corrigées | ✅ | `lib/queries.ts`, `generer/route.ts`, `jobs.ts` | Jointures en une requête ; les offres et affinités sont écrites par lots, pas une par une. |
| 9 | Compression Brotli/gzip | ✅ testé | `next.config.ts`, Netlify | gzip vérifié sur le HTML ; Netlify ajoute Brotli en production. |
| 10 | Cache Redis | ➖ | — | Pas utile à ce stade : les données lues souvent sont petites et déjà rapides avec les index. À ajouter (Upstash) au-delà de quelques milliers d'utilisateurs actifs. |
| 11 | Dépendances inutiles supprimées | ✅ | `package.json`, `next.config.ts` | 14 dépendances. Les lecteurs PDF/Word restent côté serveur. Plus gros fichier JS : 72 Ko compressé. |
| 12 | Timeouts sur les API externes | ✅ | `lib/http.ts`, `supabase/server.ts`, `stripe.ts` | Supabase 10 s, Stripe 10 s, Adzuna 10 s, Resend 8 s, IA 60 s. |
| 13 | Réponses IA en streaming | ✅ | `lib/ai.ts`, `Generator.tsx` | Le CV adapté et la lettre s'écrivent mot par mot à l'écran, avec un bouton « Arrêter ». |
| 14 | Interface optimiste | ✅ | `ApplicationsTable.tsx` | Le statut d'une candidature change tout de suite ; retour arrière si le serveur refuse. |
| 15 | Lazy load des images sous l'écran | ✅ | `app/page.tsx` | Image du haut prioritaire, celles du bas chargées à l'approche. |
| 16 | Requêtes indépendantes en parallèle | ✅ | `ai.ts`, `candidatures/route.ts`, `admin/page.tsx`, `jobs.ts` | Ex. : plan, quota, offre et CV vérifiés en même temps (1 aller-retour au lieu de 4). |
| 17 | Index en base | ✅ testé | `…_schema.sql` | Index sur les filtres et tris (affinités, candidatures, offres, jobs). Utilisation de l'index vérifiée par EXPLAIN. |
| 18 | Traces OpenTelemetry | 🟢 + 👤 | `src/instrumentation.ts` | Prêt. Renseigne `OTEL_EXPORTER_OTLP_ENDPOINT` (Grafana Cloud gratuit) pour voir quelle requête est lente. |
| 19 | Serveurs près de la base | 👤 | `netlify.toml` (commentaire) | Choisis la même région pour Supabase et les fonctions Netlify (ex. Francfort pour les deux). |
| 20 | Rendu serveur ou au build | ✅ | `app/page.tsx`, `app/app/offres/page.tsx` | Accueil généré au build ; la 1re page d'offres arrive déjà remplie. |
| 21 | Scripts tiers en différé | ✅ | `components/ThirdPartyScripts.tsx` | Aucun script tiers aujourd'hui ; l'analytics, si tu l'actives, se charge après la page. |
| 22 | JavaScript découpé par page | ✅ | App Router | Chaque page charge son code ; la bibliothèque de cache n'est chargée que dans l'espace connecté. |
| 23 | Longues listes virtualisées | ✅ | `OffersList.tsx` | Seules les ~15 lignes visibles existent, même avec 1 000 offres. |
| 24 | Seulement les colonnes utiles | ✅ | tous les `.select(...)` | 28 requêtes, aucune `select *`. |
| 25 | Pool de connexions | 🟢 | `supabase/config.toml` | L'appli passe par l'API Supabase, qui utilise un pool ; aucune connexion directe ouverte par requête. |
| 26 | Pas de re-renders inutiles | ✅ | `OffersList.tsx` | Lignes mémoïsées, callbacks stables, état gardé au plus près de son usage. |
| 27 | Cache navigateur long | ✅ testé | `next.config.ts`, `netlify.toml` | `max-age=31536000, immutable` sur les fichiers versionnés (vérifié). |
| 28 | Load balancing | ➖ | Netlify | Les fonctions serverless se multiplient automatiquement avec le trafic : rien à configurer. |
| 29 | Polices auto-hébergées, 2 graisses | ✅ testé | `app/layout.tsx`, `src/fonts/` | Inter 400 et 600 en WOFF2, servies par ton site (aucun appel à Google Fonts). |
| 30 | Monitoring de la vitesse réelle | ✅ | `WebVitals.tsx`, `api/vitals`, `admin` | LCP, INP, CLS… de tes vrais visiteurs, p75 affiché dans l'admin. Aucune donnée personnelle. |
| 31 | Tests téléphone lent / réseau lent | 👤 | — | Pas faisable ici (pas de navigateur). À faire : Chrome DevTools > Performance, CPU « 4x slowdown », réseau « Slow 4G ». Important pour des candidats sur mobile. |

## Ce qu'il te reste à faire (du plus rentable au moins rentable)

1. **Créer deux projets Supabase** (dev et prod, même région) et pousser les migrations (`supabase db push`) — règles 20, 19 perf.
2. **Remplir `.env.local`** à partir de `.env.example` — tout dépend de ça.
3. **Netlify : « Force HTTPS » + région des fonctions** = région Supabase — sécurité 25, perf 19.
4. **Activer la sauvegarde** : secrets `SUPABASE_DB_URL` et `BACKUP_PASSPHRASE` dans GitHub — sécurité 26.
5. **Tester sur réseau lent** avant le lancement — perf 31.
6. **Brancher OpenTelemetry** quand tu auras du trafic — perf 18.
