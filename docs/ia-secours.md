# Fournisseur d'IA de secours

Quand le fournisseur principal (Groq) atteint sa limite, tombe en panne ou met plus de 20 s à répondre, la demande part automatiquement au secours. Après une limite atteinte, le principal est laissé au repos le temps qu'il demande (10 minutes au plus), puis il reprend. Cela vaut pour l'analyse du CV, le CV adapté, la lettre, l'entretien et le support.

## Activer

1. Créer une clé sur console.mistral.ai avec la **facturation activée**. En offre gratuite, Mistral peut utiliser les textes envoyés pour entraîner ses modèles : à exclure pour des CV.
2. Dans Netlify > Environment variables : `AI_FALLBACK_API_KEY` = la clé. Le reste a déjà une valeur par défaut.
3. Redéployer.
4. Tester le modèle de secours seul : `AI_BASE_URL=https://api.mistral.ai/v1 AI_MODEL=mistral-small-latest AI_API_KEY=<clé Mistral> npm run test:support:live`

Sans clé, rien ne change : Groq est utilisé seul.

## Suivre

Les journaux Netlify montrent `ai.provider_failed` (cause) et `ai.fallback_used`. La table `ai_usage` garde le modèle utilisé. Le plafond `AI_GLOBAL_MONTHLY_CAP_EUR` couvre les deux fournisseurs.

## Changer de secours

Toute API compatible OpenAI convient (`AI_FALLBACK_BASE_URL`, `AI_FALLBACK_MODEL`, prix). Avant de changer, vérifier que l'offre n'entraîne pas de modèles avec les textes, puis mettre à jour `aiProviders` dans `src/lib/legal.ts` et la liste des prestataires dans la page de confidentialité.
