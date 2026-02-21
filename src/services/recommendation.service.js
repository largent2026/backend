/**
 * Recommandations produits : historique navigation, achats, catégories, similaires.
 * Optionnel : Gemini pour analyser tendances et réordonner pour conversion.
 */

const { Product, Order, Category } = require('../models');
const productService = require('./productService');
const orderService = require('./orderService');
const { getLocalized } = require('./productService');
const config = require('../config');
const logger = require('../utils/logger');

const DEFAULT_LOCALE = 'fr';
const MAX_RECENT_PRODUCTS = 15;
const MAX_RECENT_CATEGORIES = 5;
const MAX_ORDER_HISTORY_ORDERS = 5;
const CANDIDATE_POOL_SIZE = 40;
const GEMINI_TIMEOUT_MS = 6000;

/**
 * Récupère les product IDs et category IDs des dernières commandes utilisateur.
 */
async function getOrderContext(userId) {
  if (!userId) return { productIds: [], categoryIds: [] };
  try {
    const { orders } = await orderService.listOrdersByUser(userId, { limit: MAX_ORDER_HISTORY_ORDERS, page: 1 });
    const productIds = new Set();
    const categoryIds = new Set();
    for (const order of orders) {
      for (const item of order.items || []) {
        if (item.product) productIds.add(item.product.toString());
      }
    }
    const products = await Product.find({ _id: { $in: Array.from(productIds) } })
      .select('category')
      .lean();
    products.forEach((p) => {
      if (p.category) categoryIds.add(p.category.toString());
    });
    return {
      productIds: Array.from(productIds),
      categoryIds: Array.from(categoryIds),
    };
  } catch (e) {
    logger.warn('Recommendation order context error', { message: e.message });
    return { productIds: [], categoryIds: [] };
  }
}

/**
 * Produits similaires (même catégorie) pour une liste de product IDs.
 */
async function getSimilarToProducts(productIds, excludeIds, limit) {
  if (!productIds?.length) return [];
  const products = await Product.find({
    _id: { $in: productIds },
    status: 'active',
  })
    .select('category')
    .lean();
  const categoryIds = [...new Set(products.map((p) => p.category?.toString()).filter(Boolean))];
  if (!categoryIds.length) return [];
  const similar = await Product.find({
    _id: { $nin: excludeIds },
    category: { $in: categoryIds },
    status: 'active',
  })
    .select('_id')
    .limit(limit)
    .lean();
  return similar.map((p) => p._id.toString());
}

/**
 * Produits des catégories données.
 */
async function getProductsInCategories(categoryIds, excludeIds, limit) {
  if (!categoryIds?.length) return [];
  const list = await Product.find({
    _id: { $nin: excludeIds },
    category: { $in: categoryIds },
    status: 'active',
  })
    .sort({ updatedAt: -1 })
    .select('_id')
    .limit(limit)
    .lean();
  return list.map((p) => p._id.toString());
}

/**
 * Construit la pool de candidats (IDs) à partir de la navigation et des achats.
 */
async function buildCandidatePool(options) {
  const {
    recentProductIds = [],
    recentCategoryIds = [],
    orderProductIds = [],
    orderCategoryIds = [],
    limit = CANDIDATE_POOL_SIZE,
  } = options;

  const exclude = new Set([...recentProductIds, ...orderProductIds].filter(Boolean));
  const allCategoryIds = [...new Set([...recentCategoryIds, ...orderCategoryIds].filter(Boolean))];

  const [similarIds, fromCategoriesIds, fromOrderCategoriesIds] = await Promise.all([
    getSimilarToProducts(recentProductIds, exclude, Math.ceil(limit / 2)),
    getProductsInCategories(recentCategoryIds, exclude, Math.ceil(limit / 2)),
    orderCategoryIds.length
      ? getProductsInCategories(orderCategoryIds, exclude, Math.ceil(limit / 3))
      : Promise.resolve([]),
  ]);

  const seen = new Set(exclude);
  const ordered = [];
  for (const id of [...similarIds, ...fromOrderCategoriesIds, ...fromCategoriesIds]) {
    if (!seen.has(id)) {
      seen.add(id);
      ordered.push(id);
    }
  }

  if (ordered.length === 0) {
    const fallback = await Product.find({ status: 'active', _id: { $nin: Array.from(exclude) } })
      .sort({ updatedAt: -1 })
      .select('_id')
      .limit(limit)
      .lean();
    return fallback.map((p) => p._id.toString());
  }
  return ordered;
}

/**
 * Réordonne les candidats avec Gemini (tendances, conversion). Retourne une liste d'IDs.
 */
