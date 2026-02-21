# FAQ dynamique

## Fonctionnement

- **Base existante** : `src/data/faq.js` (FR/EN/DE) reste la référence statique.
- **Entrées dynamiques** : collection `FaqEntry` (MongoDB) pour les entrées ajoutées en admin ou générées par Gemini.
- **Contexte chat** : le chatbot reçoit la FAQ fusionnée (statique + DB) dans son contexte. Gemini complète les réponses à partir de cette base.
- **Nouvelles questions** : chaque question posée est loguée dans `FaqLog`. Si aucune entrée FAQ ne correspond, Gemini génère une réponse naturelle (multilingue). Option `saveAsLearned: true` sur `POST /faq/answer` enregistre la paire question/réponse comme nouvelle entrée (source `gemini`).

## Endpoints

- **GET /api/v1/faq?locale=fr** : liste la FAQ fusionnée (public).
- **POST /api/v1/faq/answer** : body `{ question, locale?, saveAsLearned? }` → réponse (FAQ ou Gemini), multilingue.
- **GET /api/v1/admin/faq** : liste des entrées (DB), pagination (admin).
- **GET /api/v1/admin/faq/frequent** : questions les plus posées (agrégation des logs) (admin).
- **POST /api/v1/admin/faq** : créer une entrée (admin).
- **PATCH /api/v1/admin/faq/:id** : modifier (admin).
- **DELETE /api/v1/admin/faq/:id** : supprimer (admin).

## Admin

Interface sous **Admin → FAQ** : onglet « Entrées FAQ » (liste, ajout, suppression), onglet « Questions fréquentes » (suggestions pour enrichir la base).
