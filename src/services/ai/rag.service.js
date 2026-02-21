/**
 * RAG (Retrieval Augmented Generation) - Contexte structuré pour Gemini.
 * Sources : base produits, base commandes, FAQ, politique de retour.
 * Limites par section pour rester sous la fenêtre de contexte et limiter les hallucinations.
 */

const config = require('../../config');
const logger = require('../../utils/logger');
const productService = require('../productService');
const orderService = require('../orderService');
const { getLocalized } = require('../productService');

const MAX_CHARS_PRODUCTS = 4500;
const MAX_CHARS_ORDERS = 2500;
const MAX_CHARS_FAQ = 4500;
const MAX_CHARS_RETURN_POLICY = 2200;
const MAX_PRODUCTS = 15;
const MAX_ORDERS = 5;

/**
 * Contexte produits (catalogue actif, optionnellement filtré par productIds).
 */
async function getProductContext(locale, productIds = [], maxProducts = MAX_PRODUCTS) {
  try {
    const { Product } = require('../../models');
    const filter = { status: 'active' };
    if (Array.isArray(productIds) && productIds.length > 0) {
      filter._id = { $in: productIds };
    }
    const products = await Product.find(filter)
      .limit(maxProducts)
      .populate('category', 'name slug')
      .lean();

    const list = products.map((p) => ({
      name: getLocalized(p, locale, 'name') || p.name?.fr || p.name?.en,
      shortDescription: (getLocalized(p, locale, 'shortDescription') || '').slice(0, 200),
      price: p.price,
      slug: p.slug,
      inStock: (p.stock || 0) > 0,
    }));
    const raw = list.length ? JSON.stringify(list) : '[]';
    return raw.length > MAX_CHARS_PRODUCTS ? raw.slice(0, MAX_CHARS_PRODUCTS) + '…' : raw;
  } catch (e) {
    logger.warn('RAG product context error', { message: e.message });
    return '';
  }
}

/**
 * Contexte commandes du client (si userId).
 */
async function getOrderContext(userId, maxOrders = MAX_ORDERS) {
  if (!userId) return '';
  try {
    const { orders } = await orderService.listOrdersByUser(userId, { limit: maxOrders, page: 1 });
    const list = orders.map((o) => ({
      orderNumber: o.orderNumber,
      status: o.status,
      total: o.total,
      createdAt: o.createdAt,
      itemsCount: o.items?.length || 0,
    }));
    const raw = list.length ? JSON.stringify(list) : '[]';
    return raw.length > MAX_CHARS_ORDERS ? raw.slice(0, MAX_CHARS_ORDERS) + '…' : raw;
  } catch (e) {
    logger.warn('RAG order context error', { message: e.message });
    return '';
  }
}

/**
 * Contexte FAQ (fusionnée statique + DB) pour la locale.
 */
async function getFaqContext(locale) {
  try {
    const faqService = require('../faq.service');
    const faq = await faqService.getMergedFaq(locale);
    const text = faq.map((q) => `Q: ${q.q}\nR: ${q.a}`).join('\n\n');
    return text.length > MAX_CHARS_FAQ ? text.slice(0, MAX_CHARS_FAQ) + '…' : text;
  } catch (e) {
    logger.warn('RAG FAQ context error', { message: e.message });
    return '';
  }
}

/**
 * Politique de retour (source unique, par locale).
 */
function getReturnPolicyContext(locale) {
  try {
    const policies = require('../../data/returnPolicy');
    const lang = ['fr', 'en', 'de'].includes(locale) ? locale : 'fr';
    const text = policies[lang] || policies.fr || '';
    return text.length > MAX_CHARS_RETURN_POLICY ? text.slice(0, MAX_CHARS_RETURN_POLICY) + '…' : text;
  } catch (e) {
    logger.warn('RAG return policy error', { message: e.message });
    return '';
  }
}

