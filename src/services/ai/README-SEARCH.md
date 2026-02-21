# Recherche produits pilotée par Gemini

## Flux

1. **Utilisateur** : requête en langage naturel (ex. "Dyson puissant pour tapis", "Airwrap cheveux longs").
2. **searchIntent.service** : Gemini interprète l’intention et renvoie un JSON structuré :
   - `searchText` : mots-clés pour la recherche full-text MongoDB
   - `categorySlug` : slug de catégorie si identifié (whitelist)
   - `minPrice` / `maxPrice` : si budget mentionné
3. **productSearch.service** : construit les paramètres `listPublic` (category → ObjectId), appelle `productService.listPublic`.
4. **Cache** : intention (TTL 10 min) et résultats (TTL 5 min) en mémoire pour limiter les appels Gemini et MongoDB.
5. **Fallback** : si Gemini échoue ou timeout, recherche classique `$text` avec la requête brute.

## Endpoint

- `GET /api/v1/products/search?q=...&locale=fr&page=1&limit=12&sort=newest`
- Sans `q` : liste standard (première page).

## Sécurité

- Aucune requête MongoDB brute générée par l’IA : uniquement un JSON contraint (searchText, categorySlug, minPrice, maxPrice).
- `categorySlug` validé contre les slugs réels des catégories actives.
- Prix et searchText bornés / tronqués.

## Performance

- Cache intention : même requête (normalisée) → pas de nouvel appel Gemini pendant 10 min.
- Cache résultats : même (q, locale, page, limit, sort) → réponse servie depuis le cache 5 min.
- Timeout Gemini : 8 s pour l’intention.
- Fallback immédiat en cas d’erreur IA.
