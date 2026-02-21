# Backend — Dyson E-Commerce API

API Express pour le site e-commerce Dyson Reconditionnés.

## Déploiement sur Render.com

1. **Pousser le code sur GitHub** (dépôt `largent2026/backend`).
2. Sur [Render](https://render.com) : **New → Web Service**.
3. Connecter le dépôt **backend** (GitHub `largent2026/backend`).
4. **Build** : `npm install` (défaut). **Start** : `node server.js`.
5. **Environment** (variables d’environnement) — à renseigner dans le dashboard Render :
   - `NODE_ENV` = `production`
   - `MONGODB_URI` = ton URI Atlas (ex. `mongodb+srv://...`)
   - `FRONTEND_URL` = URL du frontend Vercel (ex. `https://ton-site.vercel.app`)
   - `JWT_SECRET` = chaîne secrète longue (min. 32 caractères)
   - `JWT_REFRESH_SECRET` = autre chaîne secrète
   - Optionnel : `GEMINI_API_KEY`, `STRIPE_*`, etc. (voir `.env.example`)

6. **Créer le service** : Render attribue une URL (ex. `https://dyson-ecom-api.onrender.com`).
7. Cette URL sera à mettre dans le frontend (Vercel) en `NEXT_PUBLIC_API_URL` = `https://ton-api.onrender.com/api/v1`.

**Note** : Sur le plan gratuit, le service peut s’endormir après inactivité ; le premier appel peut être lent (cold start).