/**
 * Construit le contexte RAG complet (toutes sources, tailles limitées).
 * Utilisé par le chatbot pour injecter uniquement des données réelles et réduire les hallucinations.
 *
 * @param {object} options - { locale, userId?, productIds?, maxProducts?, maxOrders? }
 * @returns {Promise<{ locale, productsRaw, ordersRaw, faqRaw, returnPolicyRaw }>}
 */
async function buildRagContext(options = {}) {
  const {
    locale = 'fr',
    userId = null,
    productIds = [],
    maxProducts = MAX_PRODUCTS,
    maxOrders = MAX_ORDERS,
  } = options;

  const [productsRaw, ordersRaw, faqRaw, returnPolicyRaw] = await Promise.all([
    getProductContext(locale, productIds, maxProducts),
    getOrderContext(userId, maxOrders),
    getFaqContext(locale),
    Promise.resolve(getReturnPolicyContext(locale)),
  ]);

  return {
    locale,
    productsRaw,
    ordersRaw,
    faqRaw,
    returnPolicyRaw,
  };
}

/**
 * Assemble le bloc "contexte" à envoyer à Gemini (sections clairement délimitées).
 * Une seule source de vérité : le modèle doit répondre UNIQUEMENT à partir de ce texte.
 *
 * @param {object} rag - Sortie de buildRagContext()
 * @param {Array<{role,content?,text?}>} history - Derniers messages (optionnel)
 * @param {string} userMessage - Dernière question du client
 * @returns {string} Contenu utilisateur pour l'API (contexte + historique + question)
 */
function buildRagUserContent(rag, history = [], userMessage = '') {
  const parts = [];

  if (rag.productsRaw) {
    parts.push('--- BASE PRODUITS (catalogue actuel) ---');
    parts.push(rag.productsRaw);
  }
  if (rag.ordersRaw) {
    parts.push('--- BASE COMMANDES (commandes du client si connecté) ---');
    parts.push(rag.ordersRaw);
  }
  if (rag.faqRaw) {
    parts.push('--- FAQ (questions fréquentes et réponses officielles) ---');
    parts.push(rag.faqRaw);
  }
  if (rag.returnPolicyRaw) {
    parts.push('--- POLITIQUE DE RETOUR (règles officielles retours / remboursements) ---');
    parts.push(rag.returnPolicyRaw);
  }

  if (Array.isArray(history) && history.length > 0) {
    parts.push('--- Historique conversation (derniers échanges) ---');
    const last = history.slice(-6);
    last.forEach((m) => {
      const role = m.role === 'assistant' || m.role === 'model' ? 'Assistant' : 'Client';
      parts.push(`${role}: ${(m.content || m.text || '').slice(0, 500)}`);
    });
  }

  parts.push('--- Dernière question du client ---');
  parts.push(userMessage);

  return parts.join('\n\n');
}

/**
 * Instruction système anti-hallucination : répondre uniquement à partir du contexte fourni.
 */
function getRagSystemInstructionPrefix(locale) {
  const langRule =
    locale === 'fr'
      ? 'Réponds UNIQUEMENT en français.'
      : locale === 'de'
        ? 'Antworte NUR auf Deutsch.'
        : 'Reply ONLY in English.';

  return `Tu es l'assistant du site "Dyson Reconditionnés". ${langRule}

RÈGLES ANTI-HALLUCINATION (obligatoires):
- Utilise UNIQUEMENT les informations contenues dans les sections "BASE PRODUITS", "BASE COMMANDES", "FAQ" et "POLITIQUE DE RETOUR" fournies ci-dessous.
- N'invente jamais de produit, prix, numéro de commande, délai ou condition qui ne figure pas dans ce contexte.
- Pour les retours et remboursements: cite uniquement la section "POLITIQUE DE RETOUR".
- Si la réponse à la question du client n'est pas dans le contexte fourni, dis clairement que tu n'as pas l'information et propose de contacter le support (formulaire ou email du site). Ne devine jamais.
- Reste courtois, concis et professionnel.`;
}

module.exports = {
  buildRagContext,
  buildRagUserContent,
  getRagSystemInstructionPrefix,
  getProductContext,
  getOrderContext,
  getFaqContext,
  getReturnPolicyContext,
};
