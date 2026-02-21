/**
 * FAQ dynamique : base statique + entrées DB, Gemini pour compléter, apprentissage nouvelles questions.
 */

const staticFaq = require('../data/faq');
const { FaqEntry, FaqLog } = require('../models');
const config = require('../config');
const logger = require('../utils/logger');

const VALID_LOCALES = ['fr', 'en', 'de'];

function normalizeText(s) {
  if (typeof s !== 'string') return '';
  return s
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 500);
}

/**
 * Retourne la FAQ fusionnée (statique + DB) pour une locale, triée par order.
 * Format: [{ id?, q, a, source?, category?, slug?, order? }]
 */
async function getMergedFaq(locale) {
  const loc = VALID_LOCALES.includes(locale) ? locale : 'fr';
  const staticList = (staticFaq[loc] || staticFaq.fr || []).map((item, index) => ({
    id: null,
    q: item.q,
    a: item.a,
    source: 'static',
    category: item.category || 'products',
    slug: '',
    order: item.order ?? index,
  }));

  const entries = await FaqEntry.find({ isActive: true }).sort({ order: 1, createdAt: 1 }).lean();
  const dynamicList = entries.map((e) => ({
    id: e._id.toString(),
    q: e.question?.[loc] || e.question?.fr || e.question?.en || '',
    a: e.answer?.[loc] || e.answer?.fr || e.answer?.en || '',
    source: e.source || 'admin',
    category: e.category || 'products',
    slug: e.slug || '',
    order: typeof e.order === 'number' ? e.order : 999,
  }));

  const merged = [...staticList, ...dynamicList.filter((x) => x.q)];
  merged.sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  return merged;
}

/**
 * Score de similarité simple (question utilisateur vs question FAQ).
 */
function matchScore(userQ, faqQ) {
  const u = normalizeText(userQ);
  const f = normalizeText(faqQ);
  if (!u || !f) return 0;
  if (u === f) return 1;
  if (f.includes(u) || u.includes(f)) return 0.8;
  const uWords = u.split(/\s+/).filter(Boolean);
  const fWords = new Set(f.split(/\s+/).filter(Boolean));
  const overlap = uWords.filter((w) => w.length > 2 && fWords.has(w)).length;
  return overlap / Math.max(uWords.length, 1);
}

/**
 * Trouve la meilleure entrée FAQ pour une question (même locale).
 */
async function findBestMatch(question, locale) {
  const faq = await getMergedFaq(locale);
  let best = null;
  let bestScore = 0.3;
  for (const item of faq) {
    const score = matchScore(question, item.q);
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }
  return best ? { ...best, score: bestScore } : null;
}

/**
 * Incrémente hitCount sur une entrée DB par id.
 */
async function incrementHitCount(entryId) {
  if (!entryId) return;
  await FaqEntry.findByIdAndUpdate(entryId, { $inc: { hitCount: 1 } });
}

/**
 * Enregistre une question dans le log (pour stats fréquentes).
 */
async function logQuestion(question, locale, matchedEntryId = null, answeredByGemini = false) {
  try {
    await FaqLog.create({
      question: normalizeText(question).slice(0, 300),
      locale: VALID_LOCALES.includes(locale) ? locale : 'fr',
      matchedEntryId: matchedEntryId || undefined,
      answeredByGemini,
    });
  } catch (e) {
    logger.warn('FaqLog create error', { message: e.message });
  }
}

/**
 * Génère une réponse via Gemini (contexte = FAQ existante pour cohérence).
 */
async function generateAnswerWithGemini(question, locale) {
  const apiKey = config.gemini?.apiKey;
  if (!apiKey) throw new Error('Service IA non configurée');

  const faq = await getMergedFaq(locale);
  const contextFaq = faq.map((x) => `Q: ${x.q}\nR: ${x.a}`).join('\n\n');

  const { GoogleGenAI } = require('@google/genai');
  const client = new GoogleGenAI({ apiKey });
  const langRule =
    locale === 'fr'
      ? 'Réponds UNIQUEMENT en français, de façon naturelle et courtoise.'
      : locale === 'de'
        ? 'Antworte NUR auf Deutsch, natürlich und höflich.'
        : 'Reply ONLY in English, in a natural and courteous way.';

  const systemInstruction = `Tu es l'assistant du site "Dyson Reconditionnés". 
Réponds aux questions des clients de manière précise et naturelle, en t'appuyant sur la base FAQ fournie.
${langRule}
Si la question est hors sujet (ex. non liée aux produits, commandes, garantie), indique poliment que tu ne peux répondre que sur le site Dyson reconditionnés et propose de contacter le support.`;

  const contents = `Base FAQ (référence):\n${contextFaq.slice(0, 4000)}\n\n---\nQuestion du client: "${question}"`;

  const response = await client.models.generateContent({
    model: 'gemini-1.5-flash',
    contents,
    config: {
      systemInstruction,
      maxOutputTokens: 512,
      temperature: 0.5,
    },
  });

  const text = (response?.text ?? '').trim();
  if (!text) throw new Error('Réponse Gemini vide');
  return text;
}

