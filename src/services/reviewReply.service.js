/**
 * Génération de réponses professionnelles aux avis clients via Gemini.
 * Ton premium, multilingue (fr/en/de), adapté aux avis positifs ou négatifs.
 */

const { Review } = require('../models');
const config = require('../config');
const logger = require('../utils/logger');

const VALID_LOCALES = ['fr', 'en', 'de'];
const DEFAULT_LOCALE = 'fr';

function getLocalized(obj, key) {
  if (!obj || !obj[key]) return null;
  const val = obj[key];
  if (typeof val === 'string') return val;
  return val.fr || val.en || val.de || Object.values(val)[0];
}

function productName(p) {
  if (!p?.name) return 'Produit';
  return getLocalized(p, 'name') || 'Produit';
}

/**
 * Génère une réponse professionnelle à un avis.
 * @param {string} reviewId - ID de l'avis
 * @param {string} [locale='fr'] - Langue de la réponse (fr, en, de)
 * @returns {{ reply: string }}
 */
async function generateReply(reviewId, locale = DEFAULT_LOCALE) {
  const lang = VALID_LOCALES.includes(locale) ? locale : DEFAULT_LOCALE;

  const review = await Review.findById(reviewId).populate('product', 'name').lean();
  if (!review) throw new Error('Avis non trouvé');

  const productNameStr = productName(review.product);
  const titleFr = getLocalized(review, 'title') || '';
  const titleEn = review.title?.en || '';
  const titleDe = review.title?.de || '';
  const commentFr = getLocalized(review, 'comment') || '';
  const commentEn = review.comment?.en || '';
  const commentDe = review.comment?.de || '';
  const rating = review.rating || 0;
  const isPositive = rating >= 4;
  const isNegative = rating <= 2;

  const apiKey = config.gemini?.apiKey;
  if (!apiKey) throw new Error('Service IA non configurée (GEMINI_API_KEY)');

  const { GoogleGenAI } = require('@google/genai');
  const client = new GoogleGenAI({ apiKey });

  const langInstruction =
    lang === 'fr'
      ? 'Écris la réponse UNIQUEMENT en français.'
      : lang === 'de'
        ? 'Schreibe die Antwort NUR auf Deutsch.'
        : 'Write the reply ONLY in English.';

  const systemInstruction = `Tu es la marque "Dyson Reconditionnés" (aspirateurs et appareils reconditionnés premium).
Tu génères une réponse professionnelle à publier sous un avis client sur le site.
Règles strictes:
- Ton premium, courtois et bienveillant. Pas de jargon commercial.
- ${langInstruction}
- Si l'avis est positif (note 4-5): remercie, valorise le retour, invite à repasser commande.
- Si l'avis est négatif ou mitigé (note 1-3): fais preuve d'empathie, propose ton aide (support, SAV) et une solution concrète sans être défensif.
- Réponds UNIQUEMENT par le texte de la réponse, sans titre ni préambule. 2 à 4 phrases courtes. Pas de signature type "L'équipe Dyson".`;

  const contents = `Produit concerné: ${productNameStr}
Note client: ${rating}/5
Titre (FR): ${titleFr}
Titre (EN): ${titleEn}
Titre (DE): ${titleDe}
Commentaire (FR): ${commentFr}
Commentaire (EN): ${commentEn}
Commentaire (DE): ${commentDe}

Contexte: ${isPositive ? 'Avis positif.' : isNegative ? 'Avis négatif ou mitigé.' : 'Avis neutre.'}

Génère la réponse professionnelle dans la langue demandée (${lang}).`;

  try {
    const response = await client.models.generateContent({
      model: 'gemini-1.5-flash',
      contents: contents.slice(0, 8000),
      config: {
        systemInstruction,
        maxOutputTokens: 512,
        temperature: 0.5,
      },
    });

    const reply = (response?.text ?? '').trim();
    if (!reply) throw new Error('Réponse Gemini vide');
    return { reply };
  } catch (err) {
    logger.warn('Review reply generation failed', { reviewId, message: err?.message });
    throw err;
  }
}

module.exports = {
  generateReply,
};
