# Paiement Wave par API (PAYMENT_PROVIDER=wave)

Le bouton « Payer avec Wave » ouvre la page Wave Checkout. Après le paiement, Wave appelle
`/api/wave/webhook` et l'accès Pro est activé tout seul, sans rien déclarer. Orange Money continue
de passer par le paiement manuel (« J'ai payé » puis validation sur `/admin/paiements`).

```
site (Netlify) ── POST {signature, body} + X-Relay-Secret ──▶ n8n Cloud ── /v1/checkout/sessions ──▶ Wave
Wave ── webhook signé (Wave-Signature) ──▶ /api/wave/webhook ──▶ apply_paytech_payment() ──▶ Pro activé
```

L'API Wave exige une liste blanche d'IP. Les fonctions Netlify n'ont pas d'IP fixe, d'où le relais n8n
(`n8n/wave-relay.json`). Le corps de la requête est signé par le site : n8n ne peut pas le modifier.
La clé API Wave (Bearer) n'est stockée que dans n8n.

## 1. Clé API (portail Wave Business > Développeurs > Clés API)
- Cocher **Checkout API** seulement, et **Activer la signature des requêtes**.
- Noter la clé `wave_sn_prod_…` et le secret de signature `wave_sn_AKS_…` (affichés une seule fois).
- Liste blanche IP : les adresses de sortie de n8n Cloud.

## 2. n8n
- Identifiants Header Auth : **Jaar Relay Secret** (`X-Relay-Secret` = secret de 40 caractères) et
  **Wave API Key** (`Authorization` = `Bearer wave_sn_prod_…`).
- Importer `n8n/wave-relay.json`, choisir les identifiants dans les deux nœuds, vérifier le chemin
  `jaar-wave-checkout`, publier le workflow.

## 3. Webhook Wave (portail > Développeurs > Webhooks)
- URL : `https://jaar-jaarou-pro.netlify.app/api/wave/webhook` · stratégie **Signing Secret**
- Événements : `checkout.session.completed` et `checkout.session.payment_failed`
- Noter le secret `wave_sn_WHS_…`.

## 4. Variables Netlify
| Variable | Valeur |
|---|---|
| `WAVE_RELAY_URL` | URL de production du webhook n8n |
| `WAVE_RELAY_SECRET` | le même secret que « Jaar Relay Secret » |
| `WAVE_SIGNING_SECRET` | `wave_sn_AKS_…` |
| `WAVE_WEBHOOK_SECRET` | `wave_sn_WHS_…` |
| `PAYMENT_PROVIDER` | `wave` — **en dernier**, puis redéployer |

Retour en arrière immédiat : `PAYMENT_PROVIDER=manual`, puis redéployer.

## 5. Test
Payer le Pro mensuel (1 000 FCFA) avec son propre compte, puis vérifier : page Abonnement « Pro actif »,
`/admin/paiements` (section « Paiements Wave automatiques ») et `/admin/statistiques` (moyen : Wave).
En cas d'échec : logs de la fonction Netlify (`wave.checkout.*`, `wave.webhook.*`) et exécutions en
erreur du workflow n8n.

Aucune migration Supabase n'est nécessaire : les paiements Wave utilisent la table `payments`
(référence `WAV-…`) et la fonction `apply_paytech_payment()` existantes.
