# Déploiement — Supabase + Vercel

Le CRM est une application Next.js unique. En production : base PostgreSQL gérée
par **Supabase**, hébergement sur **Vercel**.

---

## 1. Base de données — Supabase

1. Créer un projet sur [supabase.com](https://supabase.com) (région `East US` ou
   `Canada Central` si disponible).
2. Projet → **Connect** → onglet **ORMs / Prisma**. Récupérer :
   - **Transaction pooler** (port `6543`) → `DATABASE_URL`
   - **Direct connection** (port `5432`) → `DIRECT_URL`
3. Ajouter à `DATABASE_URL` les paramètres pooler :
   `?pgbouncer=true&connection_limit=1`

```
DATABASE_URL="postgresql://postgres.xxxx:[MOT_DE_PASSE]@aws-0-....pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
DIRECT_URL="postgresql://postgres.xxxx:[MOT_DE_PASSE]@aws-0-....pooler.supabase.com:5432/postgres"
```

### Migrations

Les migrations **ne** s'appliquent **pas** automatiquement au build (le pooler
Supabase n'est pas fiable pendant un build). Après chaque changement de schéma,
avant de pousser sur `main`, lancer depuis ta machine :

```bash
DATABASE_URL="<transaction pooler 6543 + ?pgbouncer=true&connection_limit=1>" \
DIRECT_URL="<session pooler 5432>" \
npx prisma migrate deploy
```

(Les 5 migrations initiales sont déjà appliquées.)

### Premier remplissage (compte propriétaire)

`prisma db seed` ne tourne pas sur Vercel. Après le premier déploiement, créer le
compte une fois depuis ta machine, en pointant sur Supabase :

```bash
SEED_DEMO=false \
DATABASE_URL="<transaction pooler 6543 + ?pgbouncer=true&connection_limit=1>" \
DIRECT_URL="<session pooler 5432>" \
SEED_OWNER_EMAIL="alexandre@effetmat.com" SEED_OWNER_PASSWORD="<mot de passe fort>" \
SEED_OWNER_NAME="Alexandre" npx tsx prisma/seed.ts
```

`SEED_DEMO=false` est **important** : sans lui, le fichier `.env` local (qui
contient `SEED_DEMO="true"`) ajouterait des forfaits et clients fictifs. Avec, le
seed crée uniquement le compte propriétaire, les réglages et les disponibilités
par défaut (lun–ven 9 h–17 h). Il est idempotent — relancer le rejoue et met à
jour le mot de passe du compte.

---

## 2. Hébergement — Vercel

1. Pousser le dépôt sur GitHub, puis **Import Project** sur Vercel.
2. Framework détecté : Next.js. Aucune config à changer — Vercel utilise le script
   `vercel-build`.
3. **Environment Variables** (Production) :

| Variable | Valeur |
|---|---|
| `DATABASE_URL` | Supabase — transaction pooler (`6543`, `?pgbouncer=true&connection_limit=1`) |
| `DIRECT_URL` | Supabase — direct (`5432`) |
| `AUTH_SECRET` | `openssl rand -base64 32` |
| `APP_URL` | `https://<ton-domaine>` (URL publique finale) |
| `RESEND_API_KEY` | Resend (voir §3) |
| `EMAIL_FROM` | `Effet Mat <facturation@effetmat.com>` (domaine vérifié Resend) |
| `CRON_SECRET` | `openssl rand -hex 24` |
| `STRIPE_SECRET_KEY` | facultatif — `sk_live_…` |
| `STRIPE_WEBHOOK_SECRET` | facultatif — voir §4 |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | facultatif — voir §5 |
| `GOOGLE_OAUTH_REDIRECT_URI` | `https://<ton-domaine>/api/google/oauth/callback` |
| `GOOGLE_TOKEN_ENC_KEY` | `openssl rand -base64 32` |

4. Déployer. Le cron `/api/cron/daily` est déclaré dans `vercel.json` (une fois par
   jour, 13 h UTC) — Vercel envoie automatiquement `Authorization: Bearer $CRON_SECRET`.

---

## 3. Emails — Resend

