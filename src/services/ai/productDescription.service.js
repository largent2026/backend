/**
 * Génération par Gemini : description produit premium, SEO (meta title/description), bullet points.
 * Sortie en FR, EN, DE.
 */

const config = require('../../config');
const logger = require('../../utils/logger');

const DEFAULT_TIMEOUT_MS = 20000;
const MODEL = 'gemini-1.5-flash';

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
 * Construit le prompt pour Gemini.
 * @param {{ name: { fr?: string, en?: string, de?: string }, categoryName?: string }} context
 */
function buildPrompt(context) {
  const nameFr = context.name?.fr || context.name?.en || context.name?.de || 'Produit Dyson';
  const nameEn = context.name?.en || context.name?.fr || 'Dyson product';
  const nameDe = context.name?.de || context.name?.fr || 'Dyson Produkt';
  const cat = context.categoryName || 'aspirateur / soin';

  return `Tu es un rédacteur e-commerce premium pour le site "Dyson Reconditionnés". 
Génère le contenu pour un produit dont le nom est environ : FR "${nameFr}", EN "${nameEn}", DE "${nameDe}". Catégorie : ${cat}.

Règles :
- Ton professionnel, vendeur, orienté conversion. Mettre en valeur la qualité reconditionnée et la garantie.
- Réponds UNIQUEMENT par un JSON valide, sans markdown ni texte autour.
- Structure exacte du JSON (respecte les clés) :

{
  "description": { "fr": "...", "en": "...", "de": "..." },
  "shortDescription": { "fr": "...", "en": "...", "de": "..." },
  "seo": {
    "metaTitle": { "fr": "...", "en": "...", "de": "..." },
    "metaDescription": { "fr": "...", "en": "...", "de": "..." }
  },
  "bulletPoints": {
    "fr": ["point 1", "point 2", "point 3", "point 4", "point 5"],
    "en": ["point 1", "point 2", "point 3", "point 4", "point 5"],
    "de": ["point 1", "point 2", "point 3", "point 4", "point 5"]
  }
}

- description : texte riche 2-4 phrases par langue, optimisé SEO, sans balises HTML.
- shortDescription : 1 phrase accrocheuse par langue (max 160 caractères).
- metaTitle : titre SEO par langue (50-60 caractères).
- metaDescription : meta description par langue (150-160 caractères).
- bulletPoints : 5 points forts par langue (phrases courtes, sans puce dans le texte).`;
}

/**
 * Parse et valide la réponse Gemini.
 */
function parseResponse(raw) {
  const empty = {
    description: { fr: '', en: '', de: '' },
    shortDescription: { fr: '', en: '', de: '' },
    seo: { metaTitle: { fr: '', en: '', de: '' }, metaDescription: { fr: '', en: '', de: '' } },
    bulletPoints: { fr: [], en: [], de: [] },
  };
  if (!raw || typeof raw !== 'string') return empty;
  try {
    const cleaned = raw.trim().replace(/^```json?\s*|\s*```$/g, '');
    const parsed = JSON.parse(cleaned);
    const desc = parsed.description && typeof parsed.description === 'object'
      ? { fr: String(parsed.description.fr ?? '').slice(0, 5000), en: String(parsed.description.en ?? '').slice(0, 5000), de: String(parsed.description.de ?? '').slice(0, 5000) }
      : empty.description;
    const short = parsed.shortDescription && typeof parsed.shortDescription === 'object'
      ? { fr: String(parsed.shortDescription.fr ?? '').slice(0, 500), en: String(parsed.shortDescription.en ?? '').slice(0, 500), de: String(parsed.shortDescription.de ?? '').slice(0, 500) }
      : empty.shortDescription;
    const seo = parsed.seo && typeof parsed.seo === 'object'
      ? {
          metaTitle: parsed.seo.metaTitle && typeof parsed.seo.metaTitle === 'object'
            ? { fr: String(parsed.seo.metaTitle.fr ?? '').slice(0, 100), en: String(parsed.seo.metaTitle.en ?? '').slice(0, 100), de: String(parsed.seo.metaTitle.de ?? '').slice(0, 100) }
            : empty.seo.metaTitle,
          metaDescription: parsed.seo.metaDescription && typeof parsed.seo.metaDescription === 'object'
            ? { fr: String(parsed.seo.metaDescription.fr ?? '').slice(0, 200), en: String(parsed.seo.metaDescription.en ?? '').slice(0, 200), de: String(parsed.seo.metaDescription.de ?? '').slice(0, 200) }
            : empty.seo.metaDescription,
        }
      : empty.seo;
    const bp = parsed.bulletPoints && typeof parsed.bulletPoints === 'object'
      ? {
          fr: Array.isArray(parsed.bulletPoints.fr) ? parsed.bulletPoints.fr.map((s) => String(s).slice(0, 300)).slice(0, 10) : [],
          en: Array.isArray(parsed.bulletPoints.en) ? parsed.bulletPoints.en.map((s) => String(s).slice(0, 300)).slice(0, 10) : [],
          de: Array.isArray(parsed.bulletPoints.de) ? parsed.bulletPoints.de.map((s) => String(s).slice(0, 300)).slice(0, 10) : [],
        }
      : empty.bulletPoints;
    return { description: desc, shortDescription: short, seo, bulletPoints: bp };
  } catch (e) {
    logger.warn('Product description parse error', { message: e.message });
    return empty;
  }
}

/**
 * Génère le contenu produit (description, SEO, bullet points) en FR, EN, DE.
 * @param {{ name?: { fr?, en?, de? }, categoryName?: string }} context
 */
async function generateProductContent(context) {
  const apiKey = config.gemini?.apiKey;
  if (!apiKey) {
    logger.error('Gemini: GEMINI_API_KEY manquante');
    throw new Error('Service IA non configurée');
  }

  const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('TIMEOUT')), DEFAULT_TIMEOUT_MS));

  try {
    const client = getClient();
    const response = await Promise.race([
      client.models.generateContent({
        model: MODEL,
        contents: buildPrompt(context),
        config: {
          maxOutputTokens: 4096,
          temperature: 0.5,
        },
      }),
      timeoutPromise,
    ]);
    const text = (response?.text ?? '').trim();
    return parseResponse(text);
  } catch (err) {
    if (err?.message === 'TIMEOUT') logger.warn('Product description timeout');
    else logger.warn('Product description error', { message: err?.message });
    throw err;
  }
}

module.exports = { generateProductContent, buildPrompt, parseResponse };
