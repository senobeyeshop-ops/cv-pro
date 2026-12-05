# Clone CVMove — Next.js 16 + Supabase + Netlify

Trouve les offres où le candidat a le plus de chances, adapte son CV et sa lettre à chacune, prépare l'entretien.

## Démarrer en local

```bash
npm ci
cp .env.example .env.local        # puis remplis les valeurs
supabase link --project-ref <id-projet-dev>
supabase db push                  # migrations
npm run dev
```

## Commandes utiles

| Commande | Rôle |
|---|---|
| `npm run test:rls` | Teste les règles d'accès avec 2 utilisateurs sur un Postgres local |
| `npm run prelaunch` | Paquets, audit, types, lint, build, scan des secrets — à lancer avant chaque mise en ligne |
| `npm run db:types` | Génère les types TypeScript depuis Supabase |

Documentation : `replica/architecture.md`, `replica/backend.md`, `replica/audit.md` (les 57 règles, fichier par fichier).