1. [resend.com](https://resend.com) → ajouter le domaine `effetmat.com`, publier
   les enregistrements DNS (SPF, DKIM).
2. Créer une clé API → `RESEND_API_KEY`.
3. `EMAIL_FROM` doit utiliser une adresse du domaine vérifié.

Sans `RESEND_API_KEY`, les emails sont seulement journalisés (utile en pré-prod).

---

## 4. Paiements — Stripe (facultatif)

1. Clé secrète live → `STRIPE_SECRET_KEY`.
2. Dashboard Stripe → **Developers → Webhooks → Add endpoint** :
   - URL : `https://<ton-domaine>/api/stripe/webhook`
   - Événements : `invoice.paid`, `invoice.finalized`, `invoice.voided`,
     `invoice.marked_uncollectible`
   - Copier le **Signing secret** → `STRIPE_WEBHOOK_SECRET`
3. Redéployer. À la finalisation d'une facture, Stripe crée la facture, l'envoie et
   le webhook rapproche le paiement automatiquement.

---

## 5. Google Calendar (facultatif)

1. [console.cloud.google.com](https://console.cloud.google.com) → nouveau projet →
   activer **Google Calendar API**.
2. **Écran de consentement OAuth** : type « Externe », ajouter ton adresse en
   utilisateur de test (ou publier l'app).
3. **Identifiants → Créer → ID client OAuth → Application Web** :
   - URI de redirection autorisés :
     `https://<ton-domaine>/api/google/oauth/callback`
   - Copier `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`
4. `GOOGLE_TOKEN_ENC_KEY` = `openssl rand -base64 32` (chiffre le jeton au repos).
5. Redéployer, puis **Réglages → Google Agenda → Connecter**, choisir l'agenda de
   travail et les agendas « occupé ».

---

## 6. Livraisons — Cloudflare R2 (stockage des photos et vidéos)

Les fichiers livrés aux clients vont directement du navigateur vers R2 (jamais par Vercel).
R2 : 10 Go gratuits, puis environ 0,015 $ US/Go par mois ; les téléchargements par les clients sont gratuits.

1. Cloudflare → **R2** → *Create bucket* : `effetmat-livraisons` (emplacement automatique). Laisser le compartiment **privé**.
2. Onglet **Settings** du compartiment → **CORS policy** → coller :
   ```json
   [
     {
       "AllowedOrigins": ["https://crm-effetmat.vercel.app", "http://localhost:3000"],
       "AllowedMethods": ["GET", "PUT", "HEAD"],
       "AllowedHeaders": ["content-type", "range"],
       "ExposeHeaders": ["ETag", "Content-Length", "Content-Range"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
   Ajouter le domaine final (ex. `https://app.effetmat.com`) quand il sera branché.
3. R2 → **Manage API tokens** → *Create API token* : permission **Object Read & Write**, limité à ce compartiment.
   Noter l'*Access Key ID*, le *Secret Access Key* et l'*Account ID*.
4. Vercel → Settings → Environment Variables : `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
   `R2_BUCKET=effetmat-livraisons`, puis redéployer.
5. Vérifier : CRM → Livraisons → créer une livraison test → déposer 2 photos → « Voir comme le client » →
   « Tout télécharger ». Supprimer ensuite la livraison test.

## Dépannage

- **Toutes les pages « base de données » renvoient 500 alors que le build a
  réussi** → moteur Prisma manquant pour le runtime. Le schéma déclare déjà
  `binaryTargets = ["native", "rhel-openssl-3.0.x"]` ; si Vercel change de
  runtime, ajuster cette liste puis redéployer.
- **Un changement de variable d'environnement ne prend pas effet** → il faut
  **redéployer** (Deployments → ⋯ → Redeploy). Vercel ne relit pas les variables
  à chaud.
- **Connexion refusée / « password authentication failed »** → vérifier que le
  mot de passe dans `DATABASE_URL` / `DIRECT_URL` est **URL-encodé** (`%` → `%25`,
  `@` → `%40`, etc.).

## Checklist post-déploiement

- [ ] Connexion à `/connexion` avec le compte seedé
- [ ] `/reserver` s'affiche et propose des créneaux (définir les disponibilités
      dans Réglages si besoin)
- [ ] Créer un rendez-vous test → facture → page publique `/facture/<token>`
- [ ] `curl -H "Authorization: Bearer $CRON_SECRET" https://<domaine>/api/cron/daily`
      renvoie un JSON
- [ ] (si Stripe) régler une facture test → webhook la passe à « payée »
- [ ] (si Google) une séance confirmée apparaît dans Google Agenda
