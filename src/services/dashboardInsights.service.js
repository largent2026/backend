/**
 * Dashboard IA : agrégation des données (ventes, produits, stock, avis) + analyse Gemini.
 * Réponse claire et exploitable : résumé ventes, performance produits, stock faible, avis, stratégies prix.
 */

const { Order, Product, Review } = require('../models');
const dashboardService = require('./dashboardService');
const config = require('../config');
const logger = require('../utils/logger');

const PAID_STATUSES = ['paid', 'processing', 'shipped', 'delivered'];
const LOW_STOCK_THRESHOLD = 5;
const INSIGHTS_TIMEOUT_MS = 30000;

function addDays(d, days) {
  const date = new Date(d);
  date.setDate(date.getDate() + days);
  return date;
}

/**
 * Récupère les données brutes pour la période (derniers 30 j par défaut).
 */
async function gatherInsightsData(query = {}) {
  const { from, to } = query;
  let start = from ? new Date(from) : addDays(new Date(), -30);
  let end = to ? new Date(to) : new Date();
  if (end < start) [start, end] = [end, start];

  const orderMatch = {
    status: { $in: PAID_STATUSES },
    createdAt: { $gte: start, $lte: addDays(end, 1) },
  };

  const [stats, productPerformance, lowStockProducts, recentReviews, productPrices] = await Promise.all([
    dashboardService.getStats({ from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) }),
    Order.aggregate([
      { $match: orderMatch },
      { $unwind: '$items' },
      { $group: { _id: '$items.product', name: { $first: '$items.name' }, qty: { $sum: '$items.quantity' }, revenue: { $sum: '$items.totalPrice' } } },
      { $sort: { qty: -1 } },
      { $limit: 15 },
    ]),
    Product.find({ status: 'active', $or: [{ stock: { $lte: LOW_STOCK_THRESHOLD } }, { 'variants.stock': { $lte: LOW_STOCK_THRESHOLD } }] })
      .select('name slug price stock variants')
      .lean(),
    Review.find({ status: 'approved' })
      .sort({ createdAt: -1 })
      .limit(30)
      .populate('product', 'name slug')
      .lean(),
    Product.find({ status: 'active' }).select('name slug price compareAtPrice stock').lean(),
  ]);

  const productNames = (p) => (p?.name ? (typeof p.name === 'object' ? p.name.fr || p.name.en || p.name.de : p.name) : 'Produit');
  const reviewText = (r) => {
    const c = r.comment;
    const text = typeof c === 'object' ? c?.fr || c?.en || c?.de : c;
    return (text || '').slice(0, 200);
  };

  return {
    period: { from: start, to: end },
    sales: {
      revenue: stats.revenue,
      ordersCount: stats.ordersCount,
      productsSold: stats.productsSold,
      dailyData: (stats.dailyData || []).slice(-14),
    },
    productPerformance: productPerformance.map((p) => ({
      name: p.name || 'N/A',
      qty: p.qty,
      revenue: p.revenue,
    })),
    lowStock: lowStockProducts.map((p) => ({
      name: productNames(p),
      slug: p.slug,
      price: p.price,
      stock: p.stock,
      totalStock: p.variants?.length ? p.variants.reduce((s, v) => s + (v.stock || 0), 0) : p.stock,
    })),
    reviewsSummary: recentReviews.slice(0, 20).map((r) => ({
      productName: productNames(r.product),
      rating: r.rating,
      comment: reviewText(r),
    })),
    productsForPricing: productPrices.slice(0, 25).map((p) => ({
      name: productNames(p),
      price: p.price,
      compareAtPrice: p.compareAtPrice,
      stock: p.stock,
    })),
  };
}

/**
 * Appelle Gemini pour générer le rapport d’insights.
 */
async function generateInsightsReport(data) {
  const apiKey = config.gemini?.apiKey;
  if (!apiKey) throw new Error('GEMINI_API_KEY non configurée');

  const systemInstruction = `Tu es un analyste e-commerce expert pour le site "Dyson Reconditionnés".
Tu reçois des données agrégées (ventes, produits, stock, avis). Produis un rapport d’insights CLAIR et EXPLOITABLE en français.

Structure OBLIGATOIRE du rapport (utilise exactement ces titres en ## et des listes à puces) :

## 1. Résumé des ventes (mensuel/période)
- Chiffre d’affaires, nombre de commandes, unités vendues. Tendance si les données quotidiennes le permettent.
- Une phrase de synthèse.

## 2. Performance des produits
- Top produits (nom, quantités, revenus). Points forts et produits à mettre en avant.
- Produits sous-performants si évident.

## 3. Produits à faible stock
- Liste des produits concernés avec niveau de stock. Recommandation : réapprovisionner ou désactiver.

## 4. Synthèse des avis clients
- Thèmes récurrents (qualité, livraison, rapport qualité-prix). Points positifs et points d’attention.
- Note moyenne si dérivable.

## 5. Stratégies prix recommandées
- 2 à 4 recommandations concrètes (ex: promouvoir tel produit, ajuster prix, bundle). Basé sur les prix actuels et la performance.
- Priorité : actions rapides et mesurables.

Règles : réponses factuelles à partir des données fournies. Pas d’invention. Ton professionnel et actionnable.`;

  const contents = `Données (JSON résumé) :

Période: ${data.period.from.toISOString().slice(0, 10)} → ${data.period.to.toISOString().slice(0, 10)}

Ventes: CA ${data.sales.revenue} CHF, ${data.sales.ordersCount} commandes, ${data.sales.productsSold} unités vendues.
Données quotidiennes (14 derniers jours): ${JSON.stringify(data.sales.dailyData?.map((d) => ({ date: d._id, revenue: d.revenue, orders: d.orders })) || [])}

Top produits (qté vendue, CA): ${JSON.stringify(data.productPerformance)}

Produits à faible stock: ${JSON.stringify(data.lowStock)}

Avis récents (extraits): ${JSON.stringify(data.reviewsSummary)}

Produits (prix actuels pour stratégie): ${JSON.stringify(data.productsForPricing)}

---
Génère le rapport structuré ci-dessus.`;

  const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('TIMEOUT')), INSIGHTS_TIMEOUT_MS));

  try {
    const { GoogleGenAI } = require('@google/genai');
    const client = new GoogleGenAI({ apiKey });
    const response = await Promise.race([
      client.models.generateContent({
        model: 'gemini-1.5-flash',
        contents: contents.slice(0, 28000),
        config: {
          systemInstruction,
          maxOutputTokens: 2048,
          temperature: 0.4,
        },
      }),
      timeoutPromise,
    ]);
    const text = (response?.text ?? '').trim();
    if (!text) throw new Error('Réponse Gemini vide');
    return text;
  } catch (err) {
    if (err?.message === 'TIMEOUT') logger.warn('Dashboard insights timeout');
    else logger.warn('Dashboard insights error', { message: err?.message });
    throw err;
  }
}

/**
 * Point d’entrée : agrège les données puis génère le rapport IA.
 */
async function getInsights(query = {}) {
  const data = await gatherInsightsData(query);
  const report = await generateInsightsReport(data);
  return { report, period: data.period };
}

module.exports = {
  getInsights,
  gatherInsightsData,
  generateInsightsReport,
};
