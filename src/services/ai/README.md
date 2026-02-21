# Service IA (Gemini)

- **Clé API** : `GEMINI_API_KEY` dans `.env`, jamais exposée au client.
- **Endpoint** : `POST /api/v1/ai/chat`
- **Body** : `{ message: string, locale?: 'fr'|'en'|'de', productIds?: string[] }`
- **Réponse** : `{ success: true, response: string }`

## Sécurité

- Rate limit : 20 req / 15 min par IP (`RATE_LIMIT_AI_MAX`)
- Timeout : 25 s par défaut (`GEMINI_TIMEOUT_MS`)
- Validation Zod sur le body
- Si clé absente : 503 (service indisponible)

## RAG (Retrieval Augmented Generation)

Le chatbot utilise un contexte structuré pour limiter les hallucinations :

- **Base produits** : catalogue actif (ou sous-ensemble si `productIds`), taillée à ~4,5 k caractères
- **Base commandes** : si utilisateur connecté, ses dernières commandes (~2,5 k caractères)
- **FAQ** : fusionnée (statique + DB) pour la locale (~4,5 k caractères)
- **Politique de retour** : `src/data/returnPolicy.js` (fr, en, de), source unique pour retours/remboursements (~2,2 k caractères)

Le service `rag.service.js` construit ce contexte ; `gemini.service.js` injecte des consignes strictes : « Réponds UNIQUEMENT à partir du contexte fourni ; si l’info n’y est pas, propose de contacter le support. »

## Contexte injecté (détail)

- **Produits** : nom, description courte, prix, slug, stock (locale)
- **Commandes** : numéro, statut, total, date, nombre d’articles
- **Langue** : réponses dans la locale demandée (fr, en, de)
- **FAQ** : `src/data/faq.js` + entrées DB
- **Politique retour** : `src/data/returnPolicy.js`