/**
 * Répond à une question : match FAQ ou Gemini, log et apprentissage optionnel.
 * @param {string} question
 * @param {string} locale
 * @param {{ saveAsLearned?: boolean }} options - si true, enregistre la réponse Gemini comme nouvelle entrée FAQ
 */
async function getAnswer(question, locale, options = {}) {
  const loc = VALID_LOCALES.includes(locale) ? locale : 'fr';
  const trimmed = (question || '').trim().slice(0, 500);
  if (!trimmed) return { answer: '', source: 'none', entryId: null };

  const match = await findBestMatch(trimmed, loc);
  if (match && match.score >= 0.5) {
    await logQuestion(trimmed, loc, match.id || null, false);
    if (match.id) await incrementHitCount(match.id);
    return { answer: match.a, source: match.source || 'faq', entryId: match.id };
  }

  try {
    const geminiAnswer = await generateAnswerWithGemini(trimmed, loc);
    await logQuestion(trimmed, loc, null, true);

    if (options.saveAsLearned) {
      const entry = await FaqEntry.create({
        question: { [loc]: trimmed },
        answer: { [loc]: geminiAnswer },
        source: 'gemini',
      });
      return { answer: geminiAnswer, source: 'gemini', entryId: entry._id.toString() };
    }
    return { answer: geminiAnswer, source: 'gemini', entryId: null };
  } catch (err) {
    logger.warn('FAQ Gemini fallback error', { message: err?.message });
    await logQuestion(trimmed, loc, null, false);
    return {
      answer: 'Désolé, je n\'ai pas pu générer de réponse. Contactez le support.',
      source: 'none',
      entryId: null,
    };
  }
}

/**
 * Liste des questions les plus fréquentes (agrégation FaqLog).
 */
async function getFrequentQuestions(limit = 20, locale = null) {
  const match = locale && VALID_LOCALES.includes(locale) ? { locale } : {};
  const agg = await FaqLog.aggregate([
    { $match: match },
    { $group: { _id: { question: '$question', locale: '$locale' }, count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: limit },
    { $project: { question: '$_id.question', locale: '$_id.locale', count: 1, _id: 0 } },
  ]);
  return agg;
}

/**
 * Admin : liste toutes les entrées FAQ (DB uniquement).
 */
async function listEntries(options = {}) {
  const { page = 1, limit = 50, source } = options;
  const filter = {};
  if (source) filter.source = source;
  const skip = (Math.max(1, page) - 1) * limit;
  const [entries, total] = await Promise.all([
    FaqEntry.find(filter).sort({ order: 1, createdAt: 1 }).skip(skip).limit(limit).lean(),
    FaqEntry.countDocuments(filter),
  ]);
  return {
    entries,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

/**
 * Admin : créer une entrée FAQ.
 */
async function createEntry(data) {
  const entry = await FaqEntry.create({
    question: data.question || {},
    answer: data.answer || {},
    category: data.category || 'products',
    slug: data.slug || '',
    order: typeof data.order === 'number' ? data.order : 0,
    seo: data.seo || {},
    source: data.source || 'admin',
  });
  return entry.toJSON();
}

/**
 * Admin : mettre à jour une entrée.
 */
async function updateEntry(id, data) {
  const update = {};
  if (data.question !== undefined) update.question = data.question;
  if (data.answer !== undefined) update.answer = data.answer;
  if (data.category !== undefined) update.category = data.category;
  if (data.slug !== undefined) update.slug = data.slug;
  if (data.order !== undefined) update.order = data.order;
  if (data.seo !== undefined) update.seo = data.seo;
  if (data.isActive !== undefined) update.isActive = data.isActive;
  const entry = await FaqEntry.findByIdAndUpdate(id, { $set: update }, { new: true });
  if (!entry) throw new Error('Entrée FAQ non trouvée');
  return entry.toJSON();
}

/**
 * Admin : supprimer une entrée.
 */
async function deleteEntry(id) {
  const entry = await FaqEntry.findByIdAndDelete(id);
  if (!entry) throw new Error('Entrée FAQ non trouvée');
  return { deleted: true };
}

/**
 * Admin : génère une réponse pour une entrée FAQ via Gemini (à partir de la question).
 */
async function generateAnswerForEntry(entryId, locale) {
  const loc = VALID_LOCALES.includes(locale) ? locale : 'fr';
  const entry = await FaqEntry.findById(entryId).lean();
  if (!entry) throw new Error('Entrée FAQ non trouvée');
  const question = entry.question?.[loc] || entry.question?.fr || entry.question?.en || '';
  if (!question.trim()) throw new Error('Question vide pour cette langue');
  const answer = await generateAnswerWithGemini(question, loc);
  return { answer, locale: loc };
}

module.exports = {
  getMergedFaq,
  getAnswer,
  getFrequentQuestions,
  listEntries,
  createEntry,
  updateEntry,
  deleteEntry,
  generateAnswerForEntry,
  findBestMatch,
  logQuestion,
};
