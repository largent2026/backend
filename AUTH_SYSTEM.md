# Système d'authentification

## Vue d'ensemble

- **JWT access token** : 15 min, dans header `Authorization: Bearer <token>`
- **Refresh token** : 7 j, en cookie HTTP-only
- **CSRF** : token via `GET /api/v1/csrf-token`, header `X-CSRF-Token`
- **Auth user** : `/api/v1/auth/*`
- **Auth admin** : `/api/v1/admin/auth/*` (séparée)

---

## Routes User (`/api/v1/auth`)

| Méthode | Route | Auth | Description |
|---------|-------|------|-------------|
| POST | /register | Non | Inscription |
| POST | /login | Non | Connexion |
| POST | /refresh | Cookie | Rafraîchir access token |
| POST | /logout | Non | Déconnexion |
| POST | /forgot-password | Non | Demande reset password |
| POST | /reset-password | Non | Reset avec token email |
| POST | /verify-email | Non | Vérifier email |
| POST | /resend-verification | User | Renvoyer email vérification |

---

## Routes Admin (`/api/v1/admin/auth`)

| Méthode | Route | Auth | Description |
|---------|-------|------|-------------|
| POST | /login | Non | Connexion admin |
| POST | /refresh | Cookie | Refresh token |
| POST | /logout | Non | Déconnexion |
| POST | /forgot-password | Non | Demande reset |
| POST | /reset-password | Non | Reset avec token |

---

## Sécurité

| Mesure | Implémentation |
|--------|----------------|
| bcrypt | 12 rounds, via `User.hashPassword()` |
| JWT access | 15 min, secret JWT_SECRET |
| Refresh token | Stocké hash SHA256 en DB, cookie httpOnly, SameSite=Strict |
| Rate limiting | 5 req/15min auth, 3 req/h forgot-password |
| Brute force | authLimiter + skipSuccessfulRequests |
| CSRF | doubleCsrfProtection sur login, register, refresh, logout |
| Helmet | Headers sécurité (CSP, HSTS, etc.) |

---

## Flow client

### Login user

1. `GET /api/v1/csrf-token` → récupérer `csrfToken`
2. `POST /api/v1/auth/login` avec body `{ email, password }` + header `X-CSRF-Token: <token>` + `credentials: 'include'`
3. Réponse : `{ user, accessToken }`, cookie `refreshToken` défini

### Refresh

1. `GET /api/v1/csrf-token`
2. `POST /api/v1/auth/refresh` avec `credentials: 'include'` (cookie envoyé) + `X-CSRF-Token`
3. Réponse : `{ user, accessToken }`, nouveau cookie

### Requêtes authentifiées

```
Authorization: Bearer <accessToken>
```

### Middleware RBAC (admin)

```javascript
const { authAdmin } = require('./middlewares/auth');
const { requireRole, requirePermission } = require('./middlewares/requireRole');

router.get('/admin/protected', authAdmin, requireRole(['admin', 'super_admin']), handler);
router.get('/admin/products', authAdmin, requirePermission(['products']), handler);
```