async function reRankWithGemini(candidateSummaries, limit, locale) {
  const apiKey = config.gemini?.apiKey;
  if (!apiKey || !candidateSummaries?.length) return null;

  const lang = locale === 'fr' ? 'français' : locale === 'de' ? 'allemand' : 'anglais';
  const systemInstruction = `Tu es un expert e-commerce. On te donne une liste de produits Dyson reconditionnés (id, nom, catégorie).
Ta tâche: ordonner les produits par potentiel de conversion (1 = le plus susceptible d'être acheté).
Critères: pertinence avec les tendances aspirateurs/soin, complémentarité, prix attractif.
Réponds UNIQUEMENT par un JSON valide: {"order": ["id1", "id2", ...]} avec les _id dans l'ordre de recommandation. Pas de texte autour.`;

  const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('TIMEOUT')), GEMINI_TIMEOUT_MS));

  try {
    const { GoogleGenAI } = require('@google/genai');
    const client = new GoogleGenAI({ apiKey });
    const text = JSON.stringify(candidateSummaries.slice(0, 30), null, 0);
    const response = await Promise.race([
      client.models.generateContent({
        model: 'gemini-1.5-flash',
        contents: `Produits candidats (${lang}):\n${text}`,
        config: {
          systemInstruction,
          maxOutputTokens: 512,
          temperature: 0.3,
        },
      }),
      timeoutPromise,
    ]);
    const raw = (response?.text ?? '').trim().replace(/^```json?\s*|\s*```$/g, '');
    const parsed = JSON.parse(raw);
    const order = Array.isArray(parsed?.order) ? parsed.order : [];
    const validIds = new Set(candidateSummaries.map((c) => c._id));
    const ordered = order.filter((id) => validIds.has(id)).slice(0, limit);
    if (ordered.length > 0) return ordered;
    return null;
  } catch (err) {
    if (err?.message !== 'TIMEOUT') logger.warn('Recommendation Gemini re-rank failed', { message: err?.message });
    return null;
  }
}

/**
 * Récupère les produits par IDs avec champs localisés (pour affichage).
 */
async function getProductsByIds(ids, locale) {
  if (!ids?.length) return [];
  const list = await Product.find({ _id: { $in: ids }, status: 'active' })
    .populate('category', 'name slug')
    .lean();
  const byId = {};
  list.forEach((p) => {
    byId[p._id.toString()] = p;
  });
  return ids
    .map((id) => byId[id])
    .filter(Boolean)
    .map((p) => ({
      ...p,
      name: getLocalized(p, locale, 'name'),
      shortDescription: getLocalized(p, locale, 'shortDescription'),
      categoryName: p.category ? getLocalized(p.category, locale, 'name') : null,
    }));
}

/**
 * Point d'entrée : recommandations pour un utilisateur / session.
 * @param {string|null} userId - Optionnel (JWT)
 * @param {string[]} recentProductIds - IDs des produits récemment vus (ex. sessionStorage)
 * @param {string[]} recentCategoryIds - IDs des catégories récemment vues
 * @param {string} locale
 * @param {number} limit
 */
async function getRecommendations(userId, recentProductIds, recentCategoryIds, locale = DEFAULT_LOCALE, limit = 12) {
  const loc = ['fr', 'en', 'de'].includes(locale) ? locale : DEFAULT_LOCALE;
  const safeLimit = Math.min(24, Math.max(1, parseInt(limit, 10) || 12));

  const recentP = (Array.isArray(recentProductIds) ? recentProductIds : []).slice(0, MAX_RECENT_PRODUCTS);
  const recentC = (Array.isArray(recentCategoryIds) ? recentCategoryIds : []).slice(0, MAX_RECENT_CATEGORIES);

  const orderContext = await getOrderContext(userId);

  const candidateIds = await buildCandidatePool({
    recentProductIds: recentP,
    recentCategoryIds: recentC,
    orderProductIds: orderContext.productIds,
    orderCategoryIds: orderContext.categoryIds,
    limit: CANDIDATE_POOL_SIZE,
  });

  if (candidateIds.length === 0) {
    const fallback = await Product.find({ status: 'active' })
      .sort({ updatedAt: -1 })
      .limit(safeLimit)
      .populate('category', 'name slug')
      .lean();
    return fallback.map((p) => ({
      ...p,
      name: getLocalized(p, loc, 'name'),
      shortDescription: getLocalized(p, loc, 'shortDescription'),
      categoryName: p.category ? getLocalized(p.category, loc, 'name') : null,
    }));
  }

  const summaries = await getProductsByIds(candidateIds, loc);
  const reorderedIds = await reRankWithGemini(
    summaries.map((s) => ({ _id: s._id.toString(), name: s.name, categoryName: s.categoryName, price: s.price })),
    safeLimit,
    loc
  );
  const finalIds = reorderedIds && reorderedIds.length > 0 ? reorderedIds : candidateIds.slice(0, safeLimit);
  return getProductsByIds(finalIds, loc);
}

module.exports = {
  getRecommendations,
  getOrderContext,
  buildCandidatePool,
  reRankWithGemini,
  getProductsByIds,
};
