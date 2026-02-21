const mongoose = require('mongoose');
const { Review, Product } = require('../models');
const ApiError = require('../utils/ApiError');

const DEFAULT_LOCALE = 'fr';

const getLocalized = (obj, locale, key) => {
  if (!obj || !obj[key]) return null;
  const val = obj[key];
  return val[locale] || val.fr || val.en || val.de || Object.values(val)[0];
};

/**
 * Liste avis approuvés pour un produit (public)
 */
const listByProduct = async (productId, query = {}, locale = DEFAULT_LOCALE) => {
  const { page = 1, limit = 10 } = query;
  const skip = (Math.max(1, parseInt(page, 10)) - 1) * Math.min(20, Math.max(1, parseInt(limit, 10)));
  const limitNum = Math.min(20, Math.max(1, parseInt(limit, 10)));

  const [reviews, total, stats] = await Promise.all([
    Review.find({ product: productId, status: 'approved' })
      .sort({ publishedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate('user', 'firstName lastName')
      .lean(),
    Review.countDocuments({ product: productId, status: 'approved' }),
    Review.aggregate([
      { $match: { product: new mongoose.Types.ObjectId(productId), status: 'approved' } },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]),
  ]);

  const items = reviews.map((r) => ({
    ...r,
    title: getLocalized(r, locale, 'title'),
    comment: getLocalized(r, locale, 'comment'),
    userName: r.user ? `${r.user.firstName || ''} ${r.user.lastName || ''}`.trim() || 'Anonyme' : 'Anonyme',
  }));

  const agg = stats[0];
  return {
    reviews: items,
    pagination: { page: Math.floor(skip / limitNum) + 1, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
    stats: { average: agg?.avg ?? 0, count: agg?.count ?? 0 },
  };
};

/**
 * Créer un avis (utilisateur authentifié)
 */
const create = async (userId, data) => {
  const { productId, rating, title, comment, orderId } = data;
  const product = await Product.findById(productId);
  if (!product) throw new ApiError(404, 'Produit non trouvé');

  const existing = await Review.findOne({ user: userId, product: productId });
  if (existing) throw new ApiError(409, 'Vous avez déjà laissé un avis sur ce produit');

  const review = await Review.create({
    user: userId,
    product: productId,
    order: orderId || null,
    rating: Math.min(5, Math.max(1, Number(rating))),
    title: typeof title === 'object' ? title : { fr: title, en: title, de: title },
    comment: typeof comment === 'object' ? comment : { fr: comment, en: comment, de: comment },
    isVerifiedPurchase: !!orderId,
    status: 'pending',
  });

  return review.toJSON();
};

/**
 * Admin: liste avis (pending, approved, rejected)
 */
const listAdmin = async (query = {}) => {
  const { page = 1, limit = 20, status, productId } = query;
  const filter = {};
  if (status) filter.status = status;
  if (productId) filter.product = productId;

  const skip = (Math.max(1, parseInt(page, 10)) - 1) * Math.max(1, parseInt(limit, 10));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));

  const [items, total] = await Promise.all([
    Review.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).populate('user product').lean(),
    Review.countDocuments(filter),
  ]);

  return {
    reviews: items,
    pagination: { page: Math.floor(skip / limitNum) + 1, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
  };
};

/**
 * Admin: approuver / rejeter
 */
const setStatus = async (id, status) => {
  if (!['approved', 'rejected'].includes(status)) throw new ApiError(400, 'Statut invalide');
  const review = await Review.findByIdAndUpdate(id, { status, publishedAt: status === 'approved' ? new Date() : null }, { new: true });
  if (!review) throw new ApiError(404, 'Avis non trouvé');
  return review.toJSON();
};

module.exports = {
  listByProduct,
  create,
  listAdmin,
  setStatus,
};
