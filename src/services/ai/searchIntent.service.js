/**
 * Interprétation de l'intention de recherche en langage naturel via Gemini.
 * Retourne un JSON structuré (searchText, categorySlug, minPrice, maxPrice) pour construire une requête MongoDB sûre.
 */

const config = require('../../config');
const logger = require('../../utils/logger');

const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_MODEL = 'gemini-1.5-flash';

let aiClient = null;

function getClient() {
  if (aiClient) return aiClient;
  const apiKey = config.gemini?.apiKey;
  if (!apiKey) throw new Error('GEMINI_API_KEY non configurée');
  const { GoogleGenAI } = require('@google/genai');
  aiClient = new GoogleGenAI({ apiKey });
  return aiClient;
}

/**
 * Construit l'instruction système pour extraire l'intention de recherche.
 * @param {{ locale: string, categories: Array<{ slug: string, name: string }> }} ctx
 */
function buildSystemInstruction(ctx) {
  const locale = ctx.locale || 'fr';
  const lang = locale === 'fr' ? 'français' : locale === 'de' ? 'allemand' : 'anglais';
  const categoryList =
    (ctx.categories || [])
      .map((c) => `- slug: "${c.slug}", nom: ${c.name || c.slug}`)
      .join('\n') || '(aucune catégorie)';

  return `Tu es un assistant qui convertit une recherche e-commerce en paramètres de requête.
Contexte: site Dyson reconditionnés (aspirateurs, Airwrap, etc.). Langue: ${lang}.

Catégories disponibles (utilise UNIQUEMENT ces slugs si tu identifies une catégorie):
${categoryList}

Règles:
1. Réponds UNIQUEMENT par un JSON valide, sans markdown ni texte autour.
2. Format: {"searchText":"...","categorySlug":null|"slug","minPrice":null|number,"maxPrice":null|number}
3. searchText: termes de recherche pour recherche full-text (mots-clés pertinents, ex: "Dyson tapis puissant", "Airwrap cheveux longs"). Pas de phrase longue, uniquement des mots-clés.
4. categorySlug: uniquement si le client mentionne clairement un type de produit correspondant à une catégorie listée (ex: aspirateur, Airwrap). Sinon null.
5. minPrice / maxPrice: uniquement si le client mentionne un budget ou un prix (ex: "moins de 300", "entre 200 et 400"). Sinon null.
6. Si la requête est vide ou non pertinente, searchText = "" et le reste null.`;
}

/**
 * Parse la réponse Gemini en objet intent. Valide et sécurise les champs.
 * @param {string} raw
 * @param {string[]} allowedCategorySlugs
 * @returns {{ searchText: string, categorySlug: string|null, minPrice: number|null, maxPrice: number|null }}
 */
function parseIntentResponse(raw, allowedCategorySlugs = []) {
  const empty = { searchText: '', categorySlug: null, minPrice: null, maxPrice: null };
  if (!raw || typeof raw !== 'string') return empty;

  let parsed;
  try {
    const cleaned = raw.trim().replace(/^```json?\s*|\s*```$/g, '');
    parsed = JSON.parse(cleaned);
  } catch {
    return empty;
  }

  const searchText = typeof parsed.searchText === 'string' ? parsed.searchText.trim().slice(0, 200) : '';
  let categorySlug = null;
  if (parsed.categorySlug && typeof parsed.categorySlug === 'string') {
    const slug = parsed.categorySlug.trim().toLowerCase();
    if (allowedCategorySlugs.includes(slug)) categorySlug = slug;
  }
  const minPrice = typeof parsed.minPrice === 'number' && Number.isFinite(parsed.minPrice) ? Math.max(0, parsed.minPrice) : null;
  const maxPrice = typeof parsed.maxPrice === 'number' && Number.isFinite(parsed.maxPrice) ? Math.max(0, parsed.maxPrice) : null;

  return { searchText, categorySlug, minPrice, maxPrice };
}

/**
 * Interprète la requête utilisateur et retourne l'intention structurée.
 * @param {string} userQuery - Requête en langage naturel
 * @param {{ locale: string, categories: Array<{ slug: string, name: string }> }} context
 * @param {{ timeoutMs?: number }} options
 * @returns {Promise<{ searchText: string, categorySlug: string|null, minPrice: number|null, maxPrice: number|null }>}
 */
async function getSearchIntent(userQuery, context, options = {}) {
  const apiKey = config.gemini?.apiKey;
  if (!apiKey) {
    logger.warn('Search intent: GEMINI_API_KEY manquante');
    throw new Error('Service recherche IA non configurée');
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const systemInstruction = buildSystemInstruction(context);
  const allowedSlugs = (context.categories || []).map((c) => (c.slug || '').toLowerCase()).filter(Boolean);

  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => reject(new Error('TIMEOUT')), timeoutMs);
  });

  try {
    const client = getClient();
    const response = await Promise.race([
      client.models.generateContent({
        model: DEFAULT_MODEL,
        contents: `Requête utilisateur: "${userQuery}"`,
        config: {
          systemInstruction,
          maxOutputTokens: 256,
          temperature: 0.2,
        },
      }),
      timeoutPromise,
    ]);

    const text = (response?.text ?? '').trim();
    return parseIntentResponse(text, allowedSlugs);
  } catch (err) {
    if (err?.message === 'TIMEOUT') logger.warn('Search intent timeout', { query: userQuery?.slice(0, 50) });
    else logger.warn('Search intent error', { message: err?.message });
    throw err;
  }
}

module.exports = {
  getSearchIntent,
  parseIntentResponse,
  buildSystemInstruction,
};
