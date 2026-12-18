# Agent IA de support

La bulle du site envoie les questions libres à `/api/support`. Les sujets rapides et les pannes gardent les réponses par mots-clés, sans IA.

```
client ─▶ /api/support ─▶ contrôles (session, débit, budget) ─▶ masquage ─▶ modèle ⇄ 4 outils ─▶ réponse
client (relit, « Envoyer ») ─▶ /api/support/tickets ─▶ Supabase ─▶ email + n8n ─▶ Telegram
```

| Fichier | Rôle |
|---|---|
| `src/lib/support/agent.ts` | Prompt, outils, boucle, masquage des données sensibles |
| `src/lib/support/fiches.ts` | Faits autorisés (prix et pays lus dans le code) |
| `src/lib/support/server.ts` | Cartes du compte, alerte Telegram |
| `src/app/admin/support` | Liste des tickets |

Garanties : aucun outil ne modifie un compte ; le contenu des cartes n'est jamais envoyé au modèle ; un ticket n'existe qu'après le clic du client ; la conversation n'est pas enregistrée.

## Mise en ligne

1. **Base d'abord** : appliquer `supabase/migrations/20261218000013_support.sql` (`npm run db:push`). Sans elle, la bulle répond par mots-clés et l'envoi de tickets échoue.
2. Vérifier que `AI_API_KEY` est présente dans Netlify, puis fusionner.
3. Tester avec le vrai modèle : `AI_API_KEY=… npm run test:support:live` (10 cas, 3 passages).
4. Telegram (facultatif) : dans n8n, créer l'identifiant Header Auth **Jaar Support Secret** (`X-Support-Secret` = 32 caractères ou plus), importer `n8n/support-alert.json`, choisir le bot et le chat ID, publier. Mettre ensuite `SUPPORT_ALERT_URL` et `SUPPORT_ALERT_SECRET` dans Netlify, puis redéployer.

## Réglages

| Variable | Défaut |
|---|---|
| `SUPPORT_MONTHLY_CAP_EUR` | 5 (compris dans `AI_GLOBAL_MONTHLY_CAP_EUR`) |

Débit : `support` et `supportTicket` dans `src/lib/rate-limit.ts`. Conservation des tickets : `ticketMonths` dans `src/lib/legal.ts`.
