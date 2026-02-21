/**
 * Moteur de recherche produits : intention Gemini + requête MongoDB + cache + fallback classique.
 */

const productService = require('./productService');
const categoryService = require('./categoryService');
const searchIntentService = require('./ai/searchIntent.service');
const { Category } = require('../models');
const logger = require('../utils/logger');
const { TtlCache } = require('../utils/cache');

const VALID_LOCALES = ['fr', 'en', 'de'];
const DEFAULT_LOCALE = 'fr';
const INTENT_CACHE_TTL_MS = 10 * 60 * 1000;   // 10 min
const RESULT_CACHE_TTL_MS = 5 * 60 * 1000;    // 5 min
const INTENT_CACHE_MAX = 300;
const RESULT_CACHE_MAX = 200;

const intentCache = new TtlCache({ ttlMs: INTENT_CACHE_TTL_MS, maxSize: INTENT_CACHE_MAX });
const resultCache = new TtlCache({ ttlMs: RESULT_CACHE_TTL_MS, maxSize: RESULT_CACHE_MAX });

/**
 * Normalise la requête pour la clé de cache (minuscules, trim, collapse espaces).
 */
function normalizeQuery(q) {
  if (typeof q !== 'string') return '';
  return q.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 200);
}

/**
 * Récupère les catégories publiques avec slug pour une locale (pour Gemini).
 */
async function getCategoriesForIntent(locale) {
  const list = await categoryService.listPublic(locale || DEFAULT_LOCALE);
  return list.map((c) => ({ slug: c.slug || '', name: c.name || '' }));
}

/**
 * Résout un categorySlug en ObjectId pour le filtre MongoDB.
 */
async function resolveCategoryId(slug) {
  if (!slug) return null;
  const cat = await Category.findOne({ slug: slug.toLowerCase(), isActive: true }).select('_id').lean();
  return cat ? cat._id : null;
}

/**
 * Construit les paramètres listPublic à partir de l'intention.
 */
async function buildListPublicParams(intent, locale, options = {}) {
  const { page = 1, limit = 12, sort } = options;
  const params = {
    page,
    limit,
    sort: sort || 'newest',
    status: 'active',
    locale,
  };
  if (intent.searchText) params.search = intent.searchText;
  if (intent.categorySlug) {
    const categoryId = await resolveCategoryId(intent.categorySlug);
    if (categoryId) params.category = categoryId.toString();
  }
  if (intent.minPrice != null) params.minPrice = intent.minPrice;
  if (intent.maxPrice != null) params.maxPrice = intent.maxPrice;
  return params;
}

/**
 * Recherche classique (fallback) : $text search avec la requête brute.
 */
async function classicSearch(rawQuery, locale, options = {}) {
  const params = {
    search: rawQuery.trim().slice(0, 200),
    status: 'active',
    page: options.page ?? 1,
    limit: options.limit ?? 12,
    sort: options.sort || 'newest',
    locale: VALID_LOCALES.includes(locale) ? locale : DEFAULT_LOCALE,
  };
  return productService.listPublic(params, params.locale);
}

/**
 * Recherche intelligente : Gemini intent → MongoDB. Cache intent + résultats. Fallback si erreur.
 * @param {string} query - Requête en langage naturel
 * @param {{ locale?: string, page?: number, limit?: number, sort?: string }} options
 * @returns {{ products, pagination, fromCache?: boolean, usedFallback?: boolean }}
 */
async function search(query, options = {}) {
  const locale = VALID_LOCALES.includes(options.locale) ? options.locale : DEFAULT_LOCALE;
  const page = Math.max(1, parseInt(options.page, 10) || 1);
  const limit = Math.min(24, Math.max(1, parseInt(options.limit, 10) || 12));
  const sort = options.sort || 'newest';

  const normalized = normalizeQuery(query);
  if (!normalized) {
    return productService.listPublic(
      { page, limit, sort, status: 'active', locale },
      locale
    );
  }

  const resultCacheKey = `search:${locale}:${normalized}:${page}:${limit}:${sort}`;
  const cachedResult = resultCache.get(resultCacheKey);
  if (cachedResult) {
    return { ...cachedResult, fromCache: true };
  }

  let intent;
  const intentCacheKey = `intent:${locale}:${normalized}`;
  const cachedIntent = intentCache.get(intentCacheKey);

  if (cachedIntent) {
    intent = cachedIntent;
  } else {
    try {
      const categories = await getCategoriesForIntent(locale);
      intent = await searchIntentService.getSearchIntent(normalized, { locale, categories }, { timeoutMs: 8000 });
      intentCache.set(intentCacheKey, intent);
    } catch (err) {
      logger.warn('Product search: Gemini intent failed, using classic search', { message: err?.message });
      const result = await classicSearch(query, locale, { page, limit, sort });
      resultCache.set(resultCacheKey, result);
      return { ...result, usedFallback: true };
    }
  }

  const listParams = await buildListPublicParams(intent, locale, { page, limit, sort });
  const result = await productService.listPublic(listParams, locale);
  resultCache.set(resultCacheKey, result);
  return result;
}

module.exports = {
  search,
  classicSearch,
  getCategoriesForIntent,
  buildListPublicParams,
  normalizeQuery,
  intentCache,
  resultCache,
};
